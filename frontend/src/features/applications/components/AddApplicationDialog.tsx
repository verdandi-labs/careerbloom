import { useId, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  APPLICATION_FIELD_MAX_LENGTH,
  APPLICATION_NOTES_MAX_LENGTH,
  validateApplicationCompany,
  validateApplicationNotes,
  validateApplicationRole,
} from "@/lib/application-fields";
import { errorMessage } from "@/lib/api";
import { createApplication } from "../api";
import {
  APPLICATIONS_QUERY_KEY,
  APPLICATION_NOTES_PLACEHOLDER,
  APPLICATION_STATUSES,
  APPLICATION_STATUS_META,
  DEFAULT_APPLICATION_STATUS,
} from "../constants";
import type { ApplicationStatus } from "../types";

type FieldErrors = {
  jobTitle: string;
  companyName: string;
  notes: string;
};

function emptyFieldErrors(): FieldErrors {
  return { jobTitle: "", companyName: "", notes: "" };
}

export function AddApplicationDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const qc = useQueryClient();
  const fieldId = useId();
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [status, setStatus] = useState<ApplicationStatus>(
    DEFAULT_APPLICATION_STATUS,
  );
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>(emptyFieldErrors);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const nextErrors = {
      jobTitle: validateApplicationRole(jobTitle),
      companyName: validateApplicationCompany(companyName),
      notes: validateApplicationNotes(notes),
    };
    setErrors(nextErrors);
    if (nextErrors.jobTitle || nextErrors.companyName || nextErrors.notes) {
      return;
    }

    setSaving(true);
    let succeeded = false;
    try {
      const result = await createApplication({
        job_title: jobTitle.trim(),
        company_name: companyName.trim(),
        status,
        notes: notes.trim() || null,
      });
      if (!result.created) {
        setFormError("Already in your applications");
        return;
      }
      void qc.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });
      succeeded = true;
      onCreated();
      onOpenChange(false);
    } catch (error) {
      setFormError(
        errorMessage(error, "Couldn't add application, please try again"),
      );
    } finally {
      if (!succeeded) setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving || nextOpen) onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        overlayClassName="bg-foreground/25 backdrop-blur-sm"
        className="max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-[24px] border-white/60 bg-white/85 p-6 text-foreground shadow-xl backdrop-blur-xl sm:rounded-[24px]"
      >
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">
            Add application
          </DialogTitle>
          <DialogDescription className="text-sm text-foreground/60">
            Keep a simple record of roles you go after
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-2 flex flex-col gap-4"
        >
          {formError && (
            <p
              role="alert"
              className="rounded-2xl bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {formError}
            </p>
          )}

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
                value={jobTitle}
                onChange={(event) => {
                  setJobTitle(event.target.value);
                  if (errors.jobTitle) {
                    setErrors((current) => ({ ...current, jobTitle: "" }));
                  }
                }}
                disabled={saving}
                maxLength={APPLICATION_FIELD_MAX_LENGTH}
                placeholder="Product Designer"
                aria-invalid={Boolean(errors.jobTitle)}
                className={`w-full rounded-xl border bg-white/80 px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground/40 focus:ring-2 focus:ring-secondary disabled:opacity-60 ${errors.jobTitle ? "border-destructive" : "border-white/70"}`}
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
                value={companyName}
                onChange={(event) => {
                  setCompanyName(event.target.value);
                  if (errors.companyName) {
                    setErrors((current) => ({ ...current, companyName: "" }));
                  }
                }}
                disabled={saving}
                maxLength={APPLICATION_FIELD_MAX_LENGTH}
                placeholder="Figma"
                aria-invalid={Boolean(errors.companyName)}
                className={`w-full rounded-xl border bg-white/80 px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground/40 focus:ring-2 focus:ring-secondary disabled:opacity-60 ${errors.companyName ? "border-destructive" : "border-white/70"}`}
              />
              {errors.companyName && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.companyName}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor={`${fieldId}-status`}
              className="mb-1 block text-xs text-foreground/60"
            >
              Status
            </label>
            <select
              id={`${fieldId}-status`}
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ApplicationStatus)
              }
              disabled={saving}
              className="h-10 w-full rounded-xl border border-white/70 bg-white/80 px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60"
            >
              {APPLICATION_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {APPLICATION_STATUS_META[option].label}
                </option>
              ))}
            </select>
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
                className={`text-[11px] ${notes.length > APPLICATION_NOTES_MAX_LENGTH ? "text-destructive" : "text-foreground/45"}`}
              >
                {notes.length}/{APPLICATION_NOTES_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id={`${fieldId}-notes`}
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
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

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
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
              {saving ? "Adding" : "Add application"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
