import { api } from "@/lib/api";
import type { JobSearchStatus } from "../types";

export function getJobSearchStatus() {
  return api<JobSearchStatus>("/job-search/status");
}

export function markJobSearchExplainerSeen() {
  return api<{ explainer_seen: boolean }>("/job-search/explainer-seen", {
    method: "POST",
  });
}
