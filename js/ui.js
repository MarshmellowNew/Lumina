// Игровая оболочка: значки, экраны меню, шкала прогресса, салют, звуки кнопок.
import { mountIcons } from './icons.js';
const $ = (s) => document.querySelector(s);
mountIcons();

const menu = $('#menu');
export function screen(name) { menu.dataset.screen = name; menu.scrollTop = 0; }
$('#customBack').onclick = () => screen('setup');
$('#back').onclick = $('#awardsBack').onclick = $('#worksBack').onclick = () => screen('home');
$('#awardsBtn').onclick = () => screen('awards');

// шкала прогресса следит за процентами, которые пишет игра
for (const id of ['pct', 'cpct']) {
  const text = $('#' + id), bar = text.closest('.progress');
  new MutationObserver(() => {
    const v = parseInt(text.textContent) || 0;
    bar.style.setProperty('--p', v + '%');
    bar.querySelectorAll('.pstar').forEach((s, i) => s.classList.toggle('lit', v >= [33, 66, 100][i]));
  }).observe(text, { childList: true });
}

// короткий «поп» на кнопках
let ac;
addEventListener('click', (e) => {
  if (!e.target.closest('button, .card, .seg label') || !$('#sound').checked) return;
  try {
    ac ||= new AudioContext(); ac.resume();
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(820, t + 0.07);
    g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.1);
  } catch {}
}, true);

// салют в окне победы
const win = $('#win'), cv = $('#confetti');
let raf = 0;
new MutationObserver(() => {
  cancelAnimationFrame(raf);
  if (!win.open || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cv.width = innerWidth; cv.height = innerHeight;
  const c = cv.getContext('2d'), colors = ['#ff5d8f', '#ffd23f', '#4de1c1', '#6aa8ff', '#c38bff'];
  const bits = Array.from({ length: 160 }, (_, i) => ({
    x: innerWidth / 2, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 2,
    a: Math.random() * 6, s: 5 + Math.random() * 7, c: colors[i % 5],
  }));
  let n = 0;
  const step = () => {
    c.clearRect(0, 0, cv.width, cv.height);
    for (const b of bits) {
      b.vy += 0.28; b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy; b.a += 0.15;
      c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.c;
      c.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2 * Math.abs(Math.cos(b.a)) + 1); c.restore();
    }
    if (++n < 260) raf = requestAnimationFrame(step); else c.clearRect(0, 0, cv.width, cv.height);
  };
  step();
}).observe(win, { attributes: true, attributeFilter: ['open'] });
