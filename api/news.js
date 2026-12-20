// Funzione Vercel (Node): /news/<slug>  ->  pagina articolo con HTML completo lato server.
// Motivo: Google, WhatsApp, Instagram, X e TikTok NON eseguono JavaScript quando leggono i meta tag Open Graph,
// quindi titolo, descrizione e immagine (la card!) devono essere già nell'HTML.
// Variabili d'ambiente richieste su Vercel: SUPABASE_URL, SUPABASE_ANON_KEY, SITE_URL.
const md = require("../assets/md.js");
const esc = md.esc;

const SB = () => process.env.SUPABASE_URL;
const headers = () => ({ apikey: process.env.SUPABASE_ANON_KEY, Authorization: "Bearer " + process.env.SUPABASE_ANON_KEY });
const rest = async (path) => {
  const r = await fetch(`${SB()}/rest/v1/${path}`, { headers: headers() });
  return r.ok ? r.json() : [];
};
const fmt = (iso) => iso ? new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(iso)) : "";
const attr = (s) => esc(s || "");

module.exports = async (req, res) => {
  const { slug, id } = req.query;
  const site = (process.env.SITE_URL || "https://www.romanews24.it").replace(/\/$/, "");

  // /news/id/<uuid> -> redirect allo slug (usato dal Giornale)
  if (id) {
    const rows = /^[0-9a-f-]{36}$/i.test(id) ? await rest(`posts?id=eq.${id}&select=slug`) : [];
    res.statusCode = 302; res.setHeader("Location", rows[0] ? `/news/${rows[0].slug}` : "/"); return res.end();
  }

  const safeSlug = String(slug || "").replace(/[^a-z0-9-]/gi, "");
  const rows = safeSlug ? await rest(`posts?slug=eq.${safeSlug}&select=*,categories(name,slug)`) : [];
  const post = rows[0];
  // Se il server non riesce a leggere la notizia (es. variabili Vercel mancanti), passa alla versione che legge da config.js
  if (!post && safeSlug) { res.statusCode = 302; res.setHeader("Location", "/article?slug=" + safeSlug); return res.end(); }
  if (!post) { res.statusCode = 404; res.setHeader("Content-Type", "text/html; charset=utf-8"); return res.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/assets/style.css"><div class="wrap empty"><h1>Notizia non trovata</h1><a href="/">Torna alla home</a></div>'); }

  const url = `${site}/news/${post.slug}`;
  const ogImage = post.card_image || post.cover_url || "";
  const desc = post.excerpt || (post.content || "").replace(/\s+/g, " ").slice(0, 155);
  const ld = { "@context": "https://schema.org", "@type": "NewsArticle", headline: post.title, datePublished: post.publish_at, dateModified: post.updated_at, image: ogImage ? [ogImage] : undefined, publisher: { "@type": "Organization", name: "Romanews24" } };
  const u = encodeURIComponent(url), t = encodeURIComponent(post.title);
  const share = [["WhatsApp", `https://wa.me/?text=${t}%20${u}`], ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`], ["X", `https://twitter.com/intent/tweet?url=${u}&text=${t}`], ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`]]
    .map(([n, h]) => `<a class="pill" href="${attr(h)}" target="_blank" rel="noopener noreferrer">${n}</a>`).join("");
  let host = ""; try { host = post.source_url ? new URL(post.source_url).hostname : ""; } catch {}

  const html = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(post.title)} | Romanews24</title>
<meta name="description" content="${attr(desc)}">
<link rel="canonical" href="${attr(url)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Romanews24"><meta property="og:locale" content="it_IT">
<meta property="og:title" content="${attr(post.title)}"><meta property="og:description" content="${attr(desc)}"><meta property="og:url" content="${attr(url)}">
${ogImage ? `<meta property="og:image" content="${attr(ogImage)}">` : ""}
<meta property="article:published_time" content="${attr(post.publish_at)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${attr(post.title)}"><meta name="twitter:description" content="${attr(desc)}">${ogImage ? `<meta name="twitter:image" content="${attr(ogImage)}">` : ""}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;800&family=Playfair+Display:wght@700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css"><script src="/config.js"></script></head>
<body><div id="site-header"></div>
<main class="wrap"><article class="article" id="article" data-post-id="${attr(post.id)}" data-category-id="${attr(post.category_id)}" data-url="${attr(url)}">
  ${post.categories ? `<a class="cat" href="/?cat=${attr(post.categories.slug)}">${esc(post.categories.name)}</a>` : ""}
  <h1>${esc(post.title)}</h1>
  <div class="meta"><time>${fmt(post.publish_at)}</time><span id="views">👁 ${post.views}</span></div>
  ${post.excerpt ? `<p class="lead">${esc(post.excerpt)}</p>` : ""}
  ${post.cover_url ? `<img class="cover" src="${attr(post.cover_url)}" alt="${attr(post.title)}">` : ""}
  <div class="body prose">${md(post.content)}</div>
  ${(post.gallery || []).length ? `<div class="gallery">${post.gallery.map((g) => `<img loading="lazy" src="${attr(g)}" alt="">`).join("")}</div>` : ""}
  ${host ? `<p style="font-size:14px;opacity:.6">Fonte: <a href="${attr(post.source_url)}" rel="nofollow noopener" target="_blank">${esc(host)}</a></p>` : ""}
  <div id="tags" class="pills"></div>
  <section class="block"><div class="pills"><strong>Condividi:</strong>${share}<button class="pill gold" id="copy">Copia link</button></div>
    <div class="pills" id="reactions"></div></section>
  <section class="block"><h2 class="display" style="font-size:22px">Commenti</h2><div id="comments"></div>
    <form id="cform" style="margin-top:12px;display:grid;gap:8px"><input class="f" name="name" placeholder="Il tuo nome" maxlength="40" required>
      <input name="website" tabindex="-1" autocomplete="off" style="display:none"><textarea class="f" name="body" rows="3" maxlength="1000" placeholder="Scrivi un commento (sarà pubblicato dopo moderazione)" required></textarea>
      <div><button class="pill">Invia</button> <span id="cmsg" style="font-size:14px"></span></div></form></section>
  <section class="block"><h2 class="display" style="font-size:22px">Notizie correlate</h2><div class="grid" id="related"></div></section>
</article></main><div id="site-footer"></div>
<script type="module" src="/assets/article.js"></script></body></html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
  res.status(200).send(html);
};
