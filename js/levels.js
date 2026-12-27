// Сложность уровня задаёт его номер в теме. Настройки есть только у своих фото.
const PUZZLE = [[3, 24], [7, 35], [14, 48], [24, 70], [39, 96], [59, 130], [89, 180], [Infinity, 240]];
const CRAFT = [[3, 40, 10], [10, 40, 14], [25, 60, 18], [60, 60, 24], [Infinity, 90, 30]];

export function levelConfig(mode, n) {
  if (mode === 'puzzle') {
    const count = PUZZLE.find(([to]) => n <= to)[1];
    const twins = n >= 50 && n % 10 === 7;
    const complex = !twins && (n >= 60 || (n >= 20 && n % 4 === 0));
    const rotate = n >= 35 && n % 5 === 0;
    return { count, complex, twins, rotate };
  }
  const [, size, colors] = CRAFT.find(([to]) => n <= to);
  return { size, colors, outline: mode === 'stitch' && n >= 5 };
}

export function describe(mode, cfg) {
  if (mode === 'puzzle') {
    const extra = [];
    if (cfg.complex) extra.push('Хитрые формы: ушки неровные, бывают двойные');
    if (cfg.twins) extra.push('Двойники: много деталей одинаковой формы');
    if (cfg.rotate) extra.push('Поворот: нажми на деталь на поле, чтобы повернуть');
    return { main: `около ${cfg.count} деталей`, stars: cfg.count >= 90 ? 3 : cfg.count >= 40 ? 2 : 1, extra };
  }
  return {
    main: `${cfg.size} клеток по длинной стороне · ${cfg.colors} цветов`,
    stars: cfg.size >= 90 ? 3 : cfg.size >= 60 ? 2 : 1,
    extra: cfg.outline ? ['Есть контуры: прямые стежки по схеме'] : [],
  };
}
