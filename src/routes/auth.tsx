import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { ArrowLeft, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRIES } from "@/lib/payments";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ mode: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in or sign up — Livra Payment" },
      { name: "description", content: "Create your Livra Payment account and open a free payments sandbox." },
      { property: "og:title", content: "Sign in or sign up — Livra Payment" },
      { property: "og:description", content: "Create your Livra Payment account and open a free payments sandbox." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const signupSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  business_name: z.string().trim().min(2).max(120),
  country: z.string().min(2).max(3),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const isSignup = mode === "signup";
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    try {
      if (isSignup) {
        const parsed = signupSchema.safeParse(f);
        if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check your details"); return; }
        const { email, password, ...meta } = parsed.data;
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/dashboard", data: meta } });
        if (error) { toast.error(error.message); return; }
        if (data.session) navigate({ to: "/dashboard" }); else setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: f["email"] ?? "", password: f["password"] ?? "" });
        if (error) { toast.error(error.message); return; }
        navigate({ to: "/dashboard" });
      }
    } finally { setBusy(false); }
  }

  const input = "w-full border-0 border-b-2 border-input bg-transparent px-1 py-2 text-center text-sm outline-hidden transition-colors focus:border-primary";
  const label = "block text-center text-xs font-medium text-muted-foreground";
  const tab = (active: boolean) =>
    `rounded-t-md border border-b-0 px-5 py-2.5 text-sm font-semibold ${active ? "-mb-px border-border bg-card text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`;
  const pill = "absolute h-24 rotate-[-38deg] rounded-full";
  return (
    <div className="bg-hero grid min-h-screen place-items-center p-3 font-sans sm:p-6 lg:p-10">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-2xl bg-card shadow-soft lg:min-h-[640px] lg:grid-cols-2">
        <aside className="bg-auth-panel relative flex flex-col justify-between gap-10 overflow-hidden p-7 text-primary-foreground sm:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <span className={`${pill} -top-6 right-40 w-80 bg-primary-foreground/10`} />
            <span className={`${pill} top-10 -right-16 w-96 bg-primary/70`} />
            <span className={`${pill} top-40 -right-24 w-80 bg-accent/25`} />
            <span className={`${pill} top-52 right-24 w-72 border-2 border-accent/40`} />
            <span className={`${pill} -bottom-10 right-6 w-72 bg-primary-foreground/10`} />
            <span className={`${pill} -bottom-16 -right-20 w-72 bg-primary/60`} />
          </div>
          <Link to="/" className="relative flex items-center gap-2 font-bold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-accent-foreground">L</span> LIVRA PAYMENT
          </Link>
          <div className="relative">
            <h2 className="text-3xl font-extrabold leading-tight sm:text-5xl">Sign in &amp; Sign up</h2>
            <p className="mt-3 max-w-sm text-base text-primary-foreground/80 sm:text-xl">Pay-ins, payouts, cards and payment links across Africa and the world.</p>
            <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground">
              <ArrowLeft className="h-4 w-4" /> Back to home
            </Link>
          </div>
          <p className="relative hidden text-sm font-semibold text-primary-foreground/80 lg:block">Free sandbox · No card needed</p>
        </aside>

        <main className="flex flex-col items-center justify-center px-5 py-10 sm:px-10">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-secondary text-primary"><UserRound className="h-10 w-10" /></span>
          <div className="mt-6 w-full max-w-md">
            <nav className="flex justify-center gap-1" aria-label="Account">
              <Link to="/auth" search={{}} className={tab(!isSignup)} aria-current={!isSignup ? "page" : undefined}>Sign in</Link>
              <Link to="/auth" search={{ mode: "signup" }} className={tab(isSignup)} aria-current={isSignup ? "page" : undefined}>Sign up</Link>
            </nav>
            <div className="rounded-md border border-border px-5 py-8 sm:px-8">
              {sent ? (
                <div className="text-center">
                  <h1 className="text-2xl font-semibold">Check your email</h1>
                  <p className="mt-2 text-sm text-muted-foreground">We sent you a confirmation link. Open it to activate your sandbox.</p>
                </div>
              ) : (
                <>
                  <h1 className="text-center text-xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
                  <p className="mt-1 text-center text-sm text-muted-foreground">{isSignup ? "Start in sandbox — free, no card needed." : "Sign in to your dashboard."}</p>
                  <form onSubmit={onSubmit} className="mt-6 space-y-5">
                    {isSignup && (
                      <>
                        <label className={label}>Full name<input name="full_name" className={input} required /></label>
                        <label className={label}>Business name<input name="business_name" className={input} required /></label>
                        <label className={label}>Country
                          <select name="country" className={input} defaultValue="KE">
                            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                          </select>
                        </label>
                      </>
                    )}
                    <label className={label}>Email<input name="email" type="email" autoComplete="email" className={input} required /></label>
                    <label className={label}>{isSignup ? "Password (8+ characters)" : "Password"}<input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} className={input} required /></label>
                    <div className="pt-2 text-center">
                      <button disabled={busy} className="w-full max-w-56 rounded-md bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                        {busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
