// POST /api/suggest  { url }  ->  { title, excerpt, image, sourceUrl }
// Sistema di SUGGERIMENTO: legge solo i metadati pubblici Open Graph (titolo, descrizione, immagine) di UN link
// incollato dallo staff. Non copia il testo dell'articolo e non fa crawling: la notizia si scrive con parole proprie
// citando la fonte. Solo staff loggato (si verifica il token Supabase). Blocca indirizzi interni (SSRF).
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Metodo non consentito" });
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;

  // Verifica che sia staff: con il suo token la RLS gli lascia leggere solo il proprio profilo
  const u = token && await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: "Bearer " + token } }).then((r) => (r.ok ? r.json() : null));
  const prof = u && await fetch(`${base}/rest/v1/profiles?id=eq.${u.id}&select=role`, { headers: { apikey: key, Authorization: "Bearer " + token } }).then((r) => r.json());
  if (!prof || !prof[0]) return res.status(401).json({ error: "Non autorizzato" });

  let target;
  try { target = new URL((req.body || {}).url); } catch { return res.status(400).json({ error: "URL non valido" }); }
  const host = target.hostname;
  if (!/^https?:$/.test(target.protocol) || host === "localhost" || !host.includes(".") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(host) || host.endsWith(".internal") || host.endsWith(".local")) {
    return res.status(400).json({ error: "Indirizzo non consentito" });
  }
  try {
    const r = await fetch(target, { headers: { "User-Agent": "Romanews24-Suggest/1.0 (redazione)" }, signal: AbortSignal.timeout(8000) });
    const html = (await r.text()).slice(0, 300000);
    const meta = (p) => (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)["']`, "i")) ||
                         html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${p}["']`, "i")) || [])[1] || "";
    const dec = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    res.status(200).json({
      title: dec(meta("og:title") || (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || ""),
      excerpt: dec(meta("og:description") || meta("description")), image: meta("og:image"), sourceUrl: target.toString(),
    });
  } catch {
    res.status(200).json({ title: "", excerpt: "", image: "", sourceUrl: target.toString(), fallback: true }); // fallback manuale
  }
};
