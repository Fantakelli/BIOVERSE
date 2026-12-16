import { readJSON, writeJSON } from './storage.js';

const KEY = 'bioverse.favorites.v1';
let ids = null;

function load() {
  if (ids === null) {
    const saved = readJSON(KEY, []);
    ids = Array.isArray(saved) ? saved.filter((x) => typeof x === 'string') : [];
  }
  return ids;
}

export function getFavorites() {
  return load().slice();
}

export function isFav(id) {
  return load().includes(id);
}

/** Переключает избранное. Возвращает true, если организм теперь в избранном. */
export function toggleFav(id) {
  const list = load();
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1);
  else list.push(id);
  writeJSON(KEY, list);
  return i < 0;
}
