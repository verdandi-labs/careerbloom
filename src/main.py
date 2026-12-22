import logging
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import ClassVar

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.sessions import SessionMiddleware

from applications.router import router as applications_router
from auth.oauth_router import router as oauth_router
from auth.router import router as auth_router
from career_direction.router import router as career_direction_router
from chat.router import router as chat_router
from config import get_settings
from cover_letters.router import router as cover_letters_router
from cv.router import router as cv_router
from database import dispose_engine, ensure_schema
from metrics import setup_metrics, warn_if_multiprocess_workers
from models.router import router as models_router
from shared.limiter import limiter

logger = logging.getLogger("startup")


class ScrubFilter(logging.Filter):
    PATTERNS: ClassVar[list[tuple[re.Pattern[str], str]]] = [
        (re.compile(r"Bearer\s+\S+", re.IGNORECASE), "Bearer [REDACTED]"),
        (re.compile(r"session=[^\s&;]+", re.IGNORECASE), "session=[REDACTED]"),
        (re.compile(r"token=[^\s&;]+", re.IGNORECASE), "token=[REDACTED]"),
        (
            re.compile(r"database_url=[^\s&;]+", re.IGNORECASE),
            "database_url=[REDACTED]",
        ),
    ]

    def filter(self, record):
        msg = str(record.getMessage())
        for pattern, replacement in self.PATTERNS:
            msg = pattern.sub(replacement, msg)
        record.msg = msg
        record.args = ()
        return True


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' blob: 'unsafe-eval' 'wasm-unsafe-eval'; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com; "
            "img-src 'self' data: blob:; "
            "connect-src 'self' https://fonts.gstatic.com; "
            "worker-src blob:; "
            "object-src 'none'"
        )
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    logging.getLogger().addFilter(ScrubFilter())
    warn_if_multiprocess_workers()
    import chat.models  # noqa: F401
    import shared.models.applications
    import shared.models.career_direction
    import shared.models.company_research
    import shared.models.cover_letters
    import shared.models.cv
    import shared.models.logs
    import shared.models.usage
    import shared.models.user  # noqa: F401

    await ensure_schema()
    logger.info("Database schema verified")
    yield
    await dispose_engine()


settings = get_settings()

app = FastAPI(
    title="CareerBloom API",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(
    RateLimitExceeded,
    lambda req, exc: JSONResponse(
        {"detail": "Too many requests, please slow down"}, status_code=429
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "X-CSRF-Token"],
)

app.add_middleware(SecurityHeadersMiddleware)

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SESSION_SECRET,
    session_cookie="oauth_state",
    https_only=not settings.DEBUG,
    same_site="lax",
)

app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
app.include_router(oauth_router, prefix=settings.API_V1_PREFIX)
app.include_router(applications_router, prefix=settings.API_V1_PREFIX)
app.include_router(chat_router, prefix=settings.API_V1_PREFIX)
app.include_router(cover_letters_router, prefix=settings.API_V1_PREFIX)
app.include_router(career_direction_router, prefix=settings.API_V1_PREFIX)
app.include_router(cv_router, prefix=settings.API_V1_PREFIX)
app.include_router(models_router, prefix=settings.API_V1_PREFIX)


@app.get("/health")
async def health():
    return {"status": "ok"}


setup_metrics(
    app,
    token=settings.METRICS_TOKEN,
    previous_token=settings.METRICS_TOKEN_PREVIOUS,
    version=settings.APP_VERSION,
    commit=settings.APP_COMMIT,
)


frontend_dist = Path(__file__).resolve().parent / "frontend" / "dist"
if not frontend_dist.exists():
    frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
api_prefix = settings.API_V1_PREFIX.strip("/")

if frontend_dist.exists():

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if full_path.startswith(f"{api_prefix}/") or full_path == api_prefix:
            raise HTTPException(status_code=404, detail="Not Found")
        file_path = frontend_dist / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(frontend_dist / "index.html")
