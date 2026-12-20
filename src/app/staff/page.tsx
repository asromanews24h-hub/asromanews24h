import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { signOut } from "./actions";

export default async function StaffDashboard({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string; deleted?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStaff();

  const [{ count: posts }, { count: drafts }, { count: published }, { data: recent }] =
    await Promise.all([
      supabase.from("posts").select("*", { count: "exact", head: true }),
      supabase.from("posts").select("*", { count: "exact", head: true }).eq("status", "draft"),
      supabase.from("posts").select("*", { count: "exact", head: true }).eq("status", "published"),
      supabase
        .from("posts")
        .select("id,title,status,created_at,views_count,slug")
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

  return (
    <main className="min-h-screen bg-[#f7f3ed]">
      <header className="masthead">
        <div className="container flex items-center justify-between py-5">
          <Link href="/" className="display text-2xl">
            ROMA<span className="text-roma-gold">NEWS</span>24
          </Link>
          <form action={signOut}>
            <button className="rounded-full border border-white/30 px-4 py-2 text-xs font-bold">
              Esci
            </button>
          </form>
        </div>
        <div className="goldline" />
      </header>

      <div className="container py-10">
        {(sp.created || sp.updated || sp.deleted) && (
          <div className="mb-6 rounded-xl border border-roma-gold/40 bg-roma-gold/10 px-4 py-3 text-sm font-bold text-roma-deep">
            {sp.created && "Articolo creato con successo."}
            {sp.updated && "Articolo aggiornato."}
            {sp.deleted && "Articolo eliminato."}
          </div>
        )}

        <p className="eyebrow">Pannello redazione · {profile.role}</p>
        <h1 className="display mt-2 text-5xl text-roma-deep">
          CIAO, {profile.display_name ?? "REDAZIONE"}
        </h1>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Articoli totali" value={posts ?? 0} />
          <Stat label="Pubblicati" value={published ?? 0} />
          <Stat label="Bozze" value={drafts ?? 0} />
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-4">
          <h2 className="display text-3xl text-roma-deep">ULTIMI ARTICOLI</h2>
          <Link
            href="/staff/nuovo"
            className="rounded-full bg-roma-wine px-5 py-3 text-xs font-black uppercase tracking-widest text-white"
          >
            + Nuova notizia
          </Link>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border bg-white">
          {(recent ?? []).length === 0 && (
            <div className="p-8 text-center text-sm text-gray-500">
              Nessun articolo ancora. Crea la prima notizia.
            </div>
          )}
          {(recent ?? []).map((p: any) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b p-4 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <span className="font-bold text-roma-deep">{p.title}</span>
                <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-gray-500">
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 font-black uppercase">
                    {p.status}
                  </span>
                  <span>{p.views_count ?? 0} letture</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/staff/edit/${p.id}`}
                  className="rounded-lg border px-3 py-1.5 text-xs font-bold hover:bg-gray-50"
                >
                  Modifica
                </Link>
                {p.status === "published" && (
                  <Link
                    href={`/notizie/${p.slug}`}
                    className="rounded-lg border px-3 py-1.5 text-xs font-bold hover:bg-gray-50"
                    target="_blank"
                  >
                    Vedi
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickLink href="/staff/nuovo" label="Scrivi articolo" />
          <QuickLink href="/giornale" label="Giornale del giorno" />
          <QuickLink href="/" label="Vai al sito pubblico" />
          <QuickLink href="/ricerca" label="Ricerca pubblica" />
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm">
      <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">{label}</p>
      <p className="display mt-2 text-4xl text-roma-deep">{value}</p>
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-xl border bg-white px-4 py-4 text-center text-sm font-bold text-roma-deep transition hover:border-roma-gold hover:shadow-md"
    >
      {label}
    </Link>
  );
}
