import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { icon } from './icons.js';
import { art } from './art.js';
import { isFav } from '../services/favorites.js';
import { primaryTaxon } from '../services/taxonomy.js';
import { highlight, explainMatch } from '../services/search.js';

/** Кнопка «сердечко». Обработчик — в main.js (data-action="fav"). */
export function favButton(id, cls = '') {
  const on = isFav(id);
  return `<button type="button" class="fav-btn ${cls} ${on ? 'is-fav' : ''}" data-action="fav" data-id="${esc(id)}" aria-pressed="${on}" aria-label="${esc(t(on ? 'fav.remove' : 'fav.add'))}">${icon('heart', { size: 20 })}</button>`;
}

/**
 * Карточка организма.
 * view: 'grid' (плитка) или 'row' (строка со сведениями); query — подсвечивает найденное и объясняет совпадение.
 */
export function organismCard(o, { cls = '', view = 'grid', query = '' } = {}) {
  const tax = primaryTaxon(o);
  const hint = query ? explainMatch(o, query) : null;
  const name = query ? highlight(o.nameRu, query) : esc(o.nameRu);
  const sci = query ? highlight(o.nameSci, query) : esc(o.nameSci);
  const taxLine = tax ? `<p class="org-card__tax"><span>${esc(tax.label)}</span> ${esc(tax.text)}</p>` : '';
  const hintLine = hint ? `<p class="org-card__hint">${icon('search', { size: 13 })}${esc(hint)}</p>` : '';

  if (view === 'row') {
    const facts = (o.keyFacts || []).slice(0, 2).map((f) => `<li><span>${esc(f.label)}</span> ${esc(f.value)}</li>`).join('');
    return `<article class="org-card org-card--row ${cls}">
      <a class="org-card__link" href="#/organism/${esc(o.id)}">
        ${art(o, { cls: 'art--thumb-lg' })}
        <div class="org-card__body">
          <span class="badge">${esc(t('cat.' + o.category))}</span>
          <h3 class="org-card__name">${name}</h3>
          <p class="sci">${sci}</p>
          ${taxLine}${hintLine}
          ${facts ? `<ul class="org-card__facts">${facts}</ul>` : ''}
        </div>
      </a>
      ${favButton(o.id)}
    </article>`;
  }

  return `<article class="org-card ${cls}">
    <a class="org-card__link" href="#/organism/${esc(o.id)}">
      ${art(o)}
      <div class="org-card__body">
        <span class="badge">${esc(t('cat.' + o.category))}</span>
        <h3 class="org-card__name">${name}</h3>
        <p class="sci">${sci}</p>
        ${taxLine}${hintLine}
      </div>
    </a>
    ${favButton(o.id)}
  </article>`;
}
