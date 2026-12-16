import { t } from '../i18n/index.js';

const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').trim();
const hayCache = new WeakMap();

/** Строка для поиска: русское и научное название, категория, семейство, род. */
function haystack(o) {
  let h = hayCache.get(o);
  if (!h) {
    const cl = o.classification || {};
    h = norm([
      o.nameRu, o.nameSci, o.nameEn, t('cat.' + o.category),
      ...(cl.family || []), ...(cl.genus || []),
    ].filter(Boolean).join(' '));
    hayCache.set(o, h);
  }
  return h;
}

/** Ищет организмы: все слова запроса должны встретиться; точные начала названий — выше в выдаче. */
export function search(list, query) {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return list.slice();
  const scored = [];
  for (const o of list) {
    const hay = haystack(o);
    if (!tokens.every((tk) => hay.includes(tk))) continue;
    const name = norm(o.nameRu);
    const sci = norm(o.nameSci);
    let score = 0;
    for (const tk of tokens) {
      if (name.startsWith(tk)) score += 3;
      else if (name.includes(' ' + tk) || sci.startsWith(tk)) score += 2;
      else score += 1;
    }
    scored.push([score, o]);
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].nameRu.localeCompare(b[1].nameRu, 'ru'));
  return scored.map((x) => x[1]);
}

/** Сортировка: name — по русскому названию, sci — по научному, category — по категории, затем по названию. */
export function sortList(list, mode) {
  const byName = (a, b) => a.nameRu.localeCompare(b.nameRu, 'ru');
  const copy = list.slice();
  if (mode === 'sci') copy.sort((a, b) => a.nameSci.localeCompare(b.nameSci, 'en'));
  else if (mode === 'category') {
    copy.sort((a, b) => t('cat.' + a.category).localeCompare(t('cat.' + b.category), 'ru') || byName(a, b));
  } else copy.sort(byName);
  return copy;
}
