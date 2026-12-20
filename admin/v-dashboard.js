import { sb, esc, me, badge, fmtViews, fmtDateTime } from "/admin/core.js";

const count = (q) => q.then((r) => r.count ?? 0);
const head = (t, f) => sb.from(t).select("*", { count: "exact", head: true });

export default async function (root) {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const [pub, sched, draft, views7, pend, byDay, top, drafts, nextMatch, paper] = await Promise.all([
    count(head("posts").eq("status", "published")), count(head("posts").eq("status", "scheduled")), count(head("posts").eq("status", "draft")),
    count(head("post_views").gte("created_at", weekAgo)), count(head("comments").eq("approved", false)),
    sb.rpc("views_by_day", { p_days: 14 }).then((r) => r.data || []),
    sb.from("posts").select("id,title,views,slug,status").order("views", { ascending: false }).limit(6).then((r) => r.data || []),
    sb.from("posts").select("id,title,updated_at").eq("status", "draft").order("updated_at", { ascending: false }).limit(5).then((r) => r.data || []),
    sb.from("matches").select("*").gte("kickoff", new Date().toISOString()).neq("status", "cancelled").order("kickoff").limit(1).then((r) => r.data?.[0]),
    sb.from("daily_newspapers").select("edition_date,status").order("edition_date", { ascending: false }).limit(1).then((r) => r.data?.[0]),
  ]);

  const max = Math.max(1, ...byDay.map((d) => Number(d.n)));
  const chart = byDay.length ? `<div class="chart" style="margin-bottom:24px">${byDay.map((d) => `<div class="bar" style="height:${Math.max(2, (Number(d.n) / max) * 100)}%" title="${d.day}: ${d.n}"><span>${d.n}</span><em>${String(d.day).slice(8)}</em></div>`).join("")}</div>`
    : `<p class="sub">Il grafico appare dopo le prime visite.</p>`;
  const hour = new Date().getHours();

  root.innerHTML = `
    <div class="pagehead"><div><h1>Ciao ${esc((me.name || "").split(/[ @]/)[0])} 👋</h1><p class="sub">${hour < 13 ? "Buongiorno" : hour < 19 ? "Buon pomeriggio" : "Buonasera"}: ecco la situazione di Romanews24.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="#/posts/new">✍️ Nuova notizia</a><a class="btn gold" href="#/paper">🗞️ Giornale</a></div></div>
    <div class="kpis">
      <div class="kpi"><b>${pub}</b><span>Notizie pubblicate</span></div><div class="kpi"><b>${sched}</b><span>Programmate</span></div>
      <div class="kpi"><b>${draft}</b><span>Bozze</span></div><div class="kpi"><b>${fmtViews(views7)}</b><span>Visite ultimi 7 giorni</span></div>
      <a class="kpi" href="#/comments" style="text-decoration:none;color:inherit"><b>${pend}</b><span>Commenti da moderare</span></a></div>
    <div class="cols2">
      <div class="stack">
        <div class="panel"><h2>Visite negli ultimi 14 giorni</h2>${chart}</div>
        <div class="panel"><h2>Le più lette</h2><div class="list">${top.map((p, i) => `<div class="it"><div>${i + 1}. <a href="#/posts/${p.id}">${esc(p.title)}</a></div>${badge(p.status)}<span>👁 ${fmtViews(p.views)}</span></div>`).join("") || `<p class="sub">Nessuna notizia.</p>`}</div></div>
      </div>
      <div class="stack">
        <div class="panel"><h2>Da fare oggi</h2><div class="list">
          <div class="it"><div>${pend ? `<a href="#/comments">Modera ${pend} ${pend === 1 ? "commento" : "commenti"}</a>` : "Commenti: tutto a posto ✓"}</div></div>
          <div class="it"><div>${paper ? `Ultimo giornale: <a href="#/paper">${esc(paper.edition_date)}</a>` : `<a href="#/paper">Genera il primo giornale</a>`}</div>${paper ? badge(paper.status) : ""}</div>
          <div class="it"><div>${draft ? `<a href="#/posts">Hai ${draft} ${draft === 1 ? "bozza" : "bozze"} da completare</a>` : "Nessuna bozza in sospeso ✓"}</div></div>
        </div></div>
        <div class="panel"><h2>Prossima partita</h2>${nextMatch ? `<p style="margin:0;font-weight:800;font-size:17px">${esc(nextMatch.home_team)} – ${esc(nextMatch.away_team)}</p><p class="sub">${esc(nextMatch.competition)} · ${fmtDateTime(nextMatch.kickoff)}</p>` : `<p class="sub">Nessuna partita in calendario.</p>`}<a class="btn ghost sm" href="#/matches">Gestisci partite</a></div>
        <div class="panel"><h2>Bozze recenti</h2><div class="list">${drafts.map((p) => `<div class="it"><div><a href="#/posts/${p.id}">${esc(p.title || "(senza titolo)")}</a></div><small>${fmtDateTime(p.updated_at)}</small></div>`).join("") || `<p class="sub">Nessuna bozza.</p>`}</div></div>
      </div>
    </div>`;
  import("/admin/v-widgets.js").then((m) => m.default(root)).catch((e) => console.warn(e));
}
