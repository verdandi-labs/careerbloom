import { createLazyFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useSession, useSignOut } from "@/features/auth";
import { api, errorMessage } from "@/lib/api";
import { LogOut, Trash2 } from "lucide-react";

const DELETE_CONFIRMATION = "Delete my account";

export const Route = createLazyFileRoute("/_authenticated/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate();
  const { data: user } = useSession();
  const signOutFn = useSignOut();
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const canDelete = deleteConfirmation.trim() === DELETE_CONFIRMATION;

  async function signOut() {
    await signOutFn();
    navigate({ to: "/" });
  }

  async function deleteAccount() {
    if (!canDelete || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api("/auth/account", { method: "DELETE" });
      await signOutFn();
      navigate({ to: "/" });
    } catch (e) {
      setDeleteError(
        errorMessage(e, "Couldn't delete your account, please try again"),
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <header className="bg-secondary/70 backdrop-blur-md rounded-[20px] px-7 py-7 shadow-[0_16px_40px_-18px_rgba(248,175,166,0.8)]">
        <p className="text-[11px] uppercase tracking-[0.22em] text-foreground/70">
          Make it yours
        </p>
        <h1 className="mt-2 font-display text-4xl">Settings</h1>
        <p className="mt-2 text-sm text-foreground/75">
          Your story matters. Tune the little things here.
        </p>
      </header>

      <section className="glass p-6 space-y-4">
        <h2 className="font-display text-2xl">Account</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Row label="Email" value={user?.email || "not provided"} />
        </div>
      </section>

      <section className="glass p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Sign out</h2>
          <p className="text-xs text-foreground/60">
            You can come back any time.
          </p>
        </div>
        <button
          onClick={signOut}
          className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </section>

      <section className="glass border border-red-200/60 p-6 space-y-3">
        <h2 className="font-display text-2xl text-red-700/80">
          Delete account
        </h2>
        <p className="text-xs text-foreground/60">
          This clears your CV, edits, and cover letters. There's no undo. go
          softly.
        </p>
        <div className="space-y-2">
          <label
            htmlFor="delete-account-confirmation"
            className="text-xs text-foreground/70"
          >
            Type{" "}
            <span className="font-medium text-foreground">
              {DELETE_CONFIRMATION}
            </span>{" "}
            to confirm
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="delete-account-confirmation"
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              autoComplete="off"
              className="min-w-56 flex-1 rounded-full border border-white/60 bg-white/70 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-red-200"
            />
            <button
              type="button"
              onClick={deleteAccount}
              disabled={!canDelete || deleting}
              className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete my account"}
            </button>
          </div>
          {deleteError && <p className="text-xs text-red-700">{deleteError}</p>}
        </div>
      </section>
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/60 px-4 py-3">
      <p className="text-[11px] uppercase tracking-wider text-foreground/55">
        {label}
      </p>
      <p className="mt-1 font-display text-lg break-all">{value}</p>
    </div>
  );
}
