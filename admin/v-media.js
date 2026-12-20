// Libreria media: carica (anche trascinando), copia l'URL, elimina. Cartelle: library/ e posts/.
import { sb, esc, toast, uploadFile } from "/admin/core.js";

export default async function (root) {
  root.innerHTML = `<div class="pagehead"><div><h1>Media</h1><p class="sub">Le immagini caricate qui (e dall'editor) vivono su Supabase Storage. Usa solo foto di cui hai i diritti.</p></div></div>
    <div class="drop" id="drop">Trascina qui le immagini oppure <label style="color:var(--red);font-weight:700;cursor:pointer">scegli file<input type="file" id="fi" accept="image/*" multiple hidden></label></div><div class="mediagrid" id="grid"></div>`;
  const grid = root.querySelector("#grid");
  async function load() {
    const out = [];
    for (const folder of ["library", "posts"]) {
      const { data } = await sb.storage.from("media").list(folder, { limit: 200, sortBy: { column: "created_at", order: "desc" } });
      (data || []).filter((f) => f.id).forEach((f) => out.push({ path: `${folder}/${f.name}`, at: f.created_at }));
    }
    out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    grid.innerHTML = out.map((f) => { const url = sb.storage.from("media").getPublicUrl(f.path).data.publicUrl; return `<div class="m"><img loading="lazy" src="${esc(url)}" alt=""><div><button class="btn ghost sm" data-copy="${esc(url)}">Copia URL</button><button class="btn ghost sm" data-del="${esc(f.path)}">Elimina</button></div></div>`; }).join("") || `<p class="empty-s">Nessuna immagine.</p>`;
  }
  const up = async (files) => { for (const f of files) { try { await uploadFile(f, "library"); } catch (e) { toast(e.message, "err"); } } toast("Caricamento completato ✓"); load(); };
  root.querySelector("#fi").addEventListener("change", (e) => up(e.target.files));
  const drop = root.querySelector("#drop");
  ["dragover", "dragenter"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => up(e.dataTransfer.files));
  grid.addEventListener("click", async (e) => {
    const c = e.target.closest("[data-copy]"), d = e.target.closest("[data-del]");
    if (c) { await navigator.clipboard.writeText(c.dataset.copy); toast("URL copiato ✓"); }
    if (d && confirm("Eliminare l'immagine? Le notizie che la usano la perderanno.")) { const { error } = await sb.storage.from("media").remove([d.dataset.del]); toast(error ? error.message : "Eliminata", error ? "err" : "ok"); load(); }
  });
  load();
}
