import { VISIBILITY_STORAGE_KEY } from "@/lib/cv-visibility";

const CV_PREVIEW_STORAGE_KEYS = [
  "cv-preview-structured-edits",
  "cv-preview-local-edits",
  "cv-preview-section-order",
  VISIBILITY_STORAGE_KEY,
];

export function clearCvPreviewStorage() {
  for (const key of CV_PREVIEW_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}
