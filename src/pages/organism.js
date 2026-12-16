import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { SYSTEMS } from '../data/schema.js';
import { icon } from '../components/icons.js';
import { art } from '../components/art.js';
import { organismCard, favButton } from '../components/card.js';
import { emptyState } from '../components/ui.js';
import { isFav } from '../services/favorites.js';

const para = (text) => (text ? `<p>${esc(text)}</p>` : '');
const list = (items) => (items && items.length ? `<ul class="bullets">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');

function section(title, body, open = false) {
  if (!body) return '';
  return `<details class="acc" ${open ? 'open' : ''}>
    <summary><span>${esc(title)}</span>${icon('chev', { size: 20 })}</summary>
    <div class="acc__body">${body}</div>
  </details>`;
}

function classificationRows(o) {
  const sys = SYSTEMS[o.system];
  const cl = o.classification || {};
  return sys.ranks.filter((r) => cl[r]).map((r) => {
    const [latin, ru] = cl[r];
    const labelKey = r === 'order' && (o.system === 'plant' || o.system === 'fungus') ? 'ranks.orderBotany' : 'ranks.' + r;
    const italic = r === 'genus' || r === 'species';
    return `<div class="rank">
      <dt>${esc(t(labelKey))}</dt>
      <dd>${ru ? `<span class="rank__ru">${esc(ru)}</span>` : ''}<span class="rank__latin ${italic ? 'is-italic' : ''}">${esc(latin)}</span></dd>
    </div>`;
  }).join('');
}

function sourcesBlock(o) {
  const items = o.sources.map((s) => s.url
    ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}${icon('external', { size: 14 })}</a></li>`
    : `<li>${esc(s.title)}</li>`).join('');
  return `<ul class="bullets">${items}</ul><p class="muted small">${esc(t('org.sourcesNote'))}</p>`;
}

function mediaBlock(o) {
  if (!o.image) return '';
  const im = o.image;
  return para(t('org.mediaLicense', { license: im.license })) + (im.author ? para(t('org.mediaBy', { author: im.author })) : '')
    + (im.sourceUrl ? `<p><a href="${esc(im.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(im.sourceUrl)}</a></p>` : '');
}

export function organismPage({ params, data }) {
  const o = data.byId.get(params[0]);
  if (!o) {
    return {
      nav: 'catalog',
      title: t('org.notFoundTitle'),
      html: emptyState({ title: t('org.notFoundTitle'), text: t('org.notFoundText'), href: '#/catalog', cta: t('catalog.title') }),
    };
  }
  const virus = o.system === 'virus';
  const related = (data.byCategory[o.category] || []).filter((x) => x.id !== o.id).slice(0, 6);
  const on = isFav(o.id);

  const html = `
    <div class="org-hero">
      ${art(o, { cls: 'art--hero' })}
      <button type="button" class="icon-btn icon-btn--glass org-hero__back" data-action="back" aria-label="${esc(t('common.back'))}">${icon('back')}</button>
      ${favButton(o.id, 'fav-btn--glass org-hero__fav')}
    </div>
    ${o.image ? '' : `<p class="art-note">${icon('info', { size: 14 })}${esc(t('org.noImage'))}</p>`}

    <header class="org-head">
      <span class="badge">${esc(t('cat.' + o.category))}</span>
      <h1 class="org-head__name">${esc(o.nameRu)}</h1>
      <p class="sci sci--lg">${esc(o.nameSci)}</p>
      <p class="org-head__tagline">${esc(o.tagline)}</p>
    </header>

    <div class="actions">
      <a class="btn btn--earth btn--block" href="#/lab/${esc(o.id)}">${icon('layers', { size: 20 })}${esc(t('org.studyAnatomy'))}</a>
      <button type="button" class="btn btn--ghost btn--block fav-toggle ${on ? 'is-fav' : ''}" data-action="fav" data-id="${esc(o.id)}" aria-pressed="${on}">
        ${icon('heart', { size: 20 })}<span data-fav-label>${esc(t(on ? 'fav.remove' : 'fav.add'))}</span>
      </button>
    </div>

    ${o.warning ? `<div class="callout callout--warn">${icon('warn', { size: 22 })}<div><strong>${esc(t('org.warnTitle'))}</strong><p>${esc(o.warning)}</p></div></div>` : ''}
    ${o.reconstructionNote ? `<div class="callout callout--recon">${icon('info', { size: 22 })}<div><strong>${esc(t('org.reconTitle'))}</strong><p>${esc(o.reconstructionNote)}</p></div></div>` : ''}

    <div class="accordion">
      ${section(t('org.sec.about'), para(o.summary), true)}
      ${section(t(virus ? 'org.sec.classificationVirus' : 'org.sec.classification'),
        `<dl class="ranks">${classificationRows(o)}</dl>${o.classificationNote ? `<p class="muted small">${esc(o.classificationNote)}</p>` : ''}`, true)}
      ${section(t('org.sec.origin'), para(o.origin))}
      ${section(t('org.sec.evolution'), para(o.evolution))}
      ${section(t(virus ? 'org.sec.habitatVirus' : 'org.sec.habitat'), para(o.habitat))}
      ${section(t('org.sec.distribution'), para(o.distribution))}
      ${section(t('org.sec.diet'), para(o.diet))}
      ${section(t(virus ? 'org.sec.reproductionVirus' : 'org.sec.reproduction'), para(o.reproduction))}
      ${section(t('org.sec.lifespan'), para(o.lifespan))}
      ${section(t('org.sec.features'), list(o.features))}
      ${section(t('org.sec.facts'), list(o.facts))}
      ${section(t('org.sec.sources'), sourcesBlock(o))}
      ${section(t('org.sec.media'), mediaBlock(o))}
    </div>

    ${related.length ? `<section class="block">
      <div class="section-head"><h2>${esc(t('org.related'))}</h2></div>
      <div class="carousel">${related.map((x) => organismCard(x, { cls: 'org-card--carousel' })).join('')}</div>
    </section>` : ''}`;

  return { nav: 'catalog', title: o.nameRu, html };
}
