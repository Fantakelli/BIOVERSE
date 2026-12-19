// Единый формат данных BIOVERSE и проверка корректности.
// Этот файл не зависит от браузера: его же использует scripts/validate-data.js.

export const CATEGORY_IDS = [
  'animals', 'plants', 'fungi', 'ancient', 'extinct', 'micro', 'bacteria', 'viruses',
];

// Системы классификации: у вирусов, бактерий, протистов и многоклеточных набор рангов разный.
// layers — слои Anatomy Lab (этап 3) для каждой системы.
export const SYSTEMS = {
  animal: {
    ranks: ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'],
    layers: ['external', 'skeleton', 'muscles', 'organs', 'circulatory', 'nervous'],
  },
  plant: {
    ranks: ['kingdom', 'division', 'class', 'order', 'family', 'genus', 'species'],
    layers: ['roots', 'stem', 'leaves', 'flower', 'vascular', 'cells'],
  },
  fungus: {
    ranks: ['kingdom', 'division', 'class', 'order', 'family', 'genus', 'species'],
    layers: ['mycelium', 'hyphae', 'fruitbody', 'spores', 'cells'],
  },
  protist: {
    ranks: ['domain', 'clade', 'phylum', 'class', 'order', 'family', 'genus', 'species'],
    layers: ['surface', 'nucleus', 'cytoplasm', 'organelles', 'locomotion'],
  },
  bacterium: {
    ranks: ['domain', 'phylum', 'class', 'order', 'family', 'genus', 'species'],
    layers: ['wall', 'membrane', 'cytoplasm', 'nucleoid', 'ribosomes', 'appendages'],
  },
  virus: {
    ranks: ['realm', 'kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'],
    layers: ['capsid', 'genome', 'extras'],
  },
};

// Какие системы допустимы в какой категории.
export const CATEGORY_SYSTEMS = {
  animals: ['animal'],
  plants: ['plant'],
  fungi: ['fungus'],
  ancient: ['animal', 'plant', 'protist', 'bacterium'],
  extinct: ['animal', 'plant'],
  micro: ['protist'],
  bacteria: ['bacterium'],
  viruses: ['virus'],
};

// Для древних и вымерших форм у каждой структуры указывается степень достоверности.
export const RECONSTRUCTED_CATEGORIES = ['ancient', 'extinct'];
export const CERTAINTY = ['confirmed', 'inferred', 'hypothetical'];

// Статус слоя Anatomy Lab: ready — есть настоящая 3D-геометрия этого слоя, planned — слой в разработке.
export const LAYER_STATUSES = ['ready', 'planned'];
export const MODEL_KINDS = ['schematic', 'scan', 'reconstruction'];

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;

/**
 * Проверяет один организм. Возвращает массив строк с ошибками (пустой — всё в порядке).
 * @param {object} o организм
 * @param {string} [fileCategory] категория файла, в котором лежит запись
 */
export function validateOrganism(o, fileCategory) {
  const errors = [];
  if (!o || typeof o !== 'object') return ['запись не является объектом'];
  const err = (m) => errors.push(`${o.id || '?'}: ${m}`);

  for (const k of ['id', 'category', 'system', 'nameRu', 'nameSci', 'tagline', 'summary',
    'origin', 'evolution', 'habitat', 'distribution', 'reproduction']) {
    if (!isStr(o[k])) err(`поле «${k}» отсутствует или пустое`);
  }
  if (isStr(o.id) && !/^[a-z0-9-]+$/.test(o.id)) err('id: допустимы только a-z, 0-9 и дефис');
  if (!CATEGORY_IDS.includes(o.category)) err(`неизвестная категория «${o.category}»`);
  if (fileCategory && o.category !== fileCategory) {
    err(`категория «${o.category}» не совпадает с файлом «${fileCategory}»`);
  }

  const sys = SYSTEMS[o.system];
  if (!sys) {
    err(`неизвестная система классификации «${o.system}»`);
  } else {
    const allowed = CATEGORY_SYSTEMS[o.category];
    if (allowed && !allowed.includes(o.system)) {
      err(`система «${o.system}» не подходит для категории «${o.category}»`);
    }
    const cl = o.classification;
    if (!cl || typeof cl !== 'object' || Object.keys(cl).length < 2) {
      err('classification: нужно минимум два ранга');
    } else {
      for (const [rank, val] of Object.entries(cl)) {
        if (!sys.ranks.includes(rank)) err(`classification: ранг «${rank}» недопустим для системы «${o.system}»`);
        if (!Array.isArray(val) || val.length !== 2 || !isStr(val[0]) || !(val[1] === null || isStr(val[1]))) {
          err(`classification.${rank}: ожидается [латинское название, русское название или null]`);
        }
      }
    }
  }

  if (o.system !== 'virus' && !isStr(o.diet)) err('поле «diet» обязательно (кроме вирусов)');
  if (!Array.isArray(o.features) || o.features.length < 2 || !o.features.every(isStr)) {
    err('features: нужен массив из 2+ строк');
  }
  if (o.keyFacts !== undefined) {
    const kf = o.keyFacts;
    if (!Array.isArray(kf) || kf.length < 1 || kf.length > 4 || !kf.every((x) => x && isStr(x.label) && isStr(x.value))) {
      err('keyFacts: массив из 1–4 объектов {label, value}');
    }
  }
  if (!Array.isArray(o.facts) || o.facts.length < 1 || !o.facts.every(isStr)) {
    err('facts: нужен массив из 1+ строк');
  }

  if (!Array.isArray(o.sources) || o.sources.length < 1) {
    err('sources: нужен хотя бы один источник');
  } else {
    for (const s of o.sources) {
      if (!s || !isStr(s.title)) err('sources: у источника нет title');
      else if (s.url !== undefined && !/^https:\/\//.test(s.url)) err(`sources: url «${s.url}» должен начинаться с https://`);
    }
  }

  if (o.image !== null && o.image !== undefined) {
    const im = o.image;
    if (!isStr(im.src) || !isStr(im.alt) || !isStr(im.license)) {
      err('image: нужны src, alt и license (лицензия обязательна)');
    }
  }

  const an = o.anatomy;
  if (!an || typeof an !== 'object') {
    err('anatomy: отсутствует');
  } else {
    if (an.model !== null && !(isStr(an.model) && /^models\/[\w./-]+\.glb$/i.test(an.model))) {
      err('anatomy.model: null или путь вида models/имя.glb');
    }
    if (an.model) {
      const mi = an.modelInfo;
      if (!mi || typeof mi !== 'object') err('anatomy.modelInfo обязателен, если задана 3D-модель (автор, источник, лицензия)');
      else {
        for (const k of ['title', 'author', 'source', 'license']) if (!isStr(mi[k])) err(`anatomy.modelInfo.${k} отсутствует`);
        if (!MODEL_KINDS.includes(mi.kind)) err(`anatomy.modelInfo.kind: ${MODEL_KINDS.join('/')}`);
        if (!Number.isInteger(mi.version) || mi.version < 1) err('anatomy.modelInfo.version: целое число от 1');
        if (!Number.isInteger(mi.sizeBytes) || mi.sizeBytes < 1) err('anatomy.modelInfo.sizeBytes: размер файла в байтах');
        if (mi.licenseUrl !== undefined && !/^https:\/\//.test(mi.licenseUrl)) err('anatomy.modelInfo.licenseUrl должен начинаться с https://');
      }
    } else if (an.modelInfo !== undefined) {
      err('anatomy.modelInfo указан без anatomy.model');
    }
    if (an.layerStatus !== undefined) {
      if (!an.layerStatus || typeof an.layerStatus !== 'object') err('anatomy.layerStatus: объект {слой: ready|planned}');
      else {
        for (const [layer, st] of Object.entries(an.layerStatus)) {
          if (sys && !sys.layers.includes(layer)) err(`anatomy.layerStatus: слой «${layer}» недопустим для системы «${o.system}»`);
          if (!LAYER_STATUSES.includes(st)) err(`anatomy.layerStatus.${layer}: ${LAYER_STATUSES.join('/')}`);
          if (st === 'ready' && !an.model) err(`anatomy.layerStatus.${layer}: слой «ready» невозможен без 3D-модели`);
        }
      }
    }
    if (!Array.isArray(an.structures) || an.structures.length < 3) {
      err('anatomy.structures: нужно минимум 3 структуры');
    } else {
      const seen = new Set();
      const mustHaveCertainty = RECONSTRUCTED_CATEGORIES.includes(o.category);
      for (const s of an.structures) {
        if (!s || !isStr(s.id) || !isStr(s.nameRu) || !isStr(s.function) || !isStr(s.layer)) {
          err('anatomy.structures: у структуры должны быть id, nameRu, layer, function');
          continue;
        }
        if (seen.has(s.id)) err(`anatomy: повторяется id структуры «${s.id}»`);
        seen.add(s.id);
        if (sys && !sys.layers.includes(s.layer)) err(`anatomy: слой «${s.layer}» недопустим для системы «${o.system}»`);
        if (s.parts !== undefined) {
          if (!an.model) err(`anatomy: у структуры «${s.id}» указаны parts, но у организма нет 3D-модели`);
          if (!Array.isArray(s.parts) || !s.parts.length || !s.parts.every(isStr)) err(`anatomy: parts структуры «${s.id}» — непустой массив имён узлов`);
        }
        if (mustHaveCertainty && !CERTAINTY.includes(s.certainty)) {
          err(`anatomy: у структуры «${s.id}» нужна степень достоверности (${CERTAINTY.join('/')})`);
        }
      }
    }
  }
  if (an && an.layerStatus && Array.isArray(an.structures)) {
    for (const [layer, st] of Object.entries(an.layerStatus)) {
      if (st === 'ready' && !an.structures.some((x) => x && x.layer === layer && Array.isArray(x.parts) && x.parts.length)) {
        err(`anatomy.layerStatus.${layer}: слой «ready», но ни у одной его структуры нет parts`);
      }
    }
  }
  if (RECONSTRUCTED_CATEGORIES.includes(o.category) && !isStr(o.reconstructionNote)) {
    err('для древних и вымерших форм обязательно поле «reconstructionNote»');
  }
  return errors;
}

export function validateFacts(list) {
  const errors = [];
  if (!Array.isArray(list) || !list.length) return ['facts.json: пустой список'];
  const ids = new Set();
  for (const f of list) {
    if (!f || !isStr(f.id) || !isStr(f.text) || !isStr(f.topic)) errors.push(`факт ${f && f.id}: нужны id, topic, text`);
    else if (ids.has(f.id)) errors.push(`факт ${f.id}: повторяющийся id`);
    else ids.add(f.id);
  }
  return errors;
}
