import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { icon } from './icons.js';
import { art } from './art.js';
import { isFav } from '../services/favorites.js';

/** Кнопка «сердечко». Обработчик — в main.js (data-action="fav"). */
export function favButton(id, cls = '') {
  const on = isFav(id);
  return `<button type="button" class="fav-btn ${cls} ${on ? 'is-fav' : ''}" data-action="fav" data-id="${esc(id)}" aria-pressed="${on}" aria-label="${esc(t(on ? 'fav.remove' : 'fav.add'))}">${icon('heart', { size: 20 })}</button>`;
}

/** Карточка организма со ссылкой на страницу и кнопкой избранного. */
export function organismCard(o, { cls = '' } = {}) {
  return `<article class="org-card ${cls}">
    <a class="org-card__link" href="#/organism/${esc(o.id)}">
      ${art(o)}
      <div class="org-card__body">
        <span class="badge">${esc(t('cat.' + o.category))}</span>
        <h3 class="org-card__name">${esc(o.nameRu)}</h3>
        <p class="sci">${esc(o.nameSci)}</p>
      </div>
    </a>
    ${favButton(o.id)}
  </article>`;
}
