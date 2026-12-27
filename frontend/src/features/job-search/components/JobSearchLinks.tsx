import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import type { JobSearchSuggestion } from "../types";

export function JobSearchLinks({
  suggestion,
}: {
  suggestion: JobSearchSuggestion;
}) {
  if (suggestion.searches.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2">
        {suggestion.searches.map((search) => (
          <a
            key={`${search.title}-${search.place}`}
            href={search.url}
            target="_blank"
            rel="noopener noreferrer"
            title={`Search ${search.title} ${search.place} on LinkedIn (last 24 hours)`}
            className="group inline-flex items-center gap-3 rounded-2xl border border-white/60 bg-white/75 px-4 py-3 text-left text-foreground backdrop-blur transition hover:bg-white"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {search.title} {search.place}
              </span>
              <span className="block text-[10px] uppercase tracking-[0.14em] text-foreground/50">
                Search on LinkedIn (last 24 hours)
              </span>
            </span>
            <ExternalLink className="h-4 w-4 shrink-0 text-foreground/60 transition group-hover:text-foreground" />
          </a>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-foreground/60">
        Found a promising offer? Paste it into{" "}
        <Link
          to="/job-compatibility"
          className="font-medium text-foreground underline decoration-foreground/30 underline-offset-2"
        >
          Job Compatibility
        </Link>{" "}
        to see how well it fits you
      </p>
    </div>
  );
}
