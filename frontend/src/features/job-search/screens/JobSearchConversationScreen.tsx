import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { ChatPanel } from "@/components/ChatPanel";
import { errorMessage } from "@/lib/api";
import type { MessagePayload } from "@/hooks/useChat";
import { markJobSearchExplainerSeen } from "../api";
import { CAREER_DIRECTION_OFFER, JOB_SEARCH_GREETING } from "../constants";
import { ConfirmSearchAction } from "../components/ConfirmSearchAction";
import { JobSearchExplainerCard } from "../components/JobSearchExplainerCard";
import { JobSearchLinks } from "../components/JobSearchLinks";
import {
  jobSearchStatusKey,
  useJobSearchStatus,
} from "../hooks/useJobSearchStatus";
import type { JobSearchMessage, JobSearchStatus } from "../types";
import { toJobSearchMessage } from "../utils";

function mapMessage(payload: MessagePayload): JobSearchMessage {
  return toJobSearchMessage(payload);
}

export function JobSearchConversationScreen({
  conversationId,
}: {
  conversationId: string;
}) {
  const queryClient = useQueryClient();
  const { data: status } = useJobSearchStatus();
  const [offerDismissed, setOfferDismissed] = useState(false);
  const [explainerDismissing, setExplainerDismissing] = useState(false);
  const [explainerError, setExplainerError] = useState("");

  async function dismissExplainer() {
    setExplainerDismissing(true);
    setExplainerError("");
    try {
      await markJobSearchExplainerSeen();
      queryClient.setQueryData<JobSearchStatus>(
        jobSearchStatusKey,
        (previous) =>
          previous ? { ...previous, explainer_seen: true } : previous,
      );
    } catch (e) {
      setExplainerError(
        errorMessage(e, "Couldn't close the explainer, please try again"),
      );
    } finally {
      setExplainerDismissing(false);
    }
  }

  return (
    <section className="glass flex min-h-0 flex-col p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl">Job Search</h1>
            <p className="text-xs text-foreground/60">
              Turn your CV headline into LinkedIn searches
            </p>
          </div>
        </div>
      </header>

      {status && !status.explainer_seen && (
        <div className="pt-3">
          <JobSearchExplainerCard
            dismissing={explainerDismissing}
            error={explainerError}
            onDismiss={() => void dismissExplainer()}
          />
        </div>
      )}

      {status && !status.has_career_direction && !offerDismissed && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/60 px-4 py-3 text-xs text-foreground/75 backdrop-blur">
          <p className="max-w-xl leading-relaxed">{CAREER_DIRECTION_OFFER}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/career-direction"
              className="inline-flex min-h-9 items-center rounded-full bg-foreground px-3 text-background"
            >
              Set my career direction
            </Link>
            <button
              type="button"
              onClick={() => setOfferDismissed(true)}
              className="inline-flex min-h-9 items-center rounded-full bg-white/80 px-3 text-foreground/70 hover:bg-white"
            >
              Continue with my CV
            </button>
          </div>
        </div>
      )}

      <ChatPanel
        conversationId={conversationId}
        feature="job_search"
        greeting={JOB_SEARCH_GREETING}
        placeholder="Tell me the title and city you want to search for"
        mapMessage={mapMessage}
        className="flex-1"
        renderMessageExtra={(msg) => {
          if (msg.role !== "assistant" || msg.suggestion?.type !== "job_search")
            return null;
          return <JobSearchLinks suggestion={msg.suggestion} />;
        }}
        renderComposerAction={(ctx) => (
          <ConfirmSearchAction
            conversationId={conversationId}
            messages={ctx.messages}
            setMessages={ctx.setMessages}
            isStreaming={ctx.isStreaming}
            input={ctx.input}
            selectedModel={ctx.selectedModel}
          />
        )}
      />
    </section>
  );
}
