import { buildPuzzle } from './geometry.js';
import { GALLERY, drawArt } from './art.js';
import * as projects from './projects.js';
import { PHOTOS } from './photos.js';
import * as craft from './craft.js';
import * as finale from './finale.js';
import { screen } from './ui.js';
import * as progress from './progress.js';
import { levelConfig, describe } from './levels.js';
import { ICONS } from './icons.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#board'), ctx = canvas.getContext('2d');
const layer = document.createElement('canvas'), lctx = layer.getContext('2d');
const hit = document.createElement('canvas').getContext('2d');

let G = null;                       // состояние текущей игры
let cam = { x: 0, y: 0, z: 1 }, dpr = 1;
let drag = null, pan = null, pinch = null, layerDirty = true, raf = 0, flashes = [];
const pointers = new Map();
const settings = { walls: true, sound: true, sort: 'random', rows: 2 };
try { Object.assign(settings, JSON.parse(localStorage.getItem('lj-settings') || '{}')); } catch {}
const saveSettings = () => { try { localStorage.setItem('lj-settings', JSON.stringify(settings)); } catch {} };

/* ---------- координаты ---------- */
const rot = (x, y, r) => r === 1 ? [-y, x] : r === 2 ? [-x, -y] : r === 3 ? [y, -x] : [x, y];
const toWorld = (sx, sy) => [(sx - cam.x) / cam.z, (sy - cam.y) / cam.z];
const toImage = (g, wx, wy) => rot(wx - g.x, wy - g.y, (4 - g.rot) % 4);
const centroid = (g) => {
  let x = 0, y = 0;
  for (const id of g.ids) { x += G.pieces[id].cx; y += G.pieces[id].cy; }
  return [x / g.ids.length, y / g.ids.length];
};
function setRot(g, r) {             // поворот вокруг центра кластера
  const [cx, cy] = centroid(g), a = rot(cx, cy, g.rot), b = rot(cx, cy, r);
  g.x += a[0] - b[0]; g.y += a[1] - b[1]; g.rot = r;
}
function bounds(g) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of g.ids) {
    const b = G.pieces[id].box;
    for (const [px, py] of [[b.x, b.y], [b.x + b.w, b.y + b.h]]) {
      const [x, y] = rot(px, py, g.rot);
      x0 = Math.min(x0, x + g.x); y0 = Math.min(y0, y + g.y);
      x1 = Math.max(x1, x + g.x); y1 = Math.max(y1, y + g.y);
    }
  }
  return { x0, y0, x1, y1 };
}

/* ---------- запекание деталей: тень и фаска один раз ---------- */
function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  return c;
}
function bake(p, img, cell) {
  const m = 3, b = p.box;
  p.ox = Math.floor(b.x) - m; p.oy = Math.floor(b.y) - m;
  const body = canvasOf(b.w + m * 2 + 1, b.h + m * 2 + 1), c = body.getContext('2d');
  c.translate(-p.ox, -p.oy);
  c.save(); c.clip(p.path);
  c.drawImage(img, 0, 0);
  const bev = Math.max(1.5, cell * 0.022);
  c.lineWidth = bev * 1.6;
  c.save(); c.translate(bev * 0.6, bev * 0.6); c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke(p.path); c.restore();
  c.save(); c.translate(-bev * 0.6, -bev * 0.6); c.strokeStyle = 'rgba(0,0,0,.45)'; c.stroke(p.path); c.restore();
  c.restore();
  c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke(p.path);
  p.sprite = body;
  // тень: половинное разрешение, размытие само по себе мягкое
  const sm = Math.ceil(cell * 0.16), sh = canvasOf((body.width + sm * 2) / 2, (body.height + sm * 2) / 2), s = sh.getContext('2d');
  s.shadowColor = 'rgba(0,0,0,.7)'; s.shadowBlur = cell * 0.05;
  s.shadowOffsetX = 2000; s.fillStyle = '#000';
  s.setTransform(0.5, 0, 0, 0.5, (sm - p.ox) / 2 - 2000, (sm - p.oy) / 2);
  s.fill(p.path);
  p.shadow = sh; p.sm = sm;
}

/* ---------- отрисовка ---------- */
function drawGroup(c, g, lift) {
  const cell = G.cell, off = g.locked ? 0 : cell * (lift ? 0.11 : 0.04);
  c.save();
  if (off) for (const id of g.ids) {
    const p = G.pieces[id];
    c.save(); c.translate(g.x + off * 0.6, g.y + off); c.rotate(g.rot * Math.PI / 2);
    c.drawImage(p.shadow, p.ox - p.sm, p.oy - p.sm, p.shadow.width * 2, p.shadow.height * 2);
    c.restore();
  }
  c.translate(g.x, g.y); c.rotate(g.rot * Math.PI / 2);
  for (const id of g.ids) { const p = G.pieces[id]; c.drawImage(p.sprite, p.ox, p.oy); }
  c.restore();
}
const applyCam = (c) => c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * cam.x, dpr * cam.y);
function visible(g) {
  const b = bounds(g), [a, t] = toWorld(0, 0), [r, d] = toWorld(innerWidth, innerHeight), m = G.cell * 0.4;
  return b.x1 + m > a && b.x0 - m < r && b.y1 + m > t && b.y0 - m < d;
}
function paintStatic(c) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  applyCam(c);
  c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(0, 0, G.W, G.H);
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5 / cam.z; c.strokeRect(0, 0, G.W, G.H);
  if (settings.walls) {
    const a = area();
    c.setLineDash([8 / cam.z, 10 / cam.z]); c.strokeStyle = 'rgba(255,255,255,.14)';
    c.strokeRect(a.x0, a.y0, a.x1 - a.x0, a.y1 - a.y0); c.setLineDash([]);
  }
  for (const g of G.groups) if (!g.inTray && g !== drag?.g && visible(g)) drawGroup(c, g, false);
}
function frame(now) {
  raf = 0;
  if (!G) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (layerDirty) { paintStatic(lctx); layerDirty = false; }
  ctx.drawImage(layer, 0, 0);
  applyCam(ctx);
  if (drag && !drag.g.inTray) drawGroup(ctx, drag.g, true);
  flashes = flashes.filter((f) => now - f.t < 800);
  for (const f of flashes) {
    const k = Math.max(0, 1 - (now - f.t) / 800);
    ctx.save(); ctx.translate(f.g.x, f.g.y); ctx.rotate(f.g.rot * Math.PI / 2);
    ctx.strokeStyle = `rgba(190,235,255,${k})`; ctx.lineWidth = 3 / cam.z;
    ctx.shadowColor = '#8fd8ff'; ctx.shadowBlur = 18;
    for (const id of f.ids) ctx.stroke(G.pieces[id].path);
    ctx.restore();
  }
  if (flashes.length) request();
}
const request = () => { raf ||= requestAnimationFrame(frame); };
const redraw = () => { layerDirty = true; request(); };

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [canvas, layer]) { c.width = innerWidth * dpr; c.height = innerHeight * dpr; }
  const max = innerHeight >= 620 ? 3 : innerHeight >= 460 ? 2 : 1;   // низкий экран — меньше рядов
  const rows = Math.min(max, Math.max(1, +settings.rows || 2));
  $('#tray').style.setProperty('--rows', rows);
  $('#trayLess').disabled = rows <= 1;
  $('#trayMore').disabled = rows >= max;
  redraw();
}
addEventListener('resize', resize);

function fit() {
  const top = innerWidth < 900 ? Math.max(92, $('#mini').getBoundingClientRect().bottom + 6) : 92, bottom = $('#trayPanel').offsetHeight + 20, h = Math.max(120, innerHeight - top - bottom);
  cam.z = Math.min((innerWidth - 24) / G.W, h / G.H) * 0.92;
  cam.x = (innerWidth - G.W * cam.z) / 2;
  cam.y = top + (h - G.H * cam.z) / 2;
  redraw();
}
function zoomAt(sx, sy, f) {
  const z = Math.min(5, Math.max(0.08, cam.z * f)), k = z / cam.z;
  cam.x = sx - (sx - cam.x) * k; cam.y = sy - (sy - cam.y) * k; cam.z = z;
  redraw();
}
const area = () => ({ x0: -G.W * 0.7, y0: -G.H * 0.7, x1: G.W * 1.7, y1: G.H * 1.7 });
function keepInside(g) {
  if (!settings.walls) return;
  const a = area(), b = bounds(g);
  g.x += Math.max(0, a.x0 - b.x0) - Math.max(0, b.x1 - a.x1);
  g.y += Math.max(0, a.y0 - b.y0) - Math.max(0, b.y1 - a.y1);
}

/* ---------- магнит ---------- */
function snap(g) {
  const tol = Math.min(G.cell * 0.32, 15 / cam.z);
  const joined = [...g.ids];
  const before = { ids: [...g.ids], x: g.x, y: g.y };   // откуда прилетела деталь — для финала
  let did = false;
  for (let again = true; again;) {
    again = false;
    const mine = new Set(g.ids);
    const near = new Set(g.ids.flatMap((id) => G.pieces[id].nb).filter((n) => !mine.has(n)));
    for (const n of near) {
      const o = G.groups.find((q) => q.ids.includes(n));
      if (!o || o.inTray || o.rot !== g.rot || Math.hypot(o.x - g.x, o.y - g.y) > tol) continue;
      g.x = o.x; g.y = o.y; g.locked ||= o.locked;
      g.ids.push(...o.ids); G.groups.splice(G.groups.indexOf(o), 1);
      joined.push(...o.ids); did = again = true;
      break;
    }
  }
  if (!g.locked && g.rot === 0 && Math.hypot(g.x, g.y) <= tol) { g.x = g.y = 0; g.locked = true; did = true; }
  else if (g.locked) g.x = g.y = 0;
  if (did) {
    flashes.push({ g, ids: joined, t: performance.now() });
    click(); navigator.vibrate?.(18);
  }
  order();
  if (did) lastSnap = { ids: before.ids, dx: before.x - g.x, dy: before.y - g.y };
  return did;
}
// собранное на поле — внизу, крупные кластеры под мелкими
function order() {
  G.groups.sort((a, b) => (b.locked - a.locked) || (a.locked ? 0 : (a.z - b.z)));
}

let lastSnap = null, ac;
function click() {
  if (!settings.sound) return;
  try {
    ac ||= new AudioContext(); ac.resume();
    const t = ac.currentTime;
    for (const [f, v, d] of [[1500, 0.12, 0.05], [420, 0.22, 0.09]]) {
      const o = ac.createOscillator(), a = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + d);
      a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d);
    }
  } catch {}
}

/* ---------- ввод: поле ---------- */
function pick(sx, sy, touch) {
  const [wx, wy] = toWorld(sx, sy);
  const passes = touch ? [false, true] : [false];
  hit.lineWidth = 22 / cam.z;
  for (const loose of passes)
    for (let i = G.groups.length - 1; i >= 0; i--) {
      const g = G.groups[i];
      if (g.inTray) continue;
      const [x, y] = toImage(g, wx, wy);
      for (const id of g.ids) {
        const p = G.pieces[id].path;
        if (loose ? hit.isPointInStroke(p, x, y) : hit.isPointInPath(p, x, y)) return g;
      }
    }
  return null;
}
function startDrag(g, sx, sy, pid) {
  const [wx, wy] = toWorld(sx, sy);
  g.z = ++G.z;
  G.groups.splice(G.groups.indexOf(g), 1); G.groups.push(g);
  drag = { g, pid, dx: g.x - wx, dy: g.y - wy, sx, sy, moved: false };
  redraw();
}
canvas.addEventListener('pointerdown', (e) => {
  if (!G || (e.button > 0 && e.button !== 1 && e.button !== 2)) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {                 // щипок
    if (drag) endDrag(true);
    pan = null;
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    return;
  }
  if (pointers.size > 2) return;
  const g = e.button === 1 ? null : pick(e.clientX, e.clientY, e.pointerType === 'touch');
  if (e.button === 2) { if (g) turn(g); return; }
  if (g && !g.locked) startDrag(g, e.clientX, e.clientY, e.pointerId);
  else pan = { x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    cam.x += x - pinch.x; cam.y += y - pinch.y;
    zoomAt(x, y, d / (pinch.d || d));
    pinch = { d, x, y };
  } else if (drag && e.pointerId === drag.pid) {
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
    drag.moved = true;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    drag.g.x = wx + drag.dx; drag.g.y = wy + drag.dy;
    keepInside(drag.g);
    if (drag.g.inTray) { drag.g.inTray = false; }
    request();
  } else if (pan && pointers.has(e.pointerId)) {
    cam.x += e.clientX - pan.x; cam.y += e.clientY - pan.y;
    pan = { x: e.clientX, y: e.clientY };
    redraw();
  }
});
function release(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (drag && e.pointerId === drag.pid) endDrag(e.type === 'pointercancel', e.clientX, e.clientY);
  if (!pointers.size) pan = null;
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
function endDrag(cancel, sx, sy) {
  const { g, moved, fromTray } = drag;
  drag = null;
  const tr = $('#trayPanel').getBoundingClientRect();
  const overTray = sy > tr.top && sx > tr.left && sx < tr.right;
  if (fromTray && (cancel || !moved || overTray)) { g.inTray = true; renderTray(); redraw(); return; }
  if (moved) {
    if (!cancel && overTray && g.ids.length === 1) { g.inTray = true; g.x = g.y = 0; }
    else if (!cancel) { G.moves++; snap(g); }
  } else if (!cancel) turn(g);
  if (fromTray || g.inTray) renderTray();
  changed();
}
function turn(g) {
  if (!G.rotate || g.locked) return;
  setRot(g, (g.rot + 1) % 4);
  G.moves++; snap(g); changed();
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && drag && G.rotate) { setRot(drag.g, (drag.g.rot + 1) % 4); drag.dx = drag.g.x - toWorld(drag.sx, drag.sy)[0]; drag.dy = drag.g.y - toWorld(drag.sx, drag.sy)[1]; request(); }
});

/* ---------- лоток ---------- */
const tray = $('#tray');
function thumb(g) {
  const p = G.pieces[g.ids[0]];
  if (!p.thumb) {
    const size = 72 * 2, k = size / Math.max(p.sprite.width, p.sprite.height);
    p.thumb = canvasOf(size, size);
    const c = p.thumb.getContext('2d');
    c.drawImage(p.sprite, (size - p.sprite.width * k) / 2, (size - p.sprite.height * k) / 2, p.sprite.width * k, p.sprite.height * k);
  }
  p.thumb.style.transform = `rotate(${g.rot * 90}deg)`;
  return p.thumb;
}
function sorted() {
  const list = G.groups.filter((g) => g.inTray);
  const P = (g) => G.pieces[g.ids[0]];
  const key = {
    random: (g) => G.shuffle[g.ids[0]],
    edges: (g) => (P(g).edge ? 0 : 1e6) + G.shuffle[g.ids[0]],
    color: (g) => P(g).hue,
  }[settings.sort];
  return list.sort((a, b) => key(a) - key(b));
}
function renderTray(scatter) {
  const left = tray.scrollLeft;
  tray.replaceChildren(...sorted().map((g, i) => {
    const el = document.createElement('div');
    el.className = 'item' + (scatter ? ' drop' : '');
    if (scatter) el.style.animationDelay = Math.min(i, 30) * 35 + 'ms';
    el.append(thumb(g));
    el.addEventListener('pointerdown', (e) => trayDown(e, g, el));
    return el;
  }));
  tray.scrollLeft = left;
  if (!tray.children.length) tray.innerHTML = '<p class="empty">Лоток пуст — все детали на поле</p>';
}
function trayDown(e, g, el) {
  if (drag || e.button > 0) return;
  const sx = e.clientX, sy = e.clientY, pid = e.pointerId;
  const move = (ev) => {
    if (ev.pointerId !== pid) return;
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (Math.hypot(dx, dy) < 7) return;
    if (ev.pointerType !== 'mouse' && Math.abs(dx) > Math.abs(dy)) return stop();   // это прокрутка
    stop();
    el.style.opacity = 0;
    const p = G.pieces[g.ids[0]], [wx, wy] = toWorld(ev.clientX, ev.clientY - (ev.pointerType === 'touch' ? 45 : 0));
    const [cx, cy] = rot(p.cx, p.cy, g.rot);
    g.x = wx - cx; g.y = wy - cy;
    startDrag(g, ev.clientX, ev.clientY, pid);
    drag.fromTray = true; drag.moved = true; g.inTray = false;
    request();
  };
  const up = (ev) => {
    if (ev.pointerId !== pid) return;
    stop();
    if (ev.type === 'pointerup' && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7 && G.rotate) {
      g.rot = (g.rot + 1) % 4; thumb(g); changed();
    }
  };
  const stop = () => {
    removeEventListener('pointermove', move, true);
    removeEventListener('pointerup', up, true);
    removeEventListener('pointercancel', up, true);
  };
  addEventListener('pointermove', move, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
}
tray.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tray.scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });

/* ---------- статистика, мини-карта ---------- */
const placed = () => G.groups.reduce((n, g) => n + (g.ids.length > 1 || g.locked ? g.ids.length : 0), 0);
const fmt = (s) => [s / 3600 | 0, (s / 60 | 0) % 60, s % 60 | 0].filter((v, i) => i || v).map((v) => String(v).padStart(2, '0')).join(':');
function stats() {
  $('#time').textContent = fmt(G.time);
  $('#moves').textContent = G.moves;
  $('#pct').textContent = Math.floor(placed() / G.pieces.length * 100) + '%';
}
function preview() {
  const m = $('#mini'), k = 180 / Math.max(G.W, G.H);
  m.width = G.W * k; m.height = G.H * k;
  m.getContext('2d').drawImage(G.hintImg, 0, 0, m.width, m.height);
}
function view(url, key) {
  const ph = PHOTOS.find((p) => p.url === key);     // подпись автора — условие свободных лицензий
  $('#viewerCredit').textContent = ph?.author ? `${ph.author} · ${ph.license}` : '';
  $('#viewerImg').src = url; $('#viewer').showModal();
}
$('#mini').onclick = () => view(G.hintImg.toDataURL('image/jpeg', 0.92), G.key);
$('#cpic').onclick = () => view(craft.picture(), craft.key());
$('#viewer').onclick = () => $('#viewer').close();
const keyOf = (src) => src.type === 'art' ? src.id : src.type === 'photo' ? src.url : 'own';
const solved = () => G.groups.length === 1 && G.groups[0].ids.length === G.pieces.length && G.groups[0].rot === 0;
function changed() {
  G.dirty = true;
  stats(); redraw();
  if (solved() && !G.done) {
    G.done = true;
    const g = G.groups[0];
    const from = { x: cam.x + g.x * cam.z, y: cam.y + g.y * cam.z, z: cam.z };
    let last = lastSnap;
    if (last && last.ids.length > G.pieces.length / 2)   // тащили большой кусок — «летит» меньший
      last = { ids: g.ids.filter((id) => !last.ids.includes(id)), dx: -last.dx, dy: -last.dy };
    g.x = g.y = 0; g.locked = true; g.inTray = false;
    flashes = [];
    redraw(); save();
    const n = G.pieces.length, stars = n >= 90 ? 3 : n >= 40 ? 2 : 1;
    const lines = progress.reward({ mode: 'puzzle', key: keyOf(G.src), stars, expert: n >= 200 });
    finale.play(G, { from, last, stars, lines, text: summary() });
  }
}
const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'деталь' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'детали' : 'деталей');
const summary = () => `${G.pieces.length} ${plural(G.pieces.length)} · ${fmt(G.time)} · ходов: ${G.moves}`;

/* ---------- сохранения ---------- */
function thumbnail() {            // превью проекта: что уже собрано
  const k = 240 / Math.max(G.W, G.H), t = canvasOf(G.W * k, G.H * k), c = t.getContext('2d');
  c.scale(k, k);
  c.globalAlpha = 0.5; c.drawImage(G.hintImg, 0, 0); c.globalAlpha = 1;
  const ready = new Path2D();
  for (const g of G.groups) if (g.ids.length > 1 || g.locked) for (const id of g.ids) ready.addPath(G.pieces[id].path);
  c.clip(ready);
  c.drawImage(G.hintImg, 0, 0);
  return t.toDataURL('image/jpeg', 0.8);
}
async function save() {
  if (!G) return;
  G.dirty = false;
  try {
    await projects.save({
      id: G.id, mode: 'puzzle', key: G.key, title: G.title, created: G.created,
      src: G.src, cols: G.cols, rows: G.rows, seed: G.seed, complex: G.complex, twins: G.twins, rotate: G.rotate,
      time: G.time, moves: G.moves, z: G.z, done: G.done, shuffle: G.shuffle,
      cam: { ...cam },
      groups: G.groups.map((g) => {
        const t = drag?.fromTray && g === drag.g;
        return { ids: g.ids, x: g.x, y: g.y, rot: g.rot, z: g.z, locked: g.locked, inTray: g.inTray || !!t };
      }),
    }, {
      mode: 'puzzle', key: G.key, title: G.title, detail: `${G.pieces.length} ${plural(G.pieces.length)}`, done: G.done,
      pct: Math.floor(placed() / G.pieces.length * 100), thumb: thumbnail(),
    });
  } catch (e) { G.dirty = true; console.warn('save failed', e); }
}
setInterval(() => {
  if (!G || G.done || document.hidden || $('#menu').open) return;
  G.time++; stats();
  if (G.dirty || G.time % 30 === 0) save();   // после хода — в течение секунды, иначе раз в 30 с
}, 1000);
addEventListener('visibilitychange', () => document.hidden && save());
addEventListener('pagehide', save);

/* ---------- создание игры ---------- */
async function loadSource(src, k = 1) {
  if (src.type === 'art') return drawArt(src.id, k);
  if (src.type === 'photo') {
    const res = await fetch(src.url);
    if (!res.ok) throw new Error('нет файла ' + src.url);
    return createImageBitmap(await res.blob());
  }
  return createImageBitmap(src.blob);
}
function gridFor(n, aspect) {
  const cols = Math.max(2, Math.round(Math.sqrt(n * aspect)));
  return [cols, Math.max(2, Math.round(n / cols))];
}
async function start(cfg, saved) {
  finale.close();
  lastSnap = null;
  if (craft.active()) await craft.close();
  $('#loading').hidden = false;
  await new Promise((r) => setTimeout(r, 30));
  try {
    const raw = await loadSource(cfg.src);
    const [cols, rows] = saved ? [cfg.cols, cfg.rows] : gridFor(cfg.count, raw.width / raw.height);
    // квадратные клетки: центрированная обрезка под сетку
    const cell = Math.floor(Math.min(160, 1600 / Math.max(cols, rows)));
    const W = cols * cell, H = rows * cell;
    const img = canvasOf(W, H), ic = img.getContext('2d');
    const k = Math.max(W / raw.width, H / raw.height);
    ic.imageSmoothingQuality = 'high';
    ic.drawImage(raw, (W - raw.width * k) / 2, (H - raw.height * k) / 2, raw.width * k, raw.height * k);
    const seed = saved ? cfg.seed : (Math.random() * 2 ** 31) | 0;
    const pieces = buildPuzzle(cols, rows, cell, seed, cfg.complex, cfg.twins);
    // средний цвет каждой клетки для сортировки
    const small = canvasOf(cols, rows), sc = small.getContext('2d', { willReadFrequently: true });
    sc.drawImage(img, 0, 0, cols, rows);
    const px = sc.getImageData(0, 0, cols, rows).data;
    for (const p of pieces) {
      const [r, g, b] = [0, 1, 2].map((i) => px[p.id * 4 + i] / 255);
      const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      p.hue = d < 0.09 ? 10 + max : Math.floor((h + 0.5) % 6 * 2) + max * 0.99;
      bake(p, img, cell);
    }
    const key = saved?.key || keyOf(cfg.src);
    G = {
      id: saved?.id || projects.newId(), key, title: saved?.title || projects.titleFor(key), created: saved?.created || Date.now(),
      src: cfg.src, cols, rows, cell, W, H, seed, complex: cfg.complex, twins: cfg.twins, rotate: cfg.rotate, pieces, hintImg: img,
      time: saved?.time || 0, moves: saved?.moves || 0, z: saved?.z || 0, done: saved?.done || false,
      shuffle: saved?.shuffle || shuffled(pieces.length),
      groups: saved ? saved.groups : pieces.map((p) => ({ ids: [p.id], x: 0, y: 0, z: 0, locked: false, inTray: true, rot: cfg.rotate ? (Math.random() * 4) | 0 : 0 })),
    };
    flashes = []; drag = pan = pinch = null; pointers.clear();
    const bg = canvasOf(64, 64 * H / W);
    bg.getContext('2d').drawImage(img, 0, 0, bg.width, bg.height);
    $('#bg').style.backgroundImage = `url(${bg.toDataURL()})`;
    $('#menu').close(); $('#win').close();
    document.body.classList.add('playing');
    preview(); renderTray(!saved);
    resize(); fit();
    if (saved?.cam) Object.assign(cam, saved.cam);
    stats(); redraw();
    if (G.done) finale.play(G, { instant: true, text: summary(), stars: G.pieces.length >= 90 ? 3 : G.pieces.length >= 40 ? 2 : 1, lines: [] });
    projects.lastId(G.id);
    if (!saved) save();
    return true;
  } catch (e) {
    console.error(e);
    alert('Не удалось открыть картинку. Попробуйте другой JPG или PNG.');
  } finally { $('#loading').hidden = true; }
}
function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- меню ---------- */
let level = null;          // выбранная в каталоге картина-уровень
let ownBlob = null;        // загруженное своё фото
function select(btn) {
  document.querySelectorAll('#gallery button').forEach((b) => b.classList.toggle('on', b === btn));
}
// каталог: сначала темы с фотографиями, затем рисованные картинки
function addPicture({ key, cat, title, visual, src }) {
  const b = document.createElement('button');
  b.type = 'button'; b.title = title; b.dataset.key = key; b.dataset.cat = cat;
  b.append(visual, Object.assign(document.createElement('span'), { textContent: title }));
  b.onclick = () => { level = { button: b, key, src }; select(b); $('#lockNote').textContent = ''; renderLevel(); };
  $('#gallery').append(b);
}
const cats = new Map();
for (const ph of PHOTOS) {
  const cat = ph.cat || 'mine';
  cats.set(cat, ph.catName || 'Мои фото');
  addPicture({ key: ph.url, cat, title: ph.name, src: { type: 'photo', url: ph.url },
    visual: Object.assign(document.createElement('img'), { src: ph.thumb || ph.url, alt: '', loading: 'lazy', decoding: 'async' }) });
}
cats.set('art', 'Рисованные');
for (const g of GALLERY) addPicture({ key: g.id, cat: 'art', title: g.name, visual: drawArt(g.id, 0.2), src: { type: 'art', id: g.id } });
function showCategory(cat) {
  for (const b of document.querySelectorAll('#gallery button')) b.hidden = b.dataset.cat !== cat;
  for (const b of $('#cats').children) b.classList.toggle('on', b.dataset.cat === cat);
  const list = [...document.querySelectorAll(`#gallery button[data-cat="${cat}"]`)];
  // сразу встаём на первый непройденный уровень
  const next = list.find((b) => !b.classList.contains('locked') && !progress.passed(b.dataset.key)) || list[0];
  next.click();
  const g = $('#gallery');
  g.scrollTop += next.getBoundingClientRect().top - g.getBoundingClientRect().top - 14;
}
for (const [cat, name] of cats) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  b.dataset.cat = cat;
  b.onclick = () => showCategory(cat);
  $('#cats').append(b);
}
$('#cats').hidden = cats.size < 2;
progress.refresh();
async function takeFile(file) {
  if (!file?.type.startsWith('image/')) return;
  try {
    const bm = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(bm.width, bm.height));
    const c = canvasOf(bm.width * k, bm.height * k);
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    ownBlob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    const img = $('#ownPreview');
    URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(ownBlob); img.hidden = false;
    $('#uploadName').textContent = 'Заменить фото';
    $('#startOwn').disabled = false;
    screen('custom');
  } catch { $('#uploadName').textContent = 'Не удалось прочитать файл'; }
}
$('#file').onchange = (e) => { takeFile(e.target.files[0]); e.target.value = ''; };
$('#ownBtn').onclick = () => screen('custom');
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if ($('#menu').open) takeFile(e.dataTransfer.files[0]); });
$('#twins').onchange = (e) => e.target.checked && ($('#complex').checked = false);
$('#complex').onchange = (e) => e.target.checked && ($('#twins').checked = false);
const mode = () => document.querySelector('[name=mode]:checked').value;

// начатый или пройденный уровень: сохранение с той же картиной в этом режиме
const saveOf = async (m, key) => (await projects.list()).find((p) => p.mode === m && p.key === key);
let levelShown = 0;
async function renderLevel() {
  if (!level) return;
  const turn = ++levelShown, m = mode(), { button, key } = level;
  const saved = await saveOf(m, key);
  if (turn !== levelShown) return;
  const n = progress.levelNumber(button), info = describe(m, levelConfig(m, n));
  const line = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const stars = Object.assign(document.createElement('em'), { innerHTML: ICONS.star.repeat(info.stars) });
  stars.setAttribute('aria-label', `Звёзд за уровень: ${info.stars}`);
  $('#levelInfo').replaceChildren(line('b', `Уровень ${n}`), line('span', info.main), stars, ...info.extra.map((t) => line('small', t)));
  $('#start span').textContent = saved && !saved.done ? `Продолжить · ${saved.pct}%`
    : progress.passed(key) && saved ? 'Играть заново' : 'Играть';
}

async function play(m, src, cfg) {
  if (m === 'puzzle') { await leave(); return start({ ...cfg, src }); }
  $('#loading').hidden = false;
  await new Promise((r) => setTimeout(r, 30));
  try {
    const raw = await loadSource(src);
    const k = Math.min(1, 1200 / Math.max(raw.width, raw.height)), pic = canvasOf(raw.width * k, raw.height * k);
    pic.getContext('2d').drawImage(raw, 0, 0, pic.width, pic.height);
    await leave();
    $('#menu').close();
    craft.create(m, pic, pic.toDataURL('image/jpeg', 0.9), { ...cfg, key: keyOf(src), title: projects.titleFor(keyOf(src)) });
    return true;
  } catch (e) {
    console.error(e);
    alert('Не удалось открыть картинку. Попробуйте другой JPG или PNG.');
  } finally { $('#loading').hidden = true; }
}
showCategory(cats.keys().next().value);
let busy = false;
async function once(fn) { if (busy) return; busy = true; try { await fn(); } finally { busy = false; } }
$('#start').onclick = () => once(async () => {
  const m = mode(), { button, key, src } = level;
  const saved = await saveOf(m, key);
  if (saved && !saved.done && await openProject(saved.id)) return;
  // одно сохранение на уровень: новое прохождение заменяет прошлое
  if (await play(m, src, levelConfig(m, progress.levelNumber(button))) && saved) await projects.remove(saved.id);
});
const picked = (name) => +document.querySelector(`[name=${name}]:checked`).value;
$('#startOwn').onclick = () => once(async () => {
  if (!ownBlob) return;
  const m = mode();
  await play(m, { type: 'file', blob: ownBlob }, m === 'puzzle'
    ? { count: picked('count'), complex: $('#complex').checked, twins: $('#twins').checked, rotate: $('#rotate').checked }
    : { size: picked('size'), colors: picked('colors'), outline: m === 'stitch' && $('#outline').checked });
});
async function leave() {             // сохранить и закрыть то, что открыто сейчас
  finale.close();
  if (craft.active()) await craft.close();
  if (G) { await save(); G = null; document.body.classList.remove('playing'); }
}
const currentId = () => craft.current() || G?.id || null;
async function openProject(id) {
  if (!id) return false;
  if (id === currentId()) { $('#menu').close(); return true; }
  const s = await projects.load(id);
  if (!s) return false;
  await leave();
  if (s.mode === 'puzzle') return !!await start(s, s);
  craft.open(s);
  projects.lastId(s.id);
  $('#menu').close();
  return true;
}
async function removeProject(id) {
  if (id === currentId()) {          // удаляем открытую работу: закрыть без сохранения
    craft.discard(); finale.close();
    G = null; document.body.classList.remove('playing');
  }
  await projects.remove(id);
  await refreshMenu();
}
async function refreshMenu() {
  const every = await projects.list(), all = every.filter(projects.isOwn);   // в истории только личное
  for (const radio of document.querySelectorAll('[name=mode]')) {
    const n = all.filter((m) => m.mode === radio.value).length;
    const el = radio.closest('.card').querySelector('.saved');
    el.hidden = !n;
    el.textContent = `Работ: ${n}`;
  }
  $('#worksCount').textContent = all.length;
  const open = every.filter((m) => !m.done);                                 // «продолжить» — любое незаконченное
  const latest = open.find((m) => m.id === currentId()) || open[0];
  $('#continue').replaceChildren(...(latest ? [projects.card(latest, openProject)] : []));
  $('#works').replaceChildren(...all.map((m) => projects.card(m, openProject, removeProject)));
  $('#noWorks').hidden = !!all.length;
}
const TITLES = { puzzle: 'Пазл', diamond: 'Мозаика', stitch: 'Вышивка' };
function menuState() {
  const m = mode();
  for (const el of document.querySelectorAll('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(m);
}
for (const card of document.querySelectorAll('.card')) card.onclick = (e) => {
  if (e.target.tagName === 'INPUT') return;
  e.preventDefault();
  card.querySelector('input').checked = true;
  $('#setupTitle').textContent = TITLES[mode()];
  menuState(); screen('setup');
  showCategory($('#cats .on').dataset.cat);
};
async function openMenu() {
  await (craft.active() ? craft.save() : save());
  screen('home'); progress.refresh(); menuState();
  $('#backupNote').textContent = '';
  await refreshMenu();
  $('#menu').showModal();
}
$('#menu').addEventListener('cancel', (e) => {
  const at = $('#menu').dataset.screen;
  if (at !== 'home') { e.preventDefault(); screen(at === 'custom' ? 'setup' : 'home'); }
  else if (!G && !craft.active()) e.preventDefault();
});
$('#worksBtn').onclick = () => screen('works');
$('#exportBtn').onclick = async () => {
  try { await projects.exportFile(); $('#backupNote').textContent = 'Копия скачана'; }
  catch (e) { console.warn(e); $('#backupNote').textContent = 'Не получилось сохранить копию'; }
};
$('#importFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    await leave();
    const n = await projects.importFile(file);
    progress.refresh(); await refreshMenu();
    $('#backupNote').textContent = `Восстановлено работ: ${n}`;
  } catch (err) { console.warn(err); $('#backupNote').textContent = 'Это не резервная копия Lumina'; }
};
$('#newGame').onclick = openMenu;
$('#cmenu').onclick = openMenu;
$('#winNew').onclick = () => { $('#win').close(); openMenu(); };
$('#winClose').onclick = () => $('#win').close();
$('#finMenu').onclick = openMenu;
$('#fit').onclick = fit;
$('#gear').onclick = () => { $('#settings').hidden = !$('#settings').hidden; };
$('#walls').checked = settings.walls;
$('#walls').onchange = (e) => {
  settings.walls = e.target.checked; saveSettings();
  if (G) { G.groups.forEach((g) => g.inTray || g.locked || keepInside(g)); G.dirty = true; redraw(); }
};
$('#sound').checked = settings.sound;
$('#sound').onchange = (e) => { settings.sound = e.target.checked; saveSettings(); };
function trayRows(step) {
  const now = +$('#tray').style.getPropertyValue('--rows');
  settings.rows = now + step; saveSettings();
  resize();
  if (G) fit();
}
$('#trayLess').onclick = () => trayRows(-1);
$('#trayMore').onclick = () => trayRows(1);
for (const b of document.querySelectorAll('[data-sort]')) {
  b.classList.toggle('on', b.dataset.sort === settings.sort);
  b.onclick = () => {
    settings.sort = b.dataset.sort; saveSettings();
    document.querySelectorAll('[data-sort]').forEach((x) => x.classList.toggle('on', x === b));
    if (G) { tray.scrollLeft = 0; renderTray(); }
  };
}

(async () => {
  resize();
  try {
    await projects.migrate();
    if (!await openProject(projects.lastId())) await openMenu();
  } catch (e) { console.warn(e); await openMenu(); }
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
window.__lj = { get G() { return G; }, cam, snap, changed, renderTray, craft: craft.debug };  // для отладки
