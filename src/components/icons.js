// Набор линейных SVG-иконок (24×24). Категории и интерфейс используют один стиль.
export const ICON_PATHS = {
  // категории
  paw: '<circle cx="6.5" cy="10" r="2"/><circle cx="10.5" cy="6" r="2"/><circle cx="15.5" cy="6" r="2"/><circle cx="19" cy="10.5" r="2"/><path d="M8 18c0-3 2.2-5.5 4.5-5.5S17 15 17 18c0 2-1.8 2.5-4.5 2.5S8 20 8 18z"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-15 0 10-5 15-15 15z"/><path d="M5 19l9-9"/>',
  mushroom: '<path d="M3.5 12a8.5 7 0 0 1 17 0z"/><path d="M9.5 12v5.5a2.5 2.5 0 0 0 5 0V12"/><circle cx="8" cy="9" r=".6"/><circle cx="14" cy="8" r=".6"/>',
  spiral: '<path d="M12 12.5a1.2 1.2 0 1 1 1.2-1.2 3 3 0 0 1-3-3 5 5 0 0 1 5 5 7 7 0 0 1-7-7 9 9 0 0 1 9 9"/>',
  bone: '<path d="M8 16l8-8"/><circle cx="6.2" cy="14.5" r="2"/><circle cx="9.5" cy="17.8" r="2"/><circle cx="14.5" cy="6.2" r="2"/><circle cx="17.8" cy="9.5" r="2"/>',
  cell: '<circle cx="12" cy="12" r="9"/><circle cx="9.5" cy="10" r="2.6"/><circle cx="15.2" cy="15" r="1.5"/><circle cx="15" cy="8.5" r=".8"/>',
  rod: '<rect x="3" y="8.5" width="14" height="7" rx="3.5"/><path d="M17 12c2 0 2.5-2 4-2"/><path d="M5.5 8V6M9 8V5.5M12.5 8V6M5.5 16v2M9 16v2.5M12.5 16v2"/>',
  virus: '<circle cx="12" cy="12" r="4.5"/><path d="M12 7.5V3.5M12 16.5v4M7.5 12h-4M16.5 12h4M8.8 8.8L6 6M15.2 15.2L18 18M15.2 8.8L18 6M8.8 15.2L6 18"/><circle cx="12" cy="3" r="1"/><circle cx="12" cy="21" r="1"/><circle cx="3" cy="12" r="1"/><circle cx="21" cy="12" r="1"/>',
  // интерфейс
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v6L4.6 18.4A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.6L14 9V3"/><path d="M7.5 15h9"/>',
  book: '<path d="M2.5 5.5H9a3 3 0 0 1 3 3V20a2 2 0 0 0-2-2H2.5z"/><path d="M21.5 5.5H15a3 3 0 0 0-3 3V20a2 2 0 0 1 2-2h7.5z"/>',
  heart: '<path d="M12 20.5s-7.5-4.8-9.5-9.8C1.2 7.4 3.3 4.5 6.6 4.5c2 0 3.6 1 5.4 3 1.8-2 3.4-3 5.4-3 3.3 0 5.4 2.9 4.1 6.2-2 5-9.5 9.8-9.5 9.8z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  arrow: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 16.5l9 5 9-5"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5"/><path d="M12 12v9"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6"/>',
  warn: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/>',
  sliders: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>',
  sortasc: '<path d="M4 6h6M4 12h11M4 18h16"/>',
  sortdesc: '<path d="M4 6h16M4 12h11M4 18h6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  tree: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M12 7v4M12 11H6v6M12 11h6v6"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/>',
  spin: '<path d="M20 12a8 8 0 0 1-14 5.3"/><path d="M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};

/** Возвращает строку <svg> с иконкой. */
export function icon(name, { size = 24, cls = '' } = {}) {
  const body = ICON_PATHS[name] || '';
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
