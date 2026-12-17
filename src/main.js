import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import { setLanguage, t } from './i18n/index.js';
import { loadData } from './data/repository.js';
import { bottomNav, updateFavBadge } from './components/bottom-nav.js';
import { toggleFavDetailed, addFav, subscribe } from './services/favorites.js';
import { toast } from './components/toast.js';
import { startRouter, rerender, parseHash } from './router.js';
import { esc } from './utils/dom.js';
import { logoMark } from './components/hero-art.js';

setLanguage('ru');

const app = document.getElementById('app');
app.innerHTML = `<main id="view" class="view" tabindex="-1"></main>${bottomNav()}`;
const view = document.getElementById('view');
view.innerHTML = `<div class="splash">${logoMark(64)}<p>${esc(t('app.name'))}</p></div>`;

/** Обновляет все кнопки избранного для организма после переключения. */
function syncFavButtons(id, on) {
  document.querySelectorAll(`[data-action="fav"][data-id="${CSS.escape(id)}"]`).forEach((el) => {
    el.classList.toggle('is-fav', on);
    el.setAttribute('aria-pressed', String(on));
    const label = t(on ? 'fav.remove' : 'fav.add');
    const labelEl = el.querySelector('[data-fav-label]');
    if (labelEl) labelEl.textContent = label;
    else el.setAttribute('aria-label', label);
  });
}

// Единый обработчик действий (делегирование событий).
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'fav') {
    e.preventDefault();
    const id = el.dataset.id;
    const { on, index } = toggleFavDetailed(id);
    syncFavButtons(id, on);
    if (on) {
      toast(t('fav.added'));
    } else {
      toast(t('fav.removed'), {
        action: t('fav.undo'),
        onAction: () => { addFav(id, index); syncFavButtons(id, true); if (parseHash().path === '/favorites') rerender(); },
      });
    }
    if (parseHash().path === '/favorites') rerender();
  } else if (action === 'back') {
    if (window.history.length > 1) window.history.back();
    else location.hash = '#/';
  } else if (action === 'reload') {
    location.reload();
  }
});

// Страницы просят перерисовать себя (например, избранное после сортировки).
document.addEventListener('bioverse:rerender', () => rerender());
subscribe((n) => updateFavBadge(n));

// Закрываем подсказки поиска при касании вне поля.
document.addEventListener('click', (e) => {
  const box = document.getElementById('home-suggest');
  if (box && !box.hidden && !e.target.closest('.searchbar') && !e.target.closest('#home-suggest')) box.hidden = true;
});

async function devValidate(data) {
  const { validateOrganism } = await import('./data/schema.js');
  for (const [cat, list] of Object.entries(data.byCategory)) {
    for (const o of list) {
      const errs = validateOrganism(o, cat);
      if (errs.length) console.warn('Проверка данных:', errs);
    }
  }
}

async function boot() {
  try {
    const data = await loadData();
    if (import.meta.env && import.meta.env.DEV) devValidate(data);
    await startRouter({ view, data });
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="empty"><h2>${esc(t('error.title'))}</h2><p>${esc(t('error.text'))}</p><button type="button" class="btn btn--dark" data-action="reload">${esc(t('common.retry'))}</button></div>`;
  }
}

boot();
