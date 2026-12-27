import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  MessageCircleHeart,
  FileText,
  Mail,
  Settings,
  Upload,
  LogOut,
  Compass,
  Briefcase,
  Search,
} from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useSignOut } from "@/features/auth";
import { isSupportedCvFile, useCvUploadStore } from "@/features/cv";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/cv-chat", label: "CV Chat", icon: MessageCircleHeart },
  { to: "/cv", label: "My CV", icon: FileText },
  { to: "/cover-letters", label: "Cover Letters", icon: Mail },
  { to: "/career-direction", label: "Career Direction", icon: Compass },
  { to: "/job-search", label: "Job Search", icon: Search },
  { to: "/job-compatibility", label: "Job Compatibility", icon: Briefcase },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const signOut = useSignOut();
  const setUploadFile = useCvUploadStore((state) => state.setFile);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  function handleUploadPick(selected: File) {
    if (!isSupportedCvFile(selected)) return;
    setUploadFile(selected);
    void navigate({ to: "/cv/upload-review" });
  }

  const isActive = (to: string) =>
    pathname === to || pathname.startsWith(`${to}/`);

  function handleSignOut() {
    signOut();
    navigate({ to: "/" });
  }

  return (
    <div className="relative min-h-screen">
      <div className="fixed-bg fixed-bg--app" />
      <div className="relative mx-auto flex max-w-[1500px] flex-col gap-5 p-4 md:p-6">
        <header className="flex items-center justify-between gap-4 rounded-[28px] bg-secondary/70 px-6 py-3 shadow-[0_18px_50px_-20px_rgba(248,175,166,0.8)] backdrop-blur-md">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="font-display text-2xl italic">Career</span>
            <span className="font-display text-2xl font-bold tracking-tight">
              BLOOM
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 text-xs uppercase tracking-[0.18em] transition-colors ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-foreground/80 hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={uploadInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              hidden
              onChange={(e) => {
                const selected = e.target.files?.[0];
                e.target.value = "";
                if (selected) handleUploadPick(selected);
              }}
            />
            <button
              onClick={() => uploadInputRef.current?.click()}
              aria-label="Upload CV"
              className="grid h-11 w-11 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-[1.02] sm:hidden"
            >
              <Upload className="h-4 w-4" />
            </button>
            <button
              onClick={() => uploadInputRef.current?.click()}
              className="hidden items-center gap-2 rounded-full bg-foreground px-4 py-2 text-xs font-medium uppercase tracking-wider text-background transition-transform hover:scale-[1.02] sm:flex"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload CV
            </button>
            <Link
              to="/settings"
              aria-label="Settings"
              title="Settings"
              className="grid h-11 w-11 place-items-center rounded-full bg-white/60 text-foreground transition-colors hover:bg-white"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              onClick={handleSignOut}
              title="Sign out"
              className="grid h-11 w-11 place-items-center rounded-full bg-white/60 text-foreground transition-colors hover:bg-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex min-w-0 flex-1 flex-col gap-5 pb-24 md:pb-0">
          {children}
        </main>
      </div>

      <nav className="glass-strong fixed inset-x-4 bottom-4 z-20 flex items-stretch justify-around p-2 max-[374px]:p-2.5 md:hidden">
        {nav.map((item) => {
          const active = isActive(item.to);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1 text-[11px] leading-tight [hyphens:auto] max-[374px]:px-0 ${
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-foreground/70"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-center [overflow-wrap:anywhere]">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
