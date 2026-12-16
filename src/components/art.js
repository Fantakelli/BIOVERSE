// Иллюстрация-заглушка для организма: генерируется из id и цветов категории.
// Это не фотография и не анатомическая схема — честная замена до появления лицензионных изображений.
import { CATEGORY_BY_ID } from '../data/categories.js';
import { ICON_PATHS } from './icons.js';
import { esc } from '../utils/dom.js';

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function art(o, { cls = '' } = {}) {
  if (o.image && o.image.src) {
    return `<div class="art ${cls}"><img src="${esc(o.image.src)}" alt="${esc(o.image.alt)}" loading="lazy" decoding="async"></div>`;
  }
  const cat = CATEGORY_BY_ID[o.category];
  const [c1, c2, c3] = cat.colors;
  const rand = rng(hash(o.id));
  const angle = Math.floor(rand() * 90) + 120;
  let shapes = '';
  for (let i = 0; i < 4; i += 1) {
    const cx = (rand() * 400).toFixed(0);
    const cy = (rand() * 300).toFixed(0);
    const r = (40 + rand() * 90).toFixed(0);
    const fill = i % 2 ? c3 : c2;
    const op = (0.16 + rand() * 0.24).toFixed(2);
    shapes += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${op}"/>`;
  }
  const glyph = `<g transform="translate(236 70) scale(6.2)" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity=".28">${ICON_PATHS[cat.icon] || ''}</g>`;
  return `<div class="art ${cls}" style="background:linear-gradient(${angle}deg,${c1},${c2})" role="img" aria-label="${esc(o.nameRu)}"><svg class="art__svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${shapes}${glyph}</svg></div>`;
}
