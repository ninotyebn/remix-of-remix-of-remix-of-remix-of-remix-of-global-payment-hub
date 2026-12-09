import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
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

  const input = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-ring";
  return (
    <div className="bg-hero grid min-h-screen place-items-center px-4 py-10 font-sans">
      <div className="w-full max-w-md rounded-3xl bg-card p-7 shadow-soft">
        <Link to="/" className="flex items-center gap-2 font-bold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-primary-foreground">L</span> LIVRA PAYMENT</Link>
        {sent ? (
          <div className="mt-6">
            <h1 className="text-2xl font-semibold">Check your email</h1>
            <p className="mt-2 text-sm text-muted-foreground">We sent you a confirmation link. Open it to activate your sandbox.</p>
          </div>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{isSignup ? "Start in sandbox — free, no card needed." : "Sign in to your dashboard."}</p>
            <form onSubmit={onSubmit} className="mt-6 space-y-3">
              {isSignup && (
                <>
                  <input name="full_name" placeholder="Full name" className={input} required aria-label="Full name" />
                  <input name="business_name" placeholder="Business name" className={input} required aria-label="Business name" />
                  <select name="country" className={input} aria-label="Country" defaultValue="KE">
                    {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </>
              )}
              <input name="email" type="email" placeholder="Email" className={input} required aria-label="Email" />
              <input name="password" type="password" placeholder="Password (8+ characters)" className={input} required aria-label="Password" />
              <button disabled={busy} className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                {busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              {isSignup ? "Already have an account? " : "New to Livra Payment? "}
              <Link to="/auth" search={isSignup ? {} : { mode: "signup" }} className="font-medium text-primary">{isSignup ? "Sign in" : "Create account"}</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
