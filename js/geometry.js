// Геометрия деталей: общие кривые Безье для соседей => стыки совпадают точно.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ребро в локальных координатах: t — вдоль стороны (0..1), n — перпендикулярно.
// Возвращает плоский список кубических сегментов [c1, c2, конец] (без начальной точки).
// reach — насколько ушко может уйти от середины стороны (0 = всегда по центру)
function tab(r, sign, reach = 0) {
  const j = (k) => (r() - 0.5) * k;
  const side = r() < 0.5 ? -1 : 1;
  const m = 0.5 + (reach ? side * (0.2 + 0.8 * r()) * reach : j(0.09));   // высота ушка на стороне
  const s = reach ? 0.82 + r() * 0.28 : 1 + j(0.16);                     // размер
  const lean = j(0.07);                                                  // наклон головки
  const h = (v) => v * s * sign;
  const x = (v) => m + v * s;
  return [
    [m * 0.4, j(0.05) * sign], [x(-0.07), h(-0.02)], [x(-0.10), h(0.06)],
    [x(-0.17), h(0.13)], [x(-0.18 + lean), h(0.24)], [x(lean), h(0.245)],
    [x(0.18 + lean), h(0.24)], [x(0.17), h(0.13)], [x(0.10), h(0.06)],
    [x(0.07), h(-0.02)], [1 - (1 - m) * 0.4, j(0.05) * sign], [1, 0],
  ];
}
function doubleTab(r) {
  const out = [];
  const first = r() < 0.5 ? 1 : -1;
  [first, r() < 0.65 ? -first : first].forEach((sign, i) => {
    for (const [t, n] of tab(r, sign)) out.push([(i + t) / 2, n * 0.62]);
  });
  return out;
}
function edgeShape(r, complex, reach) {
  if (complex && r() < 0.4) return doubleTab(r);
  return tab(r, r() < 0.5 ? 1 : -1, reach);
}
const flat = () => [[1 / 3, 0], [2 / 3, 0], [1, 0]];

// Переносит локальное ребро на отрезок a->b в координатах картинки.
function place(a, b, local, size) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  return [a, ...local.map(([t, n]) => [a[0] + dx * t + nx * n * size, a[1] + dy * t + ny * n * size])];
}

// точки на кривой стороны — для проверки, что соседние ушки не задевают друг друга
function sample(side) {
  const out = [];
  for (let i = 0; i + 3 < side.length; i += 3) for (let k = 0; k < 10; k++) {
    const t = k / 10, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    out.push([0, 1].map((d) => w.reduce((s, v, n) => s + v * side[i + n][d], 0)));
  }
  out.push(side[side.length - 1]);
  return out;
}
export function clash(a, b, cell) {
  const ends = [a[0], a[a.length - 1]].filter((p) => [b[0], b[b.length - 1]].some((q) => p[0] === q[0] && p[1] === q[1]));
  const free = (p) => ends.every((c) => Math.hypot(p[0] - c[0], p[1] - c[1]) > cell * 0.16);
  const A = sample(a).filter(free), B = sample(b).filter(free), min = (cell * 0.075) ** 2;
  return A.some((p) => B.some((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < min));
}
// перерисовываем стороны, пока в каждой детали перемычки остаются достаточно толстыми
function untangle(cols, rows, cell, V, H, Vt, shape) {
  const redo = (kind, y, x, reach) => {
    if (kind === 'h') H[y][x] = place(V[y][x], V[y][x + 1], shape(reach), cell);
    else Vt[y][x] = place(V[y][x], V[y + 1][x], shape(reach), cell);
  };
  for (let pass = 0; pass < 60; pass++) {
    const reach = Math.max(0, 0.18 - pass * 0.005);   // не получается — ближе к центру
    let bad = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const sides = [['h', y, x], ['v', y, x + 1], ['h', y + 1, x], ['v', y, x]];
      const get = ([k, a, b]) => (k === 'h' ? H : Vt)[a][b];
      const inner = ([k, a, b]) => (k === 'h' ? a > 0 && a < rows : b > 0 && b < cols);
      for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) {
        if (!clash(get(sides[i]), get(sides[j]), cell)) continue;
        const pick = [sides[i], sides[j]].filter(inner);
        if (!pick.length) continue;
        redo(...pick[pass % pick.length], reach); bad++;
      }
    }
    if (!bad) return;
  }
}

export function buildPuzzle(cols, rows, cell, seed, complex, twins) {
  const r = rng(seed);
  // «двойники»: одна форма ушка на весь пазл и ровная сетка => много одинаковых деталей
  const one = twins ? tab(r, 1) : null;
  const shape = (reach = 0.18) => one ? (r() < 0.5 ? one : one.map(([t, n]) => [t, -n])) : edgeShape(r, complex, reach);
  const jit = twins ? 0 : complex ? 0.13 : 0.035;  // сдвиг узлов сетки => «странные» формы
  const V = [];
  for (let y = 0; y <= rows; y++) {
    V.push([]);
    for (let x = 0; x <= cols; x++) {
      const ix = x > 0 && x < cols ? (r() - 0.5) * jit * cell : 0;
      const iy = y > 0 && y < rows ? (r() - 0.5) * jit * cell : 0;
      V[y].push([x * cell + ix, y * cell + iy]);
    }
  }
  const H = [], Vt = [];
  for (let y = 0; y <= rows; y++) {
    H.push([]);
    for (let x = 0; x < cols; x++)
      H[y].push(place(V[y][x], V[y][x + 1], y === 0 || y === rows ? flat() : shape(), cell));
  }
  for (let y = 0; y < rows; y++) {
    Vt.push([]);
    for (let x = 0; x <= cols; x++)
      Vt[y].push(place(V[y][x], V[y + 1][x], x === 0 || x === cols ? flat() : shape(), cell));
  }
  if (!twins) untangle(cols, rows, cell, V, H, Vt, shape);
  const pieces = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const sides = [H[y][x], Vt[y][x + 1], [...H[y + 1][x]].reverse(), [...Vt[y][x]].reverse()];
    const path = new Path2D();
    path.moveTo(...sides[0][0]);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of sides) {
      for (let i = 1; i < s.length; i += 3) path.bezierCurveTo(...s[i], ...s[i + 1], ...s[i + 2]);
      for (const [px, py] of s) {
        x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
      }
    }
    path.closePath();
    const id = y * cols + x;
    const nb = [];
    if (x > 0) nb.push(id - 1);
    if (x < cols - 1) nb.push(id + 1);
    if (y > 0) nb.push(id - cols);
    if (y < rows - 1) nb.push(id + cols);
    pieces.push({
      id, col: x, row: y, path, nb, sides,
      edge: x === 0 || y === 0 || x === cols - 1 || y === rows - 1,
      box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
      cx: (x + 0.5) * cell, cy: (y + 0.5) * cell,
    });
  }
  return pieces;
}
