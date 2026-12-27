import { api } from "@/lib/api";
import type { MessagePayload } from "@/hooks/useChat";
import type { JobSearchStatus } from "../types";

export function getJobSearchStatus() {
  return api<JobSearchStatus>("/job-search/status");
}

export function markJobSearchExplainerSeen() {
  return api<{ explainer_seen: boolean }>("/job-search/explainer-seen", {
    method: "POST",
  });
}

export function confirmJobSearch(
  conversationId: string,
  selectedModel?: string | null,
) {
  return api<MessagePayload>("/job-search/confirm", {
    method: "POST",
    json: {
      conversation_id: conversationId,
      selected_model: selectedModel ?? null,
    },
  });
}
