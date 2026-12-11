import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink, Folder, FileText, FolderPlus, Upload, Link2, Trash2, Plus, Smartphone, Landmark, CreditCard, Wallet, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ALL_METHODS, CURRENCIES, fmt, methodType } from "@/lib/payments";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const card = "rounded-[8px] bg-card p-5";
const input = "w-full rounded-[6px] border border-input bg-card px-3 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-ring";
const ICON = { mobile: Smartphone, bank: Landmark, card: CreditCard, other: Wallet };

type Item = { id: string; parent_id: string | null; kind: string; name: string; storage_path: string | null; mime: string | null; size: number | null; created_at: string };
type PLink = { id: string; title: string; description: string | null; amount: number; currency: string; methods: string[]; slug: string; active: boolean; content_id: string | null; created_at: string };

const payUrl = (slug: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/pay/${slug}`;
const size = (n: number | null) => n == null ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;

function useLinks() {
  return useQuery({ queryKey: ["links"], queryFn: async () => { const { data, error } = await supabase.from("payment_links").select("*").order("created_at", { ascending: false }); if (error) throw error; return (data ?? []) as PLink[]; } });
}

function CopyBtn({ slug }: { slug: string }) {
  return <button type="button" onClick={() => { navigator.clipboard.writeText(payUrl(slug)); toast.success("Link copied"); }} className="rounded-full bg-secondary p-2" aria-label="Copy link"><Copy className="h-3.5 w-3.5" /></button>;
}

/** Create a payment link: title, info, amount, currency and accepted methods; optionally attached to content. */
export function LinkDialog({ open, onClose, content }: { open: boolean; onClose: () => void; content?: { id: string; name: string } | null }) {
  const qc = useQueryClient();
  const [currency, setCurrency] = useState(CURRENCIES[0] ?? "USD");
  const [methods, setMethods] = useState<string[]>([]);
  const create = useMutation({
    mutationFn: async (v: { title: string; description: string | null; amount: number }) => {
      const { error } = await supabase.from("payment_links").insert({ ...v, currency, methods, content_id: content?.id ?? null }); if (error) throw error;
    },
    onSuccess: () => { toast.success("Payment link created"); qc.invalidateQueries({ queryKey: ["links"] }); setMethods([]); onClose(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggle = (m: string) => setMethods((s) => s.includes(m) ? s.filter((x) => x !== m) : [...s, m]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{content ? `Sell "${content.name}"` : "Create payment link"}</DialogTitle><DialogDescription>{content ? "Buyers pay this link to unlock and download it." : "Share the link and get paid on a beautiful checkout page."}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const title = String(f.get("title") ?? "").trim(); const amount = Number(f.get("amount"));
          if (title.length < 2 || !(amount > 0) || amount > 10_000_000) { toast.error("Enter a title and a valid amount"); return; }
          create.mutate({ title, amount, description: String(f.get("description") ?? "").trim().slice(0, 500) || null });
        }}>
          <label className="block text-sm">Title<input name="title" required defaultValue={content?.name ?? ""} maxLength={80} placeholder="e.g. Consultation fee" className={input + " mt-1"} /></label>
          <label className="block text-sm">Information for the buyer<textarea name="description" rows={3} maxLength={500} placeholder="What they get, delivery, terms…" className={input + " mt-1"} /></label>
          <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
            <label className="text-sm">Amount<input name="amount" type="number" step="0.01" min="0.01" required className={input + " mt-1"} /></label>
            <div className="text-sm">Currency
              <Select value={currency} onValueChange={setCurrency}><SelectTrigger className="mt-1 h-[42px]"><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between text-sm"><span>Payment methods to accept</span>
              <button type="button" className="text-xs text-primary" onClick={() => setMethods(methods.length === ALL_METHODS.length ? [] : ALL_METHODS)}>{methods.length === ALL_METHODS.length ? "Clear" : "Select all"}</button></div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ALL_METHODS.map((m) => { const I = ICON[methodType(m)]; const on = methods.includes(m); return (
                <button type="button" key={m} onClick={() => toggle(m)} aria-pressed={on} className={`relative flex items-center gap-2 rounded-[6px] border p-2.5 text-left text-xs font-medium ${on ? "border-primary bg-primary/10" : "border-border hover:border-primary/60"}`}>
                  <I className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{m}</span>{on && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-primary" />}
                </button>); })}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{methods.length ? `${methods.length} selected` : "None selected — buyers can use every method."}</p>
          </div>
          <Button className="w-full" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create link"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LinkRows({ links, items }: { links: PLink[]; items?: Item[] }) {
  const qc = useQueryClient();
  const toggle = useMutation({
    mutationFn: async (l: PLink) => { const { error } = await supabase.from("payment_links").update({ active: !l.active }).eq("id", l.id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["links"] }), onError: (e: Error) => toast.error(e.message),
  });
  if (!links.length) return <p className="py-6 text-center text-sm text-muted-foreground">No payment links yet.</p>;
  return (
    <ul className="divide-y divide-border">
      {links.map((l) => (
        <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{l.title} {!l.active && <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Off</span>}</p>
            <p className="truncate font-mono text-xs text-muted-foreground">{payUrl(l.slug)}</p>
            <p className="truncate text-xs text-muted-foreground">{l.methods.length ? `${l.methods.length} methods` : "All methods"}{l.content_id && items ? ` · Unlocks ${items.find((i) => i.id === l.content_id)?.name ?? "content"}` : ""}</p>
          </div>
          <div className="flex items-center gap-1.5"><span className="text-sm font-semibold">{fmt(Number(l.amount), l.currency)}</span>
            <CopyBtn slug={l.slug} />
            <a href={`/pay/${l.slug}`} target="_blank" rel="noreferrer" className="rounded-full bg-secondary p-2" aria-label="Open payment page"><ExternalLink className="h-3.5 w-3.5" /></a>
            <button type="button" onClick={() => toggle.mutate(l)} className="rounded-full px-2 py-1 text-xs hover:bg-secondary">{l.active ? "Turn off" : "Turn on"}</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PaymentLinks() {
  const links = useLinks();
  const [open, setOpen] = useState(false);
  const list = (links.data ?? []).filter((l) => !l.content_id);
  return (
    <div className="space-y-4">
      <div className={card + " flex flex-wrap items-center justify-between gap-3"}>
        <div><h2 className="font-semibold">Payment links</h2><p className="text-sm text-muted-foreground">Create a link, share it, and customers pay on your own checkout page.</p></div>
        <Button onClick={() => setOpen(true)}><Plus />Create payment link</Button>
      </div>
      <div className={card}><LinkRows links={list} /></div>
      <LinkDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

export function ContentLibrary({ folder }: { folder?: string | undefined }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [sell, setSell] = useState<{ id: string; name: string } | null>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [uploading, setUploading] = useState(0);
  const items = useQuery({ queryKey: ["content"], queryFn: async () => { const { data, error } = await supabase.from("content_items").select("*").order("kind", { ascending: false }).order("name"); if (error) throw error; return (data ?? []) as Item[]; } });
  const links = useLinks();
  const all = items.data ?? [];
  const here = all.filter((i) => (i.parent_id ?? undefined) === folder);
  const crumbs: Item[] = [];
  for (let c = all.find((i) => i.id === folder); c; c = all.find((i) => i.id === c!.parent_id)) crumbs.unshift(c);
  const refresh = () => qc.invalidateQueries({ queryKey: ["content"] });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const { data: u } = await supabase.auth.getUser(); if (!u.user) return;
    setUploading(files.length);
    for (const f of Array.from(files)) {
      if (f.size > 50e6) { toast.error(`${f.name} is larger than 50 MB`); continue; }
      const path = `${u.user.id}/${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]/g, "_")}`;
      const up = await supabase.storage.from("content").upload(path, f, { contentType: f.type || "application/octet-stream" });
      if (up.error) { toast.error(up.error.message); continue; }
      const { error } = await supabase.from("content_items").insert({ kind: "file", name: f.name, parent_id: folder ?? null, storage_path: path, mime: f.type || null, size: f.size });
      if (error) toast.error(error.message);
    }
    setUploading(0); if (fileRef.current) fileRef.current.value = ""; refresh(); toast.success("Upload finished");
  }
  const del = useMutation({
    mutationFn: async (it: Item) => {
      const paths: string[] = []; const walk = (id: string) => all.filter((i) => i.parent_id === id).forEach((i) => (i.storage_path && paths.push(i.storage_path), walk(i.id)));
      if (it.storage_path) paths.push(it.storage_path); walk(it.id);
      if (paths.length) await supabase.storage.from("content").remove(paths);
      const { error } = await supabase.from("content_items").delete().eq("id", it.id); if (error) throw error;
    },
    onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: ["links"] }); toast.success("Removed"); }, onError: (e: Error) => toast.error(e.message),
  });
  const create = useMutation({
    mutationFn: async (name: string) => { const { error } = await supabase.from("content_items").insert({ kind: "folder", name, parent_id: folder ?? null }); if (error) throw error; },
    onSuccess: () => { refresh(); setNewFolder(false); }, onError: (e: Error) => toast.error(e.message),
  });
  const contentLinks = (links.data ?? []).filter((l) => l.content_id);

  return (
    <div className="space-y-4">
      <div className={card + " flex flex-wrap items-center justify-between gap-3"}>
        <nav className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
          <Link to="/dashboard" search={{ tab: "content" }} className="font-semibold hover:text-primary">My content</Link>
          {crumbs.map((c) => <span key={c.id} className="flex items-center gap-1"><span className="text-muted-foreground">/</span><Link to="/dashboard" search={{ tab: "content", folder: c.id }} className="hover:text-primary">{c.name}</Link></span>)}
        </nav>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setNewFolder(true)}><FolderPlus />New folder</Button>
          <Button onClick={() => fileRef.current?.click()} disabled={uploading > 0}><Upload />{uploading ? `Uploading ${uploading}…` : "Upload files"}</Button>
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
        </div>
      </div>
      <div className={card}>
        {items.isLoading ? <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p> : here.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">This folder is empty. Upload videos, music, images, documents or create a folder.</p> : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {here.map((it) => { const sold = contentLinks.find((l) => l.content_id === it.id); return (
              <li key={it.id} className="min-w-0 rounded-[8px] border border-border p-3">
                {it.kind === "folder"
                  ? <Link to="/dashboard" search={{ tab: "content", folder: it.id }} className="flex min-w-0 items-center gap-3"><Folder className="h-9 w-9 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate font-medium">{it.name}</p><p className="text-xs text-muted-foreground">{all.filter((i) => i.parent_id === it.id).length} items</p></div></Link>
                  : <div className="flex min-w-0 items-center gap-3"><FileText className="h-9 w-9 shrink-0 text-muted-foreground" /><div className="min-w-0"><p className="truncate font-medium">{it.name}</p><p className="truncate text-xs text-muted-foreground">{it.mime || "File"} · {size(it.size)}</p></div></div>}
                <div className="mt-3 flex items-center gap-1.5">
                  {sold ? <><span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{fmt(Number(sold.amount), sold.currency)}</span><CopyBtn slug={sold.slug} /></>
                    : <Button size="sm" variant="outline" onClick={() => setSell({ id: it.id, name: it.name })}><Link2 />Sell with link</Button>}
                  <button type="button" onClick={() => confirm(`Remove ${it.name}?`) && del.mutate(it)} className="ml-auto rounded-full p-2 text-destructive hover:bg-destructive/10" aria-label={`Remove ${it.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </li>); })}
          </ul>
        )}
      </div>
      <div className={card}><h2 className="font-semibold">Content payment links</h2><div className="mt-2"><LinkRows links={contentLinks} items={all} /></div></div>
      <LinkDialog open={!!sell} onClose={() => setSell(null)} content={sell} />
      <Dialog open={newFolder} onOpenChange={setNewFolder}>
        <DialogContent><DialogHeader><DialogTitle>New folder</DialogTitle></DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const n = String(new FormData(e.currentTarget).get("name") ?? "").trim(); if (n) create.mutate(n.slice(0, 80)); }}>
            <input name="name" autoFocus required placeholder="Folder name" className={input} /><Button className="w-full">Create folder</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
