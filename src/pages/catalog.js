import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { CATEGORIES } from '../data/categories.js';
import { icon } from '../components/icons.js';
import { organismCard } from '../components/card.js';
import { emptyState } from '../components/ui.js';
import { search, sortList } from '../services/search.js';

const SORTS = ['name', 'sci', 'category'];

function buildHash(state) {
  const p = new URLSearchParams();
  if (state.cat !== 'all') p.set('cat', state.cat);
  if (state.q) p.set('q', state.q);
  if (state.sort !== 'name') p.set('sort', state.sort);
  const s = p.toString();
  return '#/catalog' + (s ? '?' + s : '');
}

export function catalogPage({ query, data }) {
  const state = {
    cat: CATEGORIES.some((c) => c.id === query.cat) ? query.cat : 'all',
    q: (query.q || '').trim(),
    sort: SORTS.includes(query.sort) ? query.sort : 'name',
  };

  const chips = [{ id: 'all', label: t('common.all') }, ...CATEGORIES.map((c) => ({ id: c.id, label: t('cat.' + c.id) }))]
    .map((c) => `<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${state.cat === c.id}">${esc(c.label)}</button>`)
    .join('');

  const html = `
    <header class="page-head">
      <h1>${esc(t('catalog.title'))}</h1>
      <p class="muted">${esc(tn('common.organisms', data.all.length))}</p>
    </header>
    <form class="searchbar" id="cat-form" role="search" autocomplete="off">
      ${icon('search', { size: 20 })}
      <input id="cat-q" type="search" enterkeyhint="search" value="${esc(state.q)}" placeholder="${esc(t('catalog.searchPlaceholder'))}" aria-label="${esc(t('catalog.searchLabel'))}">
    </form>
    <div class="chips" id="cat-chips">${chips}</div>
    <div class="toolbar">
      <span class="toolbar__count" id="cat-count" aria-live="polite"></span>
      <label class="select">
        <span class="sr-only">${esc(t('catalog.sortLabel'))}</span>
        <select id="cat-sort" aria-label="${esc(t('catalog.sortLabel'))}">
          ${SORTS.map((s) => `<option value="${s}" ${state.sort === s ? 'selected' : ''}>${esc(t('catalog.sort.' + s))}</option>`).join('')}
        </select>
      </label>
    </div>
    <div id="cat-results"></div>`;

  return {
    nav: 'catalog',
    title: t('catalog.title'),
    html,
    mount(root) {
      const results = root.querySelector('#cat-results');
      const count = root.querySelector('#cat-count');
      const input = root.querySelector('#cat-q');

      const draw = () => {
        let list = state.cat === 'all' ? data.all : (data.byCategory[state.cat] || []);
        list = sortList(search(list, state.q), state.sort);
        count.textContent = tn('common.organisms', list.length);
        results.innerHTML = list.length
          ? `<div class="grid">${list.map((o) => organismCard(o)).join('')}</div>`
          : emptyState({
            title: t('catalog.emptyTitle'),
            text: state.cat !== 'all' && !state.q && !(data.byCategory[state.cat] || []).length
              ? t('catalog.categoryEmpty') : t('catalog.emptyText'),
          }) + `<div class="center"><button type="button" class="btn btn--dark" id="cat-reset">${esc(t('catalog.reset'))}</button></div>`;
        history.replaceState(null, '', buildHash(state));
      };

      let timer = null;
      input.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => { state.q = input.value.trim(); draw(); }, 120);
      });
      root.querySelector('#cat-form').addEventListener('submit', (e) => {
        e.preventDefault();
        state.q = input.value.trim();
        draw();
        input.blur();
      });
      root.querySelector('#cat-chips').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        state.cat = btn.dataset.cat;
        root.querySelectorAll('#cat-chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
        draw();
      });
      root.querySelector('#cat-sort').addEventListener('change', (e) => {
        state.sort = e.target.value;
        draw();
      });
      results.addEventListener('click', (e) => {
        if (!e.target.closest('#cat-reset')) return;
        state.cat = 'all';
        state.q = '';
        input.value = '';
        root.querySelectorAll('#cat-chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.cat === 'all')));
        draw();
      });
      draw();
    },
  };
}
