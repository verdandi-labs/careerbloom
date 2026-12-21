export const APPLICATION_FIELD_MAX_LENGTH = 60;
export const APPLICATION_NOTES_MAX_LENGTH = 300;

const ALLOWED_APPLICATION_FIELD = /^[A-Za-z\s&.,'()/-]+$/;

export function validateApplicationField(value: string, label: string): string {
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

export function validateApplicationRole(value: string): string {
  return validateApplicationField(value, "Role");
}

export function validateApplicationCompany(value: string): string {
  return validateApplicationField(value, "Company");
}

export function validateApplicationNotes(value: string): string {
  if (value.trim().length > APPLICATION_NOTES_MAX_LENGTH) {
    return `Notes must be at most ${APPLICATION_NOTES_MAX_LENGTH} characters`;
  }
  return "";
}

export function validateApplicationFields(
  jobTitle: string,
  companyName: string,
): string {
  return (
    validateApplicationRole(jobTitle) || validateApplicationCompany(companyName)
  );
}
