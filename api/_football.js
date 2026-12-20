// Logica condivisa per le partite (il file inizia con "_": Vercel non lo espone come endpoint).
// Variabili d'ambiente su Vercel:
//   SUPABASE_URL, SUPABASE_ANON_KEY            (come le altre funzioni)
//   SUPABASE_SERVICE_ROLE_KEY                  (SOLO server: serve a scrivere le partite)
//   FOOTBALL_DATA_TOKEN                        (gratis su football-data.org; senza, il calendario si gestisce a mano dall'admin)
//   FOOTBALL_TEAM_ID                           (facoltativa, default 100 = AS Roma)

const SB = () => process.env.SUPABASE_URL;
const ANON = () => process.env.SUPABASE_ANON_KEY;
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
const hdr = (key, extra = {}) => ({ apikey: key, Authorization: "Bearer " + key, ...extra });

const STATUS = { SCHEDULED: "scheduled", TIMED: "scheduled", IN_PLAY: "live", PAUSED: "live", FINISHED: "finished", AWARDED: "finished",
                 POSTPONED: "postponed", SUSPENDED: "postponed", CANCELLED: "cancelled" };

/** Verifica che il token Supabase appartenga a un membro dello staff (admin o redattore). */
async function verifyStaff(token) {
  if (!token) return false;
  const u = await fetch(`${SB()}/auth/v1/user`, { headers: hdr(ANON(), { Authorization: "Bearer " + token }) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!u || !u.id) return false;
  const p = await fetch(`${SB()}/rest/v1/profiles?id=eq.${u.id}&select=role`, { headers: hdr(ANON(), { Authorization: "Bearer " + token }) }).then((r) => r.json()).catch(() => []);
  return !!(p[0] && (p[0].role === "admin" || p[0].role === "editor"));
}

const iso = (d) => d.toISOString().slice(0, 10);
const roundLabel = (m) => m.matchday ? `Giornata ${m.matchday}` : (m.stage ? String(m.stage).replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : null);

/** Scarica le partite della squadra da football-data.org e le salva (upsert per external_id). */
async function syncMatches() {
  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token || !SERVICE()) return { ok: false, reason: "FOOTBALL_DATA_TOKEN o SUPABASE_SERVICE_ROLE_KEY mancanti" };
  const team = process.env.FOOTBALL_TEAM_ID || "100";
  const now = Date.now();
  const url = `https://api.football-data.org/v4/teams/${team}/matches?dateFrom=${iso(new Date(now - 220 * 864e5))}&dateTo=${iso(new Date(now + 260 * 864e5))}&limit=200`;
  const r = await fetch(url, { headers: { "X-Auth-Token": token }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) return { ok: false, reason: `football-data.org ha risposto ${r.status}` };
  const data = await r.json();
  // Solo partite della Roma (l'ID squadra deve comparire come casa o ospite)
  const rows = (data.matches || []).filter((m) => String(m.homeTeam?.id) === String(team) || String(m.awayTeam?.id) === String(team)).map((m) => ({
    external_id: m.id,
    kickoff: m.utcDate,
    competition: (m.competition && m.competition.name) || "Partita",
    round: roundLabel(m),
    home_team: (m.homeTeam && (m.homeTeam.shortName || m.homeTeam.name)) || "—",
    away_team: (m.awayTeam && (m.awayTeam.shortName || m.awayTeam.name)) || "—",
    home_crest: (m.homeTeam && m.homeTeam.crest) || null,
    away_crest: (m.awayTeam && m.awayTeam.crest) || null,
    home_score: m.score && m.score.fullTime ? m.score.fullTime.home : null,
    away_score: m.score && m.score.fullTime ? m.score.fullTime.away : null,
    status: STATUS[m.status] || "scheduled",
    venue: m.venue || null,
    updated_at: new Date().toISOString(),
  }));
  if (!rows.length) return { ok: true, count: 0 };
  const w = await fetch(`${SB()}/rest/v1/matches?on_conflict=external_id`, {
    method: "POST",
    headers: hdr(SERVICE(), { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify(rows),
  });
  if (!w.ok) return { ok: false, reason: "Scrittura su Supabase fallita: " + (await w.text()).slice(0, 200) };
  return { ok: true, count: rows.length };
}

/** Sincronizza solo se i dati sono "vecchi": 2 minuti se c'è una partita in corso/imminente, altrimenti 30. */
async function syncIfStale(matches) {
  if (!process.env.FOOTBALL_DATA_TOKEN || !SERVICE()) return false;
  const now = Date.now();
  const hot = matches.some((m) => m.status === "live" || (new Date(m.kickoff).getTime() - now < 15 * 60e3 && now - new Date(m.kickoff).getTime() < 3.5 * 3600e3 && m.status !== "finished"));
  const maxAge = (hot ? 2 : 30) * 60e3;
  const cur = await fetch(`${SB()}/rest/v1/site_settings?key=eq.matches_sync&select=value`, { headers: hdr(SERVICE()) }).then((r) => r.json()).catch(() => []);
  const last = cur[0] && cur[0].value && cur[0].value.at ? new Date(cur[0].value.at).getTime() : 0;
  if (now - last < maxAge) return false;
  // Segna subito il tentativo (evita raffiche di chiamate parallele), poi sincronizza
  await fetch(`${SB()}/rest/v1/site_settings?on_conflict=key`, {
    method: "POST", headers: hdr(SERVICE(), { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify([{ key: "matches_sync", value: { at: new Date().toISOString() } }]),
  }).catch(() => {});
  const res = await syncMatches().catch((e) => ({ ok: false, reason: e.message }));
  return !!res.ok;
}

async function readMatches() {
  const r = await fetch(`${SB()}/rest/v1/matches?select=*&order=kickoff.asc&limit=500`, { headers: hdr(ANON()) });
  return r.ok ? r.json() : [];
}

module.exports = { verifyStaff, syncMatches, syncIfStale, readMatches };
