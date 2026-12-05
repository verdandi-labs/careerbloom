import type { StructuredCVData } from "@/lib/cv-templates";

export type CvVisibility = {
  hiddenSections: string[];
  hiddenItems: Record<string, number[]>;
};

export const VISIBILITY_STORAGE_KEY = "cv-preview-visibility";

export const emptyVisibility = (): CvVisibility => ({
  hiddenSections: [],
  hiddenItems: {},
});

export const isSectionHidden = (visibility: CvVisibility, key: string) =>
  visibility.hiddenSections.includes(key);

export const isItemHidden = (
  visibility: CvVisibility,
  key: string,
  lineNum: number,
) => (visibility.hiddenItems[key] ?? []).includes(lineNum);

export function toggleSection(
  visibility: CvVisibility,
  key: string,
): CvVisibility {
  const hidden = isSectionHidden(visibility, key);
  return {
    ...visibility,
    hiddenSections: hidden
      ? visibility.hiddenSections.filter((k) => k !== key)
      : [...visibility.hiddenSections, key],
  };
}

export function toggleItem(
  visibility: CvVisibility,
  key: string,
  lineNum: number,
): CvVisibility {
  const current = visibility.hiddenItems[key] ?? [];
  const hidden = current.includes(lineNum);
  return {
    ...visibility,
    hiddenItems: {
      ...visibility.hiddenItems,
      [key]: hidden
        ? current.filter((n) => n !== lineNum)
        : [...current, lineNum],
    },
  };
}

export function applyVisibility(
  data: StructuredCVData,
  visibility: CvVisibility,
): StructuredCVData {
  const sectionHidden = (key: string) => isSectionHidden(visibility, key);
  const visibleItems = <T extends { line_num: number }>(
    key: string,
    items: T[],
  ) =>
    sectionHidden(key)
      ? []
      : items.filter((item) => !isItemHidden(visibility, key, item.line_num));

  return {
    full_name: sectionHidden("full_name") ? "" : data.full_name,
    headline: sectionHidden("headline") ? "" : data.headline,
    self_summary: sectionHidden("self_summary") ? "" : data.self_summary,
    contact_details: visibleItems("contact_details", data.contact_details),
    experience: visibleItems("experience", data.experience),
    skills: visibleItems("skills", data.skills),
    tech_stack: visibleItems("tech_stack", data.tech_stack),
    education: visibleItems("education", data.education),
    awards: visibleItems("awards", data.awards),
    publications: visibleItems("publications", data.publications),
    volunteering: visibleItems("volunteering", data.volunteering),
    projects: visibleItems("projects", data.projects),
    languages: visibleItems("languages", data.languages),
  };
}

export function loadVisibility(): CvVisibility {
  try {
    const raw = localStorage.getItem(VISIBILITY_STORAGE_KEY);
    if (!raw) return emptyVisibility();
    const parsed = JSON.parse(raw) as Partial<CvVisibility>;
    return {
      hiddenSections: Array.isArray(parsed.hiddenSections)
        ? parsed.hiddenSections
        : [],
      hiddenItems:
        parsed.hiddenItems && typeof parsed.hiddenItems === "object"
          ? parsed.hiddenItems
          : {},
    };
  } catch {
    return emptyVisibility();
  }
}

export function saveVisibility(visibility: CvVisibility) {
  localStorage.setItem(VISIBILITY_STORAGE_KEY, JSON.stringify(visibility));
}
