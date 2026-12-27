import { createLazyFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Briefcase, Check, Loader2 } from "lucide-react";
import { APPLICATIONS_QUERY_KEY } from "@/features/applications/constants";
import { api } from "@/lib/api";
import {
  APPLICATION_FIELD_MAX_LENGTH,
  validateApplicationFields,
} from "@/lib/application-fields";
import { type MessagePayload } from "@/hooks/useChat";
import { ChatPanel } from "@/components/ChatPanel";
import { ConversationSurface } from "@/components/ChatWorkspace";

export const Route = createLazyFileRoute(
  "/_authenticated/job-compatibility/$conversationId",
)({
  component: ConversationPage,
});

type Msg = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  isError?: boolean;
};

function mapMessage(p: MessagePayload): Msg {
  return {
    id: p.id,
    role: p.role as "user" | "assistant",
    content: p.content,
  };
}

type ApplyState =
  "idle" | "saving" | "saved" | "duplicate" | "dismissed" | "error";

function ApplyCard() {
  const qc = useQueryClient();
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [state, setState] = useState<ApplyState>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function save() {
    const fieldErr = validateApplicationFields(jobTitle, companyName);
    if (fieldErr) {
      setErrorMsg(fieldErr);
      return;
    }
    setErrorMsg("");
    setState("saving");
    try {
      const res = await api<{ created: boolean }>("/applications", {
        method: "POST",
        json: {
          job_title: jobTitle.trim(),
          company_name: companyName.trim(),
        },
      });
      setState(res.created ? "saved" : "duplicate");
      void qc.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });
    } catch {
      setState("error");
      setErrorMsg("Couldn't save to your applications, please try again");
    }
  }

  if (state === "dismissed") return null;
  if (state === "saved") {
    return (
      <p className="rounded-3xl border border-white/60 bg-white/70 px-4 py-3 text-xs text-foreground/70 backdrop-blur">
        Saved to your applications
      </p>
    );
  }
  if (state === "duplicate") {
    return (
      <p className="rounded-3xl border border-white/60 bg-white/70 px-4 py-3 text-xs text-foreground/70 backdrop-blur">
        Already in your applications
      </p>
    );
  }

  return (
    <div className="space-y-3 rounded-3xl border border-white/60 bg-white/70 p-4 backdrop-blur shadow-[0_8px_24px_-12px_rgba(248,175,166,0.6)]">
      <p className="text-xs leading-relaxed text-foreground/70">
        Thinking of going for it? I can save this to your applications so you
        have a record of it.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
          disabled={state === "saving"}
          maxLength={APPLICATION_FIELD_MAX_LENGTH}
          placeholder="Role"
          aria-label="Role"
          className="w-full rounded-2xl bg-white/85 px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60 sm:w-44"
        />
        <input
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          disabled={state === "saving"}
          maxLength={APPLICATION_FIELD_MAX_LENGTH}
          placeholder="Company"
          aria-label="Company"
          className="w-full rounded-2xl bg-white/85 px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60 sm:w-44"
        />
      </div>
      {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => void save()}
          disabled={state === "saving"}
          className="inline-flex min-h-9 items-center gap-1 rounded-full bg-foreground px-3 text-xs text-background disabled:opacity-40"
        >
          {state === "saving" ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}{" "}
          Yes, save it
        </button>
        <button
          onClick={() => setState("dismissed")}
          className="inline-flex min-h-9 items-center rounded-full bg-white/85 px-3 text-xs text-foreground/70 transition hover:bg-white"
        >
          No thanks
        </button>
      </div>
    </div>
  );
}

function ConversationPage() {
  const { conversationId } = Route.useParams();

  return (
    <ConversationSurface>
      <header className="flex items-center justify-between gap-3 border-b border-white/40 pb-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl">Job Compatibility</h1>
            <p className="text-xs text-foreground/60">
              Let's see how well a role fits you
            </p>
          </div>
        </div>
      </header>
      <ChatPanel
        conversationId={conversationId}
        feature="job_compatibility"
        greeting="Hi I'm Bloom let's look at this role together and see if it's a good fit"
        placeholder="Tell me about the role you're considering..."
        mapMessage={mapMessage}
        className="flex-1"
        renderMessageExtra={(msg, _send, isLast) => {
          const m = msg as Msg;
          if (!isLast || m.role !== "assistant" || !m.id || m.isError) {
            return null;
          }
          return <ApplyCard key={m.id} />;
        }}
      />
    </ConversationSurface>
  );
}
