// Уровни и награды. Картинки открываются по порядку: пройди предыдущую в любом режиме.
import { ICONS } from './icons.js';

const $ = (s) => document.querySelector(s);
const OPEN_AT_START = 2;
let data = { done: {}, flags: {} };
try { Object.assign(data, JSON.parse(localStorage.getItem('lj-progress') || '{}')); } catch {}
const persist = () => { try { localStorage.setItem('lj-progress', JSON.stringify(data)); } catch {} };

const buttons = () => [...document.querySelectorAll('#gallery button')];
export const passed = (key) => !!data.done[key];
// в каждой теме свои уровни: две первые открыты, дальше — по одной после прохождения
function levels() {
  const out = new Map(), seen = {};
  for (const b of buttons()) {
    const s = seen[b.dataset.cat] ||= { n: 0, open: true, prev: true };
    const i = s.n++;
    s.open = s.open && (i < OPEN_AT_START || s.prev);
    s.prev = passed(b.dataset.key);
    out.set(b, { number: i + 1, locked: !s.open && !s.prev });
  }
  return out;
}
export const levelNumber = (b) => levels().get(b).number;
const lockedSet = () => new Set([...levels()].filter(([, v]) => v.locked).map(([b]) => b));
const totalStars = () => Object.values(data.done).reduce((s, m) => s + Object.values(m).reduce((a, b) => a + b, 0), 0);
const modesDone = (mode) => Object.values(data.done).some((m) => m[mode]);

const AWARDS = [
  ['puzzle', 'puzzle', 'Первый пазл', 'Собери любой пазл', () => modesDone('puzzle')],
  ['diamond', 'gem', 'Первый блеск', 'Закончи алмазную мозаику', () => modesDone('diamond')],
  ['stitch', 'stitch', 'Первая вышивка', 'Закончи вышивку', () => modesDone('stitch')],
  ['triple', 'trophy', 'Три мастерства', 'Одна картина во всех трёх режимах', () => Object.values(data.done).some((m) => m.puzzle && m.diamond && m.stitch)],
  ['expert', 'star', 'Эксперт', 'Пазл из 200 деталей и больше', () => data.flags.expert],
  ['stars10', 'star', 'Звездочёт', 'Набери 10 звёзд', () => totalStars() >= 10],
  ['own', 'eye', 'Своими глазами', 'Закончи работу по своему фото', () => passed('own')],
  ['all', 'trophy', 'Вся галерея', 'Пройди все уровни', () => buttons().every((b) => passed(b.dataset.key))],
];
const earned = () => AWARDS.filter((a) => a[4]()).map((a) => a[0]);

export function refresh() {
  for (const [b, level] of levels()) {
    const { locked, number } = level;
    b.classList.toggle('locked', locked);
    b.setAttribute('aria-disabled', locked);
    b.querySelector('.level')?.remove();
    const tag = document.createElement('em');
    tag.className = 'level';
    const modes = data.done[b.dataset.key];
    const best = modes ? Math.max(...Object.values(modes)) : 0;
    tag.innerHTML = locked
      ? `<i class="lock">${ICONS.lock}</i>`
      : `<b>${number}</b>` + (best ? `<span>${ICONS.star.repeat(best)}</span>` : '');
    b.append(tag);
  }
  $('#starCount').textContent = totalStars();
  $('#awardCount').textContent = `${earned().length}/${AWARDS.length}`;
  $('#awardList').replaceChildren(...AWARDS.map(([, icon, name, how, test]) => {
    const li = document.createElement('li');
    li.className = test() ? 'got' : '';
    li.innerHTML = `<i>${ICONS[test() ? icon : 'lock']}</i><div><b>${name}</b><small>${how}</small></div>`;
    return li;
  }));
}

// клик по закрытой картине не должен её выбирать
$('#gallery').addEventListener('click', (e) => {
  const b = e.target.closest('button.locked');
  if (!b) return;
  e.stopPropagation();
  $('#lockNote').textContent = 'Уровень закрыт — сначала пройди предыдущую';
  b.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], 260);
}, true);

export function reward({ mode, key, stars, expert }) {
  const before = earned(), lockedBefore = lockedSet();
  const slot = data.done[key] ||= {};
  slot[mode] = Math.max(slot[mode] || 0, stars);
  if (expert) data.flags.expert = true;
  persist();
  refresh();
  const lines = [];
  const now = lockedSet();
  for (const b of lockedBefore) if (!now.has(b)) lines.push(`Открыт уровень «${b.title}»`);
  for (const a of AWARDS) if (a[4]() && !before.includes(a[0])) lines.push(`Награда: ${a[2]}`);
  $('#reward').replaceChildren(...lines.map((t) => Object.assign(document.createElement('span'), { textContent: t })));
  document.querySelectorAll('.winstars i').forEach((s, i) => s.classList.toggle('dim', i >= stars));
  return lines;
}

export const dump = () => data;
export function merge(other) {      // из резервной копии берём лучшее
  for (const [key, modes] of Object.entries(other?.done || {})) {
    const slot = data.done[key] ||= {};
    for (const [m, stars] of Object.entries(modes)) slot[m] = Math.max(slot[m] || 0, Math.min(3, +stars || 0));
  }
  if (other?.flags?.expert) data.flags.expert = true;
  persist();
}
