import React, { type CSSProperties } from "react";
import type { StructuredCVData } from "@/lib/cv-templates";
import { orderedSections } from "@/lib/cv-templates";
import {
  emptyVisibility,
  isItemHidden,
  isSectionHidden,
} from "@/lib/cv-visibility";
import {
  Editable,
  DragSection,
  VisibilityToggle,
  type Props,
} from "../CvDocument";

import "./Classic.css";

export function Classic({
  data,
  editable,
  onChange,
  onEditItem,
  sectionOrder,
  onDragSection,
  activeDragIndex,
  setActiveDragIndex,
  pdfScale,
  visibility: visibilityProp,
  onToggleSection,
  onToggleItem,
}: Props) {
  const visibility = visibilityProp ?? emptyVisibility();
  const INK = "#111";
  const MUTED = "#666";
  const RULE = "#d0c8c4";
  const e = !!editable;
  const hasContactDetails = data.contact_details.some((item) =>
    /\S/.test(item.detail ?? ""),
  );
  const nameHidden = isSectionHidden(visibility, "full_name");
  const headlineHidden = isSectionHidden(visibility, "headline");
  const summaryHidden = isSectionHidden(visibility, "self_summary");
  const contactHidden = isSectionHidden(visibility, "contact_details");

  const allKeys = orderedSections(sectionOrder, [
    "experience",
    "education",
    "skills",
    "tech_stack",
    "languages",
    "awards",
    "publications",
    "volunteering",
    "projects",
  ]);

  function SectionHeading({
    children,
    sectionKey,
  }: {
    children: React.ReactNode;
    sectionKey: keyof StructuredCVData;
  }) {
    const hidden = isSectionHidden(visibility, sectionKey);
    return (
      <div className="group/head mb-4 flex items-center justify-between gap-2">
        <h2
          style={{ fontFamily: "Playfair Display, serif", color: INK }}
          className={`text-xs uppercase tracking-[0.18em] font-semibold ${hidden ? "opacity-40" : ""}`}
        >
          {children}
        </h2>
        {onToggleSection && (
          <VisibilityToggle
            hidden={hidden}
            onToggle={() => onToggleSection(sectionKey)}
            className={
              hidden ? "opacity-100" : "opacity-40 group-hover/head:opacity-100"
            }
          />
        )}
      </div>
    );
  }

  function ItemRow({
    sectionKey,
    lineNum,
    onEdit,
    children,
  }: {
    sectionKey: keyof StructuredCVData;
    lineNum: number;
    onEdit: () => void;
    children: React.ReactNode;
  }) {
    const hidden = isItemHidden(visibility, sectionKey, lineNum);
    return (
      <div
        onClick={onEdit}
        className={`group/item relative cursor-pointer rounded transition hover:bg-black/5 pr-9 ${hidden ? "opacity-40" : ""}`}
      >
        {children}
        {onToggleItem && (
          <VisibilityToggle
            hidden={hidden}
            onToggle={() => onToggleItem(sectionKey, lineNum)}
            className={`absolute right-0 top-0 ${
              hidden ? "opacity-100" : "opacity-40 group-hover/item:opacity-100"
            }`}
          />
        )}
      </div>
    );
  }

  function renderSection(key: keyof StructuredCVData) {
    if (key === "experience" && data.experience.length > 0) {
      const hidden = isSectionHidden(visibility, "experience");
      return (
        <div className="mb-5">
          <SectionHeading sectionKey="experience">Experience</SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-4">
              {data.experience.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="experience"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("experience", i, item)}
                >
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p
                      style={{
                        fontFamily: "Playfair Display, serif",
                        color: INK,
                      }}
                      className="text-sm font-semibold"
                    >
                      {item.title ?? item.company}
                    </p>
                    {(item.start_date || item.end_date) && (
                      <span
                        className="text-[10px] shrink-0"
                        style={{ color: MUTED }}
                      >
                        {item.start_date && item.end_date
                          ? `${item.start_date} – ${item.end_date}`
                          : (item.start_date ?? item.end_date)}
                      </span>
                    )}
                  </div>
                  {item.title && item.company && (
                    <p className="text-[10px] italic" style={{ color: MUTED }}>
                      {item.company}
                    </p>
                  )}
                  {item.city && (
                    <p
                      className="text-[10px] italic mb-1"
                      style={{ color: MUTED }}
                    >
                      {item.city}
                    </p>
                  )}
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "education" && data.education.length > 0) {
      const hidden = isSectionHidden(visibility, "education");
      return (
        <div className="mb-5">
          <SectionHeading sectionKey="education">Education</SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-4">
              {data.education.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="education"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("education", i, item)}
                >
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p
                      style={{
                        fontFamily: "Playfair Display, serif",
                        color: INK,
                      }}
                      className="text-sm font-semibold"
                    >
                      {item.edu_center}
                    </p>
                    {(item.start_date || item.end_date) && (
                      <span
                        className="text-[10px] shrink-0"
                        style={{ color: MUTED }}
                      >
                        {item.start_date && item.end_date
                          ? `${item.start_date} – ${item.end_date}`
                          : (item.start_date ?? item.end_date)}
                      </span>
                    )}
                  </div>
                  {item.city && (
                    <p className="text-[10px] italic" style={{ color: MUTED }}>
                      {item.city}
                    </p>
                  )}
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "skills" && data.skills.length > 0) {
      const hidden = isSectionHidden(visibility, "skills");
      const skills = data.skills.filter(
        (item) => !isItemHidden(visibility, "skills", item.line_num),
      );
      const skillComments = skills.flatMap((item) =>
        (item.comments ?? "").split("\n").filter(Boolean),
      );
      return (
        <div>
          <SectionHeading sectionKey="skills">Skills</SectionHeading>
          {!hidden && (
            <>
              <p
                className="text-[11px] leading-relaxed"
                style={{ color: MUTED }}
              >
                {skills
                  .map((item) => item.skill)
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {skillComments.length > 0 && (
                <ul className="list-none mt-1">
                  {skillComments.map((line, li) => (
                    <li
                      key={li}
                      className="text-[11px] leading-relaxed flex items-start gap-2"
                      style={{ color: MUTED }}
                    >
                      <span className="shrink-0">–</span>
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      );
    }
    if (key === "languages" && data.languages.length > 0) {
      const hidden = isSectionHidden(visibility, "languages");
      return (
        <div>
          <SectionHeading sectionKey="languages">Languages</SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-1.5">
              {data.languages.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="languages"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("languages", i, item)}
                >
                  <div className="flex justify-between">
                    <span className="text-xs" style={{ color: INK }}>
                      {item.language}
                    </span>
                    {item.level && (
                      <span className="text-xs" style={{ color: MUTED }}>
                        {item.level}
                      </span>
                    )}
                  </div>
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "tech_stack" && data.tech_stack.length > 0) {
      const hidden = isSectionHidden(visibility, "tech_stack");
      return (
        <div>
          <SectionHeading sectionKey="tech_stack">Tech Stack</SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-1.5">
              {data.tech_stack.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="tech_stack"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("tech_stack", i, item)}
                >
                  <span className="text-xs" style={{ color: INK }}>
                    {item.name}
                  </span>
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "awards" && data.awards.length > 0) {
      const hidden = isSectionHidden(visibility, "awards");
      return (
        <div className="mb-5">
          <SectionHeading sectionKey="awards">Awards</SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-4">
              {data.awards.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="awards"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("awards", i, item)}
                >
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p
                      style={{
                        fontFamily: "Playfair Display, serif",
                        color: INK,
                      }}
                      className="text-sm font-semibold"
                    >
                      {item.name}
                    </p>
                    {item.date && (
                      <span
                        className="text-[10px] shrink-0"
                        style={{ color: MUTED }}
                      >
                        {item.date}
                      </span>
                    )}
                  </div>
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "publications" && data.publications.length > 0) {
      const hidden = isSectionHidden(visibility, "publications");
      return (
        <div className="mb-5">
          <SectionHeading sectionKey="publications">
            Publications
          </SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-4">
              {data.publications.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="publications"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("publications", i, item)}
                >
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p
                      style={{
                        fontFamily: "Playfair Display, serif",
                        color: INK,
                      }}
                      className="text-sm font-semibold"
                    >
                      {item.name}
                    </p>
                    {item.date && (
                      <span
                        className="text-[10px] shrink-0"
                        style={{ color: MUTED }}
                      >
                        {item.date}
                      </span>
                    )}
                  </div>
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "volunteering" && data.volunteering.length > 0) {
      const hidden = isSectionHidden(visibility, "volunteering");
      return (
        <div className="mb-5">
          <SectionHeading sectionKey="volunteering">
            Volunteering
          </SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-4">
              {data.volunteering.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="volunteering"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("volunteering", i, item)}
                >
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p
                      style={{
                        fontFamily: "Playfair Display, serif",
                        color: INK,
                      }}
                      className="text-sm font-semibold"
                    >
                      {item.center}
                    </p>
                    {(item.start_date || item.end_date) && (
                      <span
                        className="text-[10px] shrink-0"
                        style={{ color: MUTED }}
                      >
                        {item.start_date && item.end_date
                          ? `${item.start_date} – ${item.end_date}`
                          : (item.start_date ?? item.end_date)}
                      </span>
                    )}
                  </div>
                  {item.city && (
                    <p className="text-[10px] italic" style={{ color: MUTED }}>
                      {item.city}
                    </p>
                  )}
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (key === "projects" && data.projects.length > 0) {
      const hidden = isSectionHidden(visibility, "projects");
      return (
        <div className="mb-5">
          <SectionHeading sectionKey="projects">Projects</SectionHeading>
          {!hidden && (
            <div className="flex flex-col gap-4">
              {data.projects.map((item, i) => (
                <ItemRow
                  key={item.line_num}
                  sectionKey="projects"
                  lineNum={item.line_num}
                  onEdit={() => onEditItem?.("projects", i, item)}
                >
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <p
                      style={{
                        fontFamily: "Playfair Display, serif",
                        color: INK,
                      }}
                      className="text-sm font-semibold"
                    >
                      {item.name}
                    </p>
                    {item.link && (
                      <span
                        className="text-[10px] shrink-0"
                        style={{ color: MUTED }}
                      >
                        {item.link}
                      </span>
                    )}
                  </div>
                  {item.organisation && (
                    <p className="text-[10px] italic" style={{ color: MUTED }}>
                      {item.organisation}
                    </p>
                  )}
                  {item.tech_stack && (
                    <p
                      className="text-[10px] italic mb-1"
                      style={{ color: MUTED }}
                    >
                      {item.tech_stack}
                    </p>
                  )}
                  {item.comments && (
                    <ul className="list-none mt-1">
                      {item.comments
                        .split("\n")
                        .filter(Boolean)
                        .map((line, li) => (
                          <li
                            key={li}
                            className="text-[11px] leading-relaxed flex items-start gap-2"
                            style={{ color: MUTED }}
                          >
                            <span className="shrink-0">–</span>
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </ItemRow>
              ))}
            </div>
          )}
        </div>
      );
    }
    return null;
  }

  const showSummary = /\S/.test(data.self_summary ?? "") || e;
  const renderedSections = allKeys.map((key) => ({
    key,
    content: renderSection(key),
  }));
  const lastRenderedKey = [...renderedSections]
    .reverse()
    .find((section) => section.content)?.key;
  const hasRenderedSections = lastRenderedKey !== undefined;

  return (
    <div
      className="cv-page classic px-12 pt-[30px] pb-10"
      style={
        {
          fontFamily: "DM Sans, sans-serif",
          backgroundColor: "#ffffff",
          "--cv-scale": pdfScale,
        } as CSSProperties
      }
    >
      <div className="group/header relative text-center mb-5">
        {onToggleSection && (
          <VisibilityToggle
            hidden={nameHidden}
            onToggle={() => onToggleSection("full_name")}
            className={`absolute right-0 top-0 z-10 ${
              nameHidden
                ? "opacity-100"
                : "opacity-40 group-hover/header:opacity-100"
            }`}
          />
        )}
        {(/\S/.test(data.full_name ?? "") || e) && (
          <h1
            style={{
              fontFamily: "Playfair Display, serif",
              color: INK,
            }}
            className={`text-5xl font-bold leading-tight mb-3 ${nameHidden ? "opacity-40" : ""}`}
          >
            <Editable
              value={data.full_name}
              field="full_name"
              editable={e}
              onChange={onChange}
              as="span"
              multiline={false}
            />
          </h1>
        )}
        <div
          className="flex items-center justify-center flex-wrap text-xs tracking-widest uppercase"
          style={{ color: MUTED }}
        >
          {(/\S/.test(data.headline ?? "") || e) && (
            <span
              className={`group/headline inline-flex items-center gap-1 ${headlineHidden ? "opacity-40" : ""}`}
            >
              <Editable
                value={data.headline}
                field="headline"
                editable={e}
                onChange={onChange}
                as="span"
                multiline={false}
                className="font-medium"
              />
              {onToggleSection && (
                <VisibilityToggle
                  hidden={headlineHidden}
                  onToggle={() => onToggleSection("headline")}
                  className={
                    headlineHidden
                      ? "opacity-100"
                      : "opacity-40 group-hover/headline:opacity-100"
                  }
                />
              )}
            </span>
          )}
          {data.headline && hasContactDetails && !contactHidden && (
            <span className="mx-2">·</span>
          )}
          {hasContactDetails ? (
            <>
              {!contactHidden &&
                data.contact_details.map((item, i) => {
                  const itemHidden = isItemHidden(
                    visibility,
                    "contact_details",
                    item.line_num,
                  );
                  return (
                    <span
                      key={item.line_num}
                      className={`group/contact inline-flex items-center gap-1 ${itemHidden ? "opacity-40" : ""}`}
                    >
                      <span
                        onClick={() => onEditItem?.("contact_details", i, item)}
                        className="cursor-pointer"
                      >
                        {item.detail || " "}
                      </span>
                      {onToggleItem && (
                        <VisibilityToggle
                          hidden={itemHidden}
                          onToggle={() =>
                            onToggleItem("contact_details", item.line_num)
                          }
                          className={
                            itemHidden
                              ? "opacity-100"
                              : "opacity-40 group-hover/contact:opacity-100"
                          }
                        />
                      )}
                      {i < data.contact_details.length - 1 && (
                        <span className="mx-2">·</span>
                      )}
                    </span>
                  );
                })}
              {onToggleSection && (
                <VisibilityToggle
                  hidden={contactHidden}
                  onToggle={() => onToggleSection("contact_details")}
                  className={
                    contactHidden
                      ? "opacity-100"
                      : "opacity-40 group-hover/header:opacity-100"
                  }
                />
              )}
            </>
          ) : (
            <span
              onClick={() =>
                onEditItem?.("contact_details", 0, {
                  detail: null,
                  line_num: 1,
                })
              }
              className="cursor-pointer rounded italic"
              style={{
                backgroundColor: "#fce8ed",
                color: MUTED,
                paddingLeft: "0.5rem",
                paddingRight: "0.5rem",
              }}
            >
              Add your contact details
            </span>
          )}
        </div>
      </div>
      {(showSummary || hasRenderedSections) && (
        <div
          className="h-px w-full my-[18px]"
          style={{ backgroundColor: RULE }}
        />
      )}
      {showSummary && (
        <div className="mb-5">
          <SectionHeading sectionKey="self_summary">
            Self Summary
          </SectionHeading>
          {!summaryHidden && (
            <Editable
              value={data.self_summary}
              field="self_summary"
              editable={e}
              onChange={onChange}
              className="text-xs leading-relaxed"
              style={{ color: MUTED }}
            />
          )}
        </div>
      )}
      {showSummary && hasRenderedSections && (
        <div
          className="h-px w-full my-[18px]"
          style={{ backgroundColor: RULE }}
        />
      )}

      {renderedSections.map(({ key, content }) => {
        const idx = sectionOrder.findIndex(
          (s) => s.type === "section" && s.key === key,
        );
        return (
          <DragSection
            key={key as string}
            index={idx}
            onDrop={onDragSection ?? (() => {})}
            isActive={activeDragIndex === idx}
          >
            {content}
            {content && key !== lastRenderedKey && (
              <div
                className="h-px w-full my-[18px]"
                style={{ backgroundColor: RULE }}
              />
            )}
          </DragSection>
        );
      })}
    </div>
  );
}
