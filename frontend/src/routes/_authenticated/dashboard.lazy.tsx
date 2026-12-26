import { createLazyFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { useSession } from "@/features/auth";
import { Loader2 } from "lucide-react";

const background = "/blossom.jpg";

function firstNameFromFullName(fullName?: string | null): string {
  const first = fullName?.trim().split(/\s+/)[0];
  if (!first) return "";
  if (first === first.toUpperCase()) {
    return first
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join("-");
  }
  return first.charAt(0).toUpperCase() + first.slice(1);
}

const BLOOM_CAPABILITIES = [
  {
    label: "Review your CV",
    text: "Upload your CV, even a rough version, then shape it with Bloom and save the suggestions that sound like you",
  },
  {
    label: "Edit it your way",
    text: "Adjust any section yourself, save versions, translate your CV and export it as a PDF or DOCX",
  },
  {
    label: "Find your direction",
    text: "Answer a few thoughtful questions and save a career direction that feels right",
  },
  {
    label: "Write a cover letter",
    text: "Tailor it to a specific role, grounded in your CV and the company",
  },
  {
    label: "Check a role",
    text: "See how a job fits your experience and direction, and what could make you a stronger candidate",
  },
  {
    label: "Track applications",
    text: "Keep the roles you go after in one place and see where each one stands",
  },
] as const;

export const Route = createLazyFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const { data: user } = useSession();
  const [checked, setChecked] = useState(false);
  const { data: cv } = useQuery({
    queryKey: ["cv"],
    queryFn: () => api<{ full_name?: string | null }>("/cv"),
    enabled: checked,
  });
  const cvName = firstNameFromFullName(cv?.full_name);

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
          <h1 className="mt-3 max-w-lg font-display text-[42px] leading-[1.02] md:text-[54px]">
            Welcome back
            {cvName ? (
              <>
                , <span>{cvName}</span>
              </>
            ) : null}
            !
            <span className="block">
              <span className="italic">Let's keep</span>{" "}
              <span className="font-bold">blooming</span>
            </span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-foreground/70 md:text-base">
            A few places to start, depending on what you need today
          </p>

          <div className="mt-7">
            <h2 className="font-display text-xl">What you can do:</h2>
            <ul className="mx-auto mt-4 grid max-w-2xl gap-x-8 gap-y-3 sm:grid-cols-2">
              {BLOOM_CAPABILITIES.map((item) => (
                <li
                  key={item.label}
                  className="flex gap-2.5 text-left text-sm leading-snug"
                >
                  <span
                    aria-hidden="true"
                    className="mt-[0.4rem] h-1.5 w-1.5 shrink-0 rounded-full bg-sage"
                  />
                  <p className="text-foreground/70">
                    <span className="font-medium text-foreground">
                      {item.label}.
                    </span>{" "}
                    {item.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <article className="glass flex flex-col p-6 lg:col-span-4">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="font-display text-2xl">You are on your way</h2>
              <p className="mt-2 text-sm text-foreground/70">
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
            to="/career-direction"
            className="mt-auto flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 text-sm font-medium text-secondary-foreground opacity-70"
          >
            Need help choosing a role?
          </Link>
        </article>

        <article className="bg-secondary/70 backdrop-blur-md flex flex-col p-6 rounded-[20px] shadow-[0_16px_40px_-18px_rgba(248,175,166,0.8)] lg:col-span-4">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="font-display text-2xl">Enhance your CV</h2>
              <p className="mt-2 text-sm text-foreground/70">
                Chat with Bloom and your CV updates automatically, or edit it
                yourself
              </p>
            </div>
          </div>

          <div className="mt-auto flex items-center justify-center gap-2">
            <Link
              to="/cv-chat"
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm text-background"
            >
              Edit it with Bloom
            </Link>
            <Link
              to="/cv-editor"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm text-foreground"
            >
              Write it myself
            </Link>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
