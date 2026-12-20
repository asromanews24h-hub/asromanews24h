// Calendario e risultati della Roma: dati da /api/matches (che si sincronizza da football-data.org)
// con ripiego sulla tabella `matches` di Supabase (partite inserite a mano dallo staff).
import { sb, esc } from "/assets/app.js";

const ROMA = /\broma\b/i;
const fmtDay = (iso) => new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" }).format(new Date(iso));
const fmtTime = (iso) => new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(iso));
const fmtMonth = (iso) => new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "Europe/Rome" }).format(new Date(iso));

export async function fetchMatches() {
  try {
    const r = await fetch("/api/matches");
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.matches)) return j.matches; }
  } catch {}
  const { data } = await sb.from("matches").select("*").order("kickoff");
  return data || [];
}

/** Vista "dalla parte della Roma": avversario, casa/trasferta, gol fatti/subiti, esito V/N/P. */
export function view(m) {
  const romaHome = ROMA.test(m.home_team) || !ROMA.test(m.away_team);
  const hasScore = m.home_score != null && m.away_score != null;
  const f = romaHome ? m.home_score : m.away_score, a = romaHome ? m.away_score : m.home_score;
  let res = null;
  if (hasScore && (m.status === "finished" || m.status === "live")) res = f > a ? "V" : f < a ? "P" : "N";
  return { romaHome, hasScore, f, a, res, opp: romaHome ? m.away_team : m.home_team };
}

export function crest(name, url) {
  const ini = esc(String(name || "?").replace(/^(AS|AC|FC|US|SS|SSC|ACF|UC)\s+/i, "").slice(0, 3).toUpperCase());
  return `<span class="crest"><b>${ini}</b>${url ? `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
}

const upcoming = (ms) => ms.filter((m) => m.status === "scheduled" || m.status === "live" || (m.status === "postponed")).filter((m) => new Date(m.kickoff).getTime() > Date.now() - 3.5 * 3600e3 || m.status === "live");
const results = (ms) => ms.filter((m) => m.status === "finished").sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff));

const scoreBox = (m) => {
  if (m.status === "live") return `<span class="score live">${m.home_score ?? 0} – ${m.away_score ?? 0}</span>`;
  if (m.status === "finished") return `<span class="score">${m.home_score ?? "–"} – ${m.away_score ?? "–"}</span>`;
  if (m.status === "postponed" || m.status === "cancelled") return `<span class="score off">${m.status === "postponed" ? "Rinviata" : "Annullata"}</span>`;
  return `<span class="score time">${fmtTime(m.kickoff)}</span>`;
};

/** Riga compatta di una partita (calendario e risultati). */
export function rowHTML(m, { showComp = true } = {}) {
  const v = view(m);
  return `<div class="mrow ${m.status === "live" ? "is-live" : ""}">
    <div class="when"><b>${fmtDay(m.kickoff)}</b>${m.status === "live" ? `<span class="livepill">LIVE</span>` : `<small>${fmtTime(m.kickoff)}</small>`}</div>
    <div class="teams">
      <span class="t home ${ROMA.test(m.home_team) ? "roma" : ""}"><span class="nm">${esc(m.home_team)}</span> ${crest(m.home_team, m.home_crest)}</span>
      ${scoreBox(m)}
      <span class="t away ${ROMA.test(m.away_team) ? "roma" : ""}">${crest(m.away_team, m.away_crest)} <span class="nm">${esc(m.away_team)}</span></span>
    </div>
    <div class="comp">${showComp ? esc(m.competition) : ""}${m.round ? `<small>${esc(m.round)}</small>` : ""}${v.res ? `<i class="res r${v.res}">${v.res}</i>` : ""}</div>
  </div>`;
}

/** Scheda grande della prossima partita (o di quella in corso) con conto alla rovescia. */
export function heroHTML(m) {
  if (!m) return `<div class="mhero empty"><p>Calendario in aggiornamento ⚽</p></div>`;
  const live = m.status === "live";
  return `<div class="mhero ${live ? "is-live" : ""}" data-kick="${esc(m.kickoff)}">
    <div class="mh-top"><span class="chip">${esc(m.competition)}${m.round ? " · " + esc(m.round) : ""}</span>${live ? `<span class="livepill">● LIVE</span>` : `<span class="chip ghost">Prossima partita</span>`}</div>
    <div class="mh-main">
      <div class="mh-team">${crest(m.home_team, m.home_crest)}<strong>${esc(m.home_team)}</strong></div>
      <div class="mh-mid">${live || m.status === "finished" ? `<div class="bigscore">${m.home_score ?? 0}<i>–</i>${m.away_score ?? 0}</div>` : `<div class="vs">VS</div>`}
        <div class="mh-date">${fmtDay(m.kickoff)} · ${fmtTime(m.kickoff)}</div></div>
      <div class="mh-team">${crest(m.away_team, m.away_crest)}<strong>${esc(m.away_team)}</strong></div>
    </div>
    <div class="mh-foot">${m.venue ? `<span>📍 ${esc(m.venue)}</span>` : "<span></span>"}<span class="countdown" data-cd>${live ? "In corso" : ""}</span></div>
  </div>`;
}

function tickCountdown(root) {
  const el = root.querySelector("[data-cd]"), box = root.querySelector("[data-kick]");
  if (!el || !box || box.classList.contains("is-live")) return;
  const upd = () => {
    const ms = new Date(box.dataset.kick) - Date.now();
    if (ms <= 0) { el.textContent = "Sta per iniziare…"; return; }
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, mi = Math.floor(ms / 6e4) % 60;
    el.textContent = `Mancano ${d ? d + "g " : ""}${String(h).padStart(2, "0")}h ${String(mi).padStart(2, "0")}m`;
  };
  upd(); setInterval(upd, 30000);
}

/** Widget per la home: prossima partita + ultimi risultati + prossimi impegni. Si aggiorna ogni minuto se c'è una partita live. */
export async function mountMatchesWidget(el) {
  async function draw(first) {
    const ms = await fetchMatches();
    const up = upcoming(ms), res = results(ms);
    const next = up[0];
    el.innerHTML = `<div class="mgrid">
      <div>${heroHTML(next)}</div>
      <div class="mlist"><h3>Ultimi risultati</h3>${res.slice(0, 4).map((m) => rowHTML(m, { showComp: false })).join("") || `<p class="muted">Ancora nessun risultato.</p>`}</div>
    </div>
    ${up.length > 1 ? `<div class="mscroll">${up.slice(1, 7).map((m) => { const v = view(m); return `<div class="mini"><small>${fmtDay(m.kickoff)} · ${fmtTime(m.kickoff)}</small>${crest(v.opp, v.romaHome ? m.away_crest : m.home_crest)}<b>${esc(v.opp)}</b><em>${v.romaHome ? "Casa" : "Trasferta"} · ${esc(m.competition)}</em></div>`; }).join("")}</div>` : ""}`;
    tickCountdown(el);
    if (first && next?.status === "live") setInterval(() => draw(false), 60000);
  }
  await draw(true);
}

export { upcoming, results, fmtMonth };
