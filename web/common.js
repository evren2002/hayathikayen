// Ortak küçük yardımcılar. Kullanıcı metni ekrana hep textContent ile yazılır, HTML olarak asla.
export const $ = selector => document.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const part = (v, from, to) => clamp((v - from) / (to - from)); // v'nin bir aralıktaki yolu, 0-1
export const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const settle = t => 1 - (1 - t) ** 3;
export const split = text => text.trim().split(/\s+/);

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const k in attrs) k === "class" ? node.className = attrs[k] : node.setAttribute(k, attrs[k]);
  node.append(...children);
  return node;
}

// Bir sözün izi: her kelime, uzunluğu kadar bir titreşim. Görüşmede, panelde ve kitapta aynı iz kullanılır.
export function trace(text, width = 400, height = 60) {
  const words = split(text), total = words.reduce((n, w) => n + w.length + 1.5, 0), mid = height / 2;
  let d = `M0 ${mid}`, x = 0;
  for (const w of words) {
    const span = w.length / total * width, waves = Math.max(2, Math.round(w.length * .8)), steps = waves * 6;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps, high = Math.sin(Math.PI * u) * (.45 + (w.length * 7 % 10) / 18) * mid;
      d += `L${(x + u * span).toFixed(1)} ${(mid + Math.sin(u * waves * Math.PI * 2) * high).toFixed(1)}`;
    }
    x += span + 1.5 / total * width;
    d += `L${x.toFixed(1)} ${mid}`;
  }
  return d;
}
