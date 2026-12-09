import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  LayoutGrid, Wallet, ArrowLeftRight, Globe2, Zap, CreditCard, Code2, Settings, LogOut, Lock, ShieldCheck, Copy, Snowflake, FlaskConical,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRIES, CURRENCIES, canMoveMoneyOut, fmt } from "@/lib/payments";

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: z.object({ tab: z.string().optional(), action: z.string().optional(), type: z.string().optional() }),
  head: () => ({ meta: [{ title: "Dashboard — Livra Payment" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "balance", label: "Balance", icon: Wallet },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "methods", label: "Payment methods", icon: Globe2 },
  { id: "utilities", label: "Utilities", icon: Zap },
  { id: "cards", label: "Virtual cards", icon: CreditCard },
  { id: "developer", label: "Developer", icon: Code2 },
  { id: "settings", label: "Settings", icon: Settings },
] as const;
// Old links (?tab=payin etc.) map onto the new sections.
const LEGACY: Record<string, [string, string?]> = { payin: ["balance", "receive"], payout: ["balance", "send"], withdraw: ["balance", "withdraw"], exchange: ["balance", "exchange"], links: ["utilities"], verify: ["settings"] };

type Tx = { id: string; kind: string; method: string; amount: number; currency: string; counterparty: string | null; status: string; reference: string; created_at: string };

function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase.from("profiles").select("*").eq("id", u.user?.id ?? "").maybeSingle();
      if (error) throw error;
      return { ...data, id: u.user?.id ?? "", email: u.user?.email ?? "" };
    },
  });
}
function useTx() {
  return useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as Tx[];
    },
  });
}

function Dashboard() {
  const search = Route.useSearch();
  const legacy = LEGACY[search.tab ?? ""];
  const tab = legacy ? legacy[0] : (search.tab ?? "overview");
  const action = search.action ?? legacy?.[1] ?? "receive";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const profile = useProfile();
  const p = profile.data;
  const verified = canMoveMoneyOut(p?.verification_status);
  const country = p?.country ?? "KE";
  const name = p?.full_name || p?.email || "";

  async function signOut() {
    await supabase.auth.signOut();
    qc.clear();
    navigate({ to: "/auth" });
  }

  return (
    <div className="min-h-screen bg-muted font-sans">
      <div className="mx-auto flex max-w-7xl gap-4 p-3 sm:p-4">
        <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] w-60 shrink-0 flex-col rounded-3xl bg-card p-4 md:flex">
          <Link to="/" className="flex items-center gap-2 px-2 font-bold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-primary-foreground">L</span> LIVRA PAYMENT</Link>
          <p className="mt-6 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Menu</p>
          <nav className="mt-2 space-y-0.5">
            {TABS.map((t) => (
              <Link key={t.id} to="/dashboard" search={{ tab: t.id }}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm ${tab === t.id ? "bg-primary text-primary-foreground" : "text-secondary-foreground hover:bg-secondary"}`}>
                <t.icon className="h-4 w-4" />{t.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl bg-muted p-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-sm font-semibold uppercase text-primary-foreground">{name.slice(0, 1) || "?"}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{p?.business_name || p?.email}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <StatusBadge status={p?.verification_status ?? "unverified"} />
              <button onClick={signOut} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted-foreground hover:bg-secondary"><LogOut className="h-3.5 w-3.5" />Sign out</button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-4">
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl bg-card px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{p?.business_name || "Welcome back"}</p>
              <h1 className="truncate text-lg font-semibold">{TABS.find((t) => t.id === tab)?.label ?? "Overview"}</h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground"><FlaskConical className="h-3.5 w-3.5" />Sandbox</span>
              <button onClick={signOut} className="rounded-full p-2 text-muted-foreground md:hidden" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
            </div>
          </header>
          <div className="flex gap-1.5 overflow-x-auto md:hidden">
            {TABS.map((t) => (
              <Link key={t.id} to="/dashboard" search={{ tab: t.id }} className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${tab === t.id ? "bg-primary text-primary-foreground" : "bg-card"}`}>{t.label}</Link>
            ))}
          </div>

          {tab === "overview" && <Overview />}
          {tab === "balance" && <Balance action={action} verified={verified} country={country} />}
          {tab === "transactions" && <Transactions type={search.type ?? "all"} />}
          {tab === "methods" && <Methods country={country} />}
          {tab === "utilities" && <Utilities verified={verified} country={country} />}
          {tab === "cards" && <Cards />}
          {tab === "developer" && <Developer userId={p?.id ?? ""} />}
          {tab === "settings" && <SettingsView profile={p} />}
        </main>
      </div>
    </div>
  );
}

function Balance({ action, verified, country }: { action: string; verified: boolean; country: string }) {
  const tx = useTx();
  const balances = useMemo(() => {
    const m: Record<string, number> = {};
    for (const t of tx.data ?? []) m[t.currency] = (m[t.currency] ?? 0) + (t.kind === "payin" ? 1 : -1) * Number(t.amount);
    return Object.entries(m);
  }, [tx.data]);
  const actions = [
    { id: "receive", label: "Receive", locked: false },
    { id: "send", label: "Send payout", locked: !verified },
    { id: "withdraw", label: "Withdraw", locked: !verified },
    { id: "exchange", label: "Exchange", locked: false },
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {balances.length === 0 && <div className={card}><p className="text-xs text-muted-foreground">USD wallet</p><p className="mt-2 text-2xl font-bold">$0.00</p></div>}
        {balances.map(([c, v]) => (
          <div key={c} className={card}><p className="text-xs text-muted-foreground">{c} wallet</p><p className="mt-2 text-2xl font-bold">{fmt(v, c)}</p></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {actions.map((a) => (
          <Link key={a.id} to="/dashboard" search={{ tab: "balance", action: a.id }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm ${action === a.id ? "bg-primary text-primary-foreground" : "bg-card"}`}>
            {a.label}{a.locked && <Lock className="h-3 w-3 opacity-60" />}
          </Link>
        ))}
      </div>
      {action === "receive" && <MoveMoney kind="payin" country={country} />}
      {action === "send" && (verified ? <MoveMoney kind="payout" country={country} /> : <Locked what="Payouts" />)}
      {action === "withdraw" && (verified ? <MoveMoney kind="withdraw" country={country} /> : <Locked what="Withdrawals" />)}
      {action === "exchange" && <Exchange />}
    </div>
  );
}

function Transactions({ type }: { type: string }) {
  const tx = useTx();
  const rows = (tx.data ?? []).filter((t) => type === "all" || t.kind === type);
  const types = [["all", "All"], ["payin", "Pay-ins"], ["payout", "Payouts"], ["withdraw", "Withdrawals"]] as const;
  return (
    <div className={card}>
      <div className="flex flex-wrap gap-1.5">
        {types.map(([id, label]) => (
          <Link key={id} to="/dashboard" search={{ tab: "transactions", type: id }} className={`rounded-full px-3 py-1.5 text-xs ${type === id ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{label}</Link>
        ))}
      </div>
      <TxTable rows={rows} />
    </div>
  );
}

function Methods({ country }: { country: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {COUNTRIES.map((c) => (
        <div key={c.code} className={`${card} ${c.code === country ? "ring-2 ring-primary" : ""}`}>
          <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{c.name}</h2><span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{c.currency}</span></div>
          <div className="mt-3 flex flex-wrap gap-1.5">{c.methods.map((m) => <span key={m} className="rounded-full border border-border px-2.5 py-1 text-xs">{m}</span>)}</div>
        </div>
      ))}
    </div>
  );
}

function Utilities({ verified, country }: { verified: boolean; country: string }) {
  return (
    <div className="space-y-4">
      <div className={card}>
        <h2 className="font-semibold">Airtime & bill payments</h2>
        <p className="mt-1 text-sm text-muted-foreground">Buy airtime, pay Paybill and Till numbers from your wallet.</p>
      </div>
      {verified ? <MoveMoney kind="payout" country={country} /> : <Locked what="Airtime and bill payments" />}
      <h2 className="px-1 font-semibold">Payment links</h2>
      <Links />
    </div>
  );
}

function Developer({ userId }: { userId: string }) {
  const short = userId.replace(/-/g, "").slice(0, 24);
  const keys = [["Publishable key", `pk_test_${short}`], ["Secret key", `sk_test_${"•".repeat(16)}${short.slice(-4)}`]] as const;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={card + " space-y-3"}>
        <h2 className="font-semibold">Sandbox API keys</h2>
        {keys.map(([label, v]) => (
          <div key={label}>
            <p className="text-xs text-muted-foreground">{label}</p>
            <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-muted px-3 py-2">
              <code className="truncate font-mono text-xs">{v}</code>
              <button onClick={() => { navigator.clipboard.writeText(v); toast.success("Copied"); }} className="rounded-full bg-card p-1.5" aria-label={`Copy ${label}`}><Copy className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Test keys only. Live keys unlock after verification.</p>
      </div>
      <div className={card}>
        <h2 className="font-semibold">Quick start</h2>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-ink p-4 font-mono text-xs text-primary-foreground">{`curl https://api.livrapayment.com/v1/payins \\
  -H "Authorization: Bearer sk_test_..." \\
  -d amount=4500 -d currency=KES \\
  -d method=mpesa -d phone=+254712345678`}</pre>
      </div>
    </div>
  );
}

type ProfileData = ReturnType<typeof useProfile>["data"];
function SettingsView({ profile }: { profile: ProfileData }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (v: { full_name: string; business_name: string; country: string }) => {
      const { error } = await supabase.from("profiles").update(v).eq("id", profile?.id ?? "");
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Profile saved"); qc.invalidateQueries({ queryKey: ["profile"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!profile) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form className={card + " space-y-3"} onSubmit={(e) => {
        e.preventDefault();
        const r = z.object({ full_name: z.string().trim().min(2).max(80), business_name: z.string().trim().max(80), country: z.string().min(2).max(2) }).safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!r.success) { toast.error("Check your details"); return; }
        save.mutate(r.data);
      }}>
        <h2 className="font-semibold">Account holder</h2>
        <div><label className="text-xs text-muted-foreground" htmlFor="s-name">Full name</label><input id="s-name" name="full_name" defaultValue={profile.full_name ?? ""} className={input} /></div>
        <div><label className="text-xs text-muted-foreground" htmlFor="s-biz">Business name</label><input id="s-biz" name="business_name" defaultValue={profile.business_name ?? ""} className={input} /></div>
        <div><label className="text-xs text-muted-foreground" htmlFor="s-country">Country</label>
          <select id="s-country" name="country" defaultValue={profile.country ?? "KE"} className={input}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></div>
        <div><p className="text-xs text-muted-foreground">Email</p><p className="text-sm">{profile.email}</p></div>
        <button disabled={save.isPending} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save changes</button>
      </form>
      <Verify status={profile.verification_status ?? "unverified"} />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cls = status === "verified" ? "bg-success text-primary-foreground" : status === "pending" ? "bg-secondary text-primary" : "bg-muted text-muted-foreground border border-border";
  return <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${cls}`}>{status}</span>;
}

const card = "rounded-3xl bg-card p-5";
const input = "w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-ring";

function Overview() {
  const tx = useTx();
  const balances = useMemo(() => {
    const m: Record<string, number> = {};
    for (const t of tx.data ?? []) m[t.currency] = (m[t.currency] ?? 0) + (t.kind === "payin" ? 1 : -1) * Number(t.amount);
    return m;
  }, [tx.data]);
  const totals = useMemo(() => {
    const r = { payin: 0, payout: 0, withdraw: 0 };
    for (const t of tx.data ?? []) r[t.kind as keyof typeof r] += 1;
    return r;
  }, [tx.data]);
  const entries = Object.entries(balances);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl bg-card-gradient p-5 text-primary-foreground sm:col-span-2">
          <p className="text-xs opacity-80">Wallet balances</p>
          {entries.length === 0 ? <p className="mt-2 text-3xl font-bold">$0.00</p> : (
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">{entries.map(([c, v]) => <p key={c} className="text-2xl font-bold">{fmt(v, c)}</p>)}</div>
          )}
          <div className="mt-4 flex gap-2">
            <Link to="/dashboard" search={{ tab: "payin" }} className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground">Receive</Link>
            <Link to="/dashboard" search={{ tab: "payout" }} className="rounded-full bg-card/20 px-4 py-2 text-xs font-semibold">Send</Link>
          </div>
        </div>
        <Mini label="Pay-ins" value={totals.payin} />
        <Mini label="Payouts & withdrawals" value={totals.payout + totals.withdraw} />
      </div>
      <div className={card}>
        <h2 className="font-semibold">Recent transactions</h2>
        <TxTable rows={tx.data ?? []} />
      </div>
    </>
  );
}
function Mini({ label, value }: { label: string; value: number }) {
  return <div className={card}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p><p className="text-xs text-muted-foreground">transactions</p></div>;
}

function TxTable({ rows }: { rows: Tx[] }) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">No transactions yet. Try a sandbox pay-in.</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Reference</th><th>Type</th><th>Method</th><th>To / From</th><th className="text-right">Amount</th><th className="text-right">Date</th></tr></thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-border">
              <td className="py-2.5 font-mono text-xs">{t.reference}</td>
              <td className="capitalize">{t.kind}</td><td>{t.method}</td><td className="text-muted-foreground">{t.counterparty ?? "—"}</td>
              <td className={`text-right font-medium ${t.kind === "payin" ? "text-success" : ""}`}>{t.kind === "payin" ? "+" : "−"}{fmt(Number(t.amount), t.currency)}</td>
              <td className="text-right text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const txSchema = z.object({
  method: z.string().min(1).max(40),
  currency: z.string().length(3),
  amount: z.coerce.number().positive().max(10_000_000),
  counterparty: z.string().trim().min(3, "Enter a phone, account or card").max(80),
});

function MoveMoney({ kind, country }: { kind: "payin" | "payout" | "withdraw"; country: string }) {
  const qc = useQueryClient();
  const [cc, setCc] = useState(country);
  const c = COUNTRIES.find((x) => x.code === cc) ?? COUNTRIES[0]!;
  const tx = useTx();
  const m = useMutation({
    mutationFn: async (v: z.infer<typeof txSchema>) => {
      const { error } = await supabase.from("transactions").insert({ kind, ...v });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(kind === "payin" ? "Sandbox payment received" : "Transfer sent"); qc.invalidateQueries({ queryKey: ["transactions"] }); },
    onError: (e: Error) => toast.error(e.message.includes("row-level") ? "Your account must be verified first." : e.message),
  });
  const titles = { payin: ["Collect a payment", "Customer phone / card"], payout: ["Send a payout", "Recipient phone / account"], withdraw: ["Withdraw to bank or wallet", "Your bank account / wallet"] } as const;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <form className={card + " space-y-3"} onSubmit={(e) => {
        e.preventDefault();
        const p = txSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!p.success) { toast.error(p.error.issues[0]?.message ?? "Check the form"); return; }
        m.mutate(p.data);
      }}>
        <h2 className="font-semibold">{titles[kind][0]}</h2>
        <select className={input} value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country">
          {COUNTRIES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-1.5">
          {c.methods.map((mm, i) => (
            <label key={mm} className="cursor-pointer">
              <input type="radio" name="method" value={mm} defaultChecked={i === 0} className="peer sr-only" />
              <span className="block rounded-full border border-border px-3 py-1.5 text-xs peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground">{mm}</span>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input name="amount" type="number" step="0.01" min="1" placeholder="Amount" className={input} required aria-label="Amount" />
          <input type="hidden" name="currency" value={c.currency} />
          <span className="grid place-items-center rounded-xl bg-secondary px-3 text-sm font-medium">{c.currency}</span>
        </div>
        <input name="counterparty" placeholder={titles[kind][1]} className={input} required aria-label={titles[kind][1]} />
        <button disabled={m.isPending} className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {m.isPending ? "Processing…" : kind === "payin" ? "Simulate pay-in" : kind === "payout" ? "Send payout" : "Withdraw"}
        </button>
        {kind === "payin" && <p className="text-xs text-muted-foreground">Sandbox: no real money moves. Payments complete instantly.</p>}
      </form>
      <div className={card}><h2 className="font-semibold capitalize">{kind} history</h2><TxTable rows={(tx.data ?? []).filter((t) => t.kind === kind)} /></div>
    </div>
  );
}

function Locked({ what }: { what: string }) {
  return (
    <div className={card + " py-14 text-center"}>
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-secondary text-primary"><Lock className="h-5 w-5" /></span>
      <h2 className="mt-4 text-lg font-semibold">{what} need a verified account</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">In sandbox you can test pay-ins freely. Submit your business verification to unlock payouts and withdrawals.</p>
      <Link to="/dashboard" search={{ tab: "verify" }} className="mt-5 inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground">Verify account</Link>
    </div>
  );
}

// Indicative sandbox rates, units per 1 USD.
const RATES: Record<string, number> = { USD: 1, EUR: 0.92, GBP: 0.79, KES: 129, TZS: 2600, UGX: 3700, RWF: 1350, NGN: 1550, GHS: 15.5, ZAR: 18.2, ZMW: 26 };
function Exchange() {
  const [from, setFrom] = useState("USD"); const [to, setTo] = useState("KES"); const [amt, setAmt] = useState(100);
  const out = (amt / (RATES[from] ?? 1)) * (RATES[to] ?? 1);
  return (
    <div className={card + " max-w-xl space-y-3"}>
      <h2 className="font-semibold">Currency exchange</h2>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input type="number" className={input} value={amt} onChange={(e) => setAmt(Number(e.target.value) || 0)} aria-label="Amount to convert" />
        <select className={input} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <div className="rounded-xl bg-secondary px-3 py-2.5 text-lg font-semibold">{fmt(out, to)}</div>
        <select className={input} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To currency">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <p className="text-xs text-muted-foreground">Indicative sandbox rate: 1 {from} = {((RATES[to] ?? 1) / (RATES[from] ?? 1)).toFixed(4)} {to}</p>
    </div>
  );
}

function Cards() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cards"], queryFn: async () => { const { data, error } = await supabase.from("virtual_cards").select("*").order("created_at"); if (error) throw error; return data ?? []; } });
  const create = useMutation({
    mutationFn: async (v: { label: string; spend_limit: number }) => { const { error } = await supabase.from("virtual_cards").insert(v); if (error) throw error; },
    onSuccess: () => { toast.success("Virtual card issued"); qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const freeze = useMutation({
    mutationFn: async (v: { id: string; frozen: boolean }) => { const { error } = await supabase.from("virtual_cards").update({ frozen: v.frozen }).eq("id", v.id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cards"] }),
  });
  return (
    <div className="space-y-4">
      <form className={card + " flex flex-wrap items-end gap-2"} onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const p = z.object({ label: z.string().trim().min(2).max(40), spend_limit: z.coerce.number().positive().max(100000) }).safeParse(Object.fromEntries(f));
        if (!p.success) { toast.error("Enter a card name and limit"); return; }
        create.mutate(p.data); e.currentTarget.reset();
      }}>
        <div className="min-w-40 flex-1"><label className="text-xs text-muted-foreground">Card name</label><input name="label" placeholder="e.g. Online shopping" className={input} /></div>
        <div className="w-36"><label className="text-xs text-muted-foreground">Limit (USD)</label><input name="spend_limit" type="number" defaultValue={500} className={input} /></div>
        <button className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Issue card</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(q.data ?? []).map((c) => (
          <div key={c.id} className={`rounded-3xl p-5 text-primary-foreground ${c.frozen ? "bg-ink opacity-70" : "bg-card-gradient"}`}>
            <div className="flex justify-between text-xs opacity-80"><span>{c.label}</span><span>VISA</span></div>
            <p className="mt-7 font-mono tracking-widest">•••• •••• •••• {c.last4}</p>
            <div className="mt-4 flex items-center justify-between text-xs">
              <span>Limit {fmt(Number(c.spend_limit), c.currency)}</span>
              <button onClick={() => freeze.mutate({ id: c.id, frozen: !c.frozen })} className="inline-flex items-center gap-1 rounded-full bg-card/20 px-2.5 py-1"><Snowflake className="h-3 w-3" />{c.frozen ? "Unfreeze" : "Freeze"}</button>
            </div>
          </div>
        ))}
        {q.data?.length === 0 && <p className="text-sm text-muted-foreground">No cards yet. Issue one for online shopping and subscriptions.</p>}
      </div>
    </div>
  );
}

function Links() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["links"], queryFn: async () => { const { data, error } = await supabase.from("payment_links").select("*").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  const create = useMutation({
    mutationFn: async (v: { title: string; amount: number; currency: string }) => { const { error } = await supabase.from("payment_links").insert(v); if (error) throw error; },
    onSuccess: () => { toast.success("Payment link created"); qc.invalidateQueries({ queryKey: ["links"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-4">
      <form className={card + " flex flex-wrap items-end gap-2"} onSubmit={(e) => {
        e.preventDefault();
        const p = z.object({ title: z.string().trim().min(2).max(80), amount: z.coerce.number().positive().max(10_000_000), currency: z.string().length(3) }).safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!p.success) { toast.error("Enter a title and amount"); return; }
        create.mutate(p.data); e.currentTarget.reset();
      }}>
        <div className="min-w-40 flex-1"><label className="text-xs text-muted-foreground">What is it for?</label><input name="title" placeholder="e.g. Consultation fee" className={input} /></div>
        <div className="w-32"><label className="text-xs text-muted-foreground">Amount</label><input name="amount" type="number" step="0.01" className={input} /></div>
        <div className="w-24"><label className="text-xs text-muted-foreground">Currency</label><select name="currency" className={input}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <button className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Create link</button>
      </form>
      <div className={card}>
        {(q.data ?? []).length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No payment links yet.</p> : (
          <ul className="divide-y divide-border">
            {(q.data ?? []).map((l) => {
              const url = `${typeof window !== "undefined" ? window.location.origin : ""}/pay/${l.slug}`;
              return (
                <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0"><p className="truncate font-medium">{l.title}</p><p className="truncate font-mono text-xs text-muted-foreground">{url}</p></div>
                  <div className="flex items-center gap-2"><span className="text-sm font-semibold">{fmt(Number(l.amount), l.currency)}</span>
                    <button onClick={() => { navigator.clipboard.writeText(url); toast.success("Link copied"); }} className="rounded-full bg-secondary p-2" aria-label="Copy link"><Copy className="h-3.5 w-3.5" /></button></div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function Verify({ status }: { status: string }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("submit_verification"); if (error) throw error; },
    onSuccess: () => { toast.success("Verification submitted"); qc.invalidateQueries({ queryKey: ["profile"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const steps = ["Business registration certificate", "Director's national ID or passport", "Proof of address (utility bill or bank statement)", "Settlement bank or mobile money account"];
  return (
    <div className={card}>
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Account verification</h2><StatusBadge status={status} /></div>
      <p className="mt-1 text-sm text-muted-foreground">Verification unlocks payouts, withdrawals and live mode.</p>
      <ul className="mt-5 space-y-2">{steps.map((s) => <li key={s} className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm"><ShieldCheck className="h-4 w-4 text-primary" />{s}</li>)}</ul>
      {status === "unverified" && <button onClick={() => m.mutate()} disabled={m.isPending} className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground">Submit for review</button>}
      {status === "pending" && <p className="mt-5 text-sm text-primary">Your documents are under review. We'll notify you once approved.</p>}
      {status === "verified" && <p className="mt-5 text-sm text-success">You're verified. Payouts and withdrawals are unlocked.</p>}
    </div>
  );
}
