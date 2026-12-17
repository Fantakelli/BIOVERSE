import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { getFavoriteCount } from '../services/favorites.js';

const ITEMS = [
  { key: 'home', href: '#/', icon: 'home' },
  { key: 'catalog', href: '#/catalog', icon: 'grid' },
  { key: 'lab', href: '#/lab', icon: 'flask' },
  { key: 'learn', href: '#/learn', icon: 'book' },
  { key: 'favorites', href: '#/favorites', icon: 'heart' },
];

function badge(n) {
  return n > 0 ? `<span class="nav-badge">${n > 99 ? '99+' : n}</span>` : '';
}

export function bottomNav() {
  return `<nav class="bottom-nav" aria-label="Основная навигация">${ITEMS.map((i) =>
    `<a href="${i.href}" data-nav="${i.key}"><span class="nav-ic">${icon(i.icon, { size: 22 })}${i.key === 'favorites' ? `<span data-fav-badge>${badge(getFavoriteCount())}</span>` : ''}</span><span>${t('nav.' + i.key)}</span></a>`).join('')}</nav>`;
}

/** Обновляет счётчик избранного на вкладке. */
export function updateFavBadge(n = getFavoriteCount()) {
  const el = document.querySelector('[data-fav-badge]');
  if (el) el.innerHTML = badge(n);
}

/** Подсвечивает активную вкладку. */
export function setActiveNav(key) {
  document.querySelectorAll('.bottom-nav a').forEach((a) => {
    const on = a.dataset.nav === key;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
