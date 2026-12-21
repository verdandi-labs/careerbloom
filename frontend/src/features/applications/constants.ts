import type { ApplicationStatus, ApplicationTab } from "./types";

export const APPLICATIONS_QUERY_KEY = ["applications"] as const;

export const APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  "applied",
  "contacted",
  "interview",
  "closed",
];

export const APPLICATION_TABS: readonly ApplicationTab[] = [
  "all",
  ...APPLICATION_STATUSES,
];

export const APPLICATION_TAB_LABELS: Record<ApplicationTab, string> = {
  all: "All",
  applied: "Applied",
  contacted: "Contacted",
  interview: "Interview",
  closed: "Closed",
};

export const DEFAULT_APPLICATION_STATUS: ApplicationStatus = "applied";

export const APPLICATION_STATUS_META: Record<
  ApplicationStatus,
  { label: string; pillClassName: string; dotClassName: string }
> = {
  applied: {
    label: "Applied",
    pillClassName:
      "border border-secondary/60 bg-accent text-accent-foreground",
    dotClassName: "bg-secondary",
  },
  contacted: {
    label: "Contacted",
    pillClassName: "border border-green/40 bg-green text-white",
    dotClassName: "bg-green",
  },
  interview: {
    label: "Interview",
    pillClassName: "border border-[#386641]/50 bg-[#386641] text-white",
    dotClassName: "bg-[#386641]",
  },
  closed: {
    label: "Closed",
    pillClassName: "border border-neutral-300 bg-neutral-200 text-neutral-700",
    dotClassName: "bg-neutral-400",
  },
};

export const APPLICATION_NOTES_PLACEHOLDER =
  "Add a note, for example Interview 2 or Offer received";

export const APPLICATION_HIGHLIGHT_MS = 1800;
export const APPLICATION_NOTICE_MS = 4000;
