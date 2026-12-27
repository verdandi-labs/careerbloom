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
  ClipboardList,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSignOut } from "@/features/auth";
import { isSupportedCvFile, useCvUploadStore } from "@/features/cv";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/cv-chat", label: "CV Chat", icon: MessageCircleHeart },
  { to: "/cv", label: "My CV", icon: FileText },
  { to: "/cover-letters", label: "Cover Letters", icon: Mail },
  { to: "/career-direction", label: "Career Direction", icon: Compass },
  { to: "/job-compatibility", label: "Job Compatibility", icon: Briefcase },
  { to: "/applications", label: "Applications", icon: ClipboardList },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const mobileNav = nav.filter((item) => item.to !== "/settings");

export function AppShell({
  children,
  fitViewport = false,
}: {
  children: ReactNode;
  fitViewport?: boolean;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const signOut = useSignOut();
  const setUploadFile = useCvUploadStore((state) => state.setFile);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const mobileNavScrollRef = useRef<HTMLDivElement>(null);
  const activeMobileNavItemRef = useRef<HTMLAnchorElement>(null);
  const [mobileNavEdges, setMobileNavEdges] = useState({
    left: false,
    right: false,
  });

  const updateMobileNavEdges = useCallback(() => {
    const scroller = mobileNavScrollRef.current;
    if (!scroller) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    setMobileNavEdges((current) => {
      const next = {
        left: scroller.scrollLeft > 1,
        right: maxScroll - scroller.scrollLeft > 1,
      };
      return current.left === next.left && current.right === next.right
        ? current
        : next;
    });
  }, []);

  useEffect(() => {
    const scroller = mobileNavScrollRef.current;
    if (!scroller) return;
    const frame = window.requestAnimationFrame(updateMobileNavEdges);
    scroller.addEventListener("scroll", updateMobileNavEdges, {
      passive: true,
    });
    window.addEventListener("resize", updateMobileNavEdges);
    return () => {
      window.cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", updateMobileNavEdges);
      window.removeEventListener("resize", updateMobileNavEdges);
    };
  }, [updateMobileNavEdges]);

  useEffect(() => {
    const scroller = mobileNavScrollRef.current;
    const activeItem = activeMobileNavItemRef.current;
    if (!scroller || !activeItem || scroller.clientWidth === 0) return;
    const scrollerRect = scroller.getBoundingClientRect();
    const itemRect = activeItem.getBoundingClientRect();
    const target =
      scroller.scrollLeft +
      (itemRect.left - scrollerRect.left) -
      (scroller.clientWidth - itemRect.width) / 2;
    scroller.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [pathname]);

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
    <div className="relative min-h-screen supports-[height:100dvh]:min-h-dvh">
      <div className="fixed-bg fixed-bg--app" />
      <div
        className={`relative mx-auto flex max-w-[1500px] flex-col gap-5 p-4 md:p-6 ${
          fitViewport ? "h-dvh min-h-0 short:h-auto" : ""
        }`}
      >
        <header className="flex items-center justify-between gap-2 rounded-[28px] bg-secondary/70 px-3 py-3 shadow-[0_18px_50px_-20px_rgba(248,175,166,0.8)] backdrop-blur-md sm:gap-4 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-1 sm:gap-2">
            <span className="font-display text-lg italic sm:text-2xl xl:text-xl 2xl:text-2xl">
              Career
            </span>
            <span className="font-display text-lg font-bold tracking-tight sm:text-2xl xl:text-xl 2xl:text-2xl">
              BLOOM
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 xl:flex 2xl:gap-1">
            {nav.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 py-2 text-xs uppercase tracking-[0.04em] transition-colors 2xl:px-4 2xl:tracking-[0.14em] ${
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

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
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
              className="grid h-11 w-11 place-items-center rounded-full bg-white/60 text-foreground transition-colors hover:bg-white xl:hidden"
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

        <main
          className={`flex min-h-0 min-w-0 flex-1 flex-col gap-5 pb-24 xl:pb-0 ${
            fitViewport
              ? "overflow-hidden short:flex-none short:overflow-visible"
              : ""
          }`}
        >
          {children}
        </main>
      </div>

      <div className="fixed inset-x-4 bottom-4 z-20 xl:hidden">
        <div className="relative">
          <nav
            ref={mobileNavScrollRef}
            aria-label="Primary"
            className="glass-strong flex items-stretch gap-1 overflow-x-auto p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[374px]:p-2.5"
          >
            {mobileNav.map((item) => {
              const active = isActive(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  ref={active ? activeMobileNavItemRef : undefined}
                  className={`flex min-h-11 min-w-[4.75rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1 text-[11px] leading-tight transition-colors ${
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-foreground/70"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="text-center">{item.label}</span>
                </Link>
              );
            })}
          </nav>
          {mobileNavEdges.left && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-10 rounded-l-[20px] bg-gradient-to-r from-background via-background/80 to-transparent"
            />
          )}
          {mobileNavEdges.right && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 rounded-r-[20px] bg-gradient-to-l from-background via-background/80 to-transparent"
            />
          )}
        </div>
      </div>
    </div>
  );
}
