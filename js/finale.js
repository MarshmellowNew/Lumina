// Финал пазла: последняя деталь встаёт на место, интерфейс сжимается и улетает,
// картина с отскоком разворачивается на весь экран, детали загораются волной,
// швы растворяются — остаётся цельное изображение.
const $ = (s) => document.querySelector(s);
const cv = $('#finCanvas'), c = cv.getContext('2d');
let S = null, raf = 0, anims = [], timers = [], ac;

const clamp = (v) => Math.min(1, Math.max(0, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const backOut = (k) => 1 + 2.9 * (k - 1) ** 3 + 1.9 * (k - 1) ** 2;
const mix = (a, b, k) => a + (b - a) * k;

function chime(notes, delay) {
  if (!$('#sound').checked) return;
  try {
    ac ||= new AudioContext(); ac.resume();
    notes.forEach((f, i) => {
      const t = ac.currentTime + delay + i * 0.11, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.65);
    });
  } catch {}
}

function target() {                  // где картина стоит в конце
  const panel = S.look ? 0 : $('#finPanel').offsetHeight + 14;
  const top = 14, h = innerHeight - panel - top * 2, z = Math.min((innerWidth - 24) / S.W, h / S.H);
  return { x: (innerWidth - S.W * z) / 2, y: top + (h - S.H * z) / 2, z };
}

// интерфейс: короткое растяжение, затем с ускорением схлопывается в центр картины
function swallowUI() {
  const cx = innerWidth / 2, cy = innerHeight * 0.4;
  const els = ['#newGame', '#bar .mid', '#fit', '#gear', '#mini', '#trayPanel'].map((s) => $(s));
  anims = els.map((el, i) => {
    const r = el.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    return el.animate([
      { transform: 'translate(0,0) scale(1,1)' },
      { transform: 'translate(0,0) scale(1.12,.86)', offset: 0.18 },
      { transform: `translate(${-dx * 0.07}px,${-dy * 0.07}px) scale(.92,1.1)`, offset: 0.38 },
      { transform: `translate(${dx}px,${dy}px) scale(0) rotate(${i % 2 ? 40 : -40}deg)`, opacity: 0 },
    ], { duration: 750, delay: i * 45, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' });
  });
}

function frame(now) {
  if (!S) return;
  const t = S.instant ? 1e6 : now - S.t0;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(innerWidth * dpr) || cv.height !== Math.round(innerHeight * dpr)) {
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, innerWidth, innerHeight);

  const { W, H, cell, pieces } = S;
  // камера: сначала чуть сжимается, потом с отскоком на весь экран
  const to = target(), squeeze = Math.sin(span(t, 1150, 1450) * Math.PI) * 0.08, go = span(t, 1350, 2300);
  let z = mix(S.from.z, to.z, backOut(go)), x = mix(S.from.x, to.x, backOut(go)), y = mix(S.from.y, to.y, backOut(go));
  const hit = Math.sin(span(t, 760, 1060) * Math.PI) * 0.035;          // удар от последней детали
  const s = 1 - squeeze - hit;
  x += (W * z * (1 - s)) / 2; y += (H * z * (1 - s)) / 2; z *= s;
  if (t > 4600) {                    // после анимации плавно следуем за целью (поворот экрана, «Картина»)
    S.cur ||= { x, y, z };
    for (const k of ['x', 'y', 'z']) S.cur[k] += (to[k] - S.cur[k]) * (S.instant && !S.seen ? 1 : 0.14);
    ({ x, y, z } = S.cur); S.seen = true;
  }

  // затемнение и мягкое сияние вокруг картины
  c.fillStyle = `rgba(9,4,24,${0.82 * span(t, 1300, 2400)})`; c.fillRect(0, 0, innerWidth, innerHeight);
  const aura = span(t, 2800, 3900);
  if (aura) {
    c.save(); c.shadowColor = '#ffd97a'; c.shadowBlur = (42 + Math.sin(now / 600) * 14) * aura * dpr;
    c.fillStyle = `rgba(255,222,140,${aura})`; c.fillRect(x - 3, y - 3, W * z + 6, H * z + 6); c.restore();
  }

  c.save(); c.translate(x, y); c.scale(z, z);
  const flying = S.lastSet, land = span(t, 0, 760);
  const draw = (p) => c.drawImage(p.sprite, p.ox, p.oy);
  const solid = span(t, 3150, 3950);
  if (solid < 1) {
    for (const p of pieces) if (!flying.has(p.id)) draw(p);
    if (flying.size) {               // последняя деталь: подлетает, поднимается и садится с отскоком
      const k = inOut(land), lift = 1 + Math.sin(land * Math.PI) * 0.55, settle = 1 - Math.sin(span(t, 760, 1000) * Math.PI) * 0.09;
      const ox = S.off.x * (1 - k), oy = S.off.y * (1 - k) - Math.sin(land * Math.PI) * cell * 0.7;
      c.save();
      c.translate(S.mid.x + ox, S.mid.y + oy); c.scale(lift * settle, lift * settle); c.rotate(Math.sin(land * Math.PI * 2) * 0.12);
      c.translate(-S.mid.x, -S.mid.y);
      if (land < 1) { c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 24; c.shadowOffsetY = 18 * (lift - 1) * 2; }
      for (const id of flying) draw(pieces[id]);
      c.restore();
    }
  }
  // кольцо и вспышка в точке посадки
  const ring = span(t, 760, 1500);
  if (ring > 0 && ring < 1) {
    c.strokeStyle = `rgba(255,240,180,${1 - ring})`; c.lineWidth = cell * 0.14 * (1 - ring);
    c.beginPath(); c.arc(S.mid.x, S.mid.y, cell * (0.4 + ring * 3.5), 0, 7); c.stroke();
    c.shadowColor = '#ffe9a0'; c.shadowBlur = 25; c.lineWidth = 5;
    c.strokeStyle = `rgba(255,255,255,${1 - ring})`;
    for (const id of flying) c.stroke(pieces[id].path);
    c.shadowBlur = 0;
  }
  // волна: детали по очереди загораются, расходясь от последней
  if (t > 2050 && t < 3900) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const p of pieces) {
      const d = Math.hypot(p.cx - S.mid.x, p.cy - S.mid.y) / S.far;
      const k = Math.sin(span(t, 2100 + d * 1000, 2100 + d * 1000 + 560) * Math.PI);
      if (k <= 0.01) continue;
      c.fillStyle = `rgba(255,205,90,${0.5 * k})`; c.fill(p.path);
      c.strokeStyle = `rgba(255,250,215,${k})`; c.lineWidth = 2 + 4 * k; c.stroke(p.path);
    }
    c.restore();
  }
  // швы растворяются: поверх проявляется цельная картина
  if (solid > 0) { c.globalAlpha = solid; c.drawImage(S.img, 0, 0, W, H); c.globalAlpha = 1; }
  // блик по диагонали, затем изредка повторяется
  const sweep = t < 5000 ? span(t, 3750, 4800) : span((t - 5000) % 5200, 3900, 5200);
  if (sweep > 0 && sweep < 1) {
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.globalCompositeOperation = 'lighter';
    const gx = mix(-H, W + H, sweep), band = W * 0.22;
    const g = c.createLinearGradient(gx - band, 0, gx + band, band);
    g.addColorStop(0, 'transparent'); g.addColorStop(0.5, 'rgba(255,255,255,.38)'); g.addColorStop(1, 'transparent');
    c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  }
  c.restore();
  // искры по краю рамки
  if (aura) for (let i = 0; i < 18; i++) {
    const p = ((now / 9000) + i / 18) % 1, per = 2 * (W + H) * z;
    let d = p * per, px, py;
    if (d < W * z) [px, py] = [x + d, y]; else if ((d -= W * z) < H * z) [px, py] = [x + W * z, y + d];
    else if ((d -= H * z) < W * z) [px, py] = [x + W * z - d, y + H * z]; else [px, py] = [x, y + H * z - (d - W * z)];
    const r = (2 + 5 * Math.abs(Math.sin(now / 320 + i * 2.1))) * aura;
    c.fillStyle = '#fff6c8'; c.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = k % 2 ? r * 0.25 : r; c.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); }
    c.fill();
  }
  raf = requestAnimationFrame(frame);
}

export function play(G, { from, last, stars, lines, text, instant }) {
  close();
  const still = instant || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ids = last?.ids.length ? last.ids : still ? [] : [G.pieces.length - 1];
  const mid = ids.length
    ? { x: ids.reduce((n, i) => n + G.pieces[i].cx, 0) / ids.length, y: ids.reduce((n, i) => n + G.pieces[i].cy, 0) / ids.length }
    : { x: G.W / 2, y: G.H / 2 };
  let off = { x: last?.dx || 0, y: last?.dy || 0 };
  if (Math.hypot(off.x, off.y) < G.cell * 0.6) off = { x: G.cell * 0.4, y: -G.cell * 1.6 };   // чтобы было видно посадку
  S = {
    W: G.W, H: G.H, cell: G.cell, pieces: G.pieces, img: G.hintImg, lastSet: new Set(ids), mid, off,
    far: Math.max(...G.pieces.map((p) => Math.hypot(p.cx - mid.x, p.cy - mid.y))) || 1,
    from: from || { x: 0, y: 0, z: 1 }, instant: still, t0: performance.now(), look: false,
  };
  $('#finText').textContent = text;
  $('#finReward').replaceChildren(...lines.map((v) => Object.assign(document.createElement('span'), { textContent: v })));
  document.querySelectorAll('#finStars i').forEach((el, i) => { el.classList.toggle('dim', i >= stars); el.style.animationDelay = 0.2 + i * 0.22 + 's'; });
  const panel = $('#finPanel');
  panel.classList.add('off');
  $('#finale').hidden = false;
  document.body.classList.add('finale');
  if (still) { panel.classList.remove('off'); document.body.classList.add('finale-gone'); }
  else {
    chime([392, 523], 0.7);
    chime([523, 659, 784, 1047], 2.1);
    timers = [
      setTimeout(swallowUI, 1000),
      setTimeout(() => document.body.classList.add('finale-gone'), 2200),
      setTimeout(() => { panel.classList.remove('off'); navigator.vibrate?.([20, 60, 30]); }, 4400),
    ];
  }
  raf = requestAnimationFrame(frame);
}

export function close() {
  if (!S) return;
  S = null;
  cancelAnimationFrame(raf);
  timers.forEach(clearTimeout); timers = [];
  anims.forEach((a) => a.cancel()); anims = [];
  $('#finale').hidden = true;
  document.body.classList.remove('finale', 'finale-gone');
}

// «Картина»: убрать панель и смотреть во весь экран; касание возвращает панель
function look(on) {
  if (!S) return;
  S.look = on;
  $('#finPanel').classList.toggle('off', on);
}
$('#finLook').onclick = () => look(true);
cv.onclick = () => { if (S && (S.instant || performance.now() - S.t0 > 4400)) look(!S.look); };
