// Gestione partite: sincronizza da football-data.org oppure inserisci/modifica a mano.
import { sb, esc, toast, token, badge, toLocalInput, fromLocalInput, modal } from "/admin/core.js";

const COMPS = ["Serie A", "Coppa Italia", "UEFA Europa League", "UEFA Champions League", "UEFA Conference League", "Supercoppa", "Amichevole"];
const ST = { scheduled: "Da giocare", live: "In corso", finished: "Finita", postponed: "Rinviata", cancelled: "Annullata" };
const fmt = (iso) => new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default async function (root) {
  const { data } = await sb.from("matches").select("*").order("kickoff", { ascending: false }).limit(300);
  const ms = data || [];
  root.innerHTML = `
    <div class="pagehead"><div><h1>Partite</h1><p class="sub">Il calendario si aggiorna da solo da football-data.org (se hai impostato il token). Qui puoi correggerlo o aggiungere partite a mano (amichevoli, coppe non coperte…).</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn gold" id="sync">🔄 Aggiorna da football-data</button><button class="btn" id="add">＋ Aggiungi partita</button></div></div>
    <div class="panel tablewrap"><table class="t"><thead><tr><th>Data</th><th>Partita</th><th>Risultato</th><th>Competizione</th><th>Stato</th><th></th></tr></thead><tbody>
    ${ms.map((m) => `<tr data-id="${m.id}"><td>${fmt(m.kickoff)}</td><td><b>${esc(m.home_team)}</b> – <b>${esc(m.away_team)}</b></td>
      <td>${m.home_score != null ? `${m.home_score} – ${m.away_score}` : "—"}</td><td>${esc(m.competition)}${m.round ? `<br><small>${esc(m.round)}</small>` : ""}</td>
      <td><span class="badge ${m.status === "live" ? "b-live" : m.status === "finished" ? "b-published" : "b-draft"}">${ST[m.status]}</span>${m.external_id ? ` <small title="Sincronizzata automaticamente">🔗</small>` : ""}</td>
      <td style="text-align:right;white-space:nowrap"><button class="btn ghost sm" data-a="edit">Modifica</button> <button class="btn ghost sm" data-a="del">✕</button></td></tr>`).join("") || `<tr><td colspan="6" class="empty-s">Nessuna partita. Premi “Aggiorna da football-data” o aggiungine una a mano.</td></tr>`}
    </tbody></table></div>
    <p class="sub" style="margin-top:12px">🔗 = partita sincronizzata: se la modifichi a mano, la prossima sincronizzazione può riscriverla.</p>`;

  root.querySelector("#sync").addEventListener("click", async (e) => {
    e.target.disabled = true; e.target.textContent = "Aggiorno…";
    try {
      const r = await fetch("/api/matches", { method: "POST", headers: { Authorization: "Bearer " + (await token()) } });
      const j = await r.json();
      toast(j.ok ? `Sincronizzate ${j.count} partite ✓` : "Non riuscita: " + (j.reason || j.error), j.ok ? "ok" : "err");
      if (j.ok) return import("/admin/v-matches.js").then((m) => m.default(root));
    } catch { toast("Servizio non raggiungibile (funziona solo sul sito online su Vercel).", "err"); }
    e.target.disabled = false; e.target.textContent = "🔄 Aggiorna da football-data";
  });
  root.querySelector("#add").addEventListener("click", () => form(null, root));
  root.querySelector("tbody").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return; const id = b.closest("tr").dataset.id;
    if (b.dataset.a === "edit") return form(ms.find((m) => m.id === id), root);
    if (!confirm("Eliminare questa partita?")) return;
    const { error } = await sb.from("matches").delete().eq("id", id); if (error) return toast(error.message, "err");
    toast("Partita eliminata"); import("/admin/v-matches.js").then((m) => m.default(root));
  });
}

function form(m, root) {
  const x = m || { kickoff: null, competition: "Serie A", round: "", home_team: "AS Roma", away_team: "", home_score: null, away_score: null, status: "scheduled", venue: "", home_crest: "", away_crest: "" };
  const md = modal(`<h2 style="margin-top:0">${m ? "Modifica partita" : "Nuova partita"}</h2><form id="mf" class="formgrid" style="grid-template-columns:1fr 1fr">
    <div style="grid-column:1/-1"><label class="l">Data e ora</label><input class="f" type="datetime-local" name="kickoff" required value="${toLocalInput(x.kickoff)}"></div>
    <div><label class="l">Squadra di casa</label><input class="f" name="home_team" required value="${esc(x.home_team)}"></div><div><label class="l">Squadra ospite</label><input class="f" name="away_team" required value="${esc(x.away_team)}"></div>
    <div><label class="l">Gol casa</label><input class="f" type="number" min="0" name="home_score" value="${x.home_score ?? ""}"></div><div><label class="l">Gol ospite</label><input class="f" type="number" min="0" name="away_score" value="${x.away_score ?? ""}"></div>
    <div><label class="l">Competizione</label><input class="f" name="competition" list="comps" required value="${esc(x.competition)}"><datalist id="comps">${COMPS.map((c) => `<option value="${c}">`).join("")}</datalist></div>
    <div><label class="l">Turno</label><input class="f" name="round" placeholder="Giornata 17" value="${esc(x.round || "")}"></div>
    <div><label class="l">Stato</label><select class="f" name="status">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === x.status ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    <div><label class="l">Stadio</label><input class="f" name="venue" placeholder="Stadio Olimpico" value="${esc(x.venue || "")}"></div>
    <div><label class="l">Stemma casa (URL, facoltativo)</label><input class="f" name="home_crest" value="${esc(x.home_crest || "")}"></div><div><label class="l">Stemma ospite (URL, facoltativo)</label><input class="f" name="away_crest" value="${esc(x.away_crest || "")}"></div>
    <div style="grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn ghost" data-c>Annulla</button><button class="btn">Salva</button></div></form>`);
  md.el.querySelector("[data-c]").onclick = md.close;
  md.el.querySelector("#mf").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target).entries()), n = (v) => (v === "" ? null : Number(v));
    const row = { kickoff: fromLocalInput(f.kickoff), competition: f.competition.trim(), round: f.round.trim() || null, home_team: f.home_team.trim(), away_team: f.away_team.trim(),
      home_score: n(f.home_score), away_score: n(f.away_score), status: f.status, venue: f.venue.trim() || null, home_crest: f.home_crest.trim() || null, away_crest: f.away_crest.trim() || null, updated_at: new Date().toISOString() };
    const { error } = m ? await sb.from("matches").update(row).eq("id", m.id) : await sb.from("matches").insert(row);
    if (error) return toast(error.message, "err");
    md.close(); toast("Partita salvata ✓"); import("/admin/v-matches.js").then((mod) => mod.default(root));
  });
}
