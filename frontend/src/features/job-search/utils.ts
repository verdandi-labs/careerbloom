import type { MessagePayload } from "@/hooks/useChat";
import { LINKEDIN_SEARCH_URL_PREFIX } from "./constants";
import type { JobSearchMessage, JobSearchSuggestion } from "./types";

export function isAllowedSearchUrl(url: string): boolean {
  return url.startsWith(LINKEDIN_SEARCH_URL_PREFIX);
}

export function toJobSearchMessage(payload: MessagePayload): JobSearchMessage {
  return {
    id: payload.id,
    role: payload.role as "user" | "assistant",
    content: payload.content,
    suggestion: (payload.suggestion as JobSearchSuggestion | null) ?? null,
  };
}
