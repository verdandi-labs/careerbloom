import { createLazyFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { History, Loader2, X } from "lucide-react";

export const Route = createLazyFileRoute("/_authenticated/career-direction")({
  component: CareerDirectionLayout,
});

type CareerDirection = {
  career_direction_id: string;
  summary: string;
  created_at: string;
};

function CareerDirectionLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: current, isPending: currentPending } = useQuery({
    queryKey: ["career-direction", "current"],
    queryFn: () => api<CareerDirection>("/career-direction/current"),
    retry: false,
  });

  return (
    <AppShell>
      <div className="relative flex h-[calc(100vh-9rem)] min-h-0 supports-[height:100dvh]:h-[calc(100dvh-9rem)] gap-4 md:grid md:grid-cols-[280px_1fr]">
        {drawerOpen && (
          <button
            aria-label="Close career direction"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-20 bg-foreground/30 backdrop-blur-sm md:hidden"
          />
        )}
        <aside
          className={`glass fixed inset-y-2 left-2 z-30 flex w-[min(280px,calc(100vw-4rem))] flex-col p-4 transition-transform duration-200 md:static md:inset-auto md:z-auto md:w-auto md:translate-x-0 ${
            drawerOpen ? "translate-x-0" : "-translate-x-[110%]"
          }`}
        >
          <button
            onClick={() => setDrawerOpen(false)}
            className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-foreground/60 hover:bg-white/60 md:hidden"
            aria-label="Close career direction"
          >
            <X className="h-4 w-4" />
          </button>
          {currentPending && (
            <div className="grid place-items-center py-2">
              <Loader2 className="h-4 w-4 animate-spin text-foreground/50" />
            </div>
          )}
          {current && (
            <div className="rounded-2xl bg-white/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.2em] text-foreground/50">
                Current career direction
              </p>
              <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-foreground/80">
                {current.summary}
              </p>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <button
            onClick={() => setDrawerOpen(true)}
            className="mb-2 inline-flex w-fit items-center gap-2 rounded-full bg-white/70 px-4 py-1.5 text-xs text-foreground/80 backdrop-blur hover:bg-white md:hidden"
          >
            <History className="h-3.5 w-3.5" /> Career direction
          </button>
          <Outlet />
        </div>
      </div>
    </AppShell>
  );
}
