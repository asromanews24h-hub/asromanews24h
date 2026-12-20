// Generatore delle card social di Romanews24, interamente nel browser (canvas). Nessun server.
// Formato 1080x1350 (4:5). Design: logo ROMANEWS24 con pennellate, lupo, foto, etichetta col nome,
// citazione in maiuscolo con parole in giallo, fascia tipo ("INTERVISTA"). NIENTE barra di ricerca.
// Le parole da evidenziare si scrivono tra *asterischi*.
// Tutte le misure sono in pixel: ritocca qui per avvicinarti al tuo design.

export const W = 1080, H = 1350;
const GOLD = "#F5B921", DARK = "#4A0610";
const SKEW = 0.14; // ~8 gradi: Anton non ha il corsivo, l'inclinazione si ottiene con una trasformazione

export function loadImage(src) {
  return new Promise((res) => {
    if (!src) return res(null);
    const i = new Image();
    i.crossOrigin = "anonymous"; // necessario per poter esportare il canvas (se il sito non lo permette, la foto non si carica)
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
}

/** "Oggi *posto giusto* e" -> [{w:"OGGI",hl:false},{w:"POSTO",hl:true},{w:"GIUSTO",hl:true},{w:"E",hl:false}] */
function parseQuote(q) {
  const out = [];
  String(q || "").split(/(\*[^*]+\*)/g).forEach((part) => {
    if (!part) return;
    const hl = part.length > 1 && part.startsWith("*") && part.endsWith("*");
    const text = hl ? part.slice(1, -1) : part;
    const glue = !hl && out.length && !/^\s/.test(text); // es. *giuste*. -> il punto resta attaccato alla parola gialla
    text.trim().split(/\s+/).filter(Boolean).forEach((w, i) => {
      if (glue && i === 0) out[out.length - 1].w += w.toUpperCase(); else out.push({ w: w.toUpperCase(), hl });
    });
  });
  if (out.length) { out[0].w = "“" + out[0].w; out[out.length - 1].w += "”"; }
  return out;
}

/** Sceglie la dimensione di carattere più grande per cui la citazione sta nel riquadro. */
function layoutQuote(ctx, words, maxW, maxH) {
  let best = null;
  for (let size = 108; size >= 36; size -= 2) {
    ctx.font = `${size}px Anton, Impact, sans-serif`;
    const space = size * 0.26, lh = size * 1.1;
    const lines = [{ items: [], w: 0 }];
    for (const t of words) {
      const tw = ctx.measureText(t.w).width, cur = lines[lines.length - 1];
      if (cur.items.length && cur.w + space + tw > maxW) lines.push({ items: [], w: 0 });
      const L = lines[lines.length - 1];
      L.w += (L.items.length ? space : 0) + tw; L.items.push({ ...t, tw });
    }
    best = { size, lines, space, lh };
    if (lines.length * lh <= maxH) break;
  }
  return best;
}

function skewAt(ctx, y, k = SKEW) { ctx.translate(0, y); ctx.transform(1, 0, -k, 1, 0, 0); ctx.translate(0, -y); }

function brush(ctx, x, y, w, h, color = GOLD) {
  const off = h * 1.6; // parallelogramma inclinato = pennellata semplificata
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x + off, y); ctx.lineTo(x + w + off, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function setSpacing(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; }

/**
 * Disegna UNA slide e restituisce il canvas.
 * slide = { quote, photo (URL o blob URL) }   meta = { speaker, label }   pos = { index, total }
 * assets = { wolf, logo } (Image o null)
 */
export async function renderCard(slide, meta = {}, pos = { index: 0, total: 1 }, assets = {}) {
  try { await document.fonts.load("100px Anton"); } catch {}
  const photo = await loadImage(slide.photo);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");

  // Sfondo + foto (centrata, con il soggetto leggermente verso l'alto)
  ctx.fillStyle = DARK; ctx.fillRect(0, 0, W, H);
  if (photo) {
    const s = Math.max(W / photo.width, H / photo.height);
    ctx.drawImage(photo, (W - photo.width * s) / 2, (H - photo.height * s) * 0.2, photo.width * s, photo.height * s);
  }
  // Velature: scura in alto (logo leggibile), bordeaux in basso (citazione leggibile)
  let g = ctx.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, "rgba(20,0,4,.75)"); g.addColorStop(1, "rgba(20,0,4,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 380);
  g = ctx.createLinearGradient(0, 600, 0, H); g.addColorStop(0, "rgba(74,6,16,0)"); g.addColorStop(.42, "rgba(74,6,16,.94)"); g.addColorStop(1, DARK);
  ctx.fillStyle = g; ctx.fillRect(0, 600, W, H - 600);

  // Lupo del brand (assets/wolf.png)
  if (assets.wolf) ctx.drawImage(assets.wolf, -30, 120, 330, 330 * assets.wolf.height / assets.wolf.width);

  // Logo ROMANEWS24 (assets/logo.png oppure testo) con pennellate gialle ai lati
  ctx.textBaseline = "alphabetic"; setSpacing(ctx, 0);
  let logoW;
  if (assets.logo) {
    const lh = 96, lw = lh * assets.logo.width / assets.logo.height; logoW = lw;
    ctx.drawImage(assets.logo, (W - lw) / 2, 44, lw, lh);
  } else {
    ctx.save(); ctx.font = "108px Anton, Impact, sans-serif";
    const parts = [["ROMA", "#fff"], ["NEWS", GOLD], ["24", "#fff"]];
    const widths = parts.map(([t]) => ctx.measureText(t).width); logoW = widths.reduce((a, b) => a + b, 0);
    skewAt(ctx, 125); let x = (W - logoW) / 2;
    parts.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, x, 125); x += widths[i]; });
    ctx.restore();
  }
  brush(ctx, Math.max(30, (W - logoW) / 2 - 200), 64, 150, 14);
  brush(ctx, (W + logoW) / 2 + 30, 64, 150, 14);

  // Etichetta col nome
  const hasName = !!meta.speaker;
  if (hasName) {
    ctx.save(); ctx.font = "44px Anton, Impact, sans-serif"; setSpacing(ctx, 3);
    const name = meta.speaker.toUpperCase(), tw = ctx.measureText(name).width, bw = Math.min(W - 120, tw + 130), by = 728, bh = 78;
    skewAt(ctx, by + bh / 2, 0.1);
    ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.fillStyle = GOLD; roundRect(ctx, (W - bw) / 2, by, bw, bh, 12); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.fillStyle = DARK; ctx.textAlign = "center";
    ctx.fillText(name, W / 2, by + 56); ctx.restore();
  }

  // Citazione: maiuscolo, parole *evidenziate* in giallo, dimensione adattata al testo
  const top = hasName ? 835 : 790, boxH = 1210 - top;
  const words = parseQuote(slide.quote);
  if (words.length) {
    ctx.save(); setSpacing(ctx, 0);
    const L = layoutQuote(ctx, words, 900, boxH);
    const total = L.lines.length * L.lh; let y = top + (boxH - total) / 2 + L.size * 0.86;
    ctx.textAlign = "left"; skewAt(ctx, top + boxH / 2, SKEW * 0.6);
    ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.font = `${L.size}px Anton, Impact, sans-serif`;
    L.lines.forEach((ln) => {
      let x = (W - ln.w) / 2;
      ln.items.forEach((it) => { ctx.fillStyle = it.hl ? GOLD : "#fff"; ctx.fillText(it.w, x, y); x += it.tw + L.space; });
      y += L.lh;
    });
    ctx.restore();
  }

  // Pennellata sotto la citazione + fascia tipo + indicatori del carosello
  brush(ctx, (W - 520) / 2, 1224, 520, 8);
  ctx.save(); ctx.font = "34px Anton, Impact, sans-serif"; setSpacing(ctx, 10); ctx.textAlign = "center";
  const label = (meta.label || "Romanews24").toUpperCase(), lw = ctx.measureText(label).width;
  ctx.fillStyle = "#fff"; ctx.fillText(label, W / 2 + 5, 1292);
  ctx.fillStyle = GOLD; ctx.fillRect(W / 2 - lw / 2 - 28 - 230, 1278, 230, 4); ctx.fillRect(W / 2 + lw / 2 + 28, 1278, 230, 4);
  ctx.restore();
  if (pos.total > 1) {
    const dw = 34, d = 12, gap = 10, tot = dw + (pos.total - 1) * (d + gap); let x = (W - tot) / 2;
    for (let i = 0; i < pos.total; i++) {
      const w = i === pos.index ? dw : d; ctx.fillStyle = i === pos.index ? GOLD : "rgba(255,255,255,.45)";
      roundRect(ctx, x, 1318, w, d, 6); ctx.fill(); x += w + gap;
    }
  }
  cv.photoFailed = !photo && !!slide.photo;
  return cv;
}

/** Costruisce l'elenco delle slide di una notizia: copertina + una slide per ogni citazione extra. */
export function buildSlides(post) {
  const card = post.card || {};
  const extras = (card.extra || []).filter(Boolean);
  const gal = post.gallery || [];
  const slides = [{ quote: card.quote || post.title, photo: post.cover_url }];
  extras.forEach((q, i) => slides.push({ quote: q, photo: gal[i] || gal[0] || post.cover_url }));
  return slides;
}

export async function loadAssets() {
  const [wolf, logo] = await Promise.all([loadImage("/assets/wolf.png"), loadImage("/assets/logo.png")]);
  return { wolf, logo };
}

/** Renderizza tutte le slide -> [{canvas, blob}] */
export async function renderAll(post) {
  const slides = buildSlides(post), assets = await loadAssets(), out = [];
  for (let i = 0; i < slides.length; i++) {
    const canvas = await renderCard(slides[i], post.card || {}, { index: i, total: slides.length }, assets);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    out.push({ canvas, blob });
  }
  return out;
}

/** PDF del carosello: una pagina 1080x1350 per slide (jsPDF caricato da CDN nella pagina admin). */
export function makePdf(canvases) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "px", format: [W, H], orientation: "portrait", hotfixes: ["px_scaling"] });
  canvases.forEach((c, i) => { if (i) pdf.addPage([W, H], "portrait"); pdf.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H); });
  return pdf.output("blob");
}
