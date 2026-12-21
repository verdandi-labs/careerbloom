import type { Application } from "./types";

export function sortApplications(applications: Application[]): Application[] {
  return [...applications].sort((a, b) => {
    const updatedDiff =
      new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    if (updatedDiff !== 0) return updatedDiff;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function formatUpdatedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDifference = Math.round(
    (today.getTime() - target.getTime()) / 86_400_000,
  );

  if (dayDifference === 0) return "Today";
  if (dayDifference === 1) return "Yesterday";

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function updateApplicationInCache(
  applications: Application[] | undefined,
  applicationId: string,
  update: (application: Application) => Application,
): Application[] | undefined {
  if (!applications) return applications;
  return sortApplications(
    applications.map((application) =>
      application.application_id === applicationId
        ? update(application)
        : application,
    ),
  );
}
