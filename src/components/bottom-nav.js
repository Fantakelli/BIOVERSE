import { t } from '../i18n/index.js';
import { icon } from './icons.js';

const ITEMS = [
  { key: 'home', href: '#/', icon: 'home' },
  { key: 'catalog', href: '#/catalog', icon: 'grid' },
  { key: 'lab', href: '#/lab', icon: 'flask' },
  { key: 'learn', href: '#/learn', icon: 'book' },
  { key: 'favorites', href: '#/favorites', icon: 'heart' },
];

export function bottomNav() {
  return `<nav class="bottom-nav" aria-label="Основная навигация">${ITEMS.map((i) =>
    `<a href="${i.href}" data-nav="${i.key}">${icon(i.icon, { size: 22 })}<span>${t('nav.' + i.key)}</span></a>`).join('')}</nav>`;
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
