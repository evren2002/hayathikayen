// Asıl dönüşüm. Telefonda söylenen her kelime ya bölümdeki yerine uçar ya da düşer.
// Kelimeler hız için bir kez küçük resimlere çizilir, sonra her karede yalnızca yerleri değişir.
import { clamp, lerp, part, ease, settle, split } from "./common.js";

const root = w => w.toLocaleLowerCase("tr").replace(/['’].*$/, "").replace(/[^\p{L}\p{N}]/gu, "");
const alike = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && a.slice(0, 4) === b.slice(0, 4)) || (a.length < 5 && a.length > 1 && b.startsWith(a.slice(0, 3)));

// Bir metin düğümündeki kelimelerin ekrandaki yerleri.
function places(nodes, box, ascent) {
  const range = document.createRange(), out = [];
  for (const node of nodes) {
    const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) for (const m of texts.currentNode.data.matchAll(/\S+/g)) {
      range.setStart(texts.currentNode, m.index); range.setEnd(texts.currentNode, m.index + m[0].length);
      const r = range.getClientRects()[0];
      out.push({ text: m[0], x: r.x - box.x, y: r.y - box.y + r.height * ascent, node });
    }
  }
  return out;
}

export function makeWords({ box, turns, chapter, pages, M }) {
  const style = getComputedStyle(chapter[0]), size = parseFloat(style.fontSize), pen = document.createElement("canvas").getContext("2d");
  const font = `${size}px ${style.fontFamily}`;
  pen.font = font;
  const f = pen.measureText("ğ"), ascent = f.fontBoundingBoxAscent / (f.fontBoundingBoxAscent + f.fontBoundingBoxDescent);
  const target = places(chapter, box, ascent), inBook = places(pages, box, ascent), bookSize = parseFloat(getComputedStyle(pages[0]).fontSize);

  // Büyüğün bütün sözleri, sırayla.
  const said = [];
  turns.forEach((t, turn) => t.elder && t.words.filter(w => !w.span.closest("i")).forEach(w => said.push({ text: w.span.textContent, turn })));
  layoutRaw(said, pen, size, M);

  // Eşleştir: bölüm kelimesi, alıntının içindeki sıradaki benzer kelimeyi alır.
  const items = [];
  let cursor = null, sentence = null;
  target.forEach((t, i) => {
    t.book = inBook[i];
    if (t.node !== sentence) {
      sentence = t.node;
      const turn = +sentence.dataset.from - 1, quote = split(sentence.dataset.quote);
      const first = said.findIndex((w, j) => w.turn === turn && quote.every((q, k) => said[j + k]?.text === q));
      cursor = said.slice(first, first + quote.length);
    }
    const from = cursor.find(w => !w.used && alike(root(w.text), root(t.text)));
    if (from) from.used = true;
    items.push({ from, to: t, order: i / target.length });
  });
  said.filter(w => !w.used).forEach(from => items.push({ from, to: null, order: from.order }));

  const atlas = makeAtlas([...new Set([...said, ...target].map(w => w.text))], font, size, M.dpr, pen);

  // Bir kelimeyi verilen yere, boya, renge çiz.
  function put(ctx, text, x, y, scale, alpha, ink, angle = 0) {
    if (alpha <= .01 || y < -60 || y > M.full + 60) return;
    const a = atlas.at.get(text), k = scale / M.dpr;
    ctx.globalAlpha = alpha;
    if (angle) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); x = y = 0; }
    ctx.drawImage(ink ? atlas.ink : atlas.gold, a.x, a.y, a.w, a.h, x - atlas.pad * k, y - atlas.base * k, a.w * k, a.h * k);
    if (angle) ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Söz söylenmeden önceki hâli: kelime genişliğinde bir titreşim.
  function squiggle(ctx, w, y, high, alpha, phase) {
    if (alpha <= .01) return;
    const steps = Math.max(8, Math.round(w.w / 2.5)), waves = Math.max(1.5, w.text.length * .55);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, v = y - w.size * .28 + Math.sin(u * waves * 6.283 + phase * 5 + w.x) * high * Math.sin(Math.PI * u);
      i ? ctx.lineTo(w.x + u * (w.w + w.size * .28), v) : ctx.moveTo(w.x, v);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  return {
    // m: 0 tek çizgi, .2 satır satır titreşim, .4 söylendiği gibi, 1 bölüm
    morph(ctx, m, phase, top, bottom) {
      ctx.strokeStyle = "rgb(255,200,115)"; ctx.lineWidth = Math.max(1.2, said[0].size * .085); ctx.lineCap = "round";
      for (const { from, to, order } of items) {
        const fly = to ? ease(part(m, .5 + order * .37, .62 + order * .37)) : 0;
        if (!from) { // bağlaç, ek: yerinde belirir
          const a = part(m, .62 + order * .37, .68 + order * .32);
          put(ctx, to.text, to.x, to.y + (1 - a) * 6, 1, a, true);
          continue;
        }
        const aside = M.narrow ? ease(part(m, .44, .56)) * M.H * .36 : 0; // telefonda kalan sözler aşağı çekilip yer açar
        const spread = ease(part(m, .02 + from.order * .06, .2 + from.order * .06)), y = lerp(M.lineY + from.size * .28, from.y, spread) + aside;
        const spoken = part(m, .2 + from.order * .14, .27 + from.order * .14);
        if (spoken < 1) squiggle(ctx, from, y, from.size * lerp(.55, .1, spoken) * part(m, 0, .08), (1 - spoken) * part(m, 0, .06), phase);
        if (!spoken) continue;
        const k = from.size / size;
        if (!to) { // bölüme girmeyen söz: söner ve düşer
          const drop = part(m, .46 + (from.x * 7 % 10) / 100, .8), fall = drop * drop;
          put(ctx, from.text, from.x, y + fall * M.H * .35, k, spoken * (1 - part(drop, .1, .8)) * lerp(1, .55, part(m, .42, .47)), y + fall * M.H * .35 > top && y < bottom, fall * ((from.x % 3) - 1) * .7);
          continue;
        }
        const arc = Math.sin(Math.PI * fly), x = lerp(from.x, to.x, fly) + arc * (to.y - from.y) * .12, ny = lerp(y, to.y, fly) - arc * 26;
        const scale = lerp(k, 1, fly) * (1 + arc * .1), ink = ny - size * .3 > top && ny - size * .3 < bottom;
        const swap = from.text === to.text ? 1 : part(fly, .35, .65);
        if (swap < 1) put(ctx, from.text, x, ny, scale, spoken * (1 - swap), ink);
        put(ctx, to.text, x, ny, scale, (from.text === to.text ? spoken : swap) * (1 - arc * .35), ink);
      }
    },
    // Aynı kelimeler, sayfadan kitaba.
    fold(ctx, f, pan) {
      for (const { to, order } of items) {
        if (!to) continue;
        const t = ease(part(f, .04 + order * .12, .84 + order * .12));
        put(ctx, to.text, lerp(to.x, to.book.x, t), lerp(to.y - pan, to.book.y, t), lerp(1, bookSize / size, t), 1 - .6 * Math.sin(Math.PI * t), true); // yoldayken biraz soluk: satırlar birbirine karışmasın
      }
    },
  };
}

// Söylenenleri ekrana sığan en büyük boyda satırlara dizer.
function layoutRaw(said, pen, size, M) {
  // Geniş ekranda sesler sağda, yazı solda durur; kelimeler aradan geçer.
  const width = M.narrow ? M.W - 40 : Math.min(M.W * .39, 640), left = M.narrow ? 20 : M.W * .565;
  const wide = said.map(w => pen.measureText(w.text).width / size), room = M.H * .8;
  let rows, s = 26;
  for (; s > 8; s -= .5) {
    let x = 0, row = 0;
    said.forEach((w, i) => {
      if (i && (said[i - 1].turn !== w.turn || x + wide[i] * s > width)) { row++; x = 0; }
      Object.assign(w, { row, x: left + x, w: wide[i] * s, size: s });
      x += (wide[i] + .28) * s;
    });
    rows = row + 1;
    if (rows * s * 1.5 <= room) break;
  }
  const top = (M.H * .94 - rows * s * 1.5) / 2 + s;
  said.forEach(w => { w.y = top + w.row * s * 1.5; w.order = clamp(w.row / rows); });
}

function makeAtlas(texts, font, size, dpr, pen) {
  const pad = Math.ceil(4 * dpr), base = Math.ceil(size * 1.05 * dpr), h = Math.ceil(size * 1.5 * dpr), W = 1600, at = new Map();
  let x = 0, y = 0;
  for (const text of texts) {
    const w = Math.ceil(pen.measureText(text).width * dpr) + pad * 2;
    if (x + w > W) { x = 0; y += h; }
    at.set(text, { x, y, w, h });
    x += w;
  }
  const paint = color => {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = W; c.height = y + h;
    g.scale(dpr, dpr); g.font = font; g.fillStyle = color;
    at.forEach((a, text) => g.fillText(text, (a.x + pad) / dpr, (a.y + base) / dpr));
    return c;
  };
  return { at, pad, base, gold: paint("#ffd796"), ink: paint("#1b2a52") };
}
