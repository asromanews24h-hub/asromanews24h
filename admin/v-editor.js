// Editor notizia: testo Markdown con anteprima, immagini, tag, programmazione, SEO, card social + PDF.
import { sb, esc, me, toast, slugify, toLocalInput, fromLocalInput, uploadFile, uploadBlob, download, token, debounce, $$ } from "/admin/core.js";
import { renderCard, buildSlides, loadAssets, renderAll, makePdf } from "/assets/card.js";
import "/assets/md.js";
const md = window.md;
const LABELS = ["Intervista", "Conferenza stampa", "Calciomercato", "Ultim'ora", "Dichiarazioni", "Formazione", "Il retroscena"];

export default function (root, id) { return show(root, id); }

async function show(root, id, { saved = false } = {}) {
  const isNew = id === "new";
  const [{ data: cats }, { data: allTags }, post, postTags] = await Promise.all([
    sb.from("categories").select("id,name").order("sort_order"),
    sb.from("tags").select("name").order("name"),
    isNew ? null : sb.from("posts").select("*").eq("id", id).maybeSingle().then((r) => r.data),
    isNew ? [] : sb.from("post_tags").select("tags(name)").eq("post_id", id).then((r) => (r.data || []).map((x) => x.tags?.name).filter(Boolean)),
  ]);
  if (!isNew && !post) { root.innerHTML = `<div class="panel">Notizia non trovata.</div>`; return; }
  const p = post || { title: "", slug: "", excerpt: "", content: "", cover_url: "", gallery: [], category_id: null, status: "draft", publish_at: null, is_breaking: false, source_url: "", card: null };
  const c = p.card || {};
  let coverFile = null;
  let gallery = (p.gallery || []).map((url) => ({ url }));
  const assets = await loadAssets();
  const DKEY = "rn-draft:" + (isNew ? "new" : id);

  root.innerHTML = `
  <div class="pagehead"><div><h1>${isNew ? "Nuova notizia" : "Modifica notizia"}</h1><p class="sub" id="state"></p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost" href="#/posts">← Elenco</a>${p.status === "published" ? `<a class="btn ghost" target="_blank" href="/news/${esc(p.slug)}">Vedi online ↗</a>` : ""}</div></div>
  ${saved ? `<div class="banner" style="background:#dcfce7;border-color:#86efac;color:#14532d">Notizia salvata ✓ ${p.card_pdf ? `— card e PDF aggiornati.` : ""}</div>` : ""}
  <div id="restore"></div>
  <form id="f" class="editor" autocomplete="off">
    <div class="main">
      <div class="panel"><label class="l">Suggerisci da link (solo titolo, estratto e foto: il testo lo scrivi tu)</label>
        <div style="display:flex;gap:8px"><input class="f" id="sugurl" placeholder="https://www.asroma.com/…"><button type="button" class="btn gold" id="sug">Importa</button></div><div class="counter" id="sugmsg"></div></div>
      <div><input class="f titlein" name="title" placeholder="Titolo della notizia" value="${esc(p.title)}"><div class="counter" id="c-title"></div></div>
      <div class="formgrid"><div><label class="l">Slug (indirizzo)</label><input class="f" name="slug" placeholder="automatico dal titolo" value="${esc(p.slug)}"></div>
        <div><label class="l">Fonte (URL)</label><input class="f" name="source_url" placeholder="https://…" value="${esc(p.source_url || "")}"></div></div>
      <div><label class="l">Estratto</label><textarea class="f" name="excerpt" rows="2" placeholder="Riassunto breve (diventa la descrizione su Google e nei social)">${esc(p.excerpt || "")}</textarea><div class="counter" id="c-exc"></div></div>
      <div><label class="l">Testo</label>
        <div class="md-bar">${[["B", "**", "**", "grassetto"], ["I", "*", "*", "corsivo"], ["H2", "## ", "", "Titolo sezione"], ["❝", "> ", "", "citazione"], ["• Elenco", "- ", "", "voce"], ["🔗 Link", "[", "](https://)", "testo"]].map(([l, a, b, ph], i) => `<button type="button" data-md="${i}" data-a="${esc(a)}" data-b="${esc(b)}" data-ph="${ph}">${l}</button>`).join("")}</div>
        <textarea class="f" name="content" rows="16" style="font-family:ui-monospace,monospace;line-height:1.55" placeholder="Scrivi qui. Righe vuote = nuovo paragrafo.">${esc(p.content || "")}</textarea><div class="counter" id="c-words"></div></div>
      <div class="panel"><h2>Immagini</h2>
        <div class="formgrid"><div><label class="l">Copertina — carica file</label><input class="f" type="file" id="coverfile" accept="image/*"></div>
          <div><label class="l">…oppure URL</label><input class="f" name="cover_url" placeholder="https://…" value="${esc(p.cover_url || "")}"></div></div>
        <div class="imgs" id="coverprev"></div>
        <label class="l" style="margin-top:14px">Gallery</label><input class="f" type="file" id="galfile" accept="image/*" multiple><div class="imgs" id="galprev"></div>
        <p class="counter" style="text-align:left">Per la card social usa foto caricate qui (file): le immagini incollate da altri siti possono non funzionare.</p></div>
      <div class="panel" style="border:2px solid var(--gold)"><h2>🎴 Card social + PDF</h2>
        <p class="sub" style="margin:-6px 0 12px">Crea la card 1080×1350 per TikTok/Instagram (come i tuoi esempi, senza barra di ricerca). Le parole tra *asterischi* diventano gialle.</p>
        <div class="formgrid"><div><label class="l">Nome</label><input class="f" name="card_speaker" placeholder="Donyell Malen" value="${esc(c.speaker || "")}"></div>
          <div><label class="l">Fascia in basso</label><input class="f" name="card_label" list="lbls" value="${esc(c.label || "Intervista")}"><datalist id="lbls">${LABELS.map((l) => `<option value="${esc(l)}">`).join("")}</datalist></div></div>
        <label class="l" style="margin-top:10px">Citazione / titolo della card</label><textarea class="f" name="card_quote" rows="3" placeholder="Oggi mi trovo al *posto giusto* e con le persone *giuste*">${esc(c.quote || "")}</textarea>
        <label class="l" style="margin-top:10px">Slide successive (una per riga — usano le foto della gallery in ordine)</label><textarea class="f" name="card_extra" rows="3">${esc((c.extra || []).join("\n"))}</textarea></div>
    </div>
    <div class="aside">
      <div class="panel"><h2>Pubblicazione</h2>
        <label class="l">Stato</label><select class="f" name="status"><option value="draft">Bozza</option><option value="scheduled">Programmata</option><option value="published">Pubblicata</option></select>
        <label class="l" style="margin-top:10px">Data e ora (per programmare)</label><input class="f" type="datetime-local" name="publish_at" value="${toLocalInput(p.publish_at)}">
        <label class="l" style="margin-top:10px">Categoria</label><select class="f" name="category_id"><option value="">—</option>${(cats || []).map((x) => `<option value="${x.id}" ${x.id === p.category_id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
        <label class="l" style="margin-top:10px">Tag (separati da virgola)</label><input class="f" name="tags" value="${esc(postTags.join(", "))}" placeholder="malen, gasperini">
        <div class="pills" style="margin:6px 0 0">${(allTags || []).slice(0, 14).map((t) => `<button type="button" class="pill line" data-tag="${esc(t.name)}" style="padding:2px 9px;font-size:12px">${esc(t.name)}</button>`).join("")}</div>
        <label style="display:flex;gap:8px;margin-top:12px;font-size:14px"><input type="checkbox" name="is_breaking" ${p.is_breaking ? "checked" : ""}> Segna come Breaking News</label>
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn" id="save" type="button">💾 Salva</button><button class="btn green" id="pub" type="button">🚀 Pubblica ora</button></div>
        ${isNew ? "" : `<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn ghost sm" type="button" id="brk">📣 Metti nel banner Breaking</button>${me.isAdmin ? `<button class="btn danger sm" type="button" id="del">Elimina</button>` : ""}</div>`}</div>
      <div class="panel"><h2>Anteprima card</h2><div id="cardwrap"></div><div class="slides" id="slides"></div><div class="counter" id="cardnote" style="text-align:left"></div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn gold sm" type="button" id="dl-png">⬇ PNG</button><button class="btn gold sm" type="button" id="dl-pdf">⬇ PDF</button>${p.card_pdf ? `<a class="btn ghost sm" target="_blank" href="${esc(p.card_pdf)}">PDF salvato</a>` : ""}</div></div>
      <div class="panel"><h2>Anteprima Google</h2><div class="snippet"><div class="u" id="s-url"></div><div class="t1" id="s-t"></div><div class="d" id="s-d"></div></div></div>
      <div class="panel"><h2>Anteprima articolo</h2><div class="prose" id="art" style="font-size:15px"></div></div>
    </div>
  </form>`;

  const form = root.querySelector("#f");
  const val = (n) => form.elements[n];
  const read = () => { const o = {}; for (const [k, v] of new FormData(form).entries()) if (typeof v === "string") o[k] = v; o.is_breaking = val("is_breaking").checked; return o; };
  val("status").value = p.status;

  // ---------- Immagini ----------
  let coverObj = null;
  const coverSrc = () => { if (coverFile) return (coverObj = coverObj || URL.createObjectURL(coverFile)); return val("cover_url").value.trim(); };
  const drawImgs = () => {
    const cu = coverSrc();
    root.querySelector("#coverprev").innerHTML = cu ? `<div class="im"><img src="${esc(cu)}" alt="" style="width:130px;height:90px"></div>` : "";
    root.querySelector("#galprev").innerHTML = gallery.map((g, i) => `<div class="im"><img src="${esc(g.url)}" alt=""><button type="button" data-rm="${i}">×</button></div>`).join("");
  };
  root.querySelector("#coverfile").addEventListener("change", (e) => { coverFile = e.target.files[0] || null; coverObj = null; drawImgs(); preview(); });
  root.querySelector("#galfile").addEventListener("change", (e) => { [...e.target.files].forEach((f) => gallery.push({ url: URL.createObjectURL(f), file: f })); e.target.value = ""; drawImgs(); preview(); });
  root.querySelector("#galprev").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { gallery.splice(+b.dataset.rm, 1); drawImgs(); preview(); } });

  // ---------- Toolbar Markdown ----------
  root.querySelectorAll("[data-md]").forEach((b) => b.addEventListener("click", () => {
    const ta = val("content"), s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || b.dataset.ph;
    ta.setRangeText(b.dataset.a + sel + b.dataset.b, s, e, "select"); ta.focus(); ta.dispatchEvent(new Event("input", { bubbles: true }));
  }));
  root.querySelectorAll("[data-tag]").forEach((b) => b.addEventListener("click", () => {
    const t = val("tags"), list = t.value.split(",").map((x) => x.trim()).filter(Boolean); if (!list.includes(b.dataset.tag)) list.push(b.dataset.tag); t.value = list.join(", "); t.dispatchEvent(new Event("input", { bubbles: true }));
  }));

  // ---------- Anteprime live ----------
  const counter = (el, n, warn, bad) => { el.textContent = n; el.className = "counter " + (n > bad ? "bad" : n > warn ? "warn" : ""); };
  const cardPost = () => { const v = read(); return { title: v.title, cover_url: coverSrc(), gallery: gallery.map((g) => g.url), card: { speaker: v.card_speaker.trim(), label: v.card_label.trim(), quote: v.card_quote.trim(), extra: v.card_extra.split("\n").map((s) => s.trim()).filter(Boolean) } }; };
  const drawCard = async () => {
    const cp = cardPost(), slides = buildSlides(cp), wrap = root.querySelector("#cardwrap"), strip = root.querySelector("#slides");
    if (!cp.card.quote && !cp.card.speaker) { wrap.innerHTML = `<p class="sub">Scrivi una citazione per vedere la card.</p>`; strip.innerHTML = ""; return; }
    const cv = await renderCard(slides[0], cp.card, { index: 0, total: slides.length }, assets); cv.className = "cardprev"; wrap.replaceChildren(cv);
    root.querySelector("#cardnote").textContent = cv.photoFailed ? "⚠️ La foto non si carica nella card (il sito d'origine non lo permette): caricala come file." : "";
    const rest = []; for (let i = 1; i < slides.length; i++) rest.push(await renderCard(slides[i], cp.card, { index: i, total: slides.length }, assets));
    strip.replaceChildren(...rest);
  };
  const cardDebounced = debounce(drawCard, 300);
  const preview = () => {
    const v = read();
    counter(root.querySelector("#c-title"), v.title.length + " caratteri (ideale ≤ 60)", 60, 70);
    counter(root.querySelector("#c-exc"), v.excerpt.length + " caratteri (ideale 120–155)", 155, 170);
    const words = v.content.trim() ? v.content.trim().split(/\s+/).length : 0;
    root.querySelector("#c-words").textContent = `${words} parole · ~${Math.max(1, Math.ceil(words / 200))} min di lettura`;
    root.querySelector("#s-url").textContent = "www.romanews24.it › news › " + (slugify(v.slug) || slugify(v.title) || "…");
    root.querySelector("#s-t").textContent = (v.title || "Titolo della notizia").slice(0, 62) + " | Romanews24";
    root.querySelector("#s-d").textContent = (v.excerpt || v.content.replace(/\s+/g, " ")).slice(0, 155) || "La descrizione apparirà qui.";
    root.querySelector("#art").innerHTML = (coverSrc() ? `<img src="${esc(coverSrc())}" alt="" style="border-radius:8px;margin-bottom:8px">` : "") + `<h3 class="serif" style="margin:0 0 6px;font-size:22px">${esc(v.title)}</h3>` + md(v.content);
    cardDebounced();
  };
  const saveLocal = debounce(() => { try { localStorage.setItem(DKEY, JSON.stringify({ at: Date.now(), v: read() })); } catch {} }, 800);
  form.addEventListener("input", () => { preview(); saveLocal(); if (!coverFile) drawImgs(); });
  drawImgs(); preview();

  // Bozza locale non salvata (es. chiusura accidentale della scheda)
  try {
    const d = JSON.parse(localStorage.getItem(DKEY) || "null");
    if (d && Date.now() - d.at < 7 * 864e5 && JSON.stringify(d.v) !== JSON.stringify(read())) {
      root.querySelector("#restore").innerHTML = `<div class="banner"><span>Hai modifiche non salvate di ${new Date(d.at).toLocaleString("it-IT")}.</span><span><button class="btn sm" type="button" id="r-yes">Ripristina</button> <button class="btn ghost sm" type="button" id="r-no">Scarta</button></span></div>`;
      root.querySelector("#r-yes").onclick = () => { for (const [k, v] of Object.entries(d.v)) { const el = val(k); if (!el) continue; if (el.type === "checkbox") el.checked = !!v; else el.value = v; } root.querySelector("#restore").innerHTML = ""; drawImgs(); preview(); };
      root.querySelector("#r-no").onclick = () => { localStorage.removeItem(DKEY); root.querySelector("#restore").innerHTML = ""; };
    }
  } catch {}

  // ---------- Suggerimento da link ----------
  root.querySelector("#sug").addEventListener("click", async () => {
    const msg = root.querySelector("#sugmsg"); msg.textContent = "Leggo i metadati…";
    try {
      const r = await fetch("/api/suggest", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await token()) }, body: JSON.stringify({ url: root.querySelector("#sugurl").value.trim() }) });
      const d = await r.json(); if (d.error) { msg.textContent = d.error; return; }
      if (d.title) val("title").value = d.title; if (d.excerpt) val("excerpt").value = d.excerpt; if (d.image) val("cover_url").value = d.image; val("source_url").value = d.sourceUrl;
      msg.textContent = d.fallback ? "Sito non leggibile: compila a mano (la fonte è salvata)." : "Fatto! Riscrivi il testo con parole tue e verifica i diritti della foto."; drawImgs(); preview();
    } catch { msg.textContent = "Servizio non disponibile: compila a mano."; }
  });

  // ---------- Download card ----------
  const getRendered = async () => renderAll(Object.assign({}, cardPost(), { slug: slugify(read().title) }));
  root.querySelector("#dl-png").addEventListener("click", async () => { const r = await getRendered(); r.forEach((x, i) => download(x.blob, `${slugify(read().title) || "card"}-${i + 1}.png`)); });
  root.querySelector("#dl-pdf").addEventListener("click", async () => { try { const r = await getRendered(); download(makePdf(r.map((x) => x.canvas)), `${slugify(read().title) || "card"}.pdf`); } catch (e) { toast("PDF non disponibile: " + e.message, "err"); } });

  // ---------- Salvataggio ----------
  let busy = false; const here = location.hash;
  async function save(publishNow) {
    if (busy) return; const v = read();
    if (!v.title.trim()) return toast("Il titolo è obbligatorio.", "err");
    busy = true; $$("#save,#pub", root).forEach((b) => (b.disabled = true)); root.querySelector("#state").textContent = "Salvo…";
    try {
      let cover = v.cover_url.trim() || null; if (coverFile) cover = await uploadFile(coverFile, "posts");
      const gal = []; for (const g of gallery) gal.push(g.file ? await uploadFile(g.file, "posts") : g.url);
      let status = publishNow ? "published" : v.status, at = fromLocalInput(v.publish_at);
      if (status === "published" && (!at || (publishNow && new Date(at) > new Date()))) at = new Date().toISOString();
      if (status === "scheduled" && !at) throw new Error("Per programmare indica data e ora.");
      const quote = v.card_quote.trim(), speaker = v.card_speaker.trim();
      const card = quote || speaker ? { speaker: speaker || undefined, label: v.card_label.trim() || undefined, quote: quote || undefined, extra: v.card_extra.split("\n").map((s) => s.trim()).filter(Boolean) } : null;
      const slug = slugify(v.slug) || slugify(v.title);
      const row = { title: v.title.trim(), slug, excerpt: v.excerpt.trim() || null, content: v.content, cover_url: cover, gallery: gal, category_id: v.category_id || null, status, publish_at: at, is_breaking: v.is_breaking, source_url: v.source_url.trim() || null, card };
      const res = isNew ? await sb.from("posts").insert({ ...row, author_id: me.user.id }).select("id").single() : await sb.from("posts").update(row).eq("id", id).select("id").single();
      if (res.error) throw new Error(res.error.code === "23505" ? "Esiste già una notizia con questo indirizzo (slug): cambialo." : res.error.message);
      const postId = res.data.id;

      // Tag
      const names = v.tags.split(",").map((t) => t.trim()).filter(Boolean);
      await sb.from("post_tags").delete().eq("post_id", postId);
      if (names.length) {
        const rows = names.map((name) => ({ name, slug: slugify(name) })).filter((r) => r.slug);
        await sb.from("tags").upsert(rows, { onConflict: "slug", ignoreDuplicates: true });
        const { data: tr } = await sb.from("tags").select("id").in("slug", rows.map((r) => r.slug));
        if (tr?.length) await sb.from("post_tags").insert(tr.map((t) => ({ post_id: postId, tag_id: t.id })));
      }

      // Card PNG + PDF: generate nel browser e salvate su Supabase Storage
      root.querySelector("#state").textContent = "Genero card e PDF…";
      try {
        if (card?.quote) {
          const rendered = await renderAll({ ...row, id: postId });
          if (rendered[0].canvas.photoFailed) toast("Attenzione: la foto non si è caricata nella card. Carica la copertina come file.", "err");
          const urls = []; for (let i = 0; i < rendered.length; i++) urls.push(await uploadBlob(`cards/${postId}/${i}.png`, rendered[i].blob, "image/png"));
          const pdfUrl = await uploadBlob(`cards/${postId}/${slug}.pdf`, makePdf(rendered.map((r) => r.canvas)), "application/pdf");
          await sb.from("posts").update({ card_image: urls[0], card_pdf: pdfUrl }).eq("id", postId);
        } else await sb.from("posts").update({ card_image: null, card_pdf: null }).eq("id", postId);
      } catch (e) { toast("Notizia salvata, ma la card no: " + e.message, "err"); }

      // Giornale in PDF (prima pagina in stile quotidiano), aggiornato a ogni notizia pubblicata
      if (status === "published") {
        try {
          const { frontPage } = await import("/assets/paper-pdf.js");
          const blob = await frontPage(sb, { ...row, id: postId });
          await uploadBlob(`paper/${new Date().toISOString().slice(0, 10)}.pdf`, blob, "application/pdf");
          await uploadBlob("paper/latest.pdf", blob, "application/pdf");
        } catch (e) { toast("Notizia salvata, ma il giornale PDF no: " + e.message, "err"); }
      }

      try { localStorage.removeItem(DKEY); } catch {}
      toast(status === "published" ? "Notizia pubblicata ✓" : status === "scheduled" ? "Notizia programmata ✓" : "Bozza salvata ✓");
      if (location.hash !== here) return; // l'utente ha cambiato pagina mentre salvava
      if (isNew) location.hash = "#/posts/" + postId; else await show(root, id, { saved: true });
    } catch (e) { toast(e.message, "err"); root.querySelector("#state").textContent = ""; busy = false; $$("#save,#pub", root).forEach((b) => (b.disabled = false)); }
  }
  root.querySelector("#save").addEventListener("click", () => save(false));
  root.querySelector("#pub").addEventListener("click", () => save(true));

  root.querySelector("#brk")?.addEventListener("click", async () => {
    const { error } = await sb.from("site_settings").upsert({ key: "breaking", value: { active: true, text: p.title, href: "/news/" + p.slug } });
    toast(error ? error.message : "Banner Breaking attivato ✓", error ? "err" : "ok");
  });
  root.querySelector("#del")?.addEventListener("click", async () => {
    if (!confirm("Eliminare definitivamente questa notizia?")) return;
    const { data, error } = await sb.from("posts").delete().eq("id", id).select("id");
    if (error || !data?.length) return toast("Eliminazione non riuscita (solo gli admin possono eliminare).", "err");
    toast("Notizia eliminata"); location.hash = "#/posts";
  });
}
