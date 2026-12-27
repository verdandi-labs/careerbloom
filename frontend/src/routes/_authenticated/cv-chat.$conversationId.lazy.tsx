import { createLazyFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useChat, type MessagePayload } from "@/hooks/useChat";
import { ChatPanel } from "@/components/ChatPanel";
import { ConversationSurface } from "@/components/ChatWorkspace";
import {
  CvSuggestionCard,
  type CvSuggestion,
  type CvRowSuggestion,
} from "@/components/CvSuggestionCard";

export const Route = createLazyFileRoute(
  "/_authenticated/cv-chat/$conversationId",
)({
  component: ConversationPage,
});

type Suggestion = CvSuggestion | CvRowSuggestion;

type Msg = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  suggestion: Suggestion | null;
  isError?: boolean;
};

function mapMessage(p: MessagePayload): Msg {
  return {
    id: p.id,
    role: p.role as "user" | "assistant",
    content: p.content,
    suggestion: (p.suggestion as Suggestion) ?? null,
  };
}

function ConversationPage() {
  const { conversationId } = Route.useParams();

  const { data: cv } = useQuery({
    queryKey: ["cv"],
    queryFn: () => api<Record<string, unknown>>("/cv"),
  });
  const cvLoaded = cv ? Object.values(cv).some(Boolean) : false;

  return (
    <ConversationSurface>
      <header className="flex items-center justify-between gap-3 border-b border-white/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
            <img
              src="/logo.png"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 object-contain"
            />
          </div>
          <div>
            <h1 className="font-display text-2xl">CV Review</h1>
            <p className="text-xs text-foreground/60">
              {cvLoaded
                ? "I've read your CV, let's enhance it together"
                : "Upload your CV anytime I'll learn it."}
            </p>
          </div>
        </div>
      </header>
      <ChatPanel
        conversationId={conversationId}
        feature="cv_chat"
        greeting="Hi, I'm Bloom your career companion. Tell me a little about where you are and where you'd like to go."
        placeholder="Tell me about yourself..."
        mapMessage={mapMessage}
        className="flex-1"
        renderMessageExtra={(msg, send) => {
          const s = (msg as Msg).suggestion;
          if (!s) return null;
          return (
            <CvSuggestionCard
              suggestion={s}
              onDislike={() =>
                send(
                  "I don't like this suggestion, ask me questions to understand what I'm looking for",
                )
              }
            />
          );
        }}
      />
    </ConversationSurface>
  );
}
