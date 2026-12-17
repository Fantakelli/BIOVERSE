import { t } from '../i18n/index.js';
import { SYSTEMS } from '../data/schema.js';

const PRIMARY = ['family', 'genus', 'class', 'phylum', 'division', 'kingdom', 'domain', 'realm'];

/** Название ранга с учётом группы: у растений и грибов «порядок», у животных «отряд». */
export function rankLabel(system, rank) {
  return t(rank === 'order' && (system === 'plant' || system === 'fungus') ? 'ranks.orderBotany' : 'ranks.' + rank);
}

/** Самый «узнаваемый» ранг организма для карточки: семейство, иначе род, класс и т.д. */
export function primaryTaxon(o) {
  const cl = o.classification || {};
  for (const r of PRIMARY) {
    if (cl[r]) return { rank: r, label: rankLabel(o.system, r), latin: cl[r][0], ru: cl[r][1], text: cl[r][1] || cl[r][0] };
  }
  return null;
}

/** Все семейства среди организмов: [{ latin, ru, count }], отсортированы по названию. */
export function familiesOf(list) {
  const map = new Map();
  for (const o of list) {
    const f = o.classification && o.classification.family;
    if (!f) continue;
    const cur = map.get(f[0]) || { latin: f[0], ru: f[1], count: 0 };
    cur.count += 1;
    map.set(f[0], cur);
  }
  return [...map.values()].sort((a, b) => (a.ru || a.latin).localeCompare(b.ru || b.latin, 'ru'));
}

/** Сколько организмов каталога имеют такое же значение ранга (включая сам организм). */
export function countSharing(all, rank, latin) {
  return all.filter((x) => x.classification && x.classification[rank] && x.classification[rank][0] === latin).length;
}

/**
 * Родственники в каталоге: для каждого другого организма — самый низкий общий ранг.
 * Возвращает [{ organism, rank, label, latin, ru }], ближайшие родственники первыми.
 */
export function relatives(o, all) {
  const ranks = SYSTEMS[o.system].ranks.slice().reverse();
  const out = [];
  for (const x of all) {
    if (x.id === o.id) continue;
    for (const r of ranks) {
      const a = o.classification[r];
      const b = x.classification && x.classification[r];
      if (a && b && a[0] === b[0]) {
        out.push({ organism: x, rank: r, label: rankLabel(o.system, r), latin: a[0], ru: a[1], depth: ranks.length - ranks.indexOf(r) });
        break;
      }
    }
  }
  return out.sort((p, q) => q.depth - p.depth || p.organism.nameRu.localeCompare(q.organism.nameRu, 'ru'));
}
