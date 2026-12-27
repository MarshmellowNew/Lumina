// Встроенная галерея: картинки рисуются кодом — работают офлайн и без лицензий.
import { rng } from './geometry.js';

const lg = (c, x0, y0, x1, y1, cols) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
  return g;
};
const fill = (c, style, x, y, w, h) => { c.fillStyle = style; c.fillRect(x, y, w, h); };
const dot = (c, x, y, r, style) => { c.fillStyle = style; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
function ridge(c, r, w, h, base, amp, style) {
  c.fillStyle = style; c.beginPath(); c.moveTo(0, h);
  let y = base;
  for (let x = 0; x <= w + 20; x += 20) {
    y += (r() - 0.5) * amp; y += (base - y) * 0.12; c.lineTo(x, y);
  }
  c.lineTo(w, h); c.fill();
}
function stars(c, r, w, h, n) {
  for (let i = 0; i < n; i++) dot(c, r() * w, r() * h, r() * r() * 3 + 0.4, `rgba(255,255,255,${0.3 + r() * 0.7})`);
}
function glow(c, x, y, rad, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, col); g.addColorStop(1, 'transparent');
  fill(c, g, x - rad, y - rad, rad * 2, rad * 2);
}

const scenes = {
  'Горный закат'(c, r, w, h) {
    fill(c, lg(c, 0, 0, 0, h, ['#1d1b4b', '#7b3f8c', '#ee7b5b', '#ffd28a']), 0, 0, w, h);
    glow(c, w * 0.68, h * 0.5, 320, 'rgba(255,230,170,.9)'); dot(c, w * 0.68, h * 0.5, 80, '#fff1c9');
    ['#a45a78', '#744470', '#4a2f5c', '#2a1e43', '#140f28'].forEach((col, i) => ridge(c, r, w, h, h * (0.56 + i * 0.09), 70 - i * 6, col));
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = h * (0.86 + r() * 0.14), s = 25 + r() * 60;
      c.fillStyle = '#0a0816'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s / 3.5, y); c.lineTo(x - s / 3.5, y); c.fill();
    }
  },
  'Северное сияние'(c, r, w, h) {
    fill(c, lg(c, 0, 0, 0, h, ['#030616', '#0b1d3a', '#163b4f']), 0, 0, w, h); stars(c, r, w, h * 0.7, 420);
    c.globalCompositeOperation = 'lighter';
    ['90,255,170', '60,200,255', '180,100,255', '80,255,210'].forEach((col, k) => {
      const ph = r() * 6, base = h * (0.18 + k * 0.08);
      for (let x = 0; x < w; x += 6) {
        const y = base + Math.sin(x / 180 + ph) * 90 + Math.sin(x / 57 + ph) * 25, len = 160 + Math.sin(x / 33 + k) * 80;
        fill(c, lg(c, 0, y - len, 0, y + 40, ['transparent', `rgba(${col},.22)`, 'transparent']), x, y - len, 7, len + 40);
      }
    });
    c.globalCompositeOperation = 'source-over';
    ridge(c, r, w, h, h * 0.75, 90, '#d5e4f0'); ridge(c, r, w, h, h * 0.83, 60, '#54708f'); ridge(c, r, w, h, h * 0.92, 40, '#0c1a2c');
  },
  'Океан'(c, r, w, h) {
    fill(c, lg(c, 0, 0, 0, h * 0.5, ['#2f7fd0', '#a9dcf2', '#fdebc8']), 0, 0, w, h * 0.5);
    for (let i = 0; i < 80; i++) glow(c, r() * w, r() * h * 0.3, 40 + r() * 90, 'rgba(255,255,255,.35)');
    fill(c, lg(c, 0, h * 0.5, 0, h, ['#1d88a8', '#0a3d66', '#06213f']), 0, h * 0.5, w, h);
    for (let i = 0; i < 1500; i++) {
      const y = h * 0.5 + r() * r() * h * 0.5, s = (y - h * 0.5) / h;
      fill(c, `rgba(${r() < 0.3 ? '255,240,200' : '150,230,240'},${0.15 + r() * 0.4})`, r() * w, y, 6 + s * 140, 1 + s * 7);
    }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * 0.3, h * 0.28); c.lineTo(w * 0.3, h * 0.6); c.lineTo(w * 0.18, h * 0.6); c.fill();
    c.fillStyle = '#e8553e'; c.beginPath(); c.moveTo(w * 0.31, h * 0.34); c.lineTo(w * 0.31, h * 0.6); c.lineTo(w * 0.39, h * 0.6); c.fill();
    c.fillStyle = '#3a2418'; c.beginPath(); c.moveTo(w * 0.16, h * 0.62); c.lineTo(w * 0.42, h * 0.62); c.lineTo(w * 0.37, h * 0.68); c.lineTo(w * 0.2, h * 0.68); c.fill();
  },
  'Баухаус'(c, r, w, h) {
    const pal = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#264653', '#f1faee', '#457b9d', '#1d1d24'];
    const s = 200;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const a = pal[(r() * 8) | 0], b = pal[(r() * 8) | 0], t = (r() * 5) | 0;
      fill(c, a, x, y, s, s); c.fillStyle = b;
      c.save(); c.translate(x + s / 2, y + s / 2); c.rotate(((r() * 4) | 0) * Math.PI / 2); c.beginPath();
      if (t === 0) c.arc(0, 0, s * 0.38, 0, 7);
      else if (t === 1) { c.moveTo(-s / 2, -s / 2); c.arc(-s / 2, -s / 2, s, 0, Math.PI / 2); }
      else if (t === 2) { c.moveTo(-s / 2, s / 2); c.lineTo(s / 2, s / 2); c.lineTo(s / 2, -s / 2); }
      else if (t === 3) c.arc(0, s / 2, s / 2, Math.PI, 0);
      else for (let i = 0; i < 4; i++) c.rect(-s / 2, -s / 2 + i * s / 4, s, s / 8);
      c.fill(); c.restore();
    }
  },
  'Ночной город'(c, r, w, h) {
    fill(c, lg(c, 0, 0, 0, h, ['#090b24', '#3b1d5e', '#c2467a']), 0, 0, w, h); stars(c, r, w, h * 0.4, 200);
    dot(c, w * 0.15, h * 0.18, 65, '#f4efd8');
    ['#3d2463', '#21163f', '#0e0b20'].forEach((col, k) => {
      for (let x = 0; x < w;) {
        const bw = 60 + r() * 110, bh = h * (0.2 + r() * 0.35) * (1 - k * 0.15) + k * 40;
        fill(c, col, x, h - bh, bw, bh);
        for (let yy = h - bh + 14; yy < h - 10; yy += 24) for (let xx = x + 10; xx < x + bw - 14; xx += 20)
          if (r() < 0.28) fill(c, ['#ffd97a', '#7ae7ff', '#ff8fc7'][(r() * r() * 3) | 0], xx, yy, 8, 12);
        x += bw + 6;
      }
    });
  },
  'Дюны'(c, r, w, h) {
    fill(c, lg(c, 0, 0, 0, h, ['#4aa3c7', '#bfe0d8', '#ffe2b0']), 0, 0, w, h);
    glow(c, w * 0.25, h * 0.25, 260, 'rgba(255,255,220,.9)'); dot(c, w * 0.25, h * 0.25, 60, '#fffbe8');
    ['#f0b878', '#df9355', '#c06f3c', '#944d2d', '#5f2f22'].forEach((col, i) => {
      const y = h * (0.45 + i * 0.12), ph = r() * 6;
      c.fillStyle = lg(c, 0, y - 80, 0, y + 200, [col, '#3c1d18']); c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w + 10; x += 10) c.lineTo(x, y + Math.sin(x / (170 + i * 40) + ph) * (50 + i * 8));
      c.lineTo(w, h); c.fill();
    });
    for (let i = 0; i < 5000; i++) fill(c, `rgba(255,230,190,${r() * 0.2})`, r() * w, h * 0.55 + r() * h * 0.45, 3, 2);
  },
  'Туманность'(c, r, w, h) {
    fill(c, '#070512', 0, 0, w, h); c.globalCompositeOperation = 'lighter';
    const cols = ['255,70,150', '70,130,255', '150,60,255', '40,220,200', '255,160,60'];
    for (let i = 0; i < 260; i++) {
      const t = r(), x = w * t + (r() - 0.5) * 420, y = h * 0.5 + Math.sin(t * 5) * h * 0.25 + (r() - 0.5) * 380;
      glow(c, x, y, 40 + r() * 190, `rgba(${cols[Math.min(4, (t * 5) | 0)]},.13)`);
    }
    c.globalCompositeOperation = 'source-over'; stars(c, r, w, h, 700);
    dot(c, w * 0.78, h * 0.27, 95, lg(c, w * 0.72, h * 0.18, w * 0.85, h * 0.38, ['#ffd9a8', '#9b4b7a', '#1a0d28']));
    c.strokeStyle = 'rgba(255,220,180,.7)'; c.lineWidth = 9; c.beginPath(); c.ellipse(w * 0.78, h * 0.27, 165, 34, -0.35, -0.5, Math.PI + 0.5); c.stroke();
  },
  'Луг'(c, r, w, h) {
    fill(c, lg(c, 0, 0, 0, h * 0.6, ['#68b7ee', '#e4f6ff']), 0, 0, w, h);
    for (let i = 0; i < 120; i++) dot(c, ((i % 4) * 0.27 + 0.08) * w + (r() - 0.5) * 220, h * (0.1 + (i % 3) * 0.07) + (r() - 0.5) * 50, 18 + r() * 34, 'rgba(255,255,255,.75)');
    ridge(c, r, w, h, h * 0.52, 50, '#8fbf7a'); ridge(c, r, w, h, h * 0.6, 30, '#5c9e4a'); ridge(c, r, w, h, h * 0.7, 20, '#3d7c34');
    for (let i = 0; i < 2600; i++) {
      const y = h * 0.64 + r() * h * 0.36, x = r() * w, s = (y - h * 0.6) / h;
      c.strokeStyle = `hsl(${85 + r() * 50},55%,${20 + r() * 30}%)`; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 20, y - 15 - s * 90); c.stroke();
      if (i % 6 === 0) { dot(c, x, y - 20 - s * 80, 3 + s * 24, ['#ff5a5f', '#ffd23f', '#fff', '#b76cff', '#ff8fc7'][(r() * 5) | 0]); dot(c, x, y - 20 - s * 80, 1 + s * 7, '#7a4a10'); }
    }
  },
};

export const GALLERY = Object.keys(scenes).map((name, i) => ({ id: 'art' + i, name, portrait: i === 4 || i === 5 }));

export function drawArt(id, k = 1) {
  const i = +id.slice(3), g = GALLERY[i];
  const w = g.portrait ? 1200 : 1600, h = g.portrait ? 1600 : 1200;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d');
  c.scale(k, k);
  scenes[g.name](c, rng(1000 + i * 77), w, h);
  return cv;
}
