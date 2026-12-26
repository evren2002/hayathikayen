// "Kendi anınla dene": yalnızca sunucuda API anahtarı varsa açılır.
import { $, el } from "./common.js";
import { linkSentences } from "./source.js";

const API = "/hayathikayen/api/";

export async function startTry() {
  const config = await fetch(API + "config").then(r => r.json()).catch(() => ({ ai: false }));
  if (!config.ai) return;
  $("#try-off").hidden = true;
  $("#try-form").hidden = false;
  $("#code-row").hidden = !config.code_required;
  $("#question").append(...config.questions.map(q => el("option", {}, q)));
  $("#try-form").addEventListener("submit", submit);
}

async function submit(event) {
  event.preventDefault();
  const button = $("#try-form button"), status = $("#try-status");
  button.disabled = true;
  $("#try-result").hidden = true;
  status.textContent = "Yazılıyor. Yarım dakika sürebilir.";
  try {
    const r = await fetch(API + "chapter", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-Code": encodeURIComponent($("#code").value) },
      body: JSON.stringify({ question: $("#question").value, memory: $("#memory").value }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Metni kontrol et: 60 ile 2000 karakter arası olmalı.");
    show(data);
    status.textContent = "Taslak hazır. Bir cümleye dokun, senin hangi sözünden geldiğini gör.";
  } catch (e) {
    status.textContent = e instanceof TypeError ? "Sunucuya ulaşılamadı. Tekrar dene." : e.message;
  }
  button.disabled = false;
}

function show({ title, sentences }) {
  const box = $("#try-result"), prose = el("p", { class: "prose" }), panel = $(".source").cloneNode(true);
  panel.removeAttribute("style"); // sahnenin gizleme ayarı kopyada kalmasın
  const linked = sentences.map(s => ({ ...s, who: "Senin sözün", node: el("span", { class: "cum" }, s.text) }));
  linked.forEach(s => prose.append(s.node, " "));
  box.replaceChildren(el("h3", {}, title), prose, panel);
  box.classList.add("chapter-draft");
  linkSentences(box, panel, linked)(0);
  box.hidden = false;
}
