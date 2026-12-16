// Лёгкая система локализации. Чтобы добавить язык, создайте en.json и добавьте его в dictionaries.
import ru from './ru.json';

const dictionaries = { ru };
let current = 'ru';

export function setLanguage(code) {
  if (dictionaries[code]) {
    current = code;
    if (typeof document !== 'undefined') document.documentElement.lang = code;
  }
}

function lookup(key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dictionaries[current]);
}

/** Перевод по ключу вида "home.title"; {name} в строке заменяется значениями из params. */
export function t(key, params) {
  const s = lookup(key);
  if (typeof s !== 'string') {
    if (import.meta.env && import.meta.env.DEV) console.warn('i18n: нет ключа', key);
    return key;
  }
  return params ? s.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? '')) : s;
}

/** Склонение русских существительных: forms = [один, два-четыре, пять и больше]. */
export function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

/** «5 организмов» — число вместе со склонённым словом из словаря. */
export function tn(key, n) {
  const forms = lookup(key);
  return Array.isArray(forms) ? `${n} ${plural(n, forms)}` : String(n);
}

/** Только слово во множественной форме без числа. */
export function tw(key, n) {
  const forms = lookup(key);
  return Array.isArray(forms) ? plural(n, forms) : key;
}
