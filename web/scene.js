// Sahne: kaydırma miktarı tek bir sayıya (s) çevrilir, ekrandaki her şey o sayıdan hesaplanır.
// Bu yüzden geri kaydırınca hikâye de geri sarar. Birim: bir ekran boyu.
import { $, $$, clamp, lerp, part, ease, settle, el, trace } from "./common.js";
import { makeWords } from "./words.js";
import { drawCord, drawVoice, drawGlow, drawNails } from "./voice.js";
import { toggleSound, ring, click, page as pageSound } from "./sound.js";

export function startScene(choose) {
  document.documentElement.classList.add("live");
  const scene = $(".scene"), stage = $(".stage"), room = $(".room"), sheet = $(".sheet"), canvas = $(".ink");
  const ctx = canvas.getContext("2d"), opening = $(".opening"), chapter = $(".chapter"), prose = $(".prose");
  const panel = $(".source"), book = $(".book"), ending = $(".ending"), controls = $(".controls");
  const set = $(".set"), handset = $(".handset"), title = $$(".chapter .title path");
  const [play, next, sound] = $$(".controls button");

  // --- Görüşme satırları: kelimelere böl, çizimleri hazırla ---
  const turns = $$(".call li").map(li => {
    const box = el("div", { class: "words" }), line = li.querySelector(".line");
    const words = [];
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType !== 3) return walk(child);
      const mood = child.parentElement.className;
      child.replaceWith(...child.textContent.split(/(\s+)/).filter(Boolean).map(t => {
        if (!t.trim()) return t;
        const span = el("span", { class: "w" }, t);
        words.push({ span, mood, size: t.length, weight: mood === "flat" ? 5 : mood === "loud" ? 3 : 1 });
        return span;
      }));
    });
    walk(line);
    const art = li.querySelector(".memory");
    box.append(li.querySelector(".who"), line);
    li.prepend(box);
    // Her kelimenin replikteki yeri. Sessizlik uzun sürsün diye bazı kelimeler daha ağırdır.
    const total = words.reduce((n, w) => n + w.weight, 0);
    let sum = 0;
    words.forEach(w => { w.at = sum / total; sum += w.weight; w.until = sum / total; });
    return { li, box, words, total, elder: li.dataset.who === "n", art, paths: art ? $$("path", art) : [] };
  });
  turns.forEach(t => t.paths.forEach(p => { p.style.strokeDasharray = 1; }));

  const leaf = makeLeaf(book);
  $(".voice-mark path", book).setAttribute("d", trace("Bir sustu. Sonra, “O zaman iki kilo alayım,” dedi."));
  $$(".voice-mark path").forEach(p => p.setAttribute("d", trace("çiviye zam gelmedi boşuna yazdırmayın")));

  // --- Zaman çizgisi ---
  let T = {}, M = {}, flying = null;
  function plan(overflow) {
    let at = 1;
    turns.forEach(t => { t.a = at; at += .22 + t.total * .017; t.b = at; });
    T = { morph: at, hold: at += 3.5, fold: at += .8 + overflow, turn: at += 1.2, out: at += 1.3, rest: at += 1.3, end: at + .5 };
    scene.dataset.acts = JSON.stringify({ ...T, turns: turns.map(t => t.a) }); // denerken belli bir ana gitmek için
  }

  function measure() {
    [room, book, chapter, prose, set, handset].forEach(n => { n.style.transform = ""; });
    const W = stage.clientWidth, full = stage.clientHeight;
    const probe = el("div"); probe.style.cssText = "position:absolute;height:100svh;visibility:hidden";
    stage.append(probe);
    const H = probe.offsetHeight; probe.remove();
    const narrow = W <= 800 || H > W, lineY = Math.round(H * (narrow ? .46 : H < 720 ? .43 : .5));
    stage.style.setProperty("--line-y", lineY + "px");
    const pw = Math.floor(Math.min(W * (narrow ? .47 : .4), H * .56, 520));
    book.style.setProperty("--pw", pw + "px");
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = full * dpr;
    const box = stage.getBoundingClientRect();
    const at = q => { const box = stage.getBoundingClientRect(), r = $(q).getBoundingClientRect(); return { x: r.x - box.x + r.width / 2, y: r.y - box.y + r.height / 2, w: r.width }; };
    const bookPos = { x: W / 2 - pw, y: Math.round(H * .47 - pw * .7) };
    book.style.left = bookPos.x + "px"; book.style.top = bookPos.y + "px";
    // Yazı tipi cihazdan cihaza değişir: sayfaya sığana kadar küçült.
    const pages = $$(".page.left .face, .page.right .face", book);
    for (let fit = .042; fit > .025; fit -= .001) {
      book.style.setProperty("--fit", fit);
      if (pages.every(f => f.querySelector("p:last-of-type").getBoundingClientRect().bottom - f.getBoundingClientRect().top < pw * 1.27)) break;
    }
    leaf.size(pw);
    const spot = at("#book-spot");
    if (narrow) Object.assign(spot, { x: W * .5, y: H * .84, w: W * .7 });
    const below = narrow ? 230 : 110; // panelin ya da düğmelerin kapladığı yer
    const overflow = Math.max(0, chapter.offsetHeight + below - H);
    M = { W, H, full, narrow, lineY, dpr, pw, bookPos, spot, overflow, unit: H, at, cordA: at("#cord-a"), scale: at(".set").w / 340 };
    plan(overflow / H);
    scene.style.height = T.end * H + full + "px";
    flying = makeWords({ box, turns, chapter: $$(".cum", chapter), pages: $$(".page.left p, .page.right p", book), M });
  }

  // --- Çizim ---
  let s = null, energy = .1, speed = 1, phase = 0, light = 0, voiceMix = 0, last = 0, shownTurn = null, wasTurning = false, asked = false, silence = 0, flash = 0, flashed = false;

  const show = (node, on) => { const v = on ? "visible" : "hidden"; if (node.style.visibility !== v) node.style.visibility = v; };

  function drawTurns() {
    let current = null, calm = 0;
    turns.forEach((t, i) => {
      const inside = s >= t.a && s < t.b;
      if (inside) current = t;
      if (inside || t === shownTurn) {
        show(t.box, inside);
        const q = part(s, t.a, t.b), hush = silence * (t.words.some(w => w.mood === "flat") ? .9 : 0);
        t.box.firstChild.style.opacity = part(q, 0, .1) * (1 - part(q, .92, 1));
        t.words.forEach(w => {
          const start = .03 + .66 * w.at, up = settle(part(q, start, start + .1)), away = part(q, .92, 1);
          w.span.style.opacity = up * (1 - away) * (w.mood === "flat" ? 1 : 1 - hush);
          w.span.style.transform = up === 1 && !away ? "" : `translateY(${(up - 1) * 1.1 - away * .5}em) scale(${.8 + up * .2})`;
        });
        if (inside) t.q = q, t.now = t.words.find(w => (q - .03) / .66 < w.until);
      }
      if (!t.art) return;
      const after = turns[i + 1], end = lerp(after.a, after.b, .85), seen = s > t.a && s < end;
      show(t.art, seen);
      if (!seen) return;
      const d = part(s, t.a + .04, lerp(t.a, t.b, .82)), out = part(s, lerp(after.a, after.b, .35), end), n = t.paths.length;
      calm = Math.max(calm, d * (1 - out));
      t.art.style.opacity = (1 - out) * (1 - (t === current ? silence * .8 : 0));
      t.art.style.transform = `scale(${1 + .07 * part(s, t.a, end)}) translateX(-50%)`;
      t.paths.forEach((p, k) => {
        const o = 1 - ease(part(d, .72 * k / n, .72 * k / n + .28));
        p.style.strokeDashoffset = o; p.style.opacity = o === 1 ? 0 : 1; // sıfır uzunlukta yuvarlak uç nokta bırakmasın
      });
    });
    shownTurn = current;
    return { current, calm };
  }

  function camera(z, x, y, px, py) { room.style.transform = `translate(${Math.min(0, x - px * z)}px, ${Math.min(0, y - py * z)}px) scale(${z})`; }

  function render(time, dt) {
    const { W, H, full, lineY, spot, pw } = M;
    ctx.setTransform(M.dpr, 0, 0, M.dpr, 0, 0);
    ctx.clearRect(0, 0, W, full);

    // 1. Gece, telefon
    const lift = ease(part(s, .08, .7)), leave = part(s, .4, .88);
    opening.style.opacity = 1 - part(s, .05, .4); show(opening, s < .4);
    const morning = s > T.hold;
    room.classList.toggle("day-light", morning); room.classList.toggle("titled", s < .3); stage.classList.toggle("morning-stage", morning);
    room.classList.toggle("ringing", s < .05 || s > T.rest);
    show(room, s < 1 || s > T.fold);
    if (s < 1) {
      room.style.opacity = 1 - leave;
      camera(1 + leave * .5, M.cordA.x, M.cordA.y, M.cordA.x, M.cordA.y);
      handset.style.transform = s < .05 ? "" : `translate(${-60 * lift}px, ${-240 * lift}px) rotate(${-24 * lift}deg)`;
    } else handset.style.transform = "";

    // 2-3. Ses ve hatıralar
    const { current, calm } = drawTurns();
    const now = current?.now, quiet = !current || !now || current.q > .74;
    const target = now?.mood === "flat" ? 0 : quiet ? .2 : now.mood ? 1 : current.elder ? .55 + (now.size % 5) * .08 : .32;
    silence += ((now?.mood === "flat" ? 1 : 0) - silence) * (1 - Math.exp(-dt * 6));
    const struck = now?.mood === "flash";
    if (struck && !flashed) flash = 1;
    flashed = struck;
    flash *= Math.exp(-dt * 2.6);
    energy += (target - energy) * (1 - Math.exp(-dt * (target < .01 ? 14 : 7)));
    speed += ((now?.mood === "laugh" ? 2.4 : current?.elder ? 1.15 : .8) - speed) * (1 - Math.exp(-dt * 5));
    light += ((current && !current.elder ? 0 : 1) - light) * (1 - Math.exp(-dt * 6));
    phase += dt * speed;
    const m = part(s, T.morph, T.hold);
    if (s > 1 && s < T.hold) drawGlow(ctx, { W, H, lineY, glow: calm * (1 - silence), flash });
    if (s < 1) {
      drawCord(ctx, { a: M.at("#cord-a"), b: M.at("#cord-b"), c: ease(part(s, .55, .98)), W, lineY, scale: M.scale, phase, energy });
    } else if (m < .16) drawVoice(ctx, { W, lineY, energy: energy * (1 - m / .16), calm, phase, speed, light, alpha: 1 - part(m, .08, .16) });

    const crate = turns[17];
    if (current === crate) drawNails(ctx, { W, lineY, q: crate.q, high: M.H * .43 });

    // 4. Ses mürekkebe döner
    const f = part(s, T.fold, T.turn);
    const open = ease(part(m, .46, .7)), pan = M.overflow * part(s, T.hold + .25, T.fold - .3);
    const sheetOn = open > 0 && f < 1;
    show(sheet, sheetOn);
    let top = lineY * (1 - open), bottom = lerp(lineY, full, open);
    if (sheetOn) {
      const k = ease(part(f, .1, .9)), x = lerp(0, M.bookPos.x, k), y = lerp(top, M.bookPos.y, k);
      sheet.style.transform = `translate(${x}px, ${y}px) scale(${lerp(1, 2 * pw / W, k)}, ${lerp((bottom - top) / full, 1.4 * pw / full, k)})`;
      if (f > 0) { top = y; bottom = lerp(full, M.bookPos.y + 1.4 * pw, k); }
      if (open < 1) { // açılan kâğıdın kenarındaki ışık
        ctx.fillStyle = `rgba(255,200,115,${.9 * (1 - open)})`;
        ctx.fillRect(0, top - 1.5, W, 3); ctx.fillRect(0, bottom - 1.5, W, 3);
      }
    }
    if (m > 0 && m < 1) flying.morph(ctx, m, phase, top, bottom);
    if (f > 0 && f < 1) {
      const k = ease(part(f, .1, .9)), x = lerp(0, M.bookPos.x, k);
      ctx.save(); ctx.beginPath(); ctx.rect(x, top, W - 2 * x, bottom - top); ctx.clip();
      flying.fold(ctx, f, pan);
      ctx.restore();
    }
    const reading = m >= 1 && f <= 0;
    show(chapter, m > .78 && f < .3);
    if (m > .78) {
      chapter.style.transform = `translateY(${-pan}px)`;
      prose.style.visibility = reading ? "visible" : "hidden";
      chapter.style.pointerEvents = reading ? "auto" : "none";
      title[0].parentNode.style.opacity = 1 - part(f, 0, .3);
      title.forEach((p, i) => { const o = 1 - part(m, .78 + .16 * i / title.length, .84 + .16 * i / title.length); p.style.strokeDasharray = 1; p.style.strokeDashoffset = o; p.style.opacity = o === 1 ? 0 : 1; });
    }
    show(panel, reading); panel.style.opacity = reading ? 1 : 0;
    if (reading && !asked) { asked = true; choose(M.narrow ? 0 : 9); } // bağ, dokunmadan da görünsün

    // 5. Kitap, sonra oda
    const turn = part(s, T.turn, T.out), out = ease(part(s, T.out, T.rest));
    show(book, s > T.hold + .1); // önceden, görünmez hâlde hazırlanır ki ilk görünüşünde takılmasın
    book.style.opacity = f >= 1 ? 1 : .001;
    if (s > T.fold) {
      const z0 = 2 * pw / spot.w, z = z0 ** (1 - out), k = (z - 1) / (z0 - 1);
      const cx = spot.x * z - k * (spot.x * z0 - W / 2), cy = spot.y * z - k * (spot.y * z0 - M.bookPos.y - .7 * pw);
      room.style.opacity = 1;
      camera(z, cx, cy, spot.x, spot.y);
      book.style.setProperty("--crease", ease(part(turn, 0, .22)).toFixed(3));
      book.style.transform = `translate(${cx - W / 2}px, ${cy - M.bookPos.y - .7 * pw}px) scale(${z / z0}) perspective(${pw * 5}px) rotateX(${out * 58}deg)`;
      leaf.turn(part(turn, .22, .96));
    }
    const turning = turn > .3 && turn < .9;
    if (turning && !wasTurning) pageSound();
    wasTurning = turning;
    ending.style.opacity = part(s, T.rest - .35, T.rest);

    next.textContent = s < T.hold - .05 ? "Bölüme geç" : s < T.fold - .02 ? "Kitaba geç" : "Sahneyi geç";
    controls.classList.toggle("quiet", s < .05);
  }

  // --- Kaydırma, oynatma, düğmeler ---
  const scrolled = () => clamp((scrollY - scene.offsetTop) / M.unit, 0, T.end);
  const go = to => scrollTo(0, scene.offsetTop + to * M.unit + 1);
  let playing = false, head = 0;

  function setPlaying(on) {
    playing = on; head = scrolled();
    play.textContent = on ? "Duraklat" : "Oynat";
  }
  // Saniyede kaç ekran boyu ilerlenecek: konuşma hızı kelime sayısına göre.
  function pace(at) {
    if (at < 1) return 1 / 3.2;
    if (at < T.morph) { const t = turns.find(t => at < t.b); return (t.b - t.a) / (.6 + t.total * .18); }
    if (at < T.hold) return 3.5 / 10;
    if (at < T.fold) return at < T.hold + .1 ? .2 : 0;
    return at < T.turn ? .34 : .33;
  }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    if (playing) {
      const v = pace(head);
      if (!v || head >= T.end - .02) setPlaying(false);
      else { head += v * dt; go(head); }
    }
    const goal = scrolled();
    if (s === null || Math.abs(goal - s) > 2.5) s = goal;
    s += (goal - s) * (1 - Math.exp(-dt * 11));
    if (Math.abs(goal - s) < .0004) s = goal;
    render(now, dt);
    if (visible) requestAnimationFrame(frame);
  }

  let visible = false;
  new IntersectionObserver(([e]) => {
    const was = visible;
    visible = e.isIntersecting;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); }
  }).observe(stage);

  const answer = $(".answer");
  answer.hidden = controls.hidden = false;
  answer.addEventListener("click", () => { click(); go(.06); setPlaying(true); play.focus({ preventScroll: true }); });
  play.addEventListener("click", () => {
    if (!playing && s >= T.hold && s < T.fold) go(T.fold + .02);
    if (!playing && s >= T.end - .1) go(0);
    setPlaying(!playing);
  });
  next.addEventListener("click", e => {
    setPlaying(false);
    if (s < T.hold - .05) {
      go(T.hold + .02);
      if (e.detail === 0) setTimeout(() => $(".cum").focus({ preventScroll: true }), 250); // klavyeyle gelen cümlelerden devam etsin
    }
    else if (s < T.fold - .02) { go(T.fold + .02); setPlaying(true); }
    else $("#sonra").scrollIntoView();
  });
  sound.addEventListener("click", () => {
    const on = toggleSound();
    sound.setAttribute("aria-pressed", on);
    sound.textContent = on ? "Ses açık" : "Ses kapalı";
    if (on && s < .05) ring();
  });
  setInterval(() => { if (visible && !document.hidden && s !== null && s < .05) ring(); }, 4000);
  for (const type of ["wheel", "touchmove"]) addEventListener(type, () => playing && setPlaying(false), { passive: true });
  addEventListener("keydown", e => { if (playing && ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) setPlaying(false); });

  let size = "";
  function fit() {
    // Telefonda adres çubuğu kapanınca yükseklik biraz değişir; yalnızca gerçek boyut değişiminde yeniden ölç.
    const key = innerWidth + (matchMedia("(pointer: coarse)").matches ? "" : "x" + innerHeight);
    if (key === size) return;
    const act = s;
    size = key; measure();
    if (act) { s = null; go(act); }
  }
  addEventListener("resize", fit);
  fit();
}

// Çevrilen yaprak dokuz dikey şeritten oluşur; her şerit bir öncekine göre biraz döner, kâğıt böyle kıvrılır.
function makeLeaf(book) {
  const N = 9, strips = [], front = $(".page.right .face", book), back = $(".page.back .face", book);
  const leaf = el("div", { class: "leaf" });
  let parent = leaf;
  for (let i = 0; i < N; i++) {
    const strip = el("div", { class: "strip" }), recto = el("div", { class: "side" }), verso = el("div", { class: "side verso" });
    const f = front.cloneNode(true), b = back.cloneNode(true), shades = [el("div", { class: "shade" }), el("div", { class: "shade" })];
    recto.append(el("div", { class: "right" }, f), shades[0]); verso.append(el("div", { class: "back" }, b), shades[1]);
    strip.append(recto, verso); parent.append(strip); parent = strip;
    strips.push({ strip, f, b, shades });
  }
  book.append(leaf);
  return {
    size(pw) {
      const w = pw / N;
      strips.forEach(({ strip, f, b }, i) => { strip.style.width = w + "px"; f.style.left = -i * w + "px"; b.style.left = -(N - 1 - i) * w + "px"; });
    },
    turn(t) {
      const root = 180 * ease(clamp(t * 1.12)), tip = 180 * ease(clamp(t * 1.12 - .12)), bend = (root - tip) / (N - 1);
      let angle = root;
      strips.forEach(({ strip, shades }, i) => {
        if (i) angle -= bend;
        strip.style.transform = `rotateY(${i ? bend : -root}deg)`;
        const dark = Math.sin(angle * Math.PI / 180) * .3;
        shades[0].style.opacity = dark; shades[1].style.opacity = dark * .6;
      });
    },
  };
}
