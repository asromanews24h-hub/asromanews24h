// Animazioni: barra di avanzamento, comparsa allo scroll, header con ombra, conteggio numeri.
const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/assets/modern.css"; document.head.append(css);
const bar = document.createElement("div"); bar.id = "rnprog"; document.body.append(bar);
addEventListener("scroll", () => {
  const h = document.documentElement; bar.style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100 + "%";
  document.querySelector(".site-header")?.classList.toggle("scrolled", h.scrollTop > 10);
}, { passive: true });
const SEL = ".card,.post,.tile,.hero,.block,.kpi,.panel,.pe-item,article";
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .08 });
let n = 0;
const scan = (r = document) => r.querySelectorAll?.(SEL).forEach((el) => { if (el.dataset.rv) return; el.dataset.rv = 1; el.classList.add("rv"); el.style.setProperty("--d", (n++ % 6) * 70 + "ms"); io.observe(el); });
scan(); new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((x) => x.nodeType === 1 && (x.matches?.(SEL) ? scan(x.parentNode) : scan(x))))).observe(document.body, { childList: true, subtree: true });
export function countUp(el) { const t = parseInt(String(el.textContent).replace(/\D/g, ""), 10); if (!t || t > 1e6) return; const s = performance.now(); (function f(now) { const k = Math.min(1, (now - s) / 900); el.textContent = Math.round(t * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); else el.textContent = t; })(s); }
