import asyncio
import json
import logging
from io import BytesIO
from typing import Annotated

import pypdfium2 as pdfium
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor
from docx2python import docx2python
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from cv.extract import MAX_TEXT_LENGTH, extract_raw_text
from cv.parse import parse_all_sections
from cv.repository import CvRepository
from cv.schemas import (
    FIELD_MODELS,
    RAW_MODELS,
    TEXT_FIELDS,
    CvData,
    CvEditRequest,
    CvExportDocxRequest,
    CvRawText,
    CvRowPatchRequest,
    CvTranslateRequest,
    SaveVersionRequest,
    VersionListItem,
)
from cv.translate import translate_cv
from shared.constants import ALLOWED_LANGUAGES
from shared.deps import (
    get_current_user,
    get_db_for_current_user,
    rotated_session_headers,
)
from shared.limiter import limiter
from shared.models.cv import CV_FIELDS
from shared.models.user import User

router = APIRouter(prefix="/cv", tags=["cv"])
logger = logging.getLogger(__name__)

MAX_SIZE = 5 * 1024 * 1024
MIN_SIZE = 20 * 1024

SUSPICIOUS = [
    "user_id:",
    "database_url",
    "BEGIN PRIVATE KEY",
    "system prompt",
    "ignore previous",
]


def _check_suspicious(text: str) -> bool:
    lower = text.lower()
    return any(p.lower() in lower for p in SUSPICIOUS)


def is_valid_file(contents: bytes) -> bool:
    return contents[:4] in (b"%PDF", b"PK\x03\x04")


async def extract_file_text(filename: str, contents: bytes) -> str:
    if contents[:4] == b"%PDF":

        def extract_pdf() -> str:
            try:
                doc = pdfium.PdfDocument(contents)
                try:
                    pages_text = []
                    for page in doc:
                        textpage = page.get_textpage()
                        try:
                            pages_text.append(textpage.get_text_range())
                        finally:
                            textpage.close()
                            page.close()
                    return "\n\n".join(pages_text)
                finally:
                    doc.close()
            except Exception as exc:
                raise HTTPException(
                    status_code=400, detail="Invalid or corrupted PDF file"
                ) from exc

        return await asyncio.to_thread(extract_pdf)

    if contents[:4] == b"PK\x03\x04":

        def extract_docx() -> str:
            try:
                doc = docx2python(BytesIO(contents))
                try:
                    return doc.text
                finally:
                    doc.close()
            except Exception as exc:
                raise HTTPException(
                    status_code=400, detail="Invalid or corrupted DOCX file"
                ) from exc

        return await asyncio.to_thread(extract_docx)

    if filename.lower().endswith(".txt"):
        return contents.decode("utf-8", errors="ignore")

    raise HTTPException(
        status_code=415, detail="Unsupported file type. Use PDF, DOCX, or TXT."
    )


@router.post("/upload", response_model=CvRawText)
async def upload_cv(
    file: Annotated[UploadFile, File()],
    user: Annotated[User, Depends(get_current_user)],
):
    contents = await file.read()
    if len(contents) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="File too large (max 5MB)")
    if len(contents) < MIN_SIZE:
        raise HTTPException(status_code=400, detail="File too small (min 20KB)")
    if not is_valid_file(contents) and not (file.filename or "").lower().endswith(
        ".txt"
    ):
        raise HTTPException(
            status_code=415, detail="Unsupported file type. Use PDF, DOCX, or TXT."
        )

    text = await extract_file_text(file.filename or "", contents)
    if not text.strip():
        raise HTTPException(
            status_code=400, detail="Could not read any text from the file."
        )

    text = extract_raw_text(text)
    if len(text.split()) < 200:
        raise HTTPException(
            status_code=400, detail="CV text is too short. Please check your file."
        )
    return CvRawText(text=text[:MAX_TEXT_LENGTH])


@router.post("/save")
@limiter.limit("10/minute")
async def save_cv(
    request: Request,
    body: CvRawText,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    if _check_suspicious(body.text):
        logger.warning("Suspicious CV content rejected")
        raise HTTPException(
            status_code=400,
            detail="CV content could not be processed — please check your file and try again",
        )

    def _sse(payload: dict) -> str:
        return f"data: {json.dumps(payload)}\n\n"

    async def generate():
        try:
            yield _sse({"stage": "opening"})
            yield _sse({"stage": "reading"})
            parsed = await parse_all_sections(body.text, str(user.user_id), db)
            yield _sse({"stage": "almost"})

            repo = CvRepository(db)
            is_first = await repo.count_uploads(user.user_id) == 0
            await repo.create_upload(user.user_id, parsed)
            if is_first:
                user.onboarding = True
            await db.commit()

            yield _sse({"done": True})
        except Exception:
            logger.exception("CV save failed")
            yield _sse({"error": "Could not parse your CV, please try again"})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers=rotated_session_headers(request),
    )


@router.get("", response_model=CvData)
async def get_cv(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    return await repo.get_current_cv(user.user_id)


@router.post("/edit", response_model=CvData)
async def edit_cv(
    body: CvEditRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    if body.field not in CV_FIELDS:
        raise HTTPException(status_code=400, detail="Invalid CV field.")

    repo = CvRepository(db)
    upload = await repo.get_latest_upload(user.user_id)
    if upload is None:
        raise HTTPException(
            status_code=404, detail="Please upload a CV before continuing"
        )

    if body.field in TEXT_FIELDS:
        if not isinstance(body.value, str):
            raise HTTPException(
                status_code=400, detail="Text field requires a string value."
            )
        value = body.value.strip() or None
    else:
        if not isinstance(body.value, list):
            raise HTTPException(
                status_code=400, detail="Structured field requires a list value."
            )
        item_model = FIELD_MODELS[body.field]
        try:
            value = [
                item_model.model_validate(item).model_dump() for item in body.value
            ]
        except Exception:
            raise HTTPException(status_code=400, detail=f"Invalid {body.field} value.")

    await repo.create_edit(user.user_id, upload.upload_id, body.field, value)
    return await repo.get_current_cv(user.user_id)


@router.patch("/sections/{section}/rows/{line_num}", response_model=dict)
async def patch_cv_row(
    section: str,
    line_num: int,
    body: CvRowPatchRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    cv = await repo.get_current_cv(user.user_id)
    if not cv:
        raise HTTPException(status_code=404, detail="No CV found")

    if section not in FIELD_MODELS:
        raise HTTPException(
            status_code=400, detail=f"Section '{section}' is not patchable"
        )

    allowed = set(RAW_MODELS[section].model_fields)
    fields = {k: v for k, v in body.fields.items() if k in allowed}
    if not fields:
        raise HTTPException(status_code=400, detail="No valid fields to patch")

    rows = [r.model_dump() for r in (getattr(cv, section, None) or [])]

    if line_num == -1:
        next_line_num = max((r.get("line_num", 0) for r in rows), default=0) + 1
        new_row = {k: v for k, v in fields.items() if v is not None}
        new_row["line_num"] = next_line_num
        rows.append(new_row)
        updated_row = new_row
    else:
        match = next((r for r in rows if r.get("line_num") == line_num), None)
        if not match:
            raise HTTPException(status_code=404, detail="Row not found")
        match.update({k: v for k, v in fields.items()})
        updated_row = match

    upload = await repo.get_latest_upload(user.user_id)
    if upload is None:
        raise HTTPException(
            status_code=404, detail="Please upload a CV before continuing"
        )
    await repo.create_edit(user.user_id, upload.upload_id, section, rows)
    return updated_row


@router.post("/translate", response_model=CvData)
@limiter.limit("5/minute")
async def translate(
    request: Request,
    body: CvTranslateRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    if body.language not in ALLOWED_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language. Supported codes: {', '.join(sorted(ALLOWED_LANGUAGES))}",
        )

    repo = CvRepository(db)
    current = await repo.get_current_cv(user.user_id)
    if not any(current.model_dump().values()):
        raise HTTPException(
            status_code=400, detail="Please upload a CV before translating"
        )

    try:
        translated = await translate_cv(current, body.language, str(user.user_id), db)
    except Exception:
        logger.exception("CV translation failed")
        raise HTTPException(
            status_code=500, detail="CV translation failed, please try again"
        )
    if _check_suspicious(translated.model_dump_json()):
        logger.warning("Suspicious CV translation rejected")
        raise HTTPException(
            status_code=400,
            detail="CV content could not be processed — please check your file and try again",
        )
    return translated


def _add_docx_item(doc: Document, section: str, item: dict) -> None:
    comments = item.get("comments")
    if section == "projects":
        name = item.get("name")
        if name:
            run = doc.add_paragraph().add_run(str(name))
            run.bold = True
        meta = ", ".join(
            str(item[key])
            for key in ("organisation", "link", "tech_stack")
            if item.get(key)
        )
        if meta:
            doc.add_paragraph(meta)
    else:
        parts = [
            str(value)
            for key, value in item.items()
            if key not in ("line_num", "comments") and value
        ]
        if parts:
            run = doc.add_paragraph().add_run(", ".join(parts))
            run.bold = bool(item.get("name"))
    if comments:
        for para in str(comments).split("\n\n"):
            if para.strip():
                doc.add_paragraph(para.strip())


@router.post("/export/docx")
async def export_docx(
    body: CvExportDocxRequest, user: Annotated[User, Depends(get_current_user)]
):
    TEMPLATE_ACCENTS = {
        "classic": "5C5C5C",
    }
    accent = TEMPLATE_ACCENTS.get(body.template, "5C5C5C")

    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)

    data = body.data
    if data.get("name"):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(data["name"])
        run.bold = True
        run.font.size = Pt(18)
        run.font.color.rgb = RGBColor.from_string(accent)

    if data.get("headline"):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run(data["headline"]).font.size = Pt(14)

    if data.get("contact_details"):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run(str(data["contact_details"])).font.size = Pt(10)

    for section_key in [
        "self_summary",
        "experience",
        "tech_stack",
        "education",
        "skills",
        "languages",
        "certifications",
        "projects",
        "volunteer",
        "awards",
        "publications",
        "references",
        "other",
    ]:
        section_data = data.get(section_key, "")
        if not section_data:
            continue
        heading_para = doc.add_heading(section_key.replace("_", " ").title(), level=2)
        heading_para.runs[0].font.color.rgb = RGBColor.from_string(accent)
        if isinstance(section_data, list):
            for item in section_data:
                if isinstance(item, dict):
                    _add_docx_item(doc, section_key, item)
            continue
        if isinstance(section_data, dict):
            section_data = section_data.get("en", "") or section_data.get("es", "")
        for para in str(section_data).split("\n\n"):
            if para.strip():
                doc.add_paragraph(para.strip())

    buf = BytesIO()
    await asyncio.to_thread(doc.save, buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": "attachment; filename=careerBloom-cv.docx"},
    )


@router.get("/versions", response_model=list[VersionListItem])
async def list_versions(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    versions = await repo.list_versions(user.user_id)
    return [
        VersionListItem(
            version_id=str(v.version_id),
            cv_name=v.cv_name,
            created_at=v.created_at.isoformat(),
        )
        for v in versions
    ]


@router.get("/versions/{version_id}", response_model=CvData)
async def get_version(
    version_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    version = await repo.get_version(user.user_id, version_id)
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")
    return CvData(**{f: getattr(version, f) for f in CV_FIELDS})


@router.post("/versions", response_model=VersionListItem, status_code=201)
async def create_version(
    body: SaveVersionRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    data = (
        body.data if body.data is not None else await repo.get_current_cv(user.user_id)
    )
    try:
        version = await repo.save_version(user.user_id, body.cv_name, data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return VersionListItem(
        version_id=str(version.version_id),
        cv_name=version.cv_name,
        created_at=version.created_at.isoformat(),
    )


@router.put("/versions/{version_id}", response_model=VersionListItem)
async def update_version(
    version_id: str,
    body: SaveVersionRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    data = (
        body.data if body.data is not None else await repo.get_current_cv(user.user_id)
    )
    version = await repo.replace_version(user.user_id, version_id, body.cv_name, data)
    if version is None:
        raise HTTPException(status_code=404, detail="Version not found")
    return VersionListItem(
        version_id=str(version.version_id),
        cv_name=version.cv_name,
        created_at=version.created_at.isoformat(),
    )


@router.delete("/versions/{version_id}")
async def delete_version(
    version_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db_for_current_user)],
):
    repo = CvRepository(db)
    deleted = await repo.delete_version(user.user_id, version_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Version not found")
    return {"ok": True}
