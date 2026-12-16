import { CATEGORIES } from './categories.js';
import factsFile from './facts.json';

let cache = null;

/** Загружает все категории (каждая — отдельный JSON-чанк) и кэширует результат. */
export function loadData() {
  if (!cache) {
    cache = (async () => {
      const files = await Promise.all(CATEGORIES.map((c) => c.load()));
      const all = [];
      const byCategory = {};
      const byId = new Map();
      files.forEach((mod, i) => {
        const catId = CATEGORIES[i].id;
        const list = (mod.default && mod.default.organisms) || [];
        byCategory[catId] = list;
        for (const o of list) {
          if (byId.has(o.id)) continue;
          byId.set(o.id, o);
          all.push(o);
        }
      });
      return { all, byCategory, byId, facts: factsFile.facts || [] };
    })();
    cache.catch(() => { cache = null; });
  }
  return cache;
}
