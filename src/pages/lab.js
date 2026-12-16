import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { SYSTEMS } from '../data/schema.js';
import { icon } from '../components/icons.js';
import { art } from '../components/art.js';
import { topBar, emptyState } from '../components/ui.js';

/** Список организмов в лаборатории. 3D-режимы появятся на этапе 3. */
export function labPage({ data }) {
  const rows = data.all.map((o) => {
    const layers = new Set(o.anatomy.structures.map((s) => s.layer));
    return `<a class="lab-row" href="#/lab/${esc(o.id)}">
      ${art(o, { cls: 'art--thumb' })}
      <span class="lab-row__text">
        <span class="lab-row__name">${esc(o.nameRu)}</span>
        <span class="lab-row__meta">${esc(tn('common.structures', o.anatomy.structures.length))}, ${esc(tn('common.layers', layers.size))}</span>
      </span>
      ${icon('arrow', { size: 18 })}
    </a>`;
  }).join('');

  return {
    nav: 'lab',
    title: t('lab.title'),
    html: `
      <header class="page-head"><h1>${esc(t('lab.title'))}</h1><p class="muted">${esc(t('lab.intro'))}</p></header>
      <div class="callout callout--info">${icon('info', { size: 22 })}<div><p>${esc(t('lab.status'))}</p></div></div>
      <div class="section-head"><h2>${esc(t('lab.pick'))}</h2></div>
      <div class="lab-list">${rows}</div>`,
  };
}

/** Заглушка просмотра модели + справочные данные о структурах по слоям. */
export function labOrganismPage({ params, data }) {
  const o = data.byId.get(params[0]);
  if (!o) {
    return {
      nav: 'lab',
      title: t('org.notFoundTitle'),
      html: emptyState({ title: t('org.notFoundTitle'), text: t('org.notFoundText'), href: '#/lab', cta: t('lab.title') }),
    };
  }
  const layerIds = SYSTEMS[o.system].layers;
  const structures = o.anatomy.structures;
  const available = layerIds.filter((l) => structures.some((s) => s.layer === l));
  let active = available[0];

  const chips = layerIds.map((l) => {
    const has = available.includes(l);
    return `<button type="button" class="chip" data-layer="${l}" aria-pressed="${l === active}" ${has ? '' : 'disabled'}>${esc(t('layers.' + l))}${has ? '' : `<small>${esc(t('lab.layerNone'))}</small>`}</button>`;
  }).join('');

  const stub = `<div class="viewer-stub" role="img" aria-label="${esc(t('lab.stubTitle'))}">
    ${icon('cube', { size: 44 })}
    <h2>${esc(t('lab.stubTitle'))}</h2>
    <p>${esc(t('lab.stubText'))}</p>
    <p class="viewer-stub__path">${esc(o.anatomy.model ? t('lab.stubPath', { path: o.anatomy.model }) : t('lab.stubNoPath'))}</p>
  </div>`;

  const html = `
    ${topBar({ title: o.nameRu })}
    <p class="sci sci--lg lab-sci">${esc(o.nameSci)}</p>
    ${stub}
    ${o.reconstructionNote ? `<div class="callout callout--recon">${icon('info', { size: 22 })}<div><strong>${esc(t('org.reconTitle'))}</strong><p>${esc(o.reconstructionNote)}</p></div></div>` : ''}
    <div class="section-head"><h2>${esc(t('lab.layers'))}</h2></div>
    <div class="chips" id="layer-chips">${chips}</div>
    <div id="layer-list" class="struct-list" aria-live="polite"></div>
    <div class="center"><a class="btn btn--ghost" href="#/organism/${esc(o.id)}">${esc(t('lab.toOrganism'))}</a></div>`;

  return {
    nav: 'lab',
    title: o.nameRu,
    html,
    mount(root) {
      const out = root.querySelector('#layer-list');
      const draw = () => {
        const items = structures.filter((s) => s.layer === active);
        out.innerHTML = items.length
          ? items.map((s) => `<article class="struct">
              <h3>${esc(s.nameRu)}</h3>
              <p>${esc(s.function)}</p>
              ${s.certainty ? `<span class="cert cert--${esc(s.certainty)}">${esc(t('lab.certainty.' + s.certainty))}</span>` : ''}
            </article>`).join('')
          : `<p class="muted">${esc(t('lab.layerEmpty'))}</p>`;
      };
      root.querySelector('#layer-chips').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-layer]');
        if (!btn || btn.disabled) return;
        active = btn.dataset.layer;
        root.querySelectorAll('#layer-chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
        draw();
      });
      draw();
    },
  };
}
