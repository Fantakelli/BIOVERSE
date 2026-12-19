import { t } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { SYSTEMS } from '../data/schema.js';
import { icon } from '../components/icons.js';
import { art } from '../components/art.js';
import { organismCard, favButton } from '../components/card.js';
import { emptyState } from '../components/ui.js';
import { isFav } from '../services/favorites.js';
import { rankLabel, countSharing, relatives } from '../services/taxonomy.js';

const para = (text) => (text ? `<p>${esc(text)}</p>` : '');
const list = (items) => (items && items.length ? `<ul class="bullets">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');

function section(title, body, open = false) {
  if (!body) return '';
  return `<details class="acc" ${open ? 'open' : ''}>
    <summary><span>${esc(title)}</span>${icon('chev', { size: 20 })}</summary>
    <div class="acc__body">${body}</div>
  </details>`;
}

/** Строки классификации; если ранг есть у других организмов каталога — ссылка «ещё N в каталоге». */
function classificationRows(o, all) {
  const sys = SYSTEMS[o.system];
  const cl = o.classification || {};
  return sys.ranks.filter((r) => cl[r]).map((r) => {
    const [latin, ru] = cl[r];
    const shared = countSharing(all, r, latin) - 1;
    const italic = r === 'genus' || r === 'species';
    const more = shared > 0
      ? `<a class="rank__more" href="#/catalog?rank=${esc(r)}&val=${encodeURIComponent(latin)}">${esc(t('org.moreInCatalog', { n: shared }))}</a>` : '';
    return `<div class="rank">
      <dt>${esc(rankLabel(o.system, r))}</dt>
      <dd>${ru ? `<span class="rank__ru">${esc(ru)}</span>` : ''}<span class="rank__latin ${italic ? 'is-italic' : ''}">${esc(latin)}</span>${more}</dd>
    </div>`;
  }).join('');
}

function relativesBlock(o, all) {
  const rel = relatives(o, all).slice(0, 6);
  if (!rel.length) return '';
  const rows = rel.map((r) => `<a class="rel" href="#/organism/${esc(r.organism.id)}">
      <span class="rel__name">${esc(r.organism.nameRu)}</span>
      <span class="rel__why">${esc(t('org.sharedRank', { rank: r.label.toLowerCase(), value: r.ru ? `${r.ru} (${r.latin})` : r.latin }))}</span>
    </a>`).join('');
  return `<div class="rel-list">${rows}</div><p class="muted small">${esc(t('org.relativesNote'))}</p>`;
}

function sourcesBlock(o) {
  const items = o.sources.map((s) => (s.url
    ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}${icon('external', { size: 14 })}</a></li>`
    : `<li>${esc(s.title)}</li>`)).join('');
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
  const peers = data.byCategory[o.category] || [];
  const idx = peers.findIndex((x) => x.id === o.id);
  const prev = peers.length > 1 ? peers[(idx - 1 + peers.length) % peers.length] : null;
  const next = peers.length > 1 ? peers[(idx + 1) % peers.length] : null;
  const related = peers.filter((x) => x.id !== o.id).slice(0, 6);
  const on = isFav(o.id);
  const layersCount = new Set(o.anatomy.structures.map((s) => s.layer)).size;

  const keyFacts = (o.keyFacts || []).map((f) => `<div class="kf"><span class="kf__label">${esc(f.label)}</span><span class="kf__value">${esc(f.value)}</span></div>`).join('');

  const html = `
    <div class="org-hero">
      ${art(o, { cls: 'art--hero' })}
      <button type="button" class="icon-btn icon-btn--glass org-hero__back" data-action="back" aria-label="${esc(t('common.back'))}">${icon('back')}</button>
      ${favButton(o.id, 'fav-btn--glass org-hero__fav')}
    </div>
    ${o.image ? '' : `<p class="art-note">${icon('info', { size: 14 })}${esc(t('org.noImage'))}</p>`}

    <header class="org-head">
      <a class="badge badge--link" href="#/catalog?cat=${esc(o.category)}">${esc(t('cat.' + o.category))}</a>
      <h1 class="org-head__name">${esc(o.nameRu)}</h1>
      <p class="sci sci--lg">${esc(o.nameSci)}</p>
      <p class="org-head__tagline">${esc(o.tagline)}</p>
    </header>

    ${keyFacts ? `<div class="kf-grid" aria-label="${esc(t('org.keyFacts'))}">${keyFacts}</div>` : ''}

    <div class="actions">
      <a class="btn btn--earth btn--block" href="#/lab/${esc(o.id)}">${icon('layers', { size: 20 })}${esc(t('org.studyAnatomy'))}</a>
      <p class="actions__hint">${esc(t(o.anatomy.model ? 'org.anatomyHint3d' : 'org.anatomyHint', { s: o.anatomy.structures.length, l: layersCount }))}</p>
      <button type="button" class="btn btn--ghost btn--block fav-toggle ${on ? 'is-fav' : ''}" data-action="fav" data-id="${esc(o.id)}" aria-pressed="${on}">
        ${icon('heart', { size: 20 })}<span data-fav-label>${esc(t(on ? 'fav.remove' : 'fav.add'))}</span>
      </button>
    </div>

    ${o.warning ? `<div class="callout callout--warn">${icon('warn', { size: 22 })}<div><strong>${esc(t('org.warnTitle'))}</strong><p>${esc(o.warning)}</p></div></div>` : ''}
    ${o.reconstructionNote ? `<div class="callout callout--recon">${icon('info', { size: 22 })}<div><strong>${esc(t('org.reconTitle'))}</strong><p>${esc(o.reconstructionNote)}</p></div></div>` : ''}

    <div class="acc-bar"><button type="button" class="link-btn" id="acc-toggle" data-expand="true">${esc(t('org.expandAll'))}</button></div>
    <div class="accordion" id="accordion">
      ${section(t('org.sec.about'), para(o.summary), true)}
      ${section(t(virus ? 'org.sec.classificationVirus' : 'org.sec.classification'),
        `<dl class="ranks">${classificationRows(o, data.all)}</dl>${o.classificationNote ? `<p class="muted small">${esc(o.classificationNote)}</p>` : ''}`, true)}
      ${section(t('org.sec.origin'), para(o.origin))}
      ${section(t('org.sec.evolution'), para(o.evolution))}
      ${section(t(virus ? 'org.sec.habitatVirus' : 'org.sec.habitat'), para(o.habitat))}
      ${section(t('org.sec.distribution'), para(o.distribution))}
      ${section(t('org.sec.diet'), para(o.diet))}
      ${section(t(virus ? 'org.sec.reproductionVirus' : 'org.sec.reproduction'), para(o.reproduction))}
      ${section(t('org.sec.lifespan'), para(o.lifespan))}
      ${section(t('org.sec.features'), list(o.features))}
      ${section(t('org.sec.facts'), list(o.facts))}
      ${section(t('org.sec.relatives'), relativesBlock(o, data.all))}
      ${section(t('org.sec.sources'), sourcesBlock(o))}
      ${section(t('org.sec.media'), mediaBlock(o))}
    </div>

    ${prev && next ? `<nav class="pager" aria-label="${esc(t('org.pager'))}">
      <a class="pager__btn" href="#/organism/${esc(prev.id)}">${icon('back', { size: 18 })}<span><small>${esc(t('org.prev'))}</small>${esc(prev.nameRu)}</span></a>
      <a class="pager__btn pager__btn--next" href="#/organism/${esc(next.id)}"><span><small>${esc(t('org.next'))}</small>${esc(next.nameRu)}</span>${icon('arrow', { size: 18 })}</a>
    </nav>` : ''}

    ${related.length ? `<section class="block">
      <div class="section-head"><h2>${esc(t('org.related'))}</h2></div>
      <div class="carousel">${related.map((x) => organismCard(x, { cls: 'org-card--carousel' })).join('')}</div>
    </section>` : ''}`;

  return {
    nav: 'catalog',
    title: o.nameRu,
    html,
    mount(root) {
      const btn = root.querySelector('#acc-toggle');
      const details = () => root.querySelectorAll('#accordion details');
      btn.addEventListener('click', () => {
        const expand = btn.dataset.expand === 'true';
        details().forEach((d) => { d.open = expand; });
        btn.dataset.expand = String(!expand);
        btn.textContent = t(expand ? 'org.collapseAll' : 'org.expandAll');
      });
    },
  };
}
