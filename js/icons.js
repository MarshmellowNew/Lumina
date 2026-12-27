// Все значки игры: свои анимированные SVG. Анимации описаны в style.css (классы a-*).
const S = (body, box = 24) => `<svg viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const piece = 'M4 8h4.2c.6 0 .9-.5.7-1.1C8.6 6.3 8.5 6 8.5 5.6 8.5 4.2 9.8 3 11.5 3s3 1.2 3 2.6c0 .4-.1.7-.4 1.3-.2.6.1 1.1.7 1.1H19v4.2c0 .6.5.9 1.1.7.6-.3.9-.4 1.3-.4';

export const ICONS = {
  home: S('<path class="a-hop" d="M3 11.5 12 4l9 7.5"/><path d="M6 10v10h12V10"/><path class="a-blink" d="M10 20v-5h4v5"/>'),
  back: S('<path class="a-left" d="M14 5l-7 7 7 7M8 12h11"/>'),
  gear: S('<g class="a-spin"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.6"/></g>'),
  fit: S('<g class="a-breathe"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></g><circle cx="12" cy="12" r="2" fill="currentColor"/>'),
  eye: S('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle class="a-look" cx="12" cy="12" r="3" fill="currentColor"/>'),
  clock: S('<circle cx="12" cy="12" r="9"/><path d="M12 12V8"/><path class="a-tick" d="M12 12h4"/>'),
  moves: S('<path class="a-right" d="M4 8h12l-3.500-3.500M20 16H8l3.5 3.5"/>'),
  plus: S('<g class="a-breathe"><path d="M12 5v14M5 12h14"/></g>'),
  play: S('<path class="a-right" d="M8 5l11 7-11 7Z" fill="currentColor"/>'),
  check: S('<path class="a-draw" pathLength="1" d="M4 12.500 9.500 18 20 6.500"/>'),
  dir: S('<g class="a-slide"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></g>'),
  cross: S('<path class="a-draw" pathLength="1" d="M5 5l14 14"/><path class="a-draw late" pathLength="1" d="M19 5 5 19"/>'),
  line: S('<path class="a-draw" pathLength="1" d="M5 19 19 5"/><circle cx="5" cy="19" r="2.500" fill="currentColor"/><circle class="a-blink" cx="19" cy="5" r="2.500" fill="currentColor"/>'),
  hand: S('<g class="a-wave"><path d="M8 12V6a1.500 1.500 0 0 1 3 0v4V4.500a1.500 1.500 0 0 1 3 0V10V6a1.500 1.500 0 0 1 3 0v6-3a1.500 1.500 0 0 1 3 0v5c0 4-2.700 7-6.500 7-3 0-4.500-1.500-6-4l-2.200-3.800c-.8-1.400 1-2.600 2.200-1.300Z"/></g>'),
  scoop: S('<g class="a-hop"><path d="M12 3v10M8 9l4 4 4-4"/></g><path d="M4 15c0 8 16 8 16 0Z" fill="currentColor"/>'),
  wax: S('<path d="M4 14l8-4 8 4-8 4Z" fill="#ff8fc7"/><path d="M4 14v3l8 4 8-4v-3"/><path class="a-twinkle" d="M12 2v5M9.500 4.500h5"/>'),
  puzzle: `<svg viewBox="0 0 64 64" aria-hidden="true"><g class="a-join-a"><path fill="#7ce0ff" stroke="#fff" stroke-width="2" d="M6 12h20v9c6-5 13-1 13 5s-7 10-13 5v13H6Z"/></g><g class="a-join-b"><path fill="#ffb347" stroke="#fff" stroke-width="2" d="M36 20h22v32H36V39c6 5 13 1 13-5s-7-10-13-5Z" transform="translate(-4 0)"/></g></svg>`,
  gem: `<svg viewBox="0 0 64 64" aria-hidden="true"><g class="a-float"><path fill="#b27bff" d="M18 10h28l12 16-26 30L6 26Z"/><path fill="#d9bcff" d="M18 10l6 16H6Z M32 10l8 16H24Z"/><path fill="#8a4fe0" d="M24 26h16L32 56Z"/><path fill="#6c35bd" d="M40 26h18L32 56Z"/><path fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" d="M18 10h28l12 16-26 30L6 26Z M6 26h52"/></g><path class="a-twinkle" stroke="#fff" stroke-width="2.500" stroke-linecap="round" d="M52 4v10M47 9h10"/><path class="a-twinkle late" stroke="#fff" stroke-width="2.500" stroke-linecap="round" d="M10 45v8M6 49h8"/></svg>`,
  stitch: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="30" cy="34" r="25" fill="#f3e7cd" stroke="#c98a4b" stroke-width="5"/><g stroke-width="6" stroke-linecap="round" fill="none"><path class="a-draw" pathLength="1" stroke="#e8455f" d="M17 24l11 11M28 24 17 35"/><path class="a-draw late" pathLength="1" stroke="#2f9e7a" d="M32 36l11 11M43 36 32 47"/></g><g class="a-needle"><path stroke="#8b96a8" stroke-width="3.500" stroke-linecap="round" d="M39 27 58 6"/><circle cx="56" cy="8.500" r="1.200" fill="#fff"/></g></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.500 7 .8-5.200 4.800 1.400 7L12 17.500 5.800 21.100l1.400-7L2 9.300l7-.8Z" fill="currentColor" stroke="#fff" stroke-width="1.200" stroke-linejoin="round"/></svg>`,
  lock: S('<g class="a-shackle"><path d="M7.5 11V8a4.500 4.500 0 0 1 9 0v3"/></g><rect x="4.500" y="11" width="15" height="10" rx="3" fill="currentColor"/>'),
  trash: S('<g class="a-shackle"><path d="M4 7h16M9 7V4h6v3"/></g><path d="M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>'),
  folder: S('<path d="M3 7V5h6l2 2h10v12H3Z"/><path class="a-hop" d="M7 12h10"/>'),
  up: S('<path class="a-hop" d="M6 15l6-6 6 6"/>'),
  down: S('<path class="a-hop" d="M6 9l6 6 6-6"/>'),
  trophy: `<svg viewBox="0 0 64 64" aria-hidden="true"><g class="a-float"><path fill="#ffc93c" stroke="#fff" stroke-width="2" d="M18 8h28v14c0 10-6 17-14 17s-14-7-14-17Z"/><path fill="none" stroke="#ffc93c" stroke-width="4" d="M18 13H9c0 10 5 14 11 14M46 13h9c0 10-5 14-11 14"/><path fill="#e59a1f" d="M28 39h8v9h-8z"/><rect x="18" y="47" width="28" height="9" rx="3" fill="#c97a12" stroke="#fff" stroke-width="2"/></g><path class="a-twinkle" stroke="#fff" stroke-width="2.500" stroke-linecap="round" d="M55 36v10M50 41h10"/><path class="a-twinkle late" stroke="#fff" stroke-width="2.500" stroke-linecap="round" d="M8 34v8M4 38h8"/></svg>`,
};

export function mountIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]')) el.innerHTML = ICONS[el.dataset.icon];
}
