import { readJSON, writeJSON } from './storage.js';

const KEY = 'bioverse.prefs.v1';
const DEFAULTS = { view: 'grid', sort: 'name', dir: 'asc', recent: [] };

export function getPrefs() {
  const saved = readJSON(KEY, {});
  return { ...DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
}

export function setPref(name, value) {
  const p = getPrefs();
  p[name] = value;
  writeJSON(KEY, p);
}

/** Недавние поисковые запросы (не более 6, новые первыми). */
export function addRecent(q) {
  const text = q.trim();
  if (text.length < 2) return;
  const list = getPrefs().recent.filter((x) => x.toLowerCase() !== text.toLowerCase());
  list.unshift(text);
  setPref('recent', list.slice(0, 6));
}

export function clearRecent() {
  setPref('recent', []);
}
