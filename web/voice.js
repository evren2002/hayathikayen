// Ses çizgisi. Önce telefonun kordonudur, sonra gerilir ve konuşmanın ışığı olur.
import { lerp } from "./common.js";

const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
const GOLD = [255, 200, 115], MOON = [150, 200, 214], CORD = [196, 62, 86];

function stroke(ctx, points, color, layers) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  for (const [width, alpha] of layers) {
    ctx.strokeStyle = `rgba(${color},${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function wave(u, phase, k) { // düzenli görünmesin diye birbirine oranı olmayan üç dalga
  return Math.sin(u * 46 * k + phase * 9) * .55 + Math.sin(u * 27 * k - phase * 6.3) * .35 + Math.sin(u * 89 * k + phase * 13) * .2;
}

export function drawVoice(ctx, { W, lineY, energy, calm, phase, speed, light, alpha }) {
  const n = Math.min(360, Math.round(W / 3)), high = Math.min(150, W * .2), k = Math.min(1.6, W / 900 + .25) * (.75 + speed * .25);
  const color = mix(MOON, GOLD, light);
  for (let strand = 2; strand >= 0; strand--) {
    const points = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, center = Math.exp(-(((u - .5) / .3) ** 2));
      const swell = .55 + .45 * Math.sin(u * 7 - phase * 2.6 + strand); // ses çizgi boyunca yürür
      const envelope = Math.sin(Math.PI * u) ** .8 * swell * (1 - calm * .93 * center); // çizimin altında çizgi durulur, zemin olur
      points.push([u * W, lineY + wave(u, phase + strand * .35, k) * high * energy * envelope * (1 - strand * .28)]);
    }
    stroke(ctx, points, color, strand ? [[1.2, .3 * alpha]] : [[14, .06 * alpha], [6, .14 * alpha], [2.2, alpha]]);
  }
}

export function drawCord(ctx, { a, b, c, W, lineY, scale, phase, energy }) {
  const n = 520, loops = 26, radius = 8 * scale * (1 - c) * (1 + c * 2), points = [];
  const A = [lerp(a.x, -20, c), lerp(a.y, lineY, c)], B = [lerp(b.x, W + 20, c), lerp(b.y, lineY, c)];
  const sag = 55 * scale * (1 - c), side = 70 * scale * (1 - c);
  for (let i = 0; i <= n; i++) {
    const u = i / n, turn = u * loops * Math.PI * 2, hang = Math.sin(Math.PI * u);
    points.push([
      lerp(A[0], B[0], u) - hang * side + Math.cos(turn) * radius,
      lerp(A[1], B[1], u) + hang * sag + Math.sin(turn) * radius + wave(u, phase, 1) * 40 * energy * c * hang,
    ]);
  }
  stroke(ctx, points, mix(CORD, GOLD, c), [[14, .06 * c], [lerp(3.4 * scale + .6, 2.2, c), 1]]);
}

// Hatıranın arkasındaki lamba ışığı ve "yıldırım" denince bir an parlayan oda.
export function drawGlow(ctx, { W, H, lineY, glow, flash }) {
  if (glow + flash < .01) return;
  const light = ctx.createRadialGradient(W / 2, lineY - H * .12, 0, W / 2, lineY - H * .12, Math.max(W * .42, H * .5));
  light.addColorStop(0, `rgba(255,196,110,${.17 * glow + .22 * flash})`);
  light.addColorStop(1, "rgba(255,196,110,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
}

// "Koca bir kasa çivi!": çiviler yukarıdan kasaya düşer. Rastgele değil, geri kaydırınca aynı yoldan çıkarlar.
export function drawNails(ctx, { W, lineY, q, high }) {
  ctx.strokeStyle = "rgb(255,200,115)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const start = .42 + (i * 37 % 90) / 90 * .3, t = (q - start) / .1;
    if (t <= 0 || t >= 1) continue;
    const side = ((i * i * 17) % 90) / 90 - .5, x = W / 2 + side * high * 1.05, y = -40 + (lineY - high * .42 + 40) * t * t;
    const angle = i + t * 5 * (i % 2 ? 1 : -1), dx = Math.cos(angle) * 15, dy = Math.sin(angle) * 15;
    ctx.beginPath();
    ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy);
    ctx.moveTo(x - dx - dy * .3, y - dy + dx * .3); ctx.lineTo(x - dx + dy * .3, y - dy - dx * .3);
    ctx.stroke();
  }
}
