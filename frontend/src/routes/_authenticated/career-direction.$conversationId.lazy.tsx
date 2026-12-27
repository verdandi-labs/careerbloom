import { createLazyFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChatPanel } from "@/components/ChatPanel";
import { ConversationSurface } from "@/components/ChatWorkspace";
import { api, errorMessage } from "@/lib/api";
import { type MessagePayload } from "@/hooks/useChat";
import { Compass, Loader2 } from "lucide-react";

export const Route = createLazyFileRoute(
  "/_authenticated/career-direction/$conversationId",
)({
  component: ConversationPage,
});

type Msg = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  suggestion: { type: "career_direction"; summary: string } | null;
  isError?: boolean;
};

function mapMessage(p: MessagePayload): Msg {
  return {
    id: p.id,
    role: p.role as "user" | "assistant",
    content: p.content,
    suggestion:
      (p.suggestion as { type: "career_direction"; summary: string } | null) ??
      null,
  };
}

function ConversationPage() {
  const { conversationId } = Route.useParams();
  const qc = useQueryClient();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState("");
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    if (!saveMsg) return;
    const timeout = setTimeout(() => setSaveMsg(""), 4000);
    return () => clearTimeout(timeout);
  }, [saveMsg]);

  async function saveAsCareerDirection(content: string) {
    if (!conversationId || savingId !== null) return;
    const trimmed = content.trim();
    setSavingId(content);
    setSaveErr("");
    setSaveMsg("");
    try {
      if (trimmed.length < 20) {
        setSaveErr("Career direction must be at least 20 characters.");
        return;
      }
      await api("/career-direction", {
        method: "POST",
        json: { summary: trimmed.slice(0, 500) },
      });
      setSaveMsg("Saved as your career direction");
      void qc
        .invalidateQueries({ queryKey: ["career-direction"] })
        .catch(() => {});
    } catch (e) {
      setSaveErr(
        errorMessage(e, "Couldn't save career direction, please try again"),
      );
    } finally {
      setSavingId(null);
    }
  }

  return (
    <ConversationSurface>
      <header className="flex items-center justify-between gap-3 border-b border-white/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl">My Career Direction</h1>
            <p className="text-xs text-foreground/60">
              Tell Bloom what's the next step in your career so it can tailor
              its advice
            </p>
          </div>
        </div>
      </header>
      {saveErr && (
        <p
          role="alert"
          className="mt-3 rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          {saveErr}
        </p>
      )}
      {saveMsg && (
        <p
          role="status"
          className="mt-3 rounded-2xl bg-green/10 px-4 py-2.5 text-sm text-green"
        >
          {saveMsg}
        </p>
      )}
      <ChatPanel
        conversationId={conversationId}
        feature="career_direction"
        greeting="Hi, I'm Bloom your career companion. Tell me a little about where you are and where you'd like to go."
        placeholder="Tell me about your career goals..."
        mapMessage={mapMessage}
        className="flex-1"
        renderMessageExtra={(msg) => {
          const s = (msg as Msg).suggestion;
          if (!s || s.type !== "career_direction") return null;
          return (
            <button
              onClick={() => void saveAsCareerDirection(s.summary)}
              disabled={savingId !== null}
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs text-background hover:opacity-80 transition disabled:opacity-50"
            >
              {savingId === s.summary ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Compass className="h-3 w-3" />
              )}
              Save as career direction
            </button>
          );
        }}
      />
    </ConversationSurface>
  );
}
