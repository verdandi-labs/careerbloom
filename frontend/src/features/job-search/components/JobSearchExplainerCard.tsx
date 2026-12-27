import { Loader2, Search, X } from "lucide-react";
import { JOB_SEARCH_EXPLAINER } from "../constants";

type Props = {
  dismissing: boolean;
  error: string;
  onDismiss: () => void;
};

export function JobSearchExplainerCard({
  dismissing,
  error,
  onDismiss,
}: Props) {
  return (
    <div className="rounded-3xl border border-white/60 bg-white/70 p-4 text-xs leading-relaxed text-foreground/75 backdrop-blur shadow-[0_8px_24px_-12px_rgba(248,175,166,0.6)]">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
          <Search className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p>{JOB_SEARCH_EXPLAINER}</p>
          {error && <p className="mt-2 text-destructive">{error}</p>}
          <button
            type="button"
            onClick={onDismiss}
            disabled={dismissing}
            className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full bg-foreground px-4 text-xs text-background disabled:opacity-50"
          >
            {dismissing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <X className="h-3.5 w-3.5" />
            )}
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
