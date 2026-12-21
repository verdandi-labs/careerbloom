import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errorMessage } from "@/lib/api";
import { deleteApplication, updateApplication } from "../api";
import {
  APPLICATIONS_QUERY_KEY,
  APPLICATION_HIGHLIGHT_MS,
  APPLICATION_NOTICE_MS,
  APPLICATION_STATUS_META,
  APPLICATION_TABS,
  APPLICATION_TAB_LABELS,
} from "../constants";
import { AddApplicationDialog } from "../components/AddApplicationDialog";
import { ApplicationRow } from "../components/ApplicationRow";
import { useApplications } from "../hooks/useApplications";
import type {
  Application,
  ApplicationStatus,
  ApplicationTab,
  ApplicationUpdateInput,
} from "../types";
import { sortApplications, updateApplicationInCache } from "../utils";

const EMPTY_APPLICATIONS: Application[] = [];

export function ApplicationsScreen() {
  const qc = useQueryClient();
  const { data, isPending, isError, error, refetch } = useApplications();
  const applications = data ?? EMPTY_APPLICATIONS;

  const [activeTab, setActiveTab] = useState<ApplicationTab>("all");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const highlightTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  function clearHighlightTimer() {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
  }

  function clearNoticeTimer() {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }

  function clearFeedback() {
    clearHighlightTimer();
    clearNoticeTimer();
    setHighlightedId(null);
    setNotice("");
  }

  function showHighlight(applicationId: string) {
    clearFeedback();
    setHighlightedId(applicationId);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId((current) =>
        current === applicationId ? null : current,
      );
      highlightTimerRef.current = null;
    }, APPLICATION_HIGHLIGHT_MS);
  }

  function showNotice(message: string) {
    clearFeedback();
    setNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice("");
      noticeTimerRef.current = null;
    }, APPLICATION_NOTICE_MS);
  }

  const statusMutation = useMutation({
    mutationFn: ({
      applicationId,
      status,
    }: {
      applicationId: string;
      status: ApplicationStatus;
    }) => updateApplication(applicationId, { status }),
    onMutate: async ({ applicationId, status }) => {
      await qc.cancelQueries({ queryKey: APPLICATIONS_QUERY_KEY });
      const previous = qc.getQueryData<Application[]>(APPLICATIONS_QUERY_KEY);
      qc.setQueryData<Application[]>(APPLICATIONS_QUERY_KEY, (current) =>
        updateApplicationInCache(current, applicationId, (application) => ({
          ...application,
          status,
          updated_at: new Date().toISOString(),
        })),
      );
      return { previous };
    },
    onError: (mutationError, _variables, context) => {
      if (context?.previous) {
        qc.setQueryData(APPLICATIONS_QUERY_KEY, context.previous);
      }
      clearFeedback();
      setActionError(
        errorMessage(mutationError, "Couldn't update status, please try again"),
      );
    },
    onSuccess: (updated) => {
      qc.setQueryData<Application[]>(APPLICATIONS_QUERY_KEY, (current) =>
        updateApplicationInCache(
          current,
          updated.application_id,
          () => updated,
        ),
      );
      void qc.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });
    },
  });

  const editMutation = useMutation({
    mutationFn: ({
      applicationId,
      updates,
    }: {
      applicationId: string;
      updates: ApplicationUpdateInput;
    }) => updateApplication(applicationId, updates),
    onSuccess: (updated) => {
      qc.setQueryData<Application[]>(APPLICATIONS_QUERY_KEY, (current) =>
        updateApplicationInCache(
          current,
          updated.application_id,
          () => updated,
        ),
      );
      void qc.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (applicationId: string) => deleteApplication(applicationId),
    onSuccess: (_result, applicationId) => {
      qc.setQueryData<Application[]>(APPLICATIONS_QUERY_KEY, (current) =>
        current?.filter(
          (application) => application.application_id !== applicationId,
        ),
      );
      void qc.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });
    },
  });

  const visibleApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sortApplications(applications).filter((application) => {
      const matchesTab =
        activeTab === "all" || application.status === activeTab;
      const matchesSearch =
        !query ||
        application.job_title.toLowerCase().includes(query) ||
        application.company_name.toLowerCase().includes(query);
      return matchesTab && matchesSearch;
    });
  }, [applications, activeTab, search]);

  const pendingStatusId = statusMutation.isPending
    ? statusMutation.variables?.applicationId
    : undefined;

  function handleStatusChange(
    application: Application,
    status: ApplicationStatus,
  ) {
    if (application.status === status) return;
    setActionError("");
    const staysVisible = activeTab === "all" || activeTab === status;
    if (staysVisible) {
      showHighlight(application.application_id);
    } else {
      showNotice(`Moved to ${APPLICATION_STATUS_META[status].label}`);
    }
    statusMutation.mutate({
      applicationId: application.application_id,
      status,
    });
  }

  async function handleSaveEdit(
    applicationId: string,
    updates: ApplicationUpdateInput,
  ): Promise<boolean> {
    setActionError("");
    try {
      await editMutation.mutateAsync({ applicationId, updates });
      return true;
    } catch (mutationError) {
      setActionError(
        errorMessage(mutationError, "Couldn't save changes, please try again"),
      );
      return false;
    }
  }

  async function handleDelete(applicationId: string): Promise<boolean> {
    setActionError("");
    try {
      await deleteMutation.mutateAsync(applicationId);
      return true;
    } catch (mutationError) {
      setActionError(
        errorMessage(
          mutationError,
          "Couldn't delete application, please try again",
        ),
      );
      return false;
    }
  }

  function renderListContent() {
    if (isPending) {
      return (
        <div className="grid place-items-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-foreground/50" />
          <span className="sr-only">Loading applications</span>
        </div>
      );
    }

    if (isError) {
      return (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-sm text-foreground/65">
            {errorMessage(
              error,
              "Couldn't load applications, please try again",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex min-h-9 items-center justify-center rounded-full bg-foreground px-4 text-xs text-background transition hover:opacity-90"
          >
            Retry
          </button>
        </div>
      );
    }

    if (applications.length === 0) {
      return (
        <div className="glass-soft p-8 text-center">
          <p className="font-display text-xl">No applications yet</p>
          <p className="mt-2 text-sm text-foreground/60">
            Save a role from Cover Letters or Job Compatibility to start
            tracking it here
          </p>
        </div>
      );
    }

    if (visibleApplications.length === 0) {
      return (
        <div className="glass-soft p-8 text-center">
          <p className="font-display text-xl">Nothing here yet</p>
          <p className="mt-2 text-sm text-foreground/60">
            Try another status or clear your search
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3">
        {visibleApplications.map((application) => (
          <ApplicationRow
            key={application.application_id}
            application={application}
            highlighted={highlightedId === application.application_id}
            statusUpdating={pendingStatusId === application.application_id}
            onStatusChange={handleStatusChange}
            onSave={handleSaveEdit}
            onDelete={handleDelete}
          />
        ))}
      </div>
    );
  }

  return (
    <AppShell>
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-[20px] bg-secondary/70 px-7 py-7 shadow-[0_16px_40px_-18px_rgba(248,175,166,0.8)] backdrop-blur-md">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-foreground/70">
            Your search
          </p>
          <h1 className="mt-2 font-display text-4xl">Applications</h1>
          <p className="mt-2 max-w-md text-sm text-foreground/75">
            Keep track of every role you go after
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-xs uppercase tracking-wider text-background transition hover:scale-[1.01]"
        >
          <Plus className="h-4 w-4" />
          Add application
        </button>
      </header>

      {actionError && (
        <p
          role="alert"
          className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          {actionError}
        </p>
      )}

      <section className="glass p-4 sm:p-6">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as ApplicationTab)}
          className="flex flex-col"
        >
          <div className="flex flex-col gap-4 border-b border-white/40 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList
                aria-label="Application status"
                className="inline-flex h-auto min-w-max items-center justify-start gap-1 rounded-full bg-transparent p-0 text-foreground"
              >
                {APPLICATION_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab}
                    value={tab}
                    className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-foreground/65 transition hover:text-foreground data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-none"
                  >
                    {APPLICATION_TAB_LABELS[tab]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <label className="relative block w-full lg:w-72">
              <span className="sr-only">Search applications</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/45" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search roles or companies"
                className="h-10 w-full rounded-full border border-white/60 bg-white/60 pl-9 pr-4 text-sm text-foreground outline-none placeholder:text-foreground/45 focus:ring-2 focus:ring-secondary"
              />
            </label>
          </div>

          {notice && (
            <p
              role="status"
              className="mt-3 w-fit rounded-full bg-white/55 px-3 py-1.5 text-xs text-foreground/70"
            >
              {notice}
            </p>
          )}

          <TabsContent
            value={activeTab}
            className="mt-4 focus-visible:outline-none"
          >
            {renderListContent()}
          </TabsContent>
        </Tabs>
      </section>

      {addOpen && (
        <AddApplicationDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          onCreated={() => setActionError("")}
        />
      )}
    </AppShell>
  );
}
