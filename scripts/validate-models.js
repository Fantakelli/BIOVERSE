// Проверка 3D-моделей: файл существует, это корректный GLB, имена частей из данных есть в модели,
// слои и структуры совпадают, размер указан честно. Запуск: npm run validate
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CATEGORY_IDS } from '../src/data/schema.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warns = [];
let checked = 0;

function readGlb(file) {
  const buf = readFileSync(file);
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error('это не GLB (нет сигнатуры glTF)');
  if (buf.readUInt32LE(4) !== 2) throw new Error('поддерживается только glTF 2.0');
  if (buf.readUInt32LE(8) !== buf.length) throw new Error('длина в заголовке не совпадает с размером файла (файл обрезан?)');
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error('первый блок должен быть JSON');
  return { json: JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8')), size: buf.length };
}

for (const cat of CATEGORY_IDS) {
  const data = JSON.parse(readFileSync(join(root, 'src', 'data', `${cat}.json`), 'utf8'));
  for (const o of data.organisms) {
    const an = o.anatomy;
    if (!an || !an.model) continue;
    checked += 1;
    const err = (m) => errors.push(`${o.id}: ${m}`);
    const file = join(root, 'public', an.model);
    if (!existsSync(file)) { err(`файл модели не найден: public/${an.model}`); continue; }
    let glb;
    try { glb = readGlb(file); } catch (e) { err(`${an.model}: ${e.message}`); continue; }
    const { json, size } = glb;
    if (size !== an.modelInfo.sizeBytes) err(`modelInfo.sizeBytes=${an.modelInfo.sizeBytes}, а файл весит ${size} байт: обновите значение`);
    if (size > 6 * 1024 * 1024) warns.push(`${o.id}: модель ${(size / 1048576).toFixed(1)} МБ — тяжело для мобильного интернета (желательно до 3 МБ)`);

    const nodes = json.nodes || [];
    const byName = new Map(nodes.filter((n) => n.name).map((n) => [n.name, n]));
    const structures = new Map(an.structures.map((s) => [s.id, s]));
    const modelParts = new Set();

    for (const s of an.structures) {
      for (const p of s.parts || []) {
        modelParts.add(p);
        const node = byName.get(p);
        if (!node) { err(`структура «${s.id}»: в модели нет узла «${p}»`); continue; }
        const ex = node.extras || {};
        if (ex.structure !== s.id) err(`узел «${p}»: extras.structure=«${ex.structure}», ожидалось «${s.id}»`);
        if (ex.layer !== s.layer) err(`узел «${p}»: extras.layer=«${ex.layer}», ожидалось «${s.layer}»`);
      }
    }
    for (const n of nodes) {
      if (n.mesh === undefined) continue;
      if (!n.name) { err('в модели есть узел с мешем без имени'); continue; }
      if (!modelParts.has(n.name)) err(`узел «${n.name}» есть в модели, но не указан ни в одной структуре (parts)`);
    }
    for (const [layer, st] of Object.entries(an.layerStatus || {})) {
      if (st !== 'ready') continue;
      const has = nodes.some((n) => n.mesh !== undefined && n.extras && n.extras.layer === layer);
      if (!has) err(`слой «${layer}» помечен ready, но в модели нет мешей этого слоя`);
    }
    // лицензия в самой модели
    const copyright = json.asset && json.asset.copyright;
    if (!copyright) warns.push(`${o.id}: в asset.copyright модели не указан автор/лицензия`);
    if ((json.images || []).length) warns.push(`${o.id}: в модели есть текстуры (${json.images.length}) — проверьте размер`);
    // треугольники
    let tris = 0;
    for (const m of json.meshes || []) for (const p of m.primitives) tris += (json.accessors[p.indices].count / 3) | 0;
    if (tris > 150000) warns.push(`${o.id}: ${tris} треугольников — тяжело для слабых телефонов (желательно до 100 тыс.)`);
    console.log(`  ${o.id}: ${an.model}, ${(size / 1024).toFixed(0)} КБ, узлов с мешами: ${nodes.filter((n) => n.mesh !== undefined).length}, треугольников: ${tris}`);
  }
}

for (const w of warns) console.warn('Предупреждение: ' + w);
if (errors.length) {
  console.error(`Найдено ошибок в 3D-моделях: ${errors.length}`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(`3D-модели корректны: проверено ${checked}.`);
