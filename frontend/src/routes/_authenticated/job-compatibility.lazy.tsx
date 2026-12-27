import {
  createLazyFileRoute,
  Link,
  Outlet,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ChatWorkspace } from "@/components/ChatWorkspace";
import { ConversationDeleteControl } from "@/components/ConversationDeleteControl";
import { api, errorMessage } from "@/lib/api";
import { createConversation } from "@/lib/chat";
import { useDeleteConversation } from "@/hooks/useDeleteConversation";
import { Briefcase, Plus } from "lucide-react";

export const Route = createLazyFileRoute("/_authenticated/job-compatibility")({
  component: JobCompatibilityLayout,
});

type Conversation = { id: string; title: string };

function JobCompatibilityLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const params = useParams({ strict: false }) as { conversationId?: string };
  const activeId = params.conversationId;
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [listError, setListError] = useState("");
  const { deletingId, setDeletingId, confirmDelete } = useDeleteConversation({
    items: convs,
    setItems: setConvs,
    onBeforeDelete: (id) => {
      if (activeId === id) {
        const remaining = convs.filter((c) => c.id !== id);
        if (remaining[0]) {
          navigate({
            to: "/job-compatibility/$conversationId",
            params: { conversationId: remaining[0].id },
            replace: true,
          });
        } else {
          navigate({ to: "/job-compatibility", replace: true });
        }
      }
    },
    onError: (_, message) => setListError(message),
  });

  const load = useCallback(async () => {
    setListError("");
    try {
      const data = await api<Conversation[]>(
        "/chat/job_compatibility/conversations",
      );
      setConvs(data ?? []);
    } catch (e) {
      setListError(
        errorMessage(e, "Couldn't load conversations, please refresh"),
      );
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, pathname]);

  useEffect(() => {
    if (activeId) return;
    if (pathname !== "/job-compatibility") return;
    (async () => {
      setListError("");
      try {
        const data = await api<Conversation[]>(
          "/chat/job_compatibility/conversations",
        );
        const id =
          data?.[0]?.id ?? (await createConversation("job_compatibility"));
        if (id)
          navigate({
            to: "/job-compatibility/$conversationId",
            params: { conversationId: id },
            replace: true,
          });
      } catch (e) {
        setListError(
          errorMessage(e, "Couldn't load conversations, please refresh"),
        );
      }
    })();
  }, [activeId, pathname, navigate]);

  async function handleNew() {
    const id = await createConversation("job_compatibility");
    if (id) {
      await load();
      navigate({
        to: "/job-compatibility/$conversationId",
        params: { conversationId: id },
      });
    }
  }

  return (
    <ChatWorkspace
      toggleLabel="History"
      aside={(closeDrawer) => (
        <>
          <button
            onClick={() => {
              closeDrawer();
              void handleNew();
            }}
            className="mb-3 inline-flex items-center justify-center gap-2 rounded-full bg-foreground px-4 py-2 text-xs uppercase tracking-wider text-background transition hover:scale-[1.01]"
          >
            <Plus className="h-3.5 w-3.5" /> New chat
          </button>
          <p className="px-2 pb-2 text-[10px] uppercase tracking-[0.2em] text-foreground/50">
            History
          </p>
          {listError && (
            <p className="mb-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {listError}
            </p>
          )}
          <div className="flex-1 space-y-1 overflow-y-auto pr-1">
            {convs.length === 0 && (
              <p className="px-2 py-4 text-xs italic text-foreground/50">
                No conversations yet.
              </p>
            )}
            {convs.map((c) => {
              const active = c.id === activeId;
              return (
                <div
                  key={c.id}
                  className={`group flex items-center gap-1 rounded-2xl px-2 py-1.5 transition ${active ? "bg-sidebar-accent" : "hover:bg-white/50"}`}
                >
                  <Link
                    to="/job-compatibility/$conversationId"
                    params={{ conversationId: c.id }}
                    onClick={closeDrawer}
                    className="flex flex-1 items-center gap-2 truncate text-xs"
                    title={c.title}
                  >
                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-foreground/60" />
                    <span className="truncate">{c.title}</span>
                  </Link>
                  <ConversationDeleteControl
                    isDeleting={deletingId === c.id}
                    onDelete={() => setDeletingId(c.id)}
                    onCancel={() => setDeletingId(null)}
                    onConfirm={() => void confirmDelete(c.id)}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    >
      <Outlet />
    </ChatWorkspace>
  );
}
