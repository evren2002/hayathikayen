// Cümleye dokununca o cümlenin geldiği sözü gösterir. Hem örnek hikâye hem deneme bölümü kullanır.
import { el, trace } from "./common.js";

export function linkSentences(article, panel, sentences) {
  const [who, svg, raw] = [panel.querySelector(".who"), panel.querySelector(".trace"), panel.querySelector(".raw")];

  function choose(index) {
    const s = sentences[index];
    sentences.forEach((other, i) => other.node.setAttribute("aria-pressed", i === index));
    article.classList.toggle("asking", !!s);
    panel.hidden = !s;
    if (!s) return;
    const at = s.said.indexOf(s.quote);
    who.textContent = s.who;
    raw.replaceChildren(s.said.slice(0, at), el("mark", {}, s.quote), s.said.slice(at + s.quote.length));
    if (s.asked) raw.prepend(el("span", { class: "asked" }, s.asked));
    svg.querySelector("path").setAttribute("d", trace(s.quote));
    svg.classList.remove("draw");
    svg.getBoundingClientRect(); // animasyonu baştan başlatır
    svg.classList.add("draw");
  }

  sentences.forEach((s, i) => {
    s.node.setAttribute("role", "button");
    s.node.tabIndex = 0;
    s.node.setAttribute("aria-pressed", "false");
    const toggle = () => choose(s.node.getAttribute("aria-pressed") === "true" ? -1 : i);
    s.node.addEventListener("click", toggle);
    s.node.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });
  return choose;
}
