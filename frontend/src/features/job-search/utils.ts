import type { MessagePayload } from "@/hooks/useChat";
import type { JobSearchMessage, JobSearchSuggestion } from "./types";

export function toJobSearchMessage(payload: MessagePayload): JobSearchMessage {
  return {
    id: payload.id,
    role: payload.role as "user" | "assistant",
    content: payload.content,
    suggestion: (payload.suggestion as JobSearchSuggestion | null) ?? null,
  };
}
