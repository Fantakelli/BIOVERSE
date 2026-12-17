import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { CATEGORIES } from '../data/categories.js';
import { SYSTEMS } from '../data/schema.js';
import { icon } from '../components/icons.js';
import { organismCard } from '../components/card.js';
import { emptyState } from '../components/ui.js';
import { searchDetailed, sortList } from '../services/search.js';
import { familiesOf, rankLabel } from '../services/taxonomy.js';
import { isFav } from '../services/favorites.js';
import { getPrefs, setPref, addRecent, clearRecent } from '../services/prefs.js';

const SORTS = ['relevance', 'name', 'sci', 'family', 'category'];
const RANKS = [...new Set(Object.values(SYSTEMS).flatMap((s) => s.ranks))];

function buildHash(s) {
  const p = new URLSearchParams();
  if (s.cat !== 'all') p.set('cat', s.cat);
  if (s.q) p.set('q', s.q);
  if (s.rank && s.val) { p.set('rank', s.rank); p.set('val', s.val); }
  if (s.fam) p.set('fam', s.fam);
  if (s.fav) p.set('fav', '1');
  if (!s.sortAuto && s.sort !== 'name') p.set('sort', s.sort);
  if (s.dir !== 'asc') p.set('dir', s.dir);
  if (s.view !== 'grid') p.set('view', s.view);
  const str = p.toString();
  return '#/catalog' + (str ? '?' + str : '');
}

export function catalogPage({ query, data }) {
  const prefs = getPrefs();
  const explicitSort = SORTS.includes(query.sort);
  const state = {
    cat: CATEGORIES.some((c) => c.id === query.cat) ? query.cat : 'all',
    q: (query.q || '').trim(),
    rank: RANKS.includes(query.rank) && query.val ? query.rank : '',
    val: RANKS.includes(query.rank) ? (query.val || '') : '',
    fam: query.fam || '',
    fav: query.fav === '1',
    dir: query.dir === 'desc' ? 'desc' : 'asc',
    view: ['grid', 'row'].includes(query.view) ? query.view : (prefs.view === 'row' ? 'row' : 'grid'),
    sort: explicitSort ? query.sort : (SORTS.includes(prefs.sort) && prefs.sort !== 'relevance' ? prefs.sort : 'name'),
    sortAuto: !explicitSort,
  };
  if (state.sortAuto && state.q) state.sort = 'relevance';

  const chips = [{ id: 'all', label: t('common.all') }, ...CATEGORIES.map((c) => ({ id: c.id, label: t('cat.' + c.id) }))]
    .map((c) => `<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${state.cat === c.id}">${esc(c.label)}</button>`).join('');

  const html = `
    <header class="page-head">
      <h1>${esc(t('catalog.title'))}</h1>
      <p class="muted">${esc(tn('common.organisms', data.all.length))}</p>
    </header>

    <form class="searchbar" id="cat-form" role="search" autocomplete="off">
      ${icon('search', { size: 20 })}
      <input id="cat-q" type="search" enterkeyhint="search" value="${esc(state.q)}" placeholder="${esc(t('catalog.searchPlaceholder'))}" aria-label="${esc(t('catalog.searchLabel'))}">
      <button type="button" class="searchbar__clear" id="cat-clear" aria-label="${esc(t('catalog.clearSearch'))}" hidden>${icon('close', { size: 18 })}</button>
    </form>
    <div class="recent" id="cat-recent" hidden></div>

    <div class="chips" id="cat-chips">${chips}</div>

    <div class="toolbar">
      <button type="button" class="tool-btn" id="filters-toggle" aria-expanded="false" aria-controls="filters">
        ${icon('sliders', { size: 18 })}<span>${esc(t('catalog.filters'))}</span><span class="tool-btn__badge" id="filters-badge" hidden></span>
      </button>
      <label class="select select--grow">
        <span class="sr-only">${esc(t('catalog.sortLabel'))}</span>
        <select id="cat-sort" aria-label="${esc(t('catalog.sortLabel'))}">
          ${SORTS.map((s) => `<option value="${s}">${esc(t('catalog.sort.' + s))}</option>`).join('')}
        </select>
      </label>
      <button type="button" class="icon-btn icon-btn--tool" id="cat-dir" aria-label=""></button>
    </div>

    <div class="filters" id="filters" hidden>
      <label class="field">
        <span class="field__label">${esc(t('catalog.family'))}</span>
        <span class="select select--field"><select id="f-family" aria-label="${esc(t('catalog.family'))}"></select></span>
      </label>
      <label class="switch">
        <input type="checkbox" id="f-fav">
        <span class="switch__track" aria-hidden="true"></span>
        <span class="switch__text">${esc(t('catalog.onlyFav'))}</span>
      </label>
      <button type="button" class="btn btn--ghost btn--small" id="f-reset">${esc(t('catalog.reset'))}</button>
    </div>

    <div class="active-filters" id="cat-active"></div>

    <div class="result-bar">
      <span class="result-bar__count" id="cat-count" aria-live="polite"></span>
      <div class="seg" role="group" aria-label="${esc(t('catalog.view'))}">
        <button type="button" class="seg__btn" data-view="grid" aria-label="${esc(t('catalog.viewGrid'))}">${icon('grid', { size: 18 })}</button>
        <button type="button" class="seg__btn" data-view="row" aria-label="${esc(t('catalog.viewList'))}">${icon('list', { size: 18 })}</button>
      </div>
    </div>
    <p class="notice" id="cat-notice" hidden></p>
    <div id="cat-results"></div>`;

  return {
    nav: 'catalog',
    title: t('catalog.title'),
    html,
    mount(root) {
      const $ = (s) => root.querySelector(s);
      const input = $('#cat-q');
      const results = $('#cat-results');
      let recentTimer = null;
      let searchTimer = null;

      const baseList = () => (state.cat === 'all' ? data.all : (data.byCategory[state.cat] || []));
      const activeFilterCount = () => (state.fam ? 1 : 0) + (state.fav ? 1 : 0) + (state.rank ? 1 : 0);

      /** Приводит элементы управления в соответствие с состоянием. */
      function syncControls() {
        root.querySelectorAll('#cat-chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.cat === state.cat)));
        root.querySelectorAll('.seg__btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
        $('#cat-sort').value = state.sort;
        const dirBtn = $('#cat-dir');
        dirBtn.innerHTML = icon(state.dir === 'asc' ? 'sortasc' : 'sortdesc', { size: 20 });
        dirBtn.setAttribute('aria-label', t(state.dir === 'asc' ? 'catalog.dirAsc' : 'catalog.dirDesc'));
        $('#cat-clear').hidden = !state.q;
        $('#f-fav').checked = state.fav;
        const n = activeFilterCount();
        const badge = $('#filters-badge');
        badge.hidden = n === 0;
        badge.textContent = String(n);

        // семейства — только из текущей категории (с учётом выбранного таксона)
        let pool = baseList();
        if (state.rank) pool = pool.filter((o) => o.classification[state.rank] && o.classification[state.rank][0] === state.val);
        const fams = familiesOf(pool);
        if (state.fam && !fams.some((f) => f.latin === state.fam)) state.fam = '';
        $('#f-family').innerHTML = `<option value="">${esc(t('catalog.allFamilies'))}</option>`
          + fams.map((f) => `<option value="${esc(f.latin)}" ${f.latin === state.fam ? 'selected' : ''}>${esc(f.ru ? `${f.ru} (${f.latin})` : f.latin)} — ${f.count}</option>`).join('');

        // недавние запросы
        const recent = getPrefs().recent;
        const box = $('#cat-recent');
        if (!state.q && recent.length) {
          box.hidden = false;
          box.innerHTML = `<span class="recent__title">${esc(t('catalog.recent'))}</span>`
            + recent.map((r) => `<button type="button" class="chip chip--small" data-recent="${esc(r)}">${esc(r)}</button>`).join('')
            + `<button type="button" class="recent__clear" data-recent-clear>${esc(t('catalog.recentClear'))}</button>`;
        } else {
          box.hidden = true;
        }

        // активные фильтры
        const act = [];
        if (state.rank) {
          const sample = data.all.find((o) => o.classification[state.rank] && o.classification[state.rank][0] === state.val);
          const label = sample ? rankLabel(sample.system, state.rank) : t('ranks.' + state.rank);
          const ru = sample && sample.classification[state.rank][1];
          act.push({ key: 'taxon', text: `${label}: ${ru ? `${ru} (${state.val})` : state.val}` });
        }
        if (state.fam) {
          const f = fams.find((x) => x.latin === state.fam);
          act.push({ key: 'fam', text: `${t('catalog.family')}: ${f && f.ru ? f.ru : state.fam}` });
        }
        if (state.fav) act.push({ key: 'fav', text: t('catalog.onlyFav') });
        $('#cat-active').innerHTML = act.map((a) => `<button type="button" class="chip chip--active" data-remove="${a.key}">${esc(a.text)}${icon('close', { size: 14 })}</button>`).join('');
      }

      function draw() {
        syncControls();
        let list = baseList();
        const total = list.length;
        if (state.rank) list = list.filter((o) => o.classification[state.rank] && o.classification[state.rank][0] === state.val);
        if (state.fam) list = list.filter((o) => o.classification.family && o.classification.family[0] === state.fam);
        if (state.fav) list = list.filter((o) => isFav(o.id));
        const filteredTotal = list.length;
        const { results: found, fuzzy } = searchDetailed(list, state.q);
        list = state.sort === 'relevance' ? found : sortList(found, state.sort, 'asc');
        if (state.dir === 'desc') list = list.slice().reverse();

        $('#cat-count').textContent = (list.length !== total || activeFilterCount() || state.q)
          ? `${tn('common.organisms', list.length)} ${t('catalog.of')} ${total}` : tn('common.organisms', list.length);
        const notice = $('#cat-notice');
        notice.hidden = !fuzzy;
        notice.textContent = fuzzy ? t('catalog.fuzzy') : '';

        if (list.length) {
          results.innerHTML = state.view === 'row'
            ? `<div class="rows">${list.map((o) => organismCard(o, { view: 'row', query: state.q })).join('')}</div>`
            : `<div class="grid">${list.map((o) => organismCard(o, { query: state.q })).join('')}</div>`;
        } else {
          const nothingInCategory = !total;
          results.innerHTML = emptyState({
            title: t('catalog.emptyTitle'),
            text: nothingInCategory ? t('catalog.categoryEmpty')
              : (state.fav && !filteredTotal && !state.q ? t('catalog.noFavInSelection') : t('catalog.emptyText')),
          }) + `<div class="center"><button type="button" class="btn btn--dark" id="cat-reset">${esc(t('catalog.resetAll'))}</button></div>`;
        }
        history.replaceState(null, '', buildHash(state));
      }

      const resetAll = () => {
        Object.assign(state, { cat: 'all', q: '', rank: '', val: '', fam: '', fav: false });
        if (state.sortAuto) state.sort = getPrefs().sort === 'relevance' ? 'name' : getPrefs().sort;
        input.value = '';
        draw();
      };
      const setQuery = (q) => {
        state.q = q.trim();
        if (state.sortAuto) state.sort = state.q ? 'relevance' : (SORTS.includes(getPrefs().sort) && getPrefs().sort !== 'relevance' ? getPrefs().sort : 'name');
        draw();
      };

      input.addEventListener('input', () => {
        $('#cat-clear').hidden = !input.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => setQuery(input.value), 120);
        clearTimeout(recentTimer);
        recentTimer = setTimeout(() => { if (state.q.length >= 3 && results.querySelector('.org-card')) addRecent(state.q); }, 1800);
      });
      $('#cat-form').addEventListener('submit', (e) => {
        e.preventDefault();
        clearTimeout(searchTimer);
        setQuery(input.value);
        if (state.q) addRecent(state.q);
        input.blur();
      });
      $('#cat-clear').addEventListener('click', () => { input.value = ''; setQuery(''); input.focus(); });

      $('#cat-recent').addEventListener('click', (e) => {
        if (e.target.closest('[data-recent-clear]')) { clearRecent(); syncControls(); return; }
        const b = e.target.closest('[data-recent]');
        if (b) { input.value = b.dataset.recent; setQuery(b.dataset.recent); }
      });
      $('#cat-chips').addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        state.cat = b.dataset.cat;
        draw();
      });
      $('#filters-toggle').addEventListener('click', () => {
        const panel = $('#filters');
        panel.hidden = !panel.hidden;
        $('#filters-toggle').setAttribute('aria-expanded', String(!panel.hidden));
      });
      $('#f-family').addEventListener('change', (e) => { state.fam = e.target.value; draw(); });
      $('#f-fav').addEventListener('change', (e) => { state.fav = e.target.checked; draw(); });
      $('#f-reset').addEventListener('click', () => { Object.assign(state, { rank: '', val: '', fam: '', fav: false }); draw(); });
      $('#cat-sort').addEventListener('change', (e) => {
        state.sort = e.target.value;
        state.sortAuto = false;
        if (state.sort !== 'relevance') setPref('sort', state.sort);
        draw();
      });
      $('#cat-dir').addEventListener('click', () => { state.dir = state.dir === 'asc' ? 'desc' : 'asc'; draw(); });
      root.querySelector('.seg').addEventListener('click', (e) => {
        const b = e.target.closest('[data-view]');
        if (!b) return;
        state.view = b.dataset.view;
        setPref('view', state.view);
        draw();
      });
      $('#cat-active').addEventListener('click', (e) => {
        const b = e.target.closest('[data-remove]');
        if (!b) return;
        const k = b.dataset.remove;
        if (k === 'taxon') { state.rank = ''; state.val = ''; } else if (k === 'fam') state.fam = ''; else if (k === 'fav') state.fav = false;
        draw();
      });
      results.addEventListener('click', (e) => { if (e.target.closest('#cat-reset')) resetAll(); });

      if (activeFilterCount()) {
        $('#filters').hidden = false;
        $('#filters-toggle').setAttribute('aria-expanded', 'true');
      }
      draw();
    },
  };
}
