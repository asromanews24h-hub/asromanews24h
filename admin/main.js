// Login + router dell'area staff (routing a hash: /admin/#/posts, #/posts/<id>, ...)
import { sb, $, $$, me, esc, loadMe, toast } from "/admin/core.js";

const NAV = [
  ["#/", "📊", "Dashboard"], ["#/posts", "📰", "Notizie"], ["#/posts/new", "✍️", "Nuova notizia"], ["#/paper", "🗞️", "Giornale"],
  ["#/matches", "⚽", "Partite"], ["#/media", "🖼️", "Media"], ["#/taxonomy", "🏷️", "Categorie e tag"],
  ["#/comments", "💬", "Commenti"], ["#/team", "👥", "Team"], ["#/settings", "⚙️", "Impostazioni"],
];
const ROUTES = [
  [/^#\/?$/, () => import("/admin/v-dashboard.js")],
  [/^#\/posts$/, () => import("/admin/v-posts.js")],
  [/^#\/posts\/(.+)$/, () => import("/admin/v-editor.js")],
  [/^#\/paper$/, () => import("/admin/v-paper.js")],
  [/^#\/matches$/, () => import("/admin/v-matches.js")],
  [/^#\/media$/, () => import("/admin/v-media.js")],
  [/^#\/taxonomy$/, () => import("/admin/v-misc.js").then((m) => ({ default: m.taxonomy }))],
  [/^#\/comments$/, () => import("/admin/v-misc.js").then((m) => ({ default: m.comments }))],
  [/^#\/team$/, () => import("/admin/v-misc.js").then((m) => ({ default: m.team }))],
  [/^#\/settings$/, () => import("/admin/v-misc.js").then((m) => ({ default: m.settings }))],
];

function showLogin(msg = "") {
  $("#app").hidden = true; $("#login").hidden = false;
  $("#login").innerHTML = `<div class="loginbox"><h1>Area staff</h1><p class="sub" style="text-align:center">Accesso riservato a redattori e admin.</p>
    ${msg ? `<div class="banner" style="margin-top:14px">${msg}</div>` : ""}
    <form id="lf"><input class="f" type="email" name="email" placeholder="Email" required autocomplete="username">
    <input class="f" type="password" name="password" placeholder="Password" autocomplete="current-password">
    <button class="btn" name="mode" value="password">Accedi</button>
    <button class="btn gold" name="mode" value="magic" formnovalidate type="submit">Inviami un link via email</button></form></div>`;
  $("#lf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), mode = e.submitter?.value || "password", email = String(f.get("email")).trim();
    if (mode === "magic") {
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + "/admin/" } });
      return toast(error ? "Errore: " + error.message : "Link inviato: controlla la tua email.", error ? "err" : "ok");
    }
    const { error } = await sb.auth.signInWithPassword({ email, password: String(f.get("password")) });
    if (error) return toast("Credenziali non valide.", "err");
    start();
  });
}

async function badges() {
  const { count } = await sb.from("comments").select("*", { count: "exact", head: true }).eq("approved", false);
  const a = $('#nav a[href="#/comments"]'); if (a && count) a.insertAdjacentHTML("beforeend", `<span class="n">${count}</span>`);
}

async function route() {
  const hash = location.hash || "#/";
  $$("#nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === hash || (hash.startsWith("#/posts/") && hash !== "#/posts/new" && a.getAttribute("href") === "#/posts")));
  const view = $("#view"); view.innerHTML = `<p class="empty-s">Carico…</p>`;
  for (const [re, load] of ROUTES) {
    const m = hash.match(re); if (!m) continue;
    try { const mod = await load(); await mod.default(view, decodeURIComponent(m[1] || "")); }
    catch (e) { console.error(e); view.innerHTML = `<div class="panel"><h2>Errore</h2><p>${esc(e.message)}</p></div>`; }
    window.scrollTo(0, 0); return;
  }
  view.innerHTML = `<p class="empty-s">Pagina non trovata.</p>`;
}

async function start() {
  const st = await loadMe();
  if (st === "anon") return showLogin();
  if (st === "pending") { await sb.auth.signOut(); return showLogin("Il tuo account è stato creato ma non è ancora abilitato: chiedi a un admin di darti il ruolo di redattore."); }
  $("#login").hidden = true; $("#app").hidden = false;
  $("#nav").innerHTML = NAV.filter(([h]) => me.isAdmin || h !== "#/team").map(([h, i, l]) => `<a href="${h}"><span>${i}</span>${l}</a>`).join("");
  $("#me-name").textContent = me.name; $("#me-role").textContent = me.isAdmin ? "Admin" : "Redattore";
  badges(); route();
}
$("#logout").addEventListener("click", async () => { await sb.auth.signOut(); location.hash = "#/"; showLogin(); });
window.addEventListener("hashchange", () => !$("#app").hidden && route());
start();
