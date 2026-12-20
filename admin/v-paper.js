// Giornale del Giorno: genera, modifica titoli/sommari, rimuovi notizie, anteprima, pronto/pubblica.
import { sb, esc, toast, modal, download } from "/admin/core.js";
import { newspaperHTML } from "/assets/app.js";

const tomorrow = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() + 864e5));
const LBL = { draft: "Bozza", ready: "Pronto", published: "Pubblicato" };

export default async function (root) {
  const [{ data: papers }, { data: cfg }] = await Promise.all([
    sb.from("daily_newspapers").select("*").order("edition_date", { ascending: false }).limit(8),
    sb.from("site_settings").select("value").eq("key", "newspaper").maybeSingle(),
  ]);
  const gen = cfg?.value?.gen_hour ?? 22, pub = cfg?.value?.pub_hour ?? 7;
  root.innerHTML = `
    <div class="pagehead"><div><h1>Giornale del Giorno</h1><p class="sub">Ogni giorno alle ${gen}:05 (ora di Roma) viene creata la bozza di domani con le notizie delle ultime 24 ore; alle ${pub}:05 esce sul sito. Qui puoi ritoccarla prima.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="f" type="date" id="gdate" value="${tomorrow()}" style="width:auto"><button class="btn gold" id="gen">⚡ Genera ora</button><button class="btn" id="pdf">📄 Giornale PDF</button><a class="btn ghost" target="_blank" href="${sb.storage.from('media').getPublicUrl('paper/latest.pdf').data.publicUrl}">Ultimo PDF ↗</a></div></div>
    <div id="list"></div>`;

  root.querySelector("#gen").addEventListener("click", async () => {
    const { data, error } = await sb.rpc("admin_generate_newspaper", { p_edition: root.querySelector("#gdate").value });
    if (error) return toast(error.message, "err");
    toast(data ? "Bozza generata ✓" : "Nessuna bozza creata: nessuna notizia nelle ultime 24h, oppure l'edizione è già pronta/pubblicata.", data ? "ok" : "err");
    import("/admin/v-paper.js").then((m) => m.default(root));
  });

  root.querySelector("#pdf").addEventListener("click", async () => {
    try { const { frontPage } = await import("/assets/paper-pdf.js"); download(await frontPage(sb), "romanews24-giornale.pdf"); }
    catch (e) { toast("PDF non disponibile: " + e.message, "err"); }
  });

  const list = root.querySelector("#list");
  if (!papers?.length) { list.innerHTML = `<div class="panel empty-s">Nessuna edizione ancora. Premi “Genera ora”.</div>`; return; }
  papers.forEach((pp) => list.append(editor(pp, root)));
}

function item(k, it, removable) {
  return `<div class="pe-item" data-k="${k}">${removable ? `<button type="button" class="btn ghost sm x" data-rm>✕</button>` : ""}<input class="f" data-f="title" value="${esc(it.title)}" style="font-weight:700;${removable ? "padding-right:40px" : ""}"><textarea class="f" data-f="summary" rows="2">${esc(it.summary)}</textarea></div>`;
}

function editor(pp, root) {
  const lay = JSON.parse(JSON.stringify(pp.layout || {}));
  lay.featured = lay.featured || []; lay.briefs = lay.briefs || [];
  const box = document.createElement("div"); box.className = "panel paper-edit";
  const draw = () => {
    box.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
      <h2 style="margin:0">${esc(pp.edition_date)} <span class="badge b-${pp.status}">${LBL[pp.status]}</span></h2>
      <label style="font-size:13px"><input type="checkbox" id="auto" ${pp.auto_publish ? "checked" : ""}> pubblica in automatico</label></div>
    <input class="f" id="ptitle" value="${esc(pp.title)}" style="font-weight:800;margin-bottom:12px">
    ${lay.headline ? `<label class="l">Apertura</label>${item("headline", lay.headline, false)}` : `<p class="sub">Nessuna notizia di apertura.</p>`}
    ${lay.featured.length ? `<label class="l" style="margin-top:12px">In evidenza</label><div class="formgrid">${lay.featured.map((f, i) => item("featured:" + i, f, true)).join("")}</div>` : ""}
    ${lay.briefs.length ? `<label class="l" style="margin-top:12px">In breve</label><div class="formgrid">${lay.briefs.map((f, i) => item("briefs:" + i, f, true)).join("")}</div>` : ""}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      <button class="btn" data-a="save">💾 Salva</button><button class="btn ghost" data-a="preview">👁 Anteprima</button><button class="btn ghost" data-a="ready">✔ Segna come pronto</button>
      ${pp.status !== "published" ? `<button class="btn green" data-a="publish">🚀 Pubblica ora</button>` : `<button class="btn ghost" data-a="unpublish">Ritira</button><a class="btn ghost" href="/giornale?date=${pp.edition_date}" target="_blank">Vedi online ↗</a>`}</div>`;
  };
  const collect = () => {
    box.querySelectorAll(".pe-item").forEach((el) => {
      const [k, i] = el.dataset.k.split(":"), t = k === "headline" ? lay.headline : lay[k][+i];
      t.title = el.querySelector('[data-f="title"]').value; t.summary = el.querySelector('[data-f="summary"]').value;
    });
  };
  draw();
  box.addEventListener("click", async (e) => {
    const rm = e.target.closest("[data-rm]");
    if (rm) { collect(); const [k, i] = rm.closest(".pe-item").dataset.k.split(":"); lay[k].splice(+i, 1); draw(); return; }
    const b = e.target.closest("[data-a]"); if (!b) return; collect();
    const a = b.dataset.a, patch = { layout: lay, title: box.querySelector("#ptitle").value, auto_publish: box.querySelector("#auto").checked };
    if (a === "preview") { const m = modal(`<div style="max-width:1000px">${newspaperHTML({ ...pp, layout: lay, title: patch.title })}</div>`); m.el.style.maxWidth = "1060px"; return; }
    if (a === "ready") patch.status = "ready";
    if (a === "publish") { patch.status = "published"; patch.published_at = new Date().toISOString(); }
    if (a === "unpublish") patch.status = "draft";
    const { error } = await sb.from("daily_newspapers").update(patch).eq("id", pp.id);
    if (error) return toast(error.message, "err");
    Object.assign(pp, patch); toast("Giornale aggiornato ✓"); draw();
  });
  return box;
}
