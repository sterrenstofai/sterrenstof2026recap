// Getekende texturen voor de golf, op een canvas. Alles is procedureel:
// geen beelden van derden, geen AI-prenten als textuur.
import * as THREE from 'three';

const C = {
  creme: '#f1e6cb',
  vel: '#fbf6ea',
  inkt: '#101b33',
  pruis: '#1d3c78',
  diep: '#15295a',
  licht: '#5f8bc6',
  mid: '#2f5a99',
  goud: '#d8b25a',
};

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scallopEdge(ctx, x, H, r, dir, fill, rand) {
  // Rij halve cirkels langs een verticale grens: de rand van schuim.
  ctx.save();
  for (let y = -r; y < H + r; y += r * 1.55) {
    const rr = r * (0.75 + rand() * 0.5);
    const cx = x + dir * rr * 0.15;
    ctx.beginPath();
    ctx.arc(cx, y, rr, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.strokeStyle = C.inkt;
    ctx.stroke();
  }
  ctx.restore();
}

function streaks(ctx, x0, x1, H, n, rand, colors, wMin, wMax) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const y = rand() * H;
    const a = x0 + rand() * (x1 - x0) * 0.5;
    const b = a + (x1 - a) * (0.4 + rand() * 0.6);
    const wob = (rand() - 0.5) * 18;
    ctx.beginPath();
    ctx.moveTo(a, y);
    ctx.quadraticCurveTo((a + b) / 2, y + wob, b, y + wob * 0.4);
    ctx.lineWidth = wMin + rand() * (wMax - wMin);
    ctx.strokeStyle = colors[(rand() * colors.length) | 0];
    ctx.stroke();
  }
  ctx.restore();
}

function curls(ctx, x0, x1, H, n, rand, color, size) {
  // Kleine krullen, zoals de schuimvlokken in een houtsnede.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0);
    const y = rand() * H;
    const r = size * (0.5 + rand());
    const st = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x, y, r, st, st + Math.PI * (1 + rand() * 0.6));
    ctx.lineWidth = Math.max(1.5, r * 0.32);
    ctx.stroke();
  }
  ctx.restore();
}

function dots(ctx, x0, x1, H, n, rand, color, rMin, rMax, bias = 0) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    let t = rand();
    if (bias) t = Math.pow(t, 1 / (1 + bias));
    const x = x0 + t * (x1 - x0);
    const y = rand() * H;
    ctx.beginPath();
    ctx.arc(x, y, rMin + rand() * (rMax - rMin), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function clawShape(ctx, x0, y0, len, w0, hook, s) {
  // Eén vinger: middenlijn die steeds sterker omkrult, breedte loopt af.
  const n = 18, L = [], R = [];
  let x = x0, y = y0, ang = 0;
  const step = len / n;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = w0 * (1 - t) * (1 - t * 0.2) + 0.6 * s;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    L.push([x + nx * w / 2, y + ny * w / 2]);
    R.push([x - nx * w / 2, y - ny * w / 2]);
    ang += hook * (0.02 + t * t * 0.32);
    x += Math.cos(ang) * step;
    y += Math.sin(ang) * step;
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (const p of L) ctx.lineTo(p[0], p[1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  return { L, R };
}

function claws(ctx, xBase, xTip, H, rand, s) {
  // Schuimklauwen aan de rand van de golf. Tussen de klauwen blijft het
  // canvas leeg, zodat de rand van het 3D-oppervlak echt gekarteld is.
  ctx.lineJoin = 'round';
  const span = xTip - xBase;
  let y = 0;
  while (y < H + 40 * s) {
    const w = (16 + rand() * 18) * s;
    const len = span * (0.45 + rand() * 0.55);
    const hook = (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.6);
    ctx.fillStyle = C.creme;
    ctx.strokeStyle = C.inkt;
    ctx.lineWidth = 2.2 * s;
    // twee of drie kleine vingers die van de hoofdklauw aftakken
    const kids = 1 + ((rand() * 2.5) | 0);
    for (let k = 0; k < kids; k++) {
      const off = (k + 1) / (kids + 1);
      clawShape(ctx, xBase + span * 0.15 * off, y + (rand() - 0.5) * w, len * (0.35 + rand() * 0.25), w * 0.45, -hook * (0.8 + rand()), s);
    }
    clawShape(ctx, xBase - 4 * s, y, len, w, hook, s);
    // lichtblauwe lijn langs de binnenkant
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xBase + 4 * s, y);
    ctx.lineTo(xBase + len * 0.45, y + hook * w * 0.12);
    ctx.lineWidth = 1.4 * s;
    ctx.strokeStyle = C.licht;
    ctx.stroke();
    ctx.restore();
    y += w * (0.7 + rand() * 0.4);
  }
}

function toTexture(canvas, repeatV) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace; // kleuren gaan ongewijzigd door
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, repeatV);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Golf, buitenkant en kuif: u (breedte) loopt van de voet aan de achterkant
// tot de punt van de krul, v (hoogte) loopt langs de golf in de diepte.
export function waveCrestTexture(small) {
  const s = small ? 0.5 : 1;
  const W = 2048 * s, H = 1024 * s;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const rand = rng(7);
  const X = (u) => u * W;

  // achterkant: middenblauw met lichte strepen en losse schuimkrullen
  ctx.fillStyle = '#2a5291';
  ctx.fillRect(0, 0, X(0.46), H);
  streaks(ctx, 0, X(0.46), H, 160, rand, [C.licht, '#86a8d6', C.mid], 2 * s, 5 * s);
  curls(ctx, 0, X(0.44), H, 70, rand, C.creme, 7 * s);

  // de wand bij de kam: Pruisisch blauw
  ctx.fillStyle = C.pruis;
  ctx.fillRect(X(0.46), 0, X(0.34), H);
  streaks(ctx, X(0.46), X(0.8), H, 190, rand, [C.licht, C.mid, '#7da2d4'], 2 * s, 6 * s);
  dots(ctx, X(0.5), X(0.8), H, 120, rand, C.goud, 1.5 * s, 3.5 * s);
  scallopEdge(ctx, X(0.46), H, 22 * s, -1, C.pruis, rand);

  // schuimrand van de kuif
  ctx.fillStyle = C.creme;
  ctx.fillRect(X(0.8), 0, X(0.12), H);
  curls(ctx, X(0.81), X(0.91), H, 120, rand, C.licht, 7 * s);
  scallopEdge(ctx, X(0.8), H, 20 * s, -1, C.creme, rand);

  // klauwen: rand leeg maken en tekenen
  ctx.clearRect(X(0.91), 0, W - X(0.91), H);
  claws(ctx, X(0.905), X(0.995), H, rand, s);

  return toTexture(cv, 3);
}

// Golf, voorkant: van de trog bij het zeeoppervlak (u = 0) tot onder de krul.
export function waveFaceTexture(small) {
  const s = small ? 0.5 : 1;
  const W = 2048 * s, H = 1024 * s;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const rand = rng(21);
  const X = (u) => u * W;

  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, C.pruis);
  g.addColorStop(0.5, C.diep);
  g.addColorStop(1, '#12234b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  streaks(ctx, X(0.1), W, H, 200, rand, [C.licht, C.mid, '#4b77b6'], 2 * s, 5 * s);
  dots(ctx, X(0.35), W, H, 380, rand, C.goud, 1.2 * s, 3.2 * s, 1.5);
  dots(ctx, X(0.5), W, H, 90, rand, C.creme, 1.5 * s, 3 * s, 1);

  // schuim waar de golf de zee raakt
  ctx.fillStyle = C.creme;
  ctx.fillRect(0, 0, X(0.1), H);
  curls(ctx, 0, X(0.1), H, 90, rand, C.licht, 8 * s);
  scallopEdge(ctx, X(0.1), H, 24 * s, 1, C.creme, rand);

  return toTexture(cv, 3);
}
