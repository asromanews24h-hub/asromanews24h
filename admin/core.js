// Nucleo dell'area staff: sessione, utilità, toast, modali, upload su Supabase Storage.
import { sb, esc, $, fmtDateTime, fmtViews } from "/assets/app.js";
export { sb, esc, $, fmtDateTime, fmtViews };

export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const me = { user: null, role: null, name: null, isAdmin: false };

export function toast(msg, kind = "ok") {
  const t = document.createElement("div"); t.className = "toast " + (kind === "err" ? "err" : ""); t.textContent = msg;
  $("#toasts").append(t); setTimeout(() => t.remove(), kind === "err" ? 6000 : 3200);
}

export function modal(inner) {
  const bg = document.createElement("div"); bg.className = "modalbg"; bg.innerHTML = `<div class="modal">${inner}</div>`;
  const close = () => bg.remove(); bg.addEventListener("click", (e) => e.target === bg && close());
  document.body.append(bg); return { el: bg.firstElementChild, close };
}

export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const slugify = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);
const p2 = (n) => String(n).padStart(2, "0");
/** ISO -> valore per <input type=datetime-local> (ora del browser). */
export const toLocalInput = (iso) => { if (!iso) return ""; const d = new Date(iso); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

export const STATUS_LABEL = { draft: "Bozza", scheduled: "Programmata", published: "Pubblicata", ready: "Pronto", pending: "In attesa" };
export const badge = (s) => `<span class="badge b-${esc(s)}">${esc(STATUS_LABEL[s] || s)}</span>`;

export async function token() { const { data } = await sb.auth.getSession(); return data.session ? data.session.access_token : null; }

/** Carica un'immagine nel bucket pubblico "media" e restituisce l'URL pubblico. */
export async function uploadFile(file, folder = "posts") {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!["jpg", "jpeg", "png", "webp", "gif", "avif"].includes(ext)) throw new Error("Formato immagine non supportato: " + file.name);
  if (file.size > 8 * 1024 * 1024) throw new Error("Immagine troppo grande (max 8 MB): " + file.name);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from("media").upload(path, file, { contentType: file.type || "image/" + ext, upsert: false });
  if (error) throw new Error(error.message);
  return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
}

/** Carica un Blob (card PNG / PDF) in un percorso preciso, sovrascrivendo; aggiunge ?v= per evitare la cache. */
export async function uploadBlob(path, blob, contentType) {
  const { error } = await sb.storage.from("media").upload(path, blob, { contentType, upsert: true, cacheControl: "3600" });
  if (error) throw new Error(error.message);
  return sb.storage.from("media").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
}

export function download(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** Legge sessione e profilo. Ritorna "ok" | "anon" | "pending". */
export async function loadMe() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return "anon";
  const user = data.session.user;
  const { data: prof } = await sb.from("profiles").select("role,full_name").eq("id", user.id).maybeSingle();
  Object.assign(me, { user, role: prof?.role ?? "pending", name: prof?.full_name || user.email, isAdmin: prof?.role === "admin" });
  return prof && (prof.role === "admin" || prof.role === "editor") ? "ok" : "pending";
}
