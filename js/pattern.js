// Фото -> схема: сетка клеток, палитра (k-средних в Lab-подобном пространстве), контуры.
export const SYMBOLS = '123456789ABCDEFGHKLMNPRSTUVXYZ';

const feat = (r, g, b) => [0.3 * r + 0.59 * g + 0.11 * b, (r - g) * 0.7, (g - b) * 0.45];
const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function makePattern(img, long, colors, outline) {
  const aspect = img.width / img.height;
  const w = aspect >= 1 ? long : Math.max(10, Math.round(long * aspect));
  const h = aspect >= 1 ? Math.max(10, Math.round(long / aspect)) : long;
  // уменьшаем в два шага, чтобы цвета усреднялись, а не выхватывались
  const big = document.createElement('canvas'); big.width = w * 4; big.height = h * 4;
  const bc = big.getContext('2d', { willReadFrequently: true });
  bc.imageSmoothingQuality = 'high';
  bc.drawImage(img, 0, 0, big.width, big.height);
  const d = bc.getImageData(0, 0, big.width, big.height).data;
  const px = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const o = ((y * 4 + j) * w * 4 + x * 4 + i) * 4;
      r += d[o]; g += d[o + 1]; b += d[o + 2];
    }
    px.push([r / 16, g / 16, b / 16]);
  }
  const F = px.map((p) => feat(...p));
  // начальные центры: самые непохожие цвета
  const centers = [F[0]];
  const near = F.map((f) => dist(f, F[0]));
  while (centers.length < colors) {
    let best = 0;
    for (let i = 1; i < F.length; i++) if (near[i] > near[best]) best = i;
    if (near[best] < 20) break;
    centers.push(F[best]);
    F.forEach((f, i) => { near[i] = Math.min(near[i], dist(f, F[best])); });
  }
  const cells = new Array(F.length);
  let sums;
  for (let it = 0; it < 10; it++) {
    sums = centers.map(() => [0, 0, 0, 0, 0, 0, 0]);
    F.forEach((f, i) => {
      let k = 0;
      for (let c = 1; c < centers.length; c++) if (dist(f, centers[c]) < dist(f, centers[k])) k = c;
      cells[i] = k;
      const s = sums[k];
      for (let n = 0; n < 3; n++) { s[n] += f[n]; s[n + 3] += px[i][n]; }
      s[6]++;
    });
    sums.forEach((s, c) => { if (s[6]) centers[c] = [s[0] / s[6], s[1] / s[6], s[2] / s[6]]; });
  }
  // палитра по убыванию площади, пустые выбрасываем
  const order = sums.map((s, i) => [s[6], i]).filter((v) => v[0]).sort((a, b) => b[0] - a[0]).map((v) => v[1]);
  const map = new Map(order.map((old, i) => [old, i]));
  const palette = order.map((i) => sums[i].slice(3, 6).map((v) => Math.round(v / sums[i][6])));
  const idx = cells.map((c) => map.get(c));
  return { w, h, palette, cells: idx, segs: outline ? outlines(w, h, palette, idx) : [] };
}

// Прямые стежки по границам контрастных цветов. Отрезок: "h,x,y" или "v,x,y" (длина 1 клетка).
function outlines(w, h, palette, cells) {
  const F = palette.map((p) => feat(...p));
  const diff = (a, b) => Math.sqrt(dist(F[cells[a]], F[cells[b]]));
  const out = [];
  const scan = (dir, lines, len, at) => {
    for (let l = 1; l < lines; l++) {
      let run = [];
      for (let i = 0; i <= len; i++) {
        if (i < len && diff(...at(l, i)) > 55) run.push(dir === 'h' ? `h,${i},${l}` : `v,${l},${i}`);
        else { if (run.length >= 3) out.push(...run); run = []; }
      }
    }
  };
  scan('h', h, w, (y, x) => [(y - 1) * w + x, y * w + x]);
  scan('v', w, h, (x, y) => [y * w + x - 1, y * w + x]);
  return out;
}
