import { Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { APPLICATION_STATUSES, APPLICATION_STATUS_META } from "../constants";
import type { ApplicationStatus } from "../types";

export function ApplicationStatusPill({
  value,
  jobTitle,
  companyName,
  disabled = false,
  onChange,
}: {
  value: ApplicationStatus;
  jobTitle: string;
  companyName: string;
  disabled?: boolean;
  onChange: (status: ApplicationStatus) => void;
}) {
  const current = APPLICATION_STATUS_META[value];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          title="Change status"
          aria-label={`Status ${current.label}, change status for ${jobTitle} at ${companyName}`}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/30 disabled:cursor-wait disabled:opacity-70 ${current.pillClassName}`}
        >
          {current.label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="min-w-44 rounded-2xl border border-white/60 bg-white/90 p-1.5 text-foreground shadow-xl backdrop-blur-xl"
      >
        {APPLICATION_STATUSES.map((status) => {
          const option = APPLICATION_STATUS_META[status];
          const isCurrent = status === value;
          return (
            <DropdownMenuItem
              key={status}
              onSelect={() => {
                if (!isCurrent) onChange(status);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-foreground outline-none focus:bg-accent focus:text-accent-foreground"
            >
              <span className={`h-2 w-2 rounded-full ${option.dotClassName}`} />
              <span>{option.label}</span>
              {isCurrent && <Check className="ml-auto h-3.5 w-3.5" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
