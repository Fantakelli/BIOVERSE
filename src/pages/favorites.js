import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { organismCard } from '../components/card.js';
import { emptyState } from '../components/ui.js';
import { getFavorites } from '../services/favorites.js';

export function favoritesPage({ data }) {
  const items = getFavorites().map((id) => data.byId.get(id)).filter(Boolean);
  const body = items.length
    ? `<div class="grid">${items.map((o) => organismCard(o)).join('')}</div>`
    : emptyState({ iconName: 'heart', title: t('fav.emptyTitle'), text: t('fav.emptyText'), href: '#/catalog', cta: t('fav.emptyCta') });
  return {
    nav: 'favorites',
    title: t('fav.title'),
    html: `<header class="page-head"><h1>${esc(t('fav.title'))}</h1>${items.length ? `<p class="muted">${esc(tn('common.organisms', items.length))}</p>` : ''}</header>${body}`,
  };
}
