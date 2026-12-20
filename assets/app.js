// Libreria condivisa del sito pubblico (ES module). Nessuna build: gira direttamente nel browser.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const C = window.RN_CONFIG;
export const sb = createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
export const PAGE_SIZE = 12;
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const fmtDateTime = (iso) => iso ? new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(iso)) : "";
export const fmtLong = (d) => new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" }).format(new Date(d + (d.length === 10 ? "T12:00:00" : "")));
export const fmtViews = (n) => n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "k" : String(n ?? 0);
export const qs = (k) => new URLSearchParams(location.search).get(k);

const POST_SELECT = "*, categories(id,name,slug,color)";

export async function getFeed({ page = 0, cat, tag, q } = {}) {
  let query = sb.from("posts").select(POST_SELECT).order("publish_at", { ascending: false }).range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (cat) {
    const { data: c } = await sb.from("categories").select("id").eq("slug", cat).maybeSingle();
    if (!c) return [];
    query = query.eq("category_id", c.id);
  }
  if (tag) {
    const { data: rows } = await sb.from("post_tags").select("post_id, tags!inner(slug)").eq("tags.slug", tag);
    const ids = (rows || []).map((r) => r.post_id);
    if (!ids.length) return [];
    query = query.in("id", ids);
  }
  if (q) query = query.textSearch("search", q, { type: "websearch", config: "italian" });
  const { data } = await query;
  return data || [];
}

export function cardHTML(p) {
  const img = p.card_image || p.cover_url;
  return `<a class="card" href="/news/${esc(p.slug)}">
    <div class="photo">${img ? `<img loading="lazy" src="${esc(img)}" alt="${esc(p.title)}">` : ""}
      ${p.categories ? `<span class="tag">${esc(p.categories.name)}</span>` : ""}
      <h2>${esc(p.title)}</h2></div>
    <div class="meta">${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ""}<div><time>${fmtDateTime(p.publish_at)}</time><span>👁 ${fmtViews(p.views)}</span></div></div></a>`;
}

/** Impaginazione "quotidiano" del Giornale del Giorno (usata da giornale.html). */
export function newspaperHTML(paper) {
  const { headline: h, featured = [], briefs = [] } = paper.layout || {};
  const link = (it, inner) => `<a href="/news/id/${esc(it.postId)}">${inner}</a>`;
  return `<div class="paper">
    <div class="masthead"><div class="name">Romanews24</div>
      <div class="strip"><span>${esc(paper.title)}</span><span>${fmtLong(paper.edition_date)}</span><span>Edizione del mattino</span></div></div>
    ${h ? `<div class="lead-row"><div>${link(h, `<h2>${esc(h.title)}</h2><p style="font-size:18px;margin:12px 0 0">${esc(h.summary)}</p>`)}</div>
      ${h.image ? `<img src="${esc(h.image)}" alt="" style="aspect-ratio:4/3">` : ""}</div>` : ""}
    ${featured.length ? `<div class="cols">${featured.map((f) => `<div>
      ${f.image ? `<img src="${esc(f.image)}" alt="" style="aspect-ratio:16/9;margin-bottom:8px">` : ""}
      ${f.category ? `<div class="kicker">${esc(f.category)}</div>` : ""}
      ${link(f, `<h3>${esc(f.title)}</h3><p style="font-size:14px;margin:4px 0">${esc(f.summary)}</p>`)}</div>`).join("")}</div>` : ""}
    ${briefs.length ? `<div class="brief-title">In breve</div><div class="cols" style="margin-top:0;font-size:14px">${briefs.map((b) =>
      `<div>${link(b, `<strong class="serif">${esc(b.title)}.</strong> ${esc((b.summary || "").slice(0, 140))}`)}</div>`).join("")}</div>` : ""}
  </div>`;
}

/** Header, footer, banner breaking e tema chiaro/scuro. Chiamata da ogni pagina. */
export async function mountChrome() {
  const saved = (() => { try { return localStorage.getItem("theme"); } catch { return null; } })();
  if (saved === "dark") document.documentElement.dataset.theme = "dark";

  const [{ data: cats }, { data: br }] = await Promise.all([
    sb.from("categories").select("name,slug").order("sort_order"),
    sb.from("site_settings").select("value").eq("key", "breaking").maybeSingle(),
  ]);
  const b = br?.value;
  const header = $("#site-header");
  if (header) header.innerHTML = `
    ${b?.active && b.text ? `<div class="breaking"><span>Ultim'ora</span>${b.href ? `<a href="${esc(b.href)}">${esc(b.text)}</a>` : esc(b.text)}</div>` : ""}
    <header class="site-header"><div class="bar">
      <a class="logo" href="/">ROMA<b>NEWS</b>24</a>
      <form action="/" method="get"><input name="q" placeholder="Cerca notizie…" aria-label="Cerca"></form>
      <nav class="mainnav"><a href="/partite">⚽ Partite</a><a class="btn-gold" href="/giornale">Giornale</a></nav>
      <a class="btn-login" href="/admin/">🔐 Login staff</a>
      <button class="theme" id="theme" aria-label="Cambia tema">🌙</button></div>
      <nav class="cats">${(cats || []).map((c) => `<a href="/?cat=${esc(c.slug)}">${esc(c.name)}</a>`).join("")}</nav></header>`;
  import("/assets/modern.js");
  $("#theme")?.addEventListener("click", () => {
    const dark = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
  });

  const footer = $("#site-footer");
  if (footer) footer.innerHTML = `<footer class="site-footer"><div class="grid">
    <div><div class="logo" style="font-size:26px">ROMA<b>NEWS</b>24</div><p style="opacity:.7">Il portale di notizie dedicato interamente alla AS Roma. Sito non ufficiale.</p></div>
    <div><h4>Seguici</h4>${Object.entries(C.SOCIAL || {}).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`).join("")}</div>
    <div><h4>Info</h4><a href="/chi-siamo">Chi siamo</a><a href="/contatti">Contatti</a><a href="/privacy">Privacy Policy</a><a href="/cookie">Cookie Policy</a></div>
    </div><div class="copy">© ${new Date().getFullYear()} Romanews24</div></footer>`;
}
