import { useId, useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import {
  APPLICATION_FIELD_MAX_LENGTH,
  APPLICATION_NOTES_MAX_LENGTH,
  validateApplicationCompany,
  validateApplicationNotes,
  validateApplicationRole,
} from "@/lib/application-fields";
import { APPLICATION_NOTES_PLACEHOLDER } from "../constants";
import type {
  Application,
  ApplicationStatus,
  ApplicationUpdateInput,
} from "../types";
import { formatUpdatedDate } from "../utils";
import { ApplicationStatusPill } from "./ApplicationStatusPill";

type FieldErrors = {
  jobTitle: string;
  companyName: string;
  notes: string;
};

function emptyFieldErrors(): FieldErrors {
  return { jobTitle: "", companyName: "", notes: "" };
}

export function ApplicationRow({
  application,
  highlighted,
  statusUpdating,
  onStatusChange,
  onSave,
  onDelete,
}: {
  application: Application;
  highlighted: boolean;
  statusUpdating: boolean;
  onStatusChange: (application: Application, status: ApplicationStatus) => void;
  onSave: (
    applicationId: string,
    updates: ApplicationUpdateInput,
  ) => Promise<boolean>;
  onDelete: (applicationId: string) => Promise<boolean>;
}) {
  const fieldId = useId();
  const [editing, setEditing] = useState(false);
  const [draftJobTitle, setDraftJobTitle] = useState(application.job_title);
  const [draftCompanyName, setDraftCompanyName] = useState(
    application.company_name,
  );
  const [draftNotes, setDraftNotes] = useState(application.notes ?? "");
  const [errors, setErrors] = useState<FieldErrors>(emptyFieldErrors);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function startEditing() {
    setDraftJobTitle(application.job_title);
    setDraftCompanyName(application.company_name);
    setDraftNotes(application.notes ?? "");
    setErrors(emptyFieldErrors());
    setEditing(true);
  }

  function cancelEditing() {
    if (saving) return;
    setEditing(false);
    setErrors(emptyFieldErrors());
  }

  async function saveEdit() {
    const nextErrors = {
      jobTitle: validateApplicationRole(draftJobTitle),
      companyName: validateApplicationCompany(draftCompanyName),
      notes: validateApplicationNotes(draftNotes),
    };
    setErrors(nextErrors);
    if (nextErrors.jobTitle || nextErrors.companyName || nextErrors.notes) {
      return;
    }
    setSaving(true);
    const saved = await onSave(application.application_id, {
      job_title: draftJobTitle.trim(),
      company_name: draftCompanyName.trim(),
      notes: draftNotes.trim() || null,
    });
    setSaving(false);
    if (saved) setEditing(false);
  }

  async function confirmDelete() {
    setDeleting(true);
    const deleted = await onDelete(application.application_id);
    setDeleting(false);
    if (!deleted) setConfirmingDelete(false);
  }

  const cardClassName = highlighted
    ? "rounded-2xl border border-secondary/70 bg-white/75 p-4 ring-2 ring-secondary/60 transition-all duration-500 sm:p-5"
    : "rounded-2xl border border-white/50 bg-white/35 p-4 transition-all duration-500 sm:p-5";

  return (
    <article className={cardClassName}>
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void saveEdit();
          }}
          className="flex flex-col gap-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${fieldId}-role`}
                className="mb-1 block text-xs text-foreground/60"
              >
                Role
              </label>
              <input
                id={`${fieldId}-role`}
                value={draftJobTitle}
                onChange={(event) => {
                  setDraftJobTitle(event.target.value);
                  if (errors.jobTitle) {
                    setErrors((current) => ({ ...current, jobTitle: "" }));
                  }
                }}
                disabled={saving}
                maxLength={APPLICATION_FIELD_MAX_LENGTH}
                aria-invalid={Boolean(errors.jobTitle)}
                className={`w-full rounded-xl border bg-white/80 px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60 ${errors.jobTitle ? "border-destructive" : "border-white/70"}`}
              />
              {errors.jobTitle && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.jobTitle}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor={`${fieldId}-company`}
                className="mb-1 block text-xs text-foreground/60"
              >
                Company
              </label>
              <input
                id={`${fieldId}-company`}
                value={draftCompanyName}
                onChange={(event) => {
                  setDraftCompanyName(event.target.value);
                  if (errors.companyName) {
                    setErrors((current) => ({ ...current, companyName: "" }));
                  }
                }}
                disabled={saving}
                maxLength={APPLICATION_FIELD_MAX_LENGTH}
                aria-invalid={Boolean(errors.companyName)}
                className={`w-full rounded-xl border bg-white/80 px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60 ${errors.companyName ? "border-destructive" : "border-white/70"}`}
              />
              {errors.companyName && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.companyName}
                </p>
              )}
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor={`${fieldId}-notes`}
                className="block text-xs text-foreground/60"
              >
                Notes
              </label>
              <span
                className={`text-[11px] ${draftNotes.length > APPLICATION_NOTES_MAX_LENGTH ? "text-destructive" : "text-foreground/45"}`}
              >
                {draftNotes.length}/{APPLICATION_NOTES_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id={`${fieldId}-notes`}
              value={draftNotes}
              onChange={(event) => {
                setDraftNotes(event.target.value);
                if (errors.notes) {
                  setErrors((current) => ({ ...current, notes: "" }));
                }
              }}
              disabled={saving}
              rows={3}
              maxLength={APPLICATION_NOTES_MAX_LENGTH}
              placeholder={APPLICATION_NOTES_PLACEHOLDER}
              aria-invalid={Boolean(errors.notes)}
              className={`w-full resize-none rounded-xl border bg-white/80 px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground/40 focus:ring-2 focus:ring-secondary disabled:opacity-60 ${errors.notes ? "border-destructive" : "border-white/70"}`}
            />
            {errors.notes && (
              <p className="mt-1 text-xs text-destructive">{errors.notes}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={cancelEditing}
              disabled={saving}
              className="inline-flex min-h-9 items-center justify-center rounded-full bg-white/70 px-4 text-xs text-foreground transition hover:bg-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-foreground px-4 text-xs text-background transition hover:opacity-90 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <h3 className="min-w-0 break-words font-display text-xl leading-tight text-foreground">
                {application.job_title}
              </h3>
              <ApplicationStatusPill
                value={application.status}
                jobTitle={application.job_title}
                companyName={application.company_name}
                disabled={statusUpdating}
                onChange={(status) => onStatusChange(application, status)}
              />
            </div>
            <p className="mt-0.5 break-words text-sm text-foreground/60">
              {application.company_name}
            </p>
            {application.notes && (
              <p
                className="mt-2 truncate text-sm text-foreground/70"
                title={application.notes}
              >
                {application.notes}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
            <time
              dateTime={application.updated_at}
              className="whitespace-nowrap text-[11px] text-foreground/50"
            >
              Updated {formatUpdatedDate(application.updated_at)}
            </time>
            {confirmingDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-foreground/60">Delete?</span>
                <button
                  type="button"
                  onClick={() => void confirmDelete()}
                  disabled={deleting}
                  className="text-xs font-medium text-rose-500 transition hover:text-rose-700 disabled:opacity-50"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                  className="text-xs text-foreground/40 transition hover:text-foreground disabled:opacity-50"
                >
                  No
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startEditing}
                  title="Edit"
                  aria-label={`Edit ${application.job_title} at ${application.company_name}`}
                  className="grid h-8 w-8 place-items-center rounded-full bg-white/70 text-foreground/60 transition hover:bg-white hover:text-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  title="Delete"
                  aria-label={`Delete ${application.job_title} at ${application.company_name}`}
                  className="grid h-8 w-8 place-items-center rounded-full bg-white/70 text-foreground/60 transition hover:bg-white hover:text-foreground"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
