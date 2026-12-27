import { useState, type ReactNode } from "react";
import { History, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";

type ChatWorkspaceProps = {
  aside: (closeDrawer: () => void) => ReactNode;
  toggleLabel: string;
  closeLabel?: string;
  children: ReactNode;
};

export function ChatWorkspace({
  aside,
  toggleLabel,
  closeLabel = "Close conversation list",
  children,
}: ChatWorkspaceProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = () => setDrawerOpen(false);

  return (
    <AppShell fitViewport>
      <div className="relative flex min-h-0 flex-1 flex-col gap-3 short:flex-none md:grid md:grid-cols-[280px_1fr] md:grid-rows-1 md:gap-4">
        {drawerOpen && (
          <button
            type="button"
            aria-label={closeLabel}
            onClick={closeDrawer}
            className="fixed inset-0 z-20 bg-foreground/30 backdrop-blur-sm md:hidden"
          />
        )}
        <aside
          className={`glass fixed inset-y-2 left-2 z-30 flex min-h-0 w-[min(280px,calc(100vw-4rem))] flex-col p-4 transition-transform duration-200 md:static md:inset-auto md:z-auto md:w-auto md:translate-x-0 ${
            drawerOpen ? "translate-x-0" : "-translate-x-[110%]"
          }`}
        >
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={closeLabel}
            className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-foreground/60 hover:bg-white/60 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
          {aside(closeDrawer)}
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col short:flex-none">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="mb-2 inline-flex w-fit items-center gap-2 rounded-full bg-white/70 px-4 py-1.5 text-xs text-foreground/80 backdrop-blur hover:bg-white md:hidden"
          >
            <History className="h-3.5 w-3.5" /> {toggleLabel}
          </button>
          {children}
        </div>
      </div>
    </AppShell>
  );
}

export function ConversationSurface({ children }: { children: ReactNode }) {
  return (
    <section className="glass flex min-h-0 flex-1 flex-col overflow-hidden p-4 short:flex-none short:overflow-visible sm:p-6">
      {children}
    </section>
  );
}
