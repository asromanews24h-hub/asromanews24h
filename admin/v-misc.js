// Categorie e tag, moderazione commenti, team, impostazioni.
import { sb, esc, me, toast, slugify, fmtDateTime, badge } from "/admin/core.js";

const again = (fn, root) => fn(root);

// ---------------- Categorie e tag ----------------
export async function taxonomy(root) {
  const [{ data: cats }, { data: tags }] = await Promise.all([sb.from("categories").select("*").order("sort_order"), sb.from("tags").select("*").order("name")]);
  root.innerHTML = `<div class="pagehead"><div><h1>Categorie e tag</h1></div></div><div class="cols2">
    <div class="panel"><h2>Categorie</h2>
      <form id="cf" style="display:flex;gap:8px;margin-bottom:12px"><input class="f" name="name" placeholder="Nuova categoria" required><input type="color" name="color" value="#8E1F2F" style="width:46px;height:38px;border:0;background:none"><button class="btn">Aggiungi</button></form>
      <div class="list">${(cats || []).map((c) => `<div class="it" data-id="${c.id}"><div><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${esc(c.color || "#999")};margin-right:8px"></span><input class="f" data-f="name" value="${esc(c.name)}" style="width:70%;display:inline-block"></div>
        <input class="f" data-f="sort_order" type="number" value="${c.sort_order}" style="width:70px" title="Ordine nel menu"><button class="btn ghost sm" data-a="save">💾</button><button class="btn ghost sm" data-a="del">✕</button></div>`).join("")}</div></div>
    <div class="panel"><h2>Tag</h2><p class="sub" style="margin-top:-6px">I tag si creano scrivendoli nell'editor della notizia.</p>
      <div class="pills">${(tags || []).map((t) => `<span class="pill line" data-tid="${t.id}">#${esc(t.name)} <button class="link" data-a="deltag" style="color:#b91c1c;margin:0 0 0 4px">×</button></span>`).join("") || `<span class="sub">Nessun tag.</span>`}</div></div></div>`;
  root.querySelector("#cf").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = new FormData(e.target), name = String(f.get("name")).trim();
    const { error } = await sb.from("categories").insert({ name, slug: slugify(name), color: f.get("color"), sort_order: (cats?.length || 0) + 1 });
    if (error) return toast(error.message, "err"); toast("Categoria aggiunta ✓"); again(taxonomy, root);
  });
  root.querySelector(".cols2").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    if (b.dataset.a === "deltag") { if (!confirm("Eliminare il tag?")) return; await sb.from("tags").delete().eq("id", b.closest("[data-tid]").dataset.tid); toast("Tag eliminato"); return again(taxonomy, root); }
    const row = b.closest("[data-id]"), id = row.dataset.id;
    if (b.dataset.a === "del") { if (!confirm("Eliminare la categoria? Le notizie resteranno senza categoria.")) return; await sb.from("categories").delete().eq("id", id); toast("Categoria eliminata"); return again(taxonomy, root); }
    const name = row.querySelector('[data-f="name"]').value.trim();
    const { error } = await sb.from("categories").update({ name, slug: slugify(name), sort_order: +row.querySelector('[data-f="sort_order"]').value }).eq("id", id);
    toast(error ? error.message : "Categoria salvata ✓", error ? "err" : "ok");
  });
}

// ---------------- Commenti ----------------
export async function comments(root, _p, mode = "pending") {
  const { data } = await sb.from("comments").select("id,author_name,body,created_at,approved,posts(title,slug)").eq("approved", mode === "approved").order("created_at", { ascending: mode === "pending" }).limit(100);
  root.innerHTML = `<div class="pagehead"><div><h1>Commenti</h1><p class="sub">I commenti dei lettori appaiono sul sito solo dopo la tua approvazione.</p></div>
    <div class="tabs"><button class="${mode === "pending" ? "on" : ""}" data-m="pending">Da moderare</button><button class="${mode === "approved" ? "on" : ""}" data-m="approved">Approvati</button></div></div>
    <div class="stack">${(data || []).map((c) => `<div class="panel" data-id="${c.id}"><b>${esc(c.author_name)}</b> <small style="color:var(--muted)">· ${fmtDateTime(c.created_at)} · su <a href="/news/${esc(c.posts?.slug || "")}" target="_blank">${esc(c.posts?.title || "")}</a></small>
      <p style="white-space:pre-line;margin:8px 0">${esc(c.body)}</p><div style="display:flex;gap:8px">${mode === "pending" ? `<button class="btn green sm" data-a="ok">Approva</button>` : ""}<button class="btn danger sm" data-a="del">Elimina</button></div></div>`).join("") || `<div class="panel empty-s">${mode === "pending" ? "Nessun commento da moderare 🎉" : "Nessun commento approvato."}</div>`}</div>`;
  root.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => comments(root, "", b.dataset.m)));
  root.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", async () => {
    const id = b.closest("[data-id]").dataset.id;
    const { error } = b.dataset.a === "ok" ? await sb.from("comments").update({ approved: true }).eq("id", id) : await sb.from("comments").delete().eq("id", id);
    if (error) return toast(error.message, "err"); toast("Fatto ✓"); comments(root, "", mode);
  }));
}

// ---------------- Team (solo admin) ----------------
export async function team(root) {
  const { data } = await sb.from("profiles").select("*").order("created_at");
  root.innerHTML = `<div class="pagehead"><div><h1>Team</h1><p class="sub">Per aggiungere una persona: Supabase → Authentication → Users → “Add user”. Poi comparirà qui “In attesa” e potrai abilitarla.</p></div></div>
    <div class="panel tablewrap"><table class="t"><thead><tr><th>Persona</th><th>Email</th><th>Ruolo</th><th></th></tr></thead><tbody>
    ${(data || []).map((u) => `<tr data-id="${u.id}"><td><input class="f" data-f="name" value="${esc(u.full_name || "")}" placeholder="Nome"></td><td>${esc(u.email || "—")}</td>
      <td><select class="f" data-f="role" style="width:auto">${[["pending", "In attesa (nessun accesso)"], ["editor", "Redattore"], ["admin", "Admin"]].map(([v, l]) => `<option value="${v}" ${u.role === v ? "selected" : ""}>${l}</option>`).join("")}</select></td>
      <td><button class="btn sm" data-a="save">Salva</button></td></tr>`).join("")}</tbody></table></div>
    <p class="sub" style="margin-top:12px"><b>Redattore</b>: crea e modifica notizie, partite, giornale, commenti. <b>Admin</b>: in più elimina notizie e gestisce il team.</p>`;
  root.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", async () => {
    const tr = b.closest("tr"), id = tr.dataset.id, role = tr.querySelector('[data-f="role"]').value;
    if (id === me.user.id && role !== "admin" && !confirm("Stai togliendo a te stesso il ruolo di admin. Continuare?")) return;
    const { error } = await sb.from("profiles").update({ role, full_name: tr.querySelector('[data-f="name"]').value.trim() || null }).eq("id", id);
    toast(error ? error.message : "Salvato ✓", error ? "err" : "ok");
  }));
}

// ---------------- Impostazioni ----------------
export async function settings(root) {
  const { data } = await sb.from("site_settings").select("*");
  const get = (k) => data?.find((r) => r.key === k)?.value || {};
  const br = get("breaking"), np = get("newspaper");
  root.innerHTML = `<div class="pagehead"><div><h1>Impostazioni</h1></div></div><div class="cols2">
    <div class="panel"><h2>📣 Banner Breaking News</h2><form id="bf" class="stack" style="gap:10px">
      <label style="display:flex;gap:8px;font-size:14px"><input type="checkbox" name="active" ${br.active ? "checked" : ""}> Mostra il banner in cima a tutto il sito</label>
      <div><label class="l">Testo</label><input class="f" name="text" value="${esc(br.text || "")}" placeholder="Ultim'ora: …"></div>
      <div><label class="l">Link (facoltativo)</label><input class="f" name="href" value="${esc(br.href || "")}" placeholder="/news/slug-della-notizia"></div><div><button class="btn">Salva banner</button></div></form></div>
    <div class="stack"><div class="panel"><h2>🗞️ Orari Giornale (ora di Roma)</h2><form id="nf" class="stack" style="gap:10px">
      <div class="formgrid"><div><label class="l">Genera la bozza alle</label><input class="f" type="number" min="0" max="23" name="gen_hour" value="${np.gen_hour ?? 22}"></div><div><label class="l">Pubblica alle</label><input class="f" type="number" min="0" max="23" name="pub_hour" value="${np.pub_hour ?? 7}"></div></div>
      <p class="sub" style="margin:0">Il controllo gira ogni ora al minuto 5. Gestisce da solo ora legale e solare.</p><div><button class="btn">Salva orari</button></div></form></div>
    <div class="panel"><h2>👤 Il mio profilo</h2><form id="pf" class="stack" style="gap:10px"><div><label class="l">Nome visibile</label><input class="f" name="name" value="${esc(me.name || "")}"></div><div><button class="btn">Salva</button></div></form></div></div></div>`;
  const save = async (p) => { const { error } = await p; toast(error ? error.message : "Salvato ✓", error ? "err" : "ok"); };
  root.querySelector("#bf").addEventListener("submit", (e) => { e.preventDefault(); const f = new FormData(e.target); save(sb.from("site_settings").upsert({ key: "breaking", value: { active: f.get("active") === "on", text: f.get("text"), href: f.get("href") } })); });
  root.querySelector("#nf").addEventListener("submit", (e) => { e.preventDefault(); const f = new FormData(e.target); save(sb.from("site_settings").upsert({ key: "newspaper", value: { gen_hour: +f.get("gen_hour"), pub_hour: +f.get("pub_hour") } })); });
  root.querySelector("#pf").addEventListener("submit", (e) => { e.preventDefault(); const n = new FormData(e.target).get("name"); save(sb.from("profiles").update({ full_name: n }).eq("id", me.user.id)); me.name = n; document.querySelector("#me-name").textContent = n; });
}
