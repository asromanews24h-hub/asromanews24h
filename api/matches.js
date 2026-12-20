// GET /api/matches
//   -> { matches: [...], configured: bool, synced: bool }   (pubblico, in cache 60 s sulla CDN di Vercel)
// POST /api/matches   (header Authorization: Bearer <token staff>)
//   -> forza la sincronizzazione ora (bottone "Aggiorna da football-data" nell'admin)
const { verifyStaff, syncMatches, syncIfStale, readMatches } = require("./_football");

module.exports = async (req, res) => {
  try {
    if (req.method === "POST") {
      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      if (!(await verifyStaff(token))) return res.status(401).json({ error: "Non autorizzato" });
      const result = await syncMatches();
      return res.status(result.ok ? 200 : 400).json(result);
    }
    let matches = await readMatches();
    const synced = await syncIfStale(matches);
    if (synced) matches = await readMatches();
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.status(200).json({ matches, synced, configured: !!process.env.FOOTBALL_DATA_TOKEN });
  } catch (e) {
    res.status(500).json({ error: e.message, matches: [] });
  }
};
