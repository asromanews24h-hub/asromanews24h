// Mini convertitore Markdown -> HTML sicuro (escape di tutto l'HTML, solo link http(s)/relativi).
// Usato sia dal browser (anteprima admin) sia dalla funzione Vercel api/news.js.
// Supporta: # titoli, **grassetto**, *corsivo*, [testo](url), - elenchi, paragrafi, > citazioni.
(function (root) {
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function inline(t) {
    t = esc(t);
    t = t.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, '<a href="$2" rel="noopener nofollow">$1</a>');
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    return t;
  }
  function md(src) {
    var out = [], list = false;
    String(src || "").replace(/\r/g, "").split(/\n{2,}/).forEach(function (block) {
      block.split("\n").forEach(function (line) {
        var m;
        if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { if (list) { out.push("</ul>"); list = false; } out.push("<h" + (m[1].length + 1) + ">" + inline(m[2]) + "</h" + (m[1].length + 1) + ">"); }
        else if ((m = line.match(/^[-*]\s+(.*)$/))) { if (!list) { out.push("<ul>"); list = true; } out.push("<li>" + inline(m[1]) + "</li>"); }
        else if ((m = line.match(/^>\s?(.*)$/))) { if (list) { out.push("</ul>"); list = false; } out.push("<blockquote>" + inline(m[1]) + "</blockquote>"); }
        else if (line.trim()) { if (list) { out.push("</ul>"); list = false; } out.push("<p>" + inline(line) + "</p>"); }
      });
      if (list) { out.push("</ul>"); list = false; }
    });
    return out.join("\n");
  }
  md.esc = esc;
  if (typeof module !== "undefined" && module.exports) module.exports = md; else root.md = md;
})(typeof self !== "undefined" ? self : this);
