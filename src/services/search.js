import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { rankLabel } from './taxonomy.js';

export const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').trim();
const hayCache = new WeakMap();

/** Все значения классификации (латинские и русские) — по любому рангу. */
function classValues(o) {
  return Object.values(o.classification || {}).flat().filter(Boolean);
}

/** Строка для поиска: названия, категория, все таксоны классификации. */
function haystack(o) {
  let h = hayCache.get(o);
  if (!h) {
    h = norm([o.nameRu, o.nameSci, o.nameEn, t('cat.' + o.category), ...classValues(o)].filter(Boolean).join(' '));
    hayCache.set(o, h);
  }
  return h;
}

/** Расстояние Левенштейна (для исправления опечаток). */
export function distance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function fuzzyWord(token, hay) {
  if (token.length < 4) return false;
  const maxD = token.length >= 8 ? 2 : 1;
  for (const w of hay.split(/[^a-zа-я0-9]+/)) {
    if (w.length < 3) continue;
    if (distance(token, w) <= maxD) return true;
    if (w.length > token.length && distance(token, w.slice(0, token.length)) <= maxD) return true;
  }
  return false;
}

export function tokensOf(query) {
  return norm(query).split(/\s+/).filter(Boolean);
}

function scoreOf(o, tokens) {
  const name = norm(o.nameRu);
  const sci = norm(o.nameSci);
  let score = 0;
  for (const tk of tokens) {
    if (name.startsWith(tk)) score += 4;
    else if (name.includes(' ' + tk) || sci.startsWith(tk)) score += 3;
    else if (name.includes(tk) || sci.includes(tk)) score += 2;
    else score += 1;
  }
  return score;
}

/**
 * Поиск: сначала точный (все слова запроса входят в строку поиска), при пустом результате —
 * с исправлением опечаток. Возвращает { results, fuzzy }.
 */
export function searchDetailed(list, query) {
  const tokens = tokensOf(query);
  if (!tokens.length) return { results: list.slice(), fuzzy: false };
  const rank = (arr) => arr.sort((a, b) => b[0] - a[0] || a[1].nameRu.localeCompare(b[1].nameRu, 'ru')).map((x) => x[1]);

  const exact = [];
  for (const o of list) {
    const hay = haystack(o);
    if (tokens.every((tk) => hay.includes(tk))) exact.push([scoreOf(o, tokens), o]);
  }
  if (exact.length) return { results: rank(exact), fuzzy: false };

  const loose = [];
  for (const o of list) {
    const hay = haystack(o);
    if (tokens.every((tk) => hay.includes(tk) || fuzzyWord(tk, hay))) loose.push([scoreOf(o, tokens), o]);
  }
  return { results: rank(loose), fuzzy: loose.length > 0 };
}

export function search(list, query) {
  return searchDetailed(list, query).results;
}

/**
 * Если слово запроса совпало не с названием, а с категорией или таксоном — объясняет, где именно,
 * например «Семейство: Псовые». Для карточек в результатах поиска.
 */
export function explainMatch(o, query) {
  const tokens = tokensOf(query);
  if (!tokens.length) return null;
  const names = norm(o.nameRu + ' ' + o.nameSci);
  if (tokens.every((tk) => names.includes(tk))) return null;
  const cl = o.classification || {};
  for (const [rank, [latin, ru]] of Object.entries(cl)) {
    const h = norm((ru || '') + ' ' + latin);
    if (tokens.some((tk) => !names.includes(tk) && h.includes(tk))) {
      return `${rankLabel(o.system, rank)}: ${ru ? ru + ' (' + latin + ')' : latin}`;
    }
  }
  if (tokens.some((tk) => !names.includes(tk) && norm(t('cat.' + o.category)).includes(tk))) {
    return `${t('catalog.categoryLabel')}: ${t('cat.' + o.category)}`;
  }
  return null;
}

/** Подсвечивает слова запроса тегом <mark>; возвращает безопасный HTML. */
export function highlight(text, query) {
  const tokens = tokensOf(query).filter((x) => x.length > 0);
  const src = String(text ?? '');
  if (!tokens.length) return esc(src);
  const low = norm(src); // длина не меняется: ё→е и lowerCase сохраняют число символов
  const marks = new Array(src.length).fill(false);
  for (const tk of tokens) {
    let from = 0;
    for (;;) {
      const i = low.indexOf(tk, from);
      if (i < 0) break;
      for (let k = i; k < i + tk.length && k < marks.length; k += 1) marks[k] = true;
      from = i + tk.length;
    }
  }
  let out = '';
  let open = false;
  for (let i = 0; i < src.length; i += 1) {
    if (marks[i] && !open) { out += '<mark>'; open = true; }
    if (!marks[i] && open) { out += '</mark>'; open = false; }
    out += esc(src[i]);
  }
  return open ? out + '</mark>' : out;
}

/** Сортировка. mode: name | sci | category | family; dir: asc | desc. */
export function sortList(list, mode, dir = 'asc') {
  const byName = (a, b) => a.nameRu.localeCompare(b.nameRu, 'ru');
  const famKey = (o) => (o.classification && o.classification.family ? (o.classification.family[1] || o.classification.family[0]) : '');
  const copy = list.slice();
  if (mode === 'sci') copy.sort((a, b) => a.nameSci.localeCompare(b.nameSci, 'en'));
  else if (mode === 'category') copy.sort((a, b) => t('cat.' + a.category).localeCompare(t('cat.' + b.category), 'ru') || byName(a, b));
  else if (mode === 'family') {
    copy.sort((a, b) => {
      const fa = famKey(a); const fb = famKey(b);
      if (!fa && fb) return 1; // организмы без семейства — в конце
      if (fa && !fb) return -1;
      return fa.localeCompare(fb, 'ru') || byName(a, b);
    });
  } else copy.sort(byName);
  return dir === 'desc' ? copy.reverse() : copy;
}
