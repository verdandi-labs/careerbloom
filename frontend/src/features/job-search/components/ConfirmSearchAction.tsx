import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { confirmJobSearch } from "../api";
import type { JobSearchMessage } from "../types";
import { toJobSearchMessage } from "../utils";

type Props = {
  conversationId: string;
  messages: JobSearchMessage[];
  setMessages: React.Dispatch<React.SetStateAction<JobSearchMessage[]>>;
  isStreaming: boolean;
  input: string;
  selectedModel: string | null;
};

export function ConfirmSearchAction({
  conversationId,
  messages,
  setMessages,
  isStreaming,
  input,
  selectedModel,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const hasUserMessage = messages.some((m) => m.role === "user");

  async function handleConfirm() {
    setConfirming(true);
    setError("");
    try {
      const message = await confirmJobSearch(conversationId, selectedModel);
      setMessages((prev) => [...prev, toJobSearchMessage(message)]);
    } catch (e) {
      setError(
        errorMessage(e, "Couldn't prepare your searches, please try again"),
      );
    } finally {
      setConfirming(false);
    }
  }

  if (!hasUserMessage) return null;

  return (
    <div className="flex flex-col gap-1 pb-2">
      <button
        type="button"
        onClick={() => void handleConfirm()}
        disabled={
          confirming || isStreaming || Boolean(input.trim()) || !conversationId
        }
        title={
          input.trim()
            ? "Send your message first"
            : "Confirm the title and place and show searches"
        }
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-foreground px-4 text-xs uppercase tracking-wider text-background transition hover:scale-[1.01] disabled:opacity-40"
      >
        {confirming ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Search className="h-3.5 w-3.5" />
        )}
        Show LinkedIn searches
      </button>
      {error && (
        <p className="px-2 text-center text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
