// /sitemap.xml generata dal database (notizie, categorie, edizioni del giornale pubblicate).
module.exports = async (req, res) => {
  const site = (process.env.SITE_URL || "https://www.romanews24.it").replace(/\/$/, "");
  const h = { apikey: process.env.SUPABASE_ANON_KEY, Authorization: "Bearer " + process.env.SUPABASE_ANON_KEY };
  const get = async (p) => { const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${p}`, { headers: h }); return r.ok ? r.json() : []; };
  const [posts, cats, papers] = await Promise.all([
    get("posts?select=slug,updated_at&order=publish_at.desc&limit=5000"),
    get("categories?select=slug"),
    get("daily_newspapers?select=edition_date&status=eq.published"),
  ]);
  const url = (loc, last) => `<url><loc>${loc}</loc>${last ? `<lastmod>${last.slice(0, 10)}</lastmod>` : ""}</url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    [url(site), url(site + "/giornale"), url(site + "/partite"),
     ...cats.map((c) => url(`${site}/?cat=${c.slug}`)),
     ...posts.map((p) => url(`${site}/news/${p.slug}`, p.updated_at)),
     ...papers.map((n) => url(`${site}/giornale?date=${n.edition_date}`))].join("") + `</urlset>`;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
};
