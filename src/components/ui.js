import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { icon } from './icons.js';

export function topBar({ title = '', back = true, right = '' } = {}) {
  return `<header class="topbar">
    ${back ? `<button type="button" class="icon-btn" data-action="back" aria-label="${esc(t('common.back'))}">${icon('back')}</button>` : '<span class="topbar__spacer"></span>'}
    <h1 class="topbar__title">${esc(title)}</h1>
    ${right || '<span class="topbar__spacer"></span>'}
  </header>`;
}

export function sectionHead(title, href, linkText) {
  return `<div class="section-head"><h2>${esc(title)}</h2>${href ? `<a class="section-head__link" href="${esc(href)}">${esc(linkText)}</a>` : ''}</div>`;
}

export function emptyState({ iconName = 'search', title, text, href, cta }) {
  return `<div class="empty">
    <span class="empty__icon">${icon(iconName, { size: 30 })}</span>
    <h2>${esc(title)}</h2>
    <p>${esc(text)}</p>
    ${href ? `<a class="btn btn--dark" href="${esc(href)}">${esc(cta)}</a>` : ''}
  </div>`;
}
