import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import type { JobSearchSuggestion } from "../types";
import { isAllowedSearchUrl } from "../utils";

export function SearchLinks({
  suggestion,
}: {
  suggestion: JobSearchSuggestion;
}) {
  const searches = suggestion.searches.filter((search) =>
    isAllowedSearchUrl(search.url),
  );
  if (searches.length === 0) return null;
  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {searches.map((search) => (
          <li key={`${search.title}-${search.place}-${search.url}`}>
            <a
              href={search.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-2 transition hover:decoration-foreground"
            >
              {search.title} · {search.place} (last 24 hours)
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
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
