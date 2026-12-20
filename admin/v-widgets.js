// Widget extra della dashboard: ognuno si può nascondere da "Personalizza" (scelta salvata nel browser).
import { sb, esc, $$, toast, modal, download, fmtViews, fmtDateTime } from "/admin/core.js";
import { countUp } from "/assets/modern.js";

const HKEY = "rn_dash_hidden", day = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.toISOString(); };
const rows = (q) => q.then((r) => r.data || []).catch(() => []);
const setting = async (key) => (await sb.from("site_settings").select("value").eq("key", key).maybeSingle()).data?.value;
const save = (key, value) => sb.from("site_settings").upsert({ key, value }, { onConflict: "key" });
const panel = (t, h) => { const d = document.createElement("div"); d.className = "panel"; d.innerHTML = `<h2>${t}</h2>${h}`; return d; };
const list = (a) => a.length ? `<div class="list">${a.join("")}</div>` : `<p class="sub">Niente da mostrare.</p>`;
const bars = (a) => { const m = Math.max(1, ...a.map((x) => x[1])); return list(a.map(([l, n]) => `<div class="it" style="display:block"><div style="display:flex;justify-content:space-between"><span>${esc(l)}</span><b>${n}</b></div><div style="height:6px;border-radius:9px;background:var(--line);margin-top:4px"><div style="height:100%;width:${(n / m) * 100}%;background:var(--gold);border-radius:9px"></div></div></div>`)); };

export default async function (root) {
  const now = Date.now(), week = new Date(now - 7 * 864e5).toISOString(), grid = document.createElement("div"); grid.className = "dashgrid"; root.append(grid);
  const add = (el) => el && grid.append(el);
  const [{ data: latest }] = [await sb.storage.from("media").list("paper", { limit: 1 }).catch(() => ({ data: [] }))];
  const pdfUrl = sb.storage.from("media").getPublicUrl("paper/latest.pdf").data.publicUrl;

  const widgets = [
    ["Giornale PDF", async () => panel("📄 Giornale PDF", `<p class="sub">Si aggiorna a ogni notizia pubblicata.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn gold sm" target="_blank" href="${pdfUrl}">Apri ultimo PDF</a><button class="btn ghost sm" id="mkpdf">Rigenera e scarica</button></div>`)],
    ["Breaking news", async () => { const r = await rows(sb.from("posts").select("id,title").eq("is_breaking", true).eq("status", "published").limit(5)); return panel("🚨 Breaking news attive", list(r.map((p) => `<div class="it"><div>${esc(p.title)}</div><button class="btn ghost sm" data-off="${p.id}">Spegni</button></div>`))); }],
    ["Da postare sui social", async () => { const [r, done] = await Promise.all([rows(sb.from("posts").select("id,title,card_image").eq("status", "published").not("card_image", "is", null).order("publish_at", { ascending: false }).limit(8)), setting("social_done")]); const d = done || {}; return panel("📣 Da postare sui social", list(r.map((p) => `<div class="it" style="display:block"><a href="${esc(p.card_image)}" target="_blank">${esc(p.title)}</a><div class="chk">${["Instagram", "TikTok", "X"].map((s) => `<label><input type="checkbox" data-soc="${p.id}|${s}" ${(d[p.id] || []).includes(s) ? "checked" : ""}> ${s}</label>`).join("")}</div></div>`))); }],
    ["Programmate in arrivo", async () => { const r = await rows(sb.from("posts").select("id,title,publish_at").eq("status", "scheduled").order("publish_at").limit(6)); return panel("⏰ Programmate in arrivo", list(r.map((p) => `<div class="it"><div><a href="#/posts/${p.id}">${esc(p.title)}</a></div><small>${fmtDateTime(p.publish_at)}</small></div>`))); }],
    ["Oggi contro ieri", async () => { const c = (a, b) => sb.from("post_views").select("*", { count: "exact", head: true }).gte("created_at", a).lt("created_at", b).then((r) => r.count || 0); const t0 = day(now), y0 = day(now - 864e5), [t, y] = await Promise.all([c(t0, new Date(now + 864e5).toISOString()), c(y0, t0)]); const diff = y ? Math.round(((t - y) / y) * 100) : null; return panel("📈 Visite oggi / ieri", `<div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><b>${fmtViews(t)}</b><span>Oggi</span></div><div class="kpi"><b>${fmtViews(y)}</b><span>Ieri</span></div></div>${diff === null ? "" : `<p class="sub">${diff >= 0 ? "▲" : "▼"} ${Math.abs(diff)}% rispetto a ieri</p>`}`); }],
    ["Categorie più lette", async () => { const [p, c] = await Promise.all([rows(sb.from("posts").select("category_id,views").eq("status", "published").limit(500)), rows(sb.from("categories").select("id,name"))]); const m = {}; p.forEach((x) => { const n = c.find((k) => k.id === x.category_id)?.name || "Senza categoria"; m[n] = (m[n] || 0) + (x.views || 0); }); return panel("🏷️ Categorie più lette", bars(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6))); }],
    ["Orari migliori", async () => { const v = await rows(sb.from("post_views").select("created_at").gte("created_at", new Date(now - 14 * 864e5).toISOString()).limit(3000)); const h = Array(24).fill(0); v.forEach((x) => h[new Date(x.created_at).getHours()]++); return panel("🕐 Orari con più visite", bars(h.map((n, i) => [String(i).padStart(2, "0") + ":00", n]).sort((a, b) => b[1] - a[1]).slice(0, 5).filter((x) => x[1]))); }],
    ["Attività del team", async () => { const [p, u] = await Promise.all([rows(sb.from("posts").select("author_id").gte("created_at", week).limit(500)), rows(sb.from("profiles").select("id,full_name,email"))]); const m = {}; p.forEach((x) => { const n = u.find((k) => k.id === x.author_id); const l = n?.full_name || n?.email || "Redazione"; m[l] = (m[l] || 0) + 1; }); return panel("👥 Attività team (7 giorni)", bars(Object.entries(m).sort((a, b) => b[1] - a[1]))); }],
    ["Calendario partite", async () => { const r = await rows(sb.from("matches").select("home_team,away_team,competition,kickoff").gte("kickoff", new Date().toISOString()).neq("status", "cancelled").order("kickoff").limit(5)); return panel("⚽ Calendario editoriale", list(r.map((m) => `<div class="it" style="display:block"><b>${esc(m.home_team)} – ${esc(m.away_team)}</b><br><small>${esc(m.competition)} · ${fmtDateTime(m.kickoff)}</small></div>`))); }],
    ["Controlli qualità", async () => { const r = await rows(sb.from("posts").select("id,title,cover_url,card_image,category_id").eq("status", "published").order("publish_at", { ascending: false }).limit(30)); const w = []; r.forEach((p) => { const m = [!p.cover_url && "copertina", !p.card_image && "card", !p.category_id && "categoria"].filter(Boolean); if (m.length) w.push(`<div class="it" style="display:block"><a href="#/posts/${p.id}">${esc(p.title)}</a><br><small>Manca: ${m.join(", ")}</small></div>`); }); return panel("✅ Controlli qualità", w.length ? list(w.slice(0, 6)) : `<p class="sub">Tutto completo ✓</p>`); }],
    ["Note interne", async () => panel("📝 Note interne", `<textarea class="f nt" id="notes" placeholder="Promemoria per la redazione…">${esc((await setting("notes"))?.text || "")}</textarea><button class="btn sm" id="svnotes" style="margin-top:8px">Salva note</button>`)],
  ];
  for (const [name, fn] of widgets) { try { const el = await fn(); el.dataset.w = name; add(el); } catch (e) { console.warn(name, e); } }

  grid.addEventListener("click", async (e) => {
    const off = e.target.closest("[data-off]");
    if (off) { await sb.from("posts").update({ is_breaking: false }).eq("id", off.dataset.off); off.closest(".it").remove(); toast("Breaking spenta ✓"); }
    if (e.target.id === "svnotes") { await save("notes", { text: $$("#notes", grid)[0].value }); toast("Note salvate ✓"); }
    if (e.target.id === "mkpdf") { try { const { frontPage } = await import("/assets/paper-pdf.js"); download(await frontPage(sb), "romanews24-giornale.pdf"); } catch (x) { toast(x.message, "err"); } }
  });
  grid.addEventListener("change", async (e) => {
    const s = e.target.dataset.soc; if (!s) return; const [id, soc] = s.split("|"), d = (await setting("social_done")) || {};
    d[id] = (d[id] || []).filter((x) => x !== soc); if (e.target.checked) d[id].push(soc);
    const { error } = await save("social_done", d); if (error) toast(error.message, "err");
  });

  // Personalizza: ogni riquadro (anche quelli già presenti) si può nascondere
  const targets = () => [...$$(".kpis", root.parentNode || root), ...$$(".panel", root.parentNode || root)].filter((p) => !p.closest(".modal"));
  const key = (p) => p.dataset.w || p.querySelector("h2")?.textContent || "Numeri principali";
  const hidden = () => { try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch { return []; } };
  const apply = () => targets().forEach((p) => (p.hidden = hidden().includes(key(p))));
  apply(); $$(".kpi b", root.parentNode || root).forEach(countUp);
  const head = (root.parentNode || root).querySelector(".pagehead > div:last-child");
  head?.insertAdjacentHTML("beforeend", `<button class="btn ghost" id="cust">🎛 Personalizza</button>`);
  head?.querySelector("#cust").addEventListener("click", () => {
    const m = modal(`<h2>Personalizza dashboard</h2><p class="sub">Scegli cosa vedere. Resta salvato su questo browser.</p>${targets().map((p) => `<label style="display:block;margin:6px 0"><input type="checkbox" data-k="${esc(key(p))}" ${hidden().includes(key(p)) ? "" : "checked"}> ${esc(key(p))}</label>`).join("")}`);
    m.el.addEventListener("change", () => { const off = $$("input[data-k]", m.el).filter((i) => !i.checked).map((i) => i.dataset.k); localStorage.setItem(HKEY, JSON.stringify(off)); apply(); });
  });
}
