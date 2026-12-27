import { createLazyFileRoute, Outlet } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChatWorkspace } from "@/components/ChatWorkspace";
import { api } from "@/lib/api";
import { Loader2 } from "lucide-react";

export const Route = createLazyFileRoute("/_authenticated/career-direction")({
  component: CareerDirectionLayout,
});

type CareerDirection = {
  career_direction_id: string;
  summary: string;
  created_at: string;
};

function CareerDirectionLayout() {
  const { data: current, isPending: currentPending } = useQuery({
    queryKey: ["career-direction", "current"],
    queryFn: () => api<CareerDirection>("/career-direction/current"),
    retry: false,
  });

  return (
    <ChatWorkspace
      toggleLabel="Career direction"
      closeLabel="Close career direction"
      aside={() => (
        <>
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
        </>
      )}
    >
      <Outlet />
    </ChatWorkspace>
  );
}
