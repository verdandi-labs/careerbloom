import { createLazyFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { useSession } from "@/features/auth";

const background = "/blossom.jpg";

import {
  ArrowUpRight,
  Sparkles,
  FileText,
  Mail,
  Globe2,
  Loader2,
} from "lucide-react";

export const Route = createLazyFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const { data: user } = useSession();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (!user.onboarding) {
      navigate({ to: "/onboarding" });
      return;
    }
    setChecked(true);
  }, [user, navigate]);

  if (!checked) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-foreground/60" />
      </div>
    );
  }

  return (
    <AppShell>
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:grid-rows-[auto_auto]">
        <article
          className="glass relative overflow-hidden p-7 lg:col-span-8 lg:row-span-2 min-h-[420px]"
          style={{
            backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0.70), rgba(250,220,217,0.70)), url(${background})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <p className="text-xs uppercase tracking-[0.25em] text-foreground/60">
            Monday · June 22
          </p>
          <h1 className="mt-3 max-w-lg font-display text-[44px] leading-[1.02] md:text-[56px]">
            Welcome back. <span className="italic">Let's keep</span>{" "}
            <span className="font-bold">blooming</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-foreground/70 md:text-base">
            Your story is taking shape beautifully. A few small touches today
            and your next chapter is ready to share.
          </p>

          <div className="mt-7 flex flex-wrap gap-2">
            <Link
              to="/cv-chat"
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background"
            >
              <Sparkles className="h-4 w-4" /> Talk to your coach
            </Link>
            <Link
              to="/cv-editor"
              className="inline-flex items-center gap-2 rounded-full bg-secondary px-5 py-2.5 text-sm text-secondary-foreground"
            >
              Open CV Builder <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </article>

        <article className="bg-secondary/70 backdrop-blur-md flex flex-col p-6 rounded-[20px] shadow-[0_16px_40px_-18px_rgba(248,175,166,0.8)] lg:col-span-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-2xl">
                Improve your CV with Bloom
              </h2>
              <p className="mt-0.5 text-xs text-foreground/70">
                Chat with Bloom to tailor your CV. It will update automatically.
              </p>
            </div>
            <FileText className="h-5 w-5 text-foreground/70" />
          </div>

          <Link
            to="/cv-chat"
            className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-foreground py-3 text-sm font-medium text-background"
          >
            Chat with Bloom → <ArrowUpRight className="h-4 w-4" />
          </Link>
        </article>

        <article className="glass flex flex-col p-6 lg:col-span-4">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="font-display text-2xl">You are on your way</h2>
              <p className="mt-2 text-base text-foreground/70">
                Small steps towards achieving your goals
              </p>
            </div>
            <img
              src="/logo.png"
              alt=""
              aria-hidden="true"
              className="h-10 w-10 object-contain"
            />
          </div>

          <Link
            to="/cover-letters"
            className="mt-auto flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 text-sm font-medium text-secondary-foreground"
          >
            <Mail className="h-4 w-4" /> New cover letter
          </Link>
        </article>
      </section>
    </AppShell>
  );
}
