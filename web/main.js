import { $, $$ } from "./common.js";
import { linkSentences } from "./source.js";
import { startScene } from "./scene.js";
import { startTry } from "./try.js";

// Bölümdeki cümleleri telefondaki satırlara bağla.
const chapter = $(".chapter"), panel = $(".source");
const sentences = $$(".cum", chapter).map(node => {
  const line = $("#s" + node.dataset.from);
  return { node, quote: node.dataset.quote, said: line.querySelector(".line").textContent,
    who: line.querySelector(".who").textContent, asked: line.previousElementSibling.querySelector(".line").textContent };
});
const choose = linkSentences(chapter, panel, sentences);

// Tam metin, sahne kelimelere bölünmeden önce kopyalanır.
$(".transcript").append(...$$(".call li").map(li => {
  const copy = document.createElement("li");
  copy.append(...[...li.querySelectorAll("p")].map(p => p.cloneNode(true)));
  return copy;
}));

// Az hareket isteyenlere ve sahnenin sığmadığı yatay telefonlara düz okuma hâli.
if (matchMedia("(prefers-reduced-motion: reduce), (max-height: 520px)").matches) {
  chapter.append(panel); // panel yalnızca bölüm okunurken altta dursun
  choose(0);
} else startScene(choose);
startTry();
