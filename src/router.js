import { t } from './i18n/index.js';
import { esc } from './utils/dom.js';
import { setActiveNav } from './components/bottom-nav.js';
import { emptyState } from './components/ui.js';
import { homePage } from './pages/home.js';
import { catalogPage } from './pages/catalog.js';
import { organismPage } from './pages/organism.js';
import { labPage, labOrganismPage } from './pages/lab.js';
import { learnPage } from './pages/learn.js';
import { favoritesPage } from './pages/favorites.js';

// Маршруты на основе hash (#/organism/wolf): так системная кнопка «назад» работает предсказуемо.
const ROUTES = [
  [/^\/$/, homePage],
  [/^\/catalog$/, catalogPage],
  [/^\/organism\/([\w-]+)$/, organismPage],
  [/^\/lab$/, labPage],
  [/^\/lab\/([\w-]+)$/, labOrganismPage],
  [/^\/learn$/, learnPage],
  [/^\/favorites$/, favoritesPage],
];

let view = null;
let data = null;
let token = 0;
let cleanup = null; // освобождение ресурсов страницы (например, WebGL-контекста 3D-просмотра)

export function parseHash(hash = location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function matchRoute(path) {
  for (const [re, handler] of ROUTES) {
    const m = path.match(re);
    if (m) return { handler, params: m.slice(1) };
  }
  return null;
}

async function render({ keepScroll = false } = {}) {
  const { path, query } = parseHash();
  const my = ++token;
  const scrollY = window.scrollY;
  const match = matchRoute(path);
  let page;
  if (!match) {
    page = {
      nav: 'home',
      title: t('error.notFoundTitle'),
      html: emptyState({ title: t('error.notFoundTitle'), text: t('error.notFoundText'), href: '#/', cta: t('error.home') }),
    };
  } else {
    try {
      page = await match.handler({ params: match.params, query, data });
    } catch (err) {
      console.error(err);
      page = {
        nav: 'home',
        title: t('error.page'),
        html: emptyState({ title: t('error.page'), text: esc(String(err && err.message || err)), href: '#/', cta: t('error.home') }),
      };
    }
  }
  if (my !== token) return;
  if (cleanup) {
    try { cleanup(); } catch (err) { console.error(err); }
    cleanup = null;
  }
  view.innerHTML = page.html;
  view.classList.remove('view-enter');
  void view.offsetWidth; // перезапуск анимации появления
  view.classList.add('view-enter');
  document.title = page.title && page.title !== 'BIOVERSE' ? `${page.title} — BIOVERSE` : 'BIOVERSE';
  setActiveNav(page.nav);
  if (page.mount) {
    const c = page.mount(view);
    cleanup = typeof c === 'function' ? c : null;
  }
  window.scrollTo(0, keepScroll ? scrollY : 0);
}

/** Перерисовывает текущую страницу, сохраняя положение прокрутки. */
export function rerender() {
  return render({ keepScroll: true });
}

export function startRouter({ view: viewEl, data: appData }) {
  view = viewEl;
  data = appData;
  window.addEventListener('hashchange', () => render());
  return render();
}
