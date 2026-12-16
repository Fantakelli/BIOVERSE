// Проверка JSON-данных энциклопедии. Запуск: npm run validate
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CATEGORY_IDS, validateOrganism, validateFacts } from '../src/data/schema.js';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const errors = [];
const ids = new Set();
let total = 0;

for (const cat of CATEGORY_IDS) {
  const file = join(dataDir, `${cat}.json`);
  let json;
  try {
    json = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push(`${cat}.json: не удалось прочитать или разобрать JSON (${e.message})`);
    continue;
  }
  if (json.category !== cat) errors.push(`${cat}.json: поле category должно быть «${cat}»`);
  if (!Array.isArray(json.organisms)) { errors.push(`${cat}.json: нет массива organisms`); continue; }
  for (const o of json.organisms) {
    total += 1;
    if (ids.has(o.id)) errors.push(`${o.id}: id повторяется в нескольких файлах`);
    ids.add(o.id);
    errors.push(...validateOrganism(o, cat));
  }
}

try {
  const facts = JSON.parse(readFileSync(join(dataDir, 'facts.json'), 'utf8'));
  errors.push(...validateFacts(facts.facts));
} catch (e) {
  errors.push(`facts.json: ${e.message}`);
}

if (errors.length) {
  console.error(`Найдено ошибок в данных: ${errors.length}`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`Данные корректны: организмов — ${total}, категорий — ${CATEGORY_IDS.length}.`);
