import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { icon } from '../components/icons.js';

/** Этап 1: интересные факты. Викторины и сравнение — этап 4 (показаны честно как «скоро»). */
export function learnPage({ data }) {
  const facts = data.facts.map((f) => `<article class="fact-item">
    <span class="fact-item__topic">${esc(t('cat.' + f.topic))}</span>
    <p>${esc(f.text)}</p>
  </article>`).join('');

  return {
    nav: 'learn',
    title: t('learn.title'),
    html: `
      <header class="page-head"><h1>${esc(t('learn.title'))}</h1></header>
      <div class="section-head"><h2>${esc(t('learn.soonTitle'))}</h2></div>
      <div class="soon-list">
        <div class="soon"><span class="soon__icon">${icon('book', { size: 24 })}</span><div><h3>${esc(t('learn.quizTitle'))}</h3><p>${esc(t('learn.quizText'))}</p></div><span class="badge badge--soft">${esc(t('learn.soon'))}</span></div>
        <div class="soon"><span class="soon__icon">${icon('grid', { size: 24 })}</span><div><h3>${esc(t('learn.compareTitle'))}</h3><p>${esc(t('learn.compareText'))}</p></div><span class="badge badge--soft">${esc(t('learn.soon'))}</span></div>
      </div>
      <div class="section-head"><h2>${esc(t('learn.factsTitle'))}</h2></div>
      <div class="fact-list">${facts}</div>`,
  };
}
