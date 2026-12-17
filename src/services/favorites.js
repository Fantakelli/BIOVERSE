import { readJSON, writeJSON } from './storage.js';

// Формат хранения не менялся с Этапа 1 (массив id в порядке добавления), поэтому сохранённое избранное не потеряется.
const KEY = 'bioverse.favorites.v1';
let ids = null;
const listeners = new Set();

function load() {
  if (ids === null) {
    const saved = readJSON(KEY, []);
    ids = Array.isArray(saved) ? saved.filter((x) => typeof x === 'string') : [];
  }
  return ids;
}

function commit() {
  writeJSON(KEY, ids);
  listeners.forEach((fn) => fn(ids.length));
}

/** Подписка на изменения (например, счётчик на вкладке). Возвращает функцию отписки. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** id в порядке добавления (старые первыми). */
export function getFavorites() {
  return load().slice();
}

export function getFavoriteCount() {
  return load().length;
}

export function isFav(id) {
  return load().includes(id);
}

/** Добавляет в избранное; index позволяет вернуть организм на прежнее место (отмена удаления). */
export function addFav(id, index) {
  const list = load();
  if (list.includes(id)) return;
  if (Number.isInteger(index) && index >= 0 && index <= list.length) list.splice(index, 0, id);
  else list.push(id);
  commit();
}

/** Убирает из избранного; возвращает прежнюю позицию или -1. */
export function removeFav(id) {
  const list = load();
  const i = list.indexOf(id);
  if (i >= 0) {
    list.splice(i, 1);
    commit();
  }
  return i;
}

/** Переключает избранное. Возвращает { on, index } (index — позиция до удаления). */
export function toggleFavDetailed(id) {
  if (isFav(id)) {
    const index = removeFav(id);
    return { on: false, index };
  }
  addFav(id);
  return { on: true, index: -1 };
}

export function toggleFav(id) {
  return toggleFavDetailed(id).on;
}

/** Полностью заменяет список (для отмены очистки). */
export function setFavorites(list) {
  ids = list.filter((x) => typeof x === 'string');
  commit();
}

export function clearFavorites() {
  const old = load().slice();
  ids = [];
  commit();
  return old;
}
