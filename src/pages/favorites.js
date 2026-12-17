import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { CATEGORIES } from '../data/categories.js';
import { icon } from '../components/icons.js';
import { organismCard } from '../components/card.js';
import { emptyState } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { getFavorites, clearFavorites, setFavorites } from '../services/favorites.js';
import { sortList } from '../services/search.js';
import { getPrefs, setPref } from '../services/prefs.js';

// Состояние страницы хранится вне функции: оно сохраняется при перерисовке после удаления из избранного.
const ui = { sort: 'recent', cat: 'all', confirm: false };
const SORTS = ['recent', 'name', 'category'];

export function favoritesPage({ data }) {
  const ids = getFavorites();
  const items = ids.map((id) => data.byId.get(id)).filter(Boolean);

  if (!items.length) {
    return {
      nav: 'favorites',
      title: t('fav.title'),
      html: `<header class="page-head"><h1>${esc(t('fav.title'))}</h1></header>`
        + emptyState({ iconName: 'heart', title: t('fav.emptyTitle'), text: t('fav.emptyText'), href: '#/catalog', cta: t('fav.emptyCta') }),
    };
  }

  const present = CATEGORIES.filter((c) => items.some((o) => o.category === c.id));
  if (ui.cat !== 'all' && !present.some((c) => c.id === ui.cat)) ui.cat = 'all';
  const view = getPrefs().view === 'row' ? 'row' : 'grid';

  let shown = ui.cat === 'all' ? items : items.filter((o) => o.category === ui.cat);
  if (ui.sort === 'recent') shown = shown.slice().reverse(); // новые первыми
  else shown = sortList(shown, ui.sort);

  const chips = present.length > 1
    ? `<div class="chips" id="fav-chips">${[{ id: 'all', label: t('common.all') }, ...present.map((c) => ({ id: c.id, label: t('cat.' + c.id) }))]
      .map((c) => `<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${ui.cat === c.id}">${esc(c.label)}</button>`).join('')}</div>` : '';

  const html = `
    <header class="page-head"><h1>${esc(t('fav.title'))}</h1><p class="muted">${esc(tn('common.organisms', items.length))}</p></header>
    ${chips}
    <div class="toolbar">
      <label class="select select--grow">
        <span class="sr-only">${esc(t('catalog.sortLabel'))}</span>
        <select id="fav-sort" aria-label="${esc(t('catalog.sortLabel'))}">
          ${SORTS.map((s) => `<option value="${s}" ${ui.sort === s ? 'selected' : ''}>${esc(t('fav.sort.' + s))}</option>`).join('')}
        </select>
      </label>
      <div class="seg" role="group" aria-label="${esc(t('catalog.view'))}">
        <button type="button" class="seg__btn" data-view="grid" aria-pressed="${view === 'grid'}" aria-label="${esc(t('catalog.viewGrid'))}">${icon('grid', { size: 18 })}</button>
        <button type="button" class="seg__btn" data-view="row" aria-pressed="${view === 'row'}" aria-label="${esc(t('catalog.viewList'))}">${icon('list', { size: 18 })}</button>
      </div>
    </div>
    ${view === 'row'
    ? `<div class="rows">${shown.map((o) => organismCard(o, { view: 'row' })).join('')}</div>`
    : `<div class="grid">${shown.map((o) => organismCard(o)).join('')}</div>`}

    <div class="fav-actions">
      <button type="button" class="btn btn--ghost btn--small" id="fav-copy">${icon('copy', { size: 18 })}${esc(t('fav.copy'))}</button>
      <button type="button" class="btn btn--ghost btn--small btn--danger" id="fav-clear">${icon('trash', { size: 18 })}${esc(t('fav.clear'))}</button>
    </div>
    <div class="confirm" id="fav-confirm" ${ui.confirm ? '' : 'hidden'}>
      <p>${esc(t('fav.confirm', { n: items.length }))}</p>
      <div class="confirm__row">
        <button type="button" class="btn btn--dark btn--small" id="fav-yes">${esc(t('fav.confirmYes'))}</button>
        <button type="button" class="btn btn--ghost btn--small" id="fav-no">${esc(t('fav.confirmNo'))}</button>
      </div>
    </div>`;

  const rerender = () => document.dispatchEvent(new CustomEvent('bioverse:rerender'));

  return {
    nav: 'favorites',
    title: t('fav.title'),
    html,
    mount(root) {
      const $ = (s) => root.querySelector(s);
      const chipsEl = $('#fav-chips');
      if (chipsEl) chipsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (b) { ui.cat = b.dataset.cat; rerender(); }
      });
      $('#fav-sort').addEventListener('change', (e) => { ui.sort = e.target.value; rerender(); });
      root.querySelector('.seg').addEventListener('click', (e) => {
        const b = e.target.closest('[data-view]');
        if (b) { setPref('view', b.dataset.view); rerender(); }
      });
      $('#fav-copy').addEventListener('click', async () => {
        const text = `${t('fav.listTitle')}\n` + items.map((o, i) => `${i + 1}. ${o.nameRu} (${o.nameSci})`).join('\n');
        let okCopy = false;
        try {
          await navigator.clipboard.writeText(text);
          okCopy = true;
        } catch {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.cssText = 'position:fixed;opacity:0';
          document.body.appendChild(ta);
          ta.select();
          try { okCopy = document.execCommand('copy'); } catch { okCopy = false; }
          ta.remove();
        }
        toast(t(okCopy ? 'fav.copied' : 'fav.copyFail'));
      });
      $('#fav-clear').addEventListener('click', () => { ui.confirm = true; $('#fav-confirm').hidden = false; $('#fav-confirm').scrollIntoView({ block: 'nearest' }); });
      $('#fav-no').addEventListener('click', () => { ui.confirm = false; $('#fav-confirm').hidden = true; });
      $('#fav-yes').addEventListener('click', () => {
        const old = clearFavorites();
        ui.confirm = false;
        rerender();
        toast(t('fav.cleared'), { action: t('fav.undo'), onAction: () => { setFavorites(old); rerender(); } });
      });
    },
  };
}
