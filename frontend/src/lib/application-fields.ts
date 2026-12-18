export const APPLICATION_FIELD_MAX_LENGTH = 60;

const ALLOWED_APPLICATION_FIELD = /^[A-Za-z\s&.,'()/-]+$/;

function validateApplicationField(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  if (trimmed.length > APPLICATION_FIELD_MAX_LENGTH) {
    return `${label} must be at most ${APPLICATION_FIELD_MAX_LENGTH} characters`;
  }
  if (!ALLOWED_APPLICATION_FIELD.test(trimmed)) {
    return `${label} can only contain letters, spaces and common punctuation`;
  }
  return "";
}

export function validateApplicationFields(
  jobTitle: string,
  companyName: string,
): string {
  return (
    validateApplicationField(jobTitle, "Role") ||
    validateApplicationField(companyName, "Company")
  );
}
