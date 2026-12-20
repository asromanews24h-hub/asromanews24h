// Parte interattiva della pagina articolo (l'HTML principale arriva già completo da api/news.js).
import { mountChrome, sb, $, esc, fmtDateTime, cardHTML } from "/assets/app.js";
mountChrome();

const art = $("#article");
const postId = art.dataset.postId;
const EMOJIS = ["🔥", "❤️", "👏", "😡", "💛"];

// Visualizzazione (una per sessione)
try {
  if (!sessionStorage.getItem("viewed:" + postId)) { sessionStorage.setItem("viewed:" + postId, "1"); sb.rpc("track_view", { p_post: postId }); }
} catch {}

// Copia link
$("#copy").addEventListener("click", async (e) => {
  await navigator.clipboard.writeText(art.dataset.url); e.target.textContent = "Copiato ✓"; setTimeout(() => (e.target.textContent = "Copia link"), 1800);
});

// Tag
sb.from("post_tags").select("tags(name,slug)").eq("post_id", postId).then(({ data }) => {
  $("#tags").innerHTML = (data || []).map((r) => r.tags).filter(Boolean).map((t) => `<a class="pill line" href="/?tag=${esc(t.slug)}">#${esc(t.name)}</a>`).join("");
});

// Reazioni
const counts = {}; let mine = null;
function drawReactions() {
  $("#reactions").innerHTML = EMOJIS.map((e) => `<button class="react ${mine === e ? "on" : ""}" data-e="${e}">${e} <small>${counts[e] || 0}</small></button>`).join("");
}
const { data: rx } = await sb.from("post_reactions").select("emoji,count").eq("post_id", postId);
(rx || []).forEach((r) => (counts[r.emoji] = r.count)); drawReactions();
$("#reactions").addEventListener("click", async (ev) => {
  const b = ev.target.closest("button"); if (!b || mine === b.dataset.e) return;
  mine = b.dataset.e; counts[mine] = (counts[mine] || 0) + 1; drawReactions();
  await sb.rpc("react", { p_post: postId, p_emoji: mine });
});

// Commenti (solo approvati; i nuovi restano in moderazione)
const { data: cm } = await sb.from("comments").select("author_name,body,created_at").eq("post_id", postId).eq("approved", true).order("created_at");
$("#comments").innerHTML = (cm || []).map((c) => `<div class="comment"><strong>${esc(c.author_name)}</strong> <span style="opacity:.5">· ${fmtDateTime(c.created_at)}</span><p style="margin:6px 0 0;white-space:pre-line">${esc(c.body)}</p></div>`).join("") || `<p style="opacity:.6;font-size:14px">Nessun commento ancora.</p>`;
$("#cform").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (f.get("website")) return; // honeypot anti-bot
  const { error } = await sb.from("comments").insert({ post_id: postId, author_name: String(f.get("name")).trim(), body: String(f.get("body")).trim(), approved: false });
  $("#cmsg").textContent = error ? "Impossibile inviare il commento." : "Grazie! Sarà visibile dopo la moderazione.";
  if (!error) e.target.reset();
});

// Correlate
let q = sb.from("posts").select("*, categories(name,slug)").neq("id", postId).order("publish_at", { ascending: false }).limit(4);
if (art.dataset.categoryId) q = q.eq("category_id", art.dataset.categoryId);
const { data: rel } = await q;
$("#related").innerHTML = (rel || []).map(cardHTML).join("");
