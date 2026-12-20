import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";
import { PostCard } from "@/components/post-card";
import type { Post } from "@/lib/types";

export const revalidate = 60;

export default async function HomePage() {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("posts")
    .select(
      "id,title,slug,excerpt,content,cover_image,published_at,created_at,views_count,is_breaking,category:categories(id,name,slug,color)"
    )
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(15);

  const posts = (data ?? []) as unknown as Post[];
  const breaking = posts.find((p) => p.is_breaking);
  const feed = posts.filter((p) => !breaking || p.id !== breaking.id);

  return (
    <div className="animate-rise">
      {breaking && (
        <div className="mb-6 rounded-2xl border-2 border-roma-gold bg-roma-deep px-5 py-4 text-white shadow-editorial">
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-roma-gold">
            Breaking news
          </span>
          <Link href={`/notizie/${breaking.slug}`}>
            <h2 className="display mt-1 text-2xl leading-tight md:text-3xl hover:text-roma-gold">
              {breaking.title}
            </h2>
          </Link>
        </div>
      )}

      <section className="hero-pattern relative mb-12 overflow-hidden rounded-[26px] bg-roma-deep px-7 py-12 text-white shadow-editorial md:px-14 md:py-16">
        <div className="relative z-10 max-w-3xl">
          <span className="eyebrow text-roma-gold">Il cuore giallorosso, ogni giorno</span>
          <h1 className="display mt-5 text-5xl leading-[.98] md:text-7xl">
            LA ROMA.
            <br />
            <span className="text-roma-gold">SENZA FILTRI.</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-white/70 md:text-base">
            Notizie, calciomercato, partite e tutto quello che batte al ritmo dei nostri colori.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="#ultime"
              className="inline-flex rounded-full bg-roma-gold px-6 py-3 text-xs font-black uppercase tracking-widest text-roma-deep transition hover:-translate-y-1 hover:shadow-lg"
            >
              Scopri le notizie ↓
            </Link>
            <Link
              href="/giornale"
              className="inline-flex rounded-full border border-white/30 px-6 py-3 text-xs font-black uppercase tracking-widest text-white transition hover:bg-white/10"
            >
              Giornale del giorno
            </Link>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-10 top-4 hidden h-72 w-72 rounded-full border border-roma-gold/40 shadow-[0_0_0_35px_rgba(242,189,53,.04),0_0_0_75px_rgba(242,189,53,.03)] md:block" />
        <div className="pointer-events-none absolute bottom-7 right-16 hidden display text-[120px] font-bold text-white/[.06] lg:block">
          ASR
        </div>
      </section>

      <div id="ultime" className="mb-6 flex items-end justify-between">
        <div>
          <span className="eyebrow">Dalla capitale</span>
          <h2 className="display mt-1 text-4xl text-roma-deep">ULTIME NOTIZIE</h2>
        </div>
        <Link
          href="/ricerca"
          className="text-xs font-black uppercase tracking-widest text-roma-wine hover:text-[#a67a22]"
        >
          Tutte le notizie →
        </Link>
      </div>

      {feed.length ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {feed.map((post, i) => (
            <PostCard key={post.id} post={post} featured={i === 0} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-roma-wine/30 bg-white p-12 text-center">
          <h3 className="display text-2xl text-roma-deep">La redazione sta preparando le notizie</h3>
          <p className="mt-2 text-sm text-gray-500">
            Torna presto per gli ultimi aggiornamenti giallorossi.
          </p>
        </div>
      )}
    </div>
  );
}
