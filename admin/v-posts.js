// Elenco notizie: ricerca, filtri, azioni rapide (pubblica/ritira, duplica, card PDF).
import { sb, esc, me, badge, fmtViews, fmtDateTime, toast, slugify } from "/admin/core.js";

export default async function (root) {
  const [{ data: cats }, { data }] = await Promise.all([
    sb.from("categories").select("id,name").order("sort_order"),
    sb.from("posts").select("id,slug,title,status,cover_url,publish_at,views,category_id,card,card_pdf,is_breaking,updated_at,categories(name)").order("created_at", { ascending: false }).limit(300),
  ]);
  let posts = data || [];
  root.innerHTML = `
    <div class="pagehead"><div><h1>Notizie</h1><p class="sub" id="cnt"></p></div><a class="btn" href="#/posts/new">✍️ Nuova notizia</a></div>
    <div class="toolbar"><input class="f" id="q" placeholder="🔎 Cerca per titolo…" style="min-width:240px">
      <select class="f" id="st"><option value="">Tutti gli stati</option><option value="published">Pubblicate</option><option value="scheduled">Programmate</option><option value="draft">Bozze</option></select>
      <select class="f" id="ct"><option value="">Tutte le categorie</option>${(cats || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div>
    <div class="panel tablewrap"><table class="t"><thead><tr><th></th><th>Titolo</th><th>Stato</th><th>Categoria</th><th>Data</th><th>👁</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>`;

  const draw = () => {
    const q = root.querySelector("#q").value.toLowerCase(), st = root.querySelector("#st").value, ct = root.querySelector("#ct").value;
    const f = posts.filter((p) => (!q || p.title.toLowerCase().includes(q)) && (!st || p.status === st) && (!ct || p.category_id === ct));
    root.querySelector("#cnt").textContent = `${f.length} notizie`;
    root.querySelector("#rows").innerHTML = f.map((p) => `<tr data-id="${p.id}">
      <td>${p.cover_url ? `<img class="thumb" src="${esc(p.cover_url)}" alt="">` : `<div class="thumb"></div>`}</td>
      <td><a href="#/posts/${p.id}" style="font-weight:700;text-decoration:none">${esc(p.title)}</a>${p.is_breaking ? ` <span class="badge b-live">breaking</span>` : ""}</td>
      <td>${badge(p.status)}</td><td>${esc(p.categories?.name || "—")}</td><td>${fmtDateTime(p.publish_at || p.updated_at)}</td><td>${fmtViews(p.views)}</td>
      <td style="white-space:nowrap;text-align:right">
        ${p.status === "published" ? `<a class="btn ghost sm" href="/news/${esc(p.slug)}" target="_blank">Vedi</a>` : ""}
        ${p.card_pdf ? `<a class="btn gold sm" href="${esc(p.card_pdf)}" target="_blank">PDF</a>` : ""}
        <button class="btn ghost sm" data-a="toggle">${p.status === "published" ? "Ritira" : "Pubblica"}</button>
        <button class="btn ghost sm" data-a="dup">Duplica</button></td></tr>`).join("") || `<tr><td colspan="7" class="empty-s">Nessuna notizia trovata.</td></tr>`;
  };
  draw();
  ["#q", "#st", "#ct"].forEach((s) => root.querySelector(s).addEventListener("input", draw));

  root.querySelector("#rows").addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-a]"); if (!b) return;
    const id = b.closest("tr").dataset.id, p = posts.find((x) => x.id === id);
    if (b.dataset.a === "toggle") {
      const pub = p.status !== "published";
      const patch = pub ? { status: "published", publish_at: p.publish_at && new Date(p.publish_at) < new Date() ? p.publish_at : new Date().toISOString() } : { status: "draft" };
      const { error } = await sb.from("posts").update(patch).eq("id", id);
      if (error) return toast(error.message, "err");
      Object.assign(p, patch); toast(pub ? "Notizia pubblicata ✓" : "Notizia ritirata (bozza)"); draw();
    }
    if (b.dataset.a === "dup") {
      const { data: full } = await sb.from("posts").select("*").eq("id", id).single();
      const copy = { ...full }; ["id", "created_at", "updated_at", "search", "views", "card_image", "card_pdf"].forEach((k) => delete copy[k]);
      Object.assign(copy, { title: full.title + " (copia)", slug: slugify(full.title) + "-" + Math.random().toString(36).slice(2, 6), status: "draft", publish_at: null, author_id: me.user.id });
      const { data: ins, error } = await sb.from("posts").insert(copy).select("id").single();
      if (error) return toast(error.message, "err");
      toast("Copia creata come bozza"); location.hash = "#/posts/" + ins.id;
    }
  });
}
