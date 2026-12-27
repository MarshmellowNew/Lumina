// Проекты: каждая начатая работа хранится отдельно.
//   m:<id> — лёгкая карточка (превью, процент, дата) для списка
//   p:<id> — полное состояние игры
import * as store from './storage.js';
import { ICONS } from './icons.js';
import { GALLERY } from './art.js';
import { PHOTOS } from './photos.js';
import * as progress from './progress.js';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const lastId = (id) => {
  try { if (id !== undefined) localStorage.setItem('lj-last', id); return localStorage.getItem('lj-last'); } catch { return null; }
};
export const titleFor = (key) =>
  GALLERY.find((g) => g.id === key)?.name || PHOTOS.find((p) => p.url === key)?.name || 'Своё фото';

export async function save(state, meta) {
  navigator.storage?.persist?.().catch(() => {});   // просим браузер не чистить хранилище
  await store.setMany([['p:' + state.id, state], ['m:' + state.id, { ...meta, id: state.id, updated: Date.now() }]]);
}
export const load = (id) => store.get('p:' + id);
export async function list() {
  const all = await store.byPrefix('m:');
  for (const m of all) if (!m.key) {             // карточки прошлых версий: узнаём, что за картина
    m.key = (await load(m.id))?.key || 'own';
    await store.set('m:' + m.id, m);
  }
  return all.sort((a, b) => b.updated - a.updated);
}
export const isOwn = (m) => m.key === 'own';     // личный проект; остальное — уровни
export const remove = (id) => store.del('p:' + id, 'm:' + id);

// сохранения прошлой версии (по одному на режим) превращаются в проекты
export async function migrate() {
  for (const [key, mode] of [['game', 'puzzle'], ['craft-diamond', 'diamond'], ['craft-stitch', 'stitch']]) {
    const s = await store.get(key);
    if (!s) continue;
    const id = newId();
    const src = s.key || (s.src?.type === 'art' ? s.src.id : s.src?.url) || 'own';
    const state = { ...s, id, mode, key: src, title: titleFor(src), created: Date.now() };
    const pct = mode === 'puzzle'
      ? s.groups.reduce((n, g) => n + (g.ids.length > 1 || g.locked ? g.ids.length : 0), 0) / (s.cols * s.rows)
      : (s.done.filter(Boolean).length + s.doneSegs.length) / (s.done.length + s.segs.length);
    await save(state, { mode, title: state.title, detail: '', pct: Math.floor(pct * 100), thumb: s.pic || '', done: pct === 1 });
    await store.del(key);
    if (!lastId()) lastId(id);
  }
}

/* ---------- карточки ---------- */
const NAMES = { puzzle: 'Пазл', diamond: 'Мозаика', stitch: 'Вышивка' };
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text ?? '' });
const icon = (tag, cls, name) => Object.assign(document.createElement(tag), { className: cls, innerHTML: ICONS[name] });
const ICON_OF = { puzzle: 'puzzle', diamond: 'gem', stitch: 'stitch' };

export function card(m, onOpen, onDelete) {
  const box = el('article', `work k-${m.mode}` + (m.done ? ' done' : ''));
  const open = el('button', 'open');
  const pic = el('span', 'thumb'), img = el('img');
  if (String(m.thumb).startsWith('data:image/')) img.src = m.thumb;
  img.alt = '';
  pic.append(img, icon('i', 'kind', ICON_OF[m.mode] || 'puzzle'));
  if (m.done) pic.append(icon('i', 'medal', 'trophy'));
  const bar = el('span', 'mini-bar'), fill = el('span');
  fill.style.width = (+m.pct || 0) + '%';
  bar.append(fill);
  const date = new Date(m.updated).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  open.append(pic, el('b', '', m.title), el('small', '', [NAMES[m.mode], m.detail].filter(Boolean).join(' · ')), bar,
    el('small', '', m.done ? `Готово · ${date}` : `${+m.pct || 0}% · ${date}`));
  open.onclick = () => onOpen(m.id);
  box.append(open);
  if (onDelete) {                   // удаление в два нажатия
    const del = icon('button', 'del', 'trash');
    del.title = 'Удалить';
    del.setAttribute('aria-label', 'Удалить');
    let armed;
    del.onclick = () => {
      if (armed) return onDelete(m.id);
      del.textContent = 'Удалить?'; del.classList.add('armed');
      armed = setTimeout(() => { armed = 0; del.innerHTML = ICONS.trash; del.classList.remove('armed'); }, 2500);
    };
    box.append(del);
  }
  return box;
}

/* ---------- резервная копия ---------- */
const toDataURL = (blob) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob);
});
export async function exportFile() {
  const projects = [];
  for (const meta of await list()) {
    const state = await load(meta.id);
    if (state.src?.blob) state.src = { ...state.src, blob: await toDataURL(state.src.blob) };
    projects.push({ meta, state });
  }
  const blob = new Blob([JSON.stringify({ app: 'lumina', v: 1, progress: progress.dump(), projects })], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'lumina-backup.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function importFile(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'lumina' || !Array.isArray(data.projects)) throw new Error('не та копия');
  const have = new Map((await list()).map((m) => [m.id, m.updated]));
  let n = 0;
  for (const { meta, state } of data.projects) {
    if (!meta?.id || state?.id !== meta.id || (have.get(meta.id) || 0) >= meta.updated) continue;
    if (typeof state.src?.blob === 'string') {
      if (!state.src.blob.startsWith('data:image/')) continue;
      state.src.blob = await (await fetch(state.src.blob)).blob();
    }
    await store.setMany([['p:' + meta.id, state], ['m:' + meta.id, meta]]);
    n++;
  }
  progress.merge(data.progress);
  return n;
}
