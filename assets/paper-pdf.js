// Prima pagina del quotidiano in PDF (A3, stile giornale): testata, apertura con foto, colonne, notizie in evidenza.
import { loadImage } from "/assets/card.js";

const PW = 297, PH = 420, M = 14, CW = PW - M * 2;
const plain = (s) => String(s || "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^[#>\-\s]+/gm, "").replace(/[*_`]/g, "").replace(/\n{2,}/g, "\n\n").trim();

async function photo(url, w, h) {
  if (!url) return null;
  try {
    const im = await loadImage(url), k = 6, c = document.createElement("canvas");
    c.width = w * k; c.height = h * k;
    const r = Math.max(c.width / im.width, c.height / im.height), dw = im.width * r, dh = im.height * r;
    c.getContext("2d").drawImage(im, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    return c.toDataURL("image/jpeg", 0.85);
  } catch { return null; }
}

function columns(pdf, text, x, y, w, h, n, size, gap = 6) {
  pdf.setFont("times", "normal"); pdf.setFontSize(size);
  const cw = (w - gap * (n - 1)) / n, lh = size * 0.3528 * 1.3, per = Math.max(1, Math.floor(h / lh));
  const lines = pdf.splitTextToSize(text, cw);
  for (let c = 0; c < n; c++) {
    const cx = x + c * (cw + gap);
    lines.slice(c * per, (c + 1) * per).forEach((l, i) => pdf.text(l, cx, y + i * lh));
    if (c) { pdf.setLineWidth(0.15); pdf.line(cx - gap / 2, y - 3, cx - gap / 2, y + h - 2); }
  }
}

/** lead: {title, excerpt, content, cover_url}; others: stessi campi. Ritorna un Blob PDF. */
export async function makeFrontPage(lead, others = [], date = new Date()) {
  const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit: "mm", format: "a3" });
  const when = date.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
  pdf.setTextColor(20, 20, 20);
  // Testata
  pdf.setFont("times", "normal"); pdf.setFontSize(9);
  pdf.text("ANNO I · IL GIORNALE DEL GIORNO", M, 14); pdf.text(when.toUpperCase(), PW / 2, 14, { align: "center" }); pdf.text("romanews24.it", PW - M, 14, { align: "right" });
  pdf.setLineWidth(0.6); pdf.line(M, 17, PW - M, 17);
  pdf.setFont("times", "bold"); pdf.setFontSize(68); pdf.text("ROMA", PW / 2 - 2, 40, { align: "right" });
  pdf.setTextColor(139, 21, 32); pdf.text("NEWS24", PW / 2 + 2, 40);
  pdf.setTextColor(20, 20, 20); pdf.setLineWidth(0.3); pdf.line(M, 46, PW - M, 46); pdf.setLineWidth(1); pdf.line(M, 48, PW - M, 48);
  // Apertura
  let y = 62;
  pdf.setFont("times", "bold"); pdf.setFontSize(38);
  const hl = pdf.splitTextToSize(String(lead.title || "").toUpperCase(), CW).slice(0, 3);
  hl.forEach((l, i) => pdf.text(l, M, y + i * 14)); y += hl.length * 14 - 2;
  const sub = lead.excerpt || plain(lead.content).slice(0, 220);
  pdf.setFont("times", "italic"); pdf.setFontSize(15);
  const sl = pdf.splitTextToSize(sub, CW).slice(0, 2); sl.forEach((l, i) => pdf.text(l, M, y + i * 6.5)); y += sl.length * 6.5 + 2;
  const img = await photo(lead.cover_url, CW, 100);
  if (img) { pdf.addImage(img, "JPEG", M, y, CW, 100); y += 106; } else y += 4;
  columns(pdf, plain(lead.content) || sub, M, y + 4, CW, 292 - y, 3, 10.5);
  // In evidenza
  pdf.setLineWidth(0.6); pdf.line(M, 294, PW - M, 294);
  pdf.setFont("times", "bold"); pdf.setFontSize(11); pdf.text("IN EVIDENZA", M, 300);
  const cw = (CW - 12) / 3;
  others.slice(0, 6).forEach((p, i) => {
    const x = M + (i % 3) * (cw + 6), top = 306 + Math.floor(i / 3) * 52;
    pdf.setFont("times", "bold"); pdf.setFontSize(14);
    const t = pdf.splitTextToSize(String(p.title || ""), cw).slice(0, 3); t.forEach((l, k) => pdf.text(l, x, top + k * 5.8));
    pdf.setFont("times", "normal"); pdf.setFontSize(9.5);
    const b = pdf.splitTextToSize(p.excerpt || plain(p.content), cw).slice(0, Math.floor((46 - t.length * 5.8) / 4));
    b.forEach((l, k) => pdf.text(l, x, top + t.length * 5.8 + 2 + k * 4));
    if (i % 3) { pdf.setLineWidth(0.15); pdf.line(x - 3, top - 4, x - 3, top + 44); }
  });
  pdf.setLineWidth(0.3); pdf.line(M, PH - 12, PW - M, PH - 12);
  pdf.setFont("times", "italic"); pdf.setFontSize(8); pdf.text("Romanews24 – Tutte le notizie sulla AS Roma. Edizione generata automaticamente dalla redazione.", PW / 2, PH - 8, { align: "center" });
  return pdf.output("blob");
}

/** Prende le ultime notizie pubblicate da Supabase e costruisce la prima pagina. lead facoltativo (es. notizia appena salvata). */
export async function frontPage(sb, lead = null) {
  const { data } = await sb.from("posts").select("id,title,excerpt,content,cover_url").eq("status", "published").order("publish_at", { ascending: false }).limit(8);
  const list = (data || []).filter((p) => !lead || p.id !== lead.id);
  const main = lead || list.shift();
  if (!main) throw new Error("Nessuna notizia pubblicata per il giornale.");
  return makeFrontPage(main, list);
}
export const FRONT_PATH = "paper/latest.pdf";
