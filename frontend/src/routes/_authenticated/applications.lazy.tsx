import { createLazyFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { ApplicationsScreen } from "@/features/applications";

export const Route = createLazyFileRoute("/_authenticated/applications")({
  component: ApplicationsRoute,
});

function ApplicationsRoute() {
  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <div className="glass grid place-items-center p-16">
            <Loader2 className="h-6 w-6 animate-spin text-foreground/50" />
          </div>
        }
      >
        <ApplicationsScreen />
      </Suspense>
    </ErrorBoundary>
  );
}
