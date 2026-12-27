// Алмазная мозаика и вышивка крестиком: общее поле-сетка, разные инструменты.
import { makePattern, SYMBOLS } from './pattern.js';
import * as projects from './projects.js';
import { ICONS } from './icons.js';
import { reward } from './progress.js';

const $ = (s) => document.querySelector(s);
const cv = $('#craftBoard'), ctx = cv.getContext('2d');
const C = 32;                        // размер клетки в мировых единицах
export const TIPS = [1, 3, 4, 6, 7, 9, 12];
const WAX_COST = 0.4;                // % липкости на одну алмазинку

let S = null, sprites, segSet, left, cam = { x: 0, y: 0, z: 1 }, dpr = 1, raf = 0, dirty = false;
let gesture = null, pinch = null, hover = null, lineStart = null, toastT;
const pointers = new Map();

export const active = () => !!S;
const rgb = (p, k = 0) => `rgb(${p.map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join(',')})`;
const dark = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] < 135;

function makeSprites() {
  const make = (draw) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    draw(c.getContext('2d')); return c;
  };
  const stitch = S.mode === 'stitch';
  sprites = S.palette.map((p, i) => ({
    empty: make((c) => {
      c.fillStyle = stitch ? '#e9e1cf' : '#f4f4f2'; c.fillRect(0, 0, 64, 64);
      c.globalAlpha = 0.28; c.fillStyle = rgb(p); c.fillRect(0, 0, 64, 64); c.globalAlpha = 1;
      if (stitch) { c.fillStyle = 'rgba(90,70,40,.35)'; for (const [x, y] of [[0, 0], [58, 0], [0, 58], [58, 58]]) c.fillRect(x, y, 6, 6); }
      else { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; c.strokeRect(1, 1, 62, 62); }
      c.fillStyle = '#222'; c.font = '600 34px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(SYMBOLS[i], 32, 35);
    }),
    done: make((c) => (stitch ? cross : gem)(c, p)),
  }));
}
function gem(c, p) {                 // квадратная алмазинка с гранями
  const tri = (pts, k) => { c.fillStyle = rgb(p, k); c.beginPath(); pts.forEach(([x, y], n) => c[n ? 'lineTo' : 'moveTo'](x, y)); c.fill(); };
  tri([[2, 2], [62, 2], [46, 18], [18, 18]], 0.45);
  tri([[62, 2], [62, 62], [46, 46], [46, 18]], -0.18);
  tri([[62, 62], [2, 62], [18, 46], [46, 46]], -0.38);
  tri([[2, 62], [2, 2], [18, 18], [18, 46]], 0.18);
  c.fillStyle = rgb(p); c.fillRect(18, 18, 28, 28);
  tri([[20, 20], [38, 20], [20, 38]], 0.6);
}
function cross(c, p) {               // крестик нитью мулине на канве
  c.fillStyle = '#e9e1cf'; c.fillRect(0, 0, 64, 64);
  c.lineCap = 'round';
  for (const [a, b, k] of [[[9, 9], [55, 55], -0.15], [[55, 9], [9, 55], 0]]) {
    for (const [width, col, off] of [[19, 'rgba(0,0,0,.25)', 3], [17, rgb(p, k), 0], [4, rgb(p, 0.35), -3]]) {
      c.lineWidth = width; c.strokeStyle = col; c.beginPath(); c.moveTo(a[0] + off / 2, a[1] + off); c.lineTo(b[0] + off / 2, b[1] + off); c.stroke();
    }
  }
}

/* ---------- отрисовка ---------- */
const request = () => { raf ||= requestAnimationFrame(draw); };
function draw() {
  raf = 0;
  if (!S) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * cam.x, dpr * cam.y);
  const x0 = Math.max(0, Math.floor(-cam.x / cam.z / C)), y0 = Math.max(0, Math.floor(-cam.y / cam.z / C));
  const x1 = Math.min(S.w, Math.ceil((innerWidth - cam.x) / cam.z / C)), y1 = Math.min(S.h, Math.ceil((innerHeight - cam.y) / cam.z / C));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * S.w + x, k = S.cells[i];
    ctx.drawImage(sprites[k][S.done[i] ? 'done' : 'empty'], x * C, y * C, C, C);
    if (!S.done[i] && k === S.color) {
      ctx.fillStyle = 'rgba(30,140,255,.28)'; ctx.fillRect(x * C, y * C, C, C);
      ctx.strokeStyle = '#1670e0'; ctx.lineWidth = 2; ctx.strokeRect(x * C + 1, y * C + 1, C - 2, C - 2);
    }
  }
  // сетка по 10 клеток, как на настоящих схемах
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2 / cam.z; ctx.beginPath();
  for (let x = 0; x <= S.w; x += 10) { ctx.moveTo(x * C, 0); ctx.lineTo(x * C, S.h * C); }
  for (let y = 0; y <= S.h; y += 10) { ctx.moveTo(0, y * C); ctx.lineTo(S.w * C, y * C); }
  ctx.stroke();
  for (const key of S.segs) {
    const [d, x, y] = key.split(','), done = S.doneSegs.includes(key);
    ctx.setLineDash(done ? [] : [8, 6]); ctx.lineCap = 'round';
    ctx.strokeStyle = done ? '#17110d' : '#d0342c'; ctx.lineWidth = done ? 6 : 3.5;
    ctx.beginPath(); ctx.moveTo(x * C, y * C); ctx.lineTo((+x + (d === 'h')) * C, (+y + (d === 'v')) * C); ctx.stroke();
  }
  ctx.setLineDash([]);
  if (lineStart) { ctx.fillStyle = '#d0342c'; ctx.beginPath(); ctx.arc(lineStart[0] * C, lineStart[1] * C, 9, 0, 7); ctx.fill(); }
  if (hover && S.mode === 'diamond' && S.loaded.n) {
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
    for (const [x, y] of row(...hover)) ctx.strokeRect(x * C + 3, y * C + 3, C - 6, C - 6);
  }
}
function fit() {
  const top = 80, bottom = $('#craftTools').offsetHeight + 24, h = Math.max(100, innerHeight - top - bottom);
  cam.z = Math.min((innerWidth - 16) / (S.w * C), h / (S.h * C));
  cam.x = (innerWidth - S.w * C * cam.z) / 2;
  cam.y = top + (h - S.h * C * cam.z) / 2;
  request();
}
function zoomAt(sx, sy, f) {
  const z = Math.min(3, Math.max(0.08, cam.z * f)), k = z / cam.z;
  cam.x = sx - (sx - cam.x) * k; cam.y = sy - (sy - cam.y) * k; cam.z = z;
  request();
}
function resize() {
  if (!S) return;
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  request();
}
addEventListener('resize', resize);

/* ---------- инструменты ---------- */
function toast(text) {
  const t = $('#toast'); t.textContent = text; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200);
}
function row(x, y) {                 // клетки под насадкой, палец — по центру
  const n = S.loaded.n, s = Math.floor((n - 1) / 2);
  return Array.from({ length: n }, (_, i) => (S.vertical ? [x, y - s + i] : [x - s + i, y]));
}
const remaining = (k) => left[k] - (S.loaded.color === k ? S.loaded.n : 0);
function pickUp() {
  const k = S.color;
  S.loaded = { color: k, n: 0 };     // то, что было на стилусе, возвращается в лоток
  if (S.stick <= 0) toast('Липучка забилась — замените её');
  else {
    const power = Math.min(1, S.stick / 25);
    const n = Math.min(remaining(k), Math.max(1, Math.round(S.tip * power)));
    S.loaded.n = n;
    S.stick = Math.max(0, S.stick - n * WAX_COST);
    if (power < 1) toast('Липучка слабеет: набирается меньше алмазинок');
  }
  changed();
}
function place(x, y) {
  if (!S.loaded.n) return toast('Стилус пуст — нажмите «Набрать»');
  let put = 0;
  for (const [cx, cy] of row(x, y)) {
    const i = cy * S.w + cx;
    if (cx < 0 || cy < 0 || cx >= S.w || cy >= S.h || S.done[i] || S.cells[i] !== S.loaded.color) continue;
    S.done[i] = 1; put++;
  }
  if (!put) return toast('Здесь другой символ или уже заполнено');
  left[S.loaded.color] -= put; S.loaded.n -= put; S.moves++;
  navigator.vibrate?.(8);
  changed();
}
function stitchCell(x, y) {
  const i = y * S.w + x;
  if (x < 0 || y < 0 || x >= S.w || y >= S.h || S.done[i] || S.cells[i] !== S.color) return false;
  S.done[i] = 1; left[S.color]--; S.moves++;
  changed();
  return true;
}
function stitchLine(a, b) {
  if (a[0] !== b[0] && a[1] !== b[1]) return toast('Стежок должен быть прямым');
  const keys = [], hor = a[1] === b[1], j = hor ? 0 : 1;
  for (let v = Math.min(a[j], b[j]); v < Math.max(a[j], b[j]); v++) keys.push(hor ? `h,${v},${a[1]}` : `v,${a[0]},${v}`);
  if (!keys.length) return;
  if (!keys.every((k) => segSet.has(k))) return toast('По схеме здесь нет такой линии');
  const fresh = keys.filter((k) => !S.doneSegs.includes(k));
  if (fresh.length) { S.doneSegs.push(...fresh); S.moves++; changed(); }
}

/* ---------- жесты ---------- */
const cellAt = (sx, sy) => [Math.floor((sx - cam.x) / cam.z / C), Math.floor((sy - cam.y) / cam.z / C)];
const nodeAt = (sx, sy) => [Math.round((sx - cam.x) / cam.z / C), Math.round((sy - cam.y) / cam.z / C)];
cv.addEventListener('pointerdown', (e) => {
  if (!S) return;
  cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    gesture = null; return;
  }
  if (pointers.size > 2) return;
  let kind = 'pan';
  if (e.button === 0 && S.mode === 'stitch' && S.tool !== 'hand') kind = S.tool;
  gesture = { kind, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false, button: e.button };
});
cv.addEventListener('pointermove', (e) => {
  if (!S) return;
  if (e.pointerType === 'mouse' && !pointers.size) { hover = cellAt(e.clientX, e.clientY); request(); return; }
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    cam.x += x - pinch.x; cam.y += y - pinch.y;
    zoomAt(x, y, d / (pinch.d || d));
    pinch = { d, x, y };
    return;
  }
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 7) return;
  g.moved = true;
  if (g.kind === 'pan') { cam.x += e.clientX - g.x; cam.y += e.clientY - g.y; request(); }
  else if (g.kind === 'cross') {     // ведём пальцем — крестики ложатся по пути
    const steps = Math.ceil(Math.hypot(e.clientX - g.x, e.clientY - g.y) / (C * cam.z / 3)) || 1;
    for (let i = 0; i <= steps; i++) stitchCell(...cellAt(g.x + (e.clientX - g.x) * i / steps, g.y + (e.clientY - g.y) * i / steps));
  }
  g.x = e.clientX; g.y = e.clientY;
});
function up(e) {
  if (!pointers.delete(e.pointerId) || !S) return;
  if (pointers.size < 2) pinch = null;
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  gesture = null;
  if (e.type === 'pointercancel' || g.button !== 0) return;
  const [x, y] = cellAt(e.clientX, e.clientY);
  if (g.kind === 'line') {
    const end = nodeAt(e.clientX, e.clientY);
    if (g.moved) { stitchLine(nodeAt(g.sx, g.sy), end); lineStart = null; }
    else if (!lineStart) lineStart = end;
    else { stitchLine(lineStart, end); lineStart = null; }
    request();
  } else if (!g.moved) {
    if (S.mode === 'diamond') place(x, y);
    else if (g.kind === 'cross' && !stitchCell(x, y)) toast('Здесь другой цвет или уже вышито');
  }
}
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('pointerleave', () => { hover = null; request(); });
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- панель ---------- */
function chips() {
  $('#colors').replaceChildren(...S.palette.map((p, k) => {
    const b = document.createElement('button');
    b.className = 'chip' + (k === S.color ? ' on' : '');
    b.style.background = rgb(p); b.style.color = dark(p) ? '#fff' : '#111';
    b.innerHTML = `<b>${SYMBOLS[k]}</b><small>${left[k] ? remaining(k) : ICONS.check}</small>`;
    b.onclick = () => { S.color = k; if (S.mode === 'diamond') pickUp(); else changed(); };
    return b;
  }));
}
function panel() {
  const d = S.mode === 'diamond';
  $('#diamondTools').hidden = !d; $('#stitchTools').hidden = d;
  const scroll = $('#colors').scrollLeft;
  chips();
  $('#colors').scrollLeft = scroll;
  if (d) {
    for (const b of $('#tips').children) b.classList.toggle('on', +b.dataset.n === S.tip);
    $('#dir').classList.toggle('vert', S.vertical);
    $('#wax i').style.width = S.stick + '%';
    $('#wax i').style.background = S.stick > 25 ? '#ff8fc7' : '#ff5a4d';
    $('#waxPct').textContent = Math.ceil(S.stick) + '%';
    const L = S.loaded, p = S.palette[L.color ?? 0];
    $('#pen').replaceChildren(...Array.from({ length: S.tip }, (_, i) => {
      const s = document.createElement('i');
      if (i < L.n) s.style.background = rgb(p);
      return s;
    }));
  } else {
    for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === S.tool);
    $('[data-tool=line]').hidden = !S.segs.length;
  }
  const total = S.cells.length + S.segs.length, done = total - left.reduce((a, b) => a + b, 0) - (S.segs.length - S.doneSegs.length);
  $('#cpct').textContent = Math.floor(done / total * 100) + '%';
  return done === total;
}
function changed() {
  dirty = true;
  if (panel() && !S.finished) {
    S.finished = true; save();
    const long = Math.max(S.w, S.h);
    reward({ mode: S.mode, key: S.key || 'own', stars: long >= 90 ? 3 : long >= 60 ? 2 : 1 });
    setTimeout(() => {
      $('#winText').textContent = `${S.cells.length} ${S.mode === 'diamond' ? 'алмазинок' : 'крестиков'} · действий: ${S.moves}`;
      $('#win').showModal();
    }, 700);
  }
  request();
}
TIPS.forEach((n) => {
  const b = document.createElement('button');
  b.innerHTML = `<span class="dots">${'<i></i>'.repeat(n)}</span><b>${n}</b>`; b.dataset.n = n; b.title = `Насадка на ${n}`;
  b.onclick = () => { S.tip = n; S.loaded.n = 0; changed(); };
  $('#tips').append(b);
});
$('#dir').onclick = () => { S.vertical = !S.vertical; changed(); };
$('#pickUp').onclick = pickUp;
$('#newWax').onclick = () => { S.stick = 100; S.loaded.n = 0; toast('Свежая липучка на стилусе'); changed(); };
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => { S.tool = b.dataset.tool; lineStart = null; changed(); };
$('#cfit').onclick = () => fit();

/* ---------- запуск и сохранение ---------- */
function thumbnail() {
  const px = document.createElement('canvas'); px.width = S.w; px.height = S.h;
  const p = px.getContext('2d'), data = p.createImageData(S.w, S.h);
  S.cells.forEach((k, i) => {
    const col = S.palette[k].map((v) => (S.done[i] ? v : v + (235 - v) * 0.5));
    data.data.set([...col, 255], i * 4);
  });
  p.putImageData(data, 0, 0);
  const s = 240 / Math.max(S.w, S.h), t = document.createElement('canvas');
  t.width = S.w * s; t.height = S.h * s;
  const c = t.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(px, 0, 0, t.width, t.height);
  return t.toDataURL('image/jpeg', 0.85);
}
export async function save() {
  if (!S) return;
  dirty = false;
  const done = S.done.reduce((n, v) => n + (v ? 1 : 0), 0) + S.doneSegs.length;
  try {
    await projects.save({ ...S, done: Array.from(S.done), loaded: { ...S.loaded } }, {
      mode: S.mode, key: S.key || 'own', title: S.title, detail: `${S.w}×${S.h}`, done: !!S.finished,
      pct: Math.floor(done / (S.cells.length + S.segs.length) * 100), thumb: thumbnail(),
    });
  } catch (e) { dirty = true; console.warn('save failed', e); }
}
setInterval(() => { if (S && dirty) save(); }, 1500);
addEventListener('visibilitychange', () => document.hidden && save());
addEventListener('pagehide', save);

export function open(state) {
  S = state;
  left = S.palette.map(() => 0);
  S.cells.forEach((k, i) => { if (!S.done[i]) left[k]++; });
  segSet = new Set(S.segs);
  makeSprites();
  lineStart = hover = gesture = pinch = null; pointers.clear();
  document.body.classList.add('crafting');
  $('#craft').hidden = false;
  panel(); resize(); fit();
}
export function create(mode, img, pic, opts) {
  const p = makePattern(img, opts.size, opts.colors, mode === 'stitch' && opts.outline);
  open({ id: projects.newId(), created: Date.now(), mode, pic, key: opts.key, title: opts.title, ...p, done: new Array(p.cells.length).fill(0), doneSegs: [], color: 0, moves: 0, finished: false,
    tip: 1, vertical: false, stick: 100, loaded: { color: 0, n: 0 }, tool: 'cross' });
  projects.lastId(S.id);
  save();
}
export const current = () => S?.id || null;
export function discard() {         // закрыть без сохранения (проект удалён)
  S = null; dirty = false;
  document.body.classList.remove('crafting');
  $('#craft').hidden = true;
}
export async function close() {
  await save();
  discard();
}
export const picture = () => S?.pic;
export const key = () => S?.key;
export const debug = () => ({ S, cam, C });
