import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { SYSTEMS } from '../data/schema.js';
import { icon } from '../components/icons.js';
import { art } from '../components/art.js';
import { topBar, emptyState } from '../components/ui.js';
import { modelUrl, hasWebGL, shouldAskBeforeLoading, isModelCached } from '../engine3d/loader.js';

const mb = (bytes) => (bytes / 1048576).toFixed(2).replace('.', ',');
const certBadge = (s) => (s.certainty ? `<span class="cert cert--${esc(s.certainty)}">${esc(t('lab.certainty.' + s.certainty))}</span>` : '');

/** Список организмов: сначала те, у кого есть готовая 3D-модель. */
export function labPage({ data }) {
  const withModel = data.all.filter((o) => o.anatomy.model);
  const sorted = [...withModel, ...data.all.filter((o) => !o.anatomy.model)];
  const rows = sorted.map((o) => {
    const layers = new Set(o.anatomy.structures.map((s) => s.layer));
    const ready = o.anatomy.model ? Object.values(o.anatomy.layerStatus || {}).filter((x) => x === 'ready').length : 0;
    return `<a class="lab-row" href="#/lab/${esc(o.id)}">
      ${art(o, { cls: 'art--thumb' })}
      <span class="lab-row__text">
        <span class="lab-row__name">${esc(o.nameRu)}${o.anatomy.model ? `<span class="badge badge--3d">${esc(t('lab.badge3d'))}</span>` : ''}</span>
        <span class="lab-row__meta">${esc(tn('common.structures', o.anatomy.structures.length))}, ${esc(tn('common.layers', layers.size))}${ready ? `, 3D: ${ready}` : ''}</span>
      </span>
      ${icon('arrow', { size: 18 })}
    </a>`;
  }).join('');

  return {
    nav: 'lab',
    title: t('lab.title'),
    html: `
      <header class="page-head"><h1>${esc(t('lab.title'))}</h1><p class="muted">${esc(t('lab.intro'))}</p></header>
      <div class="callout callout--info">${icon('info', { size: 22 })}<div><strong>${esc(t('lab.has3d', { n: withModel.length, m: data.all.length }))}</strong><p>${esc(t('lab.status'))}</p></div></div>
      <div class="section-head"><h2>${esc(t('lab.pick'))}</h2></div>
      <div class="lab-list">${rows}</div>`,
  };
}

export function labOrganismPage({ params, data }) {
  const o = data.byId.get(params[0]);
  if (!o) {
    return {
      nav: 'lab',
      title: t('org.notFoundTitle'),
      html: emptyState({ title: t('org.notFoundTitle'), text: t('org.notFoundText'), href: '#/lab', cta: t('lab.title') }),
    };
  }
  return o.anatomy.model ? viewerPage(o) : stubPage(o);
}

/** Организмы без 3D-модели: честная заглушка и справочные данные по слоям (как на Этапе 1). */
function stubPage(o) {
  const layerIds = SYSTEMS[o.system].layers;
  const structures = o.anatomy.structures;
  const available = layerIds.filter((l) => structures.some((s) => s.layer === l));
  let active = available[0];

  const chips = layerIds.map((l) => {
    const has = available.includes(l);
    return `<button type="button" class="chip" data-layer="${l}" aria-pressed="${l === active}" ${has ? '' : 'disabled'}>${esc(t('layers.' + l))}${has ? '' : `<small>${esc(t('lab.layerNone'))}</small>`}</button>`;
  }).join('');

  const html = `
    ${topBar({ title: o.nameRu })}
    <p class="sci sci--lg lab-sci">${esc(o.nameSci)}</p>
    <div class="viewer-stub" role="img" aria-label="${esc(t('lab.stubTitle'))}">
      ${icon('cube', { size: 44 })}
      <h2>${esc(t('lab.stubTitle'))}</h2>
      <p>${esc(t('lab.stubText'))}</p>
      <p class="viewer-stub__path">${esc(t('lab.stubNoPath'))}</p>
    </div>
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
          ? items.map((s) => `<article class="struct"><h3>${esc(s.nameRu)}</h3><p>${esc(s.function)}</p>${certBadge(s)}</article>`).join('')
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

/** Организм с 3D-моделью: интерактивный просмотр, слои со статусами, панель информации. */
function viewerPage(o) {
  const an = o.anatomy;
  const mi = an.modelInfo;
  const sys = SYSTEMS[o.system];
  const layerStatus = (l) => (an.layerStatus && an.layerStatus[l] === 'ready' ? 'ready' : 'planned');
  const readyLayers = sys.layers.filter((l) => layerStatus(l) === 'ready');
  const plannedLayers = sys.layers.filter((l) => layerStatus(l) !== 'ready');
  const layerName = (l) => t('layers.' + l);

  const chips = sys.layers.map((l) => {
    const st = layerStatus(l);
    return `<button type="button" class="chip chip--layer chip--${st}" data-layer="${l}" aria-pressed="${l === readyLayers[0]}">
      <span>${esc(layerName(l))}</span><small>${esc(t('lab3d.' + st))}</small></button>`;
  }).join('');

  const statusText = [
    readyLayers.length ? t('lab3d.statusReady', { layers: readyLayers.map(layerName).join(', ') }) : t('lab3d.statusNone'),
    plannedLayers.length ? t('lab3d.statusPlanned', { layers: plannedLayers.map(layerName).join(', ') }) : '',
  ].filter(Boolean);

  const licenseHtml = mi.licenseUrl
    ? `<a href="${esc(mi.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(mi.license)}${icon('external', { size: 14 })}</a>` : esc(mi.license);

  const html = `
    ${topBar({ title: o.nameRu })}
    <p class="sci sci--lg lab-sci">${esc(o.nameSci)}</p>

    <section class="viewer" id="viewer" data-state="idle" data-layer="" data-selected="" aria-label="${esc(t('lab3d.viewerLabel'))}">
      <div class="viewer__stage" id="viewer-stage"></div>
      <div class="viewer__tools" id="v-tools" hidden>
        <button type="button" class="vbtn" id="v-reset" aria-label="${esc(t('lab3d.reset'))}">${icon('reset', { size: 20 })}</button>
        <button type="button" class="vbtn" id="v-rotate" aria-pressed="false" aria-label="${esc(t('lab3d.rotate'))}">${icon('spin', { size: 20 })}</button>
        <button type="button" class="vbtn" id="v-full" aria-label="${esc(t('lab3d.full'))}">${icon('expand', { size: 20 })}</button>
      </div>
      <button type="button" class="vbtn vbtn--close" id="v-close" hidden aria-label="${esc(t('lab3d.fullClose'))}">${icon('close', { size: 22 })}</button>
      <p class="viewer__hint" id="v-hint" hidden>${esc(t('lab3d.hint'))}</p>

      <div class="viewer__overlay" id="v-loading" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p id="v-loading-text">${esc(t('lab3d.loading'))}</p>
        <div class="progress" aria-hidden="true"><span id="v-bar"></span></div>
        <p class="viewer__small" id="v-progress"></p>
      </div>
      <div class="viewer__overlay" id="v-ask" hidden>
        ${icon('cube', { size: 38 })}
        <p>${esc(t('lab3d.ask', { size: mb(mi.sizeBytes) }))}</p>
        <p class="viewer__small">${esc(t('lab3d.askSaver'))}</p>
        <button type="button" class="btn btn--earth btn--small" id="v-load">${esc(t('lab3d.askBtn'))}</button>
      </div>
      <div class="viewer__overlay viewer__overlay--error" id="v-error" hidden role="alert">
        ${icon('warn', { size: 38 })}
        <h2 id="v-error-title"></h2>
        <p id="v-error-text"></p>
        <p class="viewer__small">${esc(t('lab3d.fallback'))}</p>
        <button type="button" class="btn btn--earth btn--small" id="v-retry">${esc(t('lab3d.retry'))}</button>
      </div>
      <div class="viewer__overlay viewer__overlay--pending" id="v-pending" hidden>
        ${icon('layers', { size: 38 })}
        <h2 id="v-pending-title"></h2>
        <p>${esc(t('lab3d.pendingText'))}</p>
        <button type="button" class="btn btn--earth btn--small" id="v-pending-go">${esc(t('lab3d.pendingGo', { layer: readyLayers.length ? layerName(readyLayers[0]) : '' }))}</button>
      </div>
    </section>

    <div class="info-panel" id="info" aria-live="polite"></div>

    <div class="section-head"><h2>${esc(t('lab3d.layersTitle'))}</h2></div>
    <div class="chips chips--wrap" id="layer-chips">${chips}</div>
    <div class="callout callout--info status-card">${icon('info', { size: 22 })}<div><strong>${esc(t('lab3d.statusTitle'))}</strong>${statusText.map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>

    <div id="layer-list" class="struct-list" aria-live="polite"></div>

    <details class="acc attr">
      <summary><span>${esc(t('lab3d.attrTitle'))}</span>${icon('chev', { size: 20 })}</summary>
      <div class="acc__body">
        <p><strong>${esc(mi.title)}</strong>. ${esc(t('lab3d.attrKind.' + mi.kind))}.</p>
        <p>${esc(t('lab3d.attrAuthor', { v: mi.author }))}</p>
        <p>${esc(t('lab3d.attrSource', { v: mi.source }))}</p>
        <p>${esc(t('lab3d.attrLicense', { v: '' }))}${licenseHtml}</p>
        <p>${esc(t('lab3d.attrSize', { v: mb(mi.sizeBytes) }))}</p>
        ${mi.note ? `<p>${esc(t('lab3d.attrNote', { v: mi.note }))}</p>` : ''}
        <p class="muted small" id="attr-cache"></p>
      </div>
    </details>
    <div class="center"><a class="btn btn--ghost" href="#/organism/${esc(o.id)}">${esc(t('lab.toOrganism'))}</a></div>`;

  return {
    nav: 'lab',
    title: o.nameRu,
    html,
    mount(root) {
      const $ = (s) => root.querySelector(s);
      const box = $('#viewer');
      const stage = $('#viewer-stage');
      const url = modelUrl(an.model, mi.version);
      const structures = an.structures;
      const byId = new Map(structures.map((s) => [s.id, s]));
      let disposed = false;
      let viewer = null;
      let state = 'idle';
      let active = readyLayers[0] || sys.layers[0];
      let selected = null;
      let hintDismissed = false;

      const setState = (st) => {
        state = st;
        box.dataset.state = st;
        $('#v-loading').hidden = st !== 'loading';
        $('#v-error').hidden = st !== 'error';
        $('#v-ask').hidden = st !== 'ask';
        $('#v-tools').hidden = st !== 'ready';
        $('#v-hint').hidden = !(st === 'ready' && !hintDismissed);
        syncPending();
      };

      function syncPending() {
        const pending = state === 'ready' && layerStatus(active) !== 'ready';
        $('#v-pending').hidden = !pending;
        if (pending) $('#v-pending-title').textContent = t('lab3d.pendingTitle', { layer: layerName(active) });
        $('#v-pending-go').hidden = !readyLayers.length;
      }

      function setProgress(loaded, total, fromCache) {
        $('#v-loading-text').textContent = t(fromCache ? 'lab3d.loadingCached' : 'lab3d.loading');
        const pct = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
        $('#v-bar').style.width = pct + '%';
        $('#v-progress').textContent = total
          ? t('lab3d.progress', { loaded: mb(loaded), total: mb(Math.max(total, loaded)) })
          : t('lab3d.progressUnknown', { loaded: mb(loaded) });
      }

      function showError(code) {
        const known = ['offline', 'network', 'http', 'timeout', 'format', 'parse', 'webgl', 'chunk', 'context-lost'];
        const key = known.includes(code) ? code : 'unknown';
        $('#v-error-title').textContent = t(`lab3d.err.${key}.title`);
        $('#v-error-text').textContent = t(`lab3d.err.${key}.text`);
        box.dataset.error = key;
        setState('error');
      }

      function renderInfo() {
        const s = selected ? byId.get(selected) : null;
        $('#info').innerHTML = s
          ? `<div class="info-panel__head"><div><h2>${esc(s.nameRu)}</h2><p class="muted small">${esc(t('lab3d.infoLayer', { layer: layerName(s.layer) }))}</p></div>
              <button type="button" class="link-btn" id="info-clear">${esc(t('lab3d.clearSel'))}</button></div>
             <p>${esc(s.function)}</p>${certBadge(s)}`
          : `<p class="muted">${esc(t('lab3d.infoEmpty'))}</p>`;
        root.querySelectorAll('[data-struct]').forEach((b) => b.classList.toggle('is-selected', b.dataset.struct === selected));
      }

      function renderList() {
        const items = structures.filter((s) => s.layer === active);
        const ready = layerStatus(active) === 'ready';
        let html = '';
        if (!ready) html += `<p class="muted small struct-note">${esc(t('lab3d.refOnly'))}</p>`;
        html += items.length ? items.map((s) => {
          const in3d = ready && s.parts && s.parts.length;
          return in3d
            ? `<button type="button" class="struct struct--btn" data-struct="${esc(s.id)}"><h3>${esc(s.nameRu)}</h3><p>${esc(s.function)}</p>${certBadge(s)}</button>`
            : `<article class="struct"><h3>${esc(s.nameRu)}</h3><p>${esc(s.function)}</p>${ready ? `<span class="badge badge--soft">${esc(t('lab3d.notInModel'))}</span>` : ''}${certBadge(s)}</article>`;
        }).join('') : `<p class="muted">${esc(t('lab.layerEmpty'))}</p>`;
        $('#layer-list').innerHTML = html;
        renderInfo();
      }

      function applyLayer(layer) {
        active = layer;
        box.dataset.layer = layer;
        root.querySelectorAll('#layer-chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.layer === layer)));
        if (viewer && state === 'ready') {
          if (layerStatus(layer) === 'ready') {
            viewer.setVisible(true);
            viewer.setLayer(layer);
          } else {
            viewer.select(null, 'layer');
            viewer.setVisible(false); // модель этого слоя ещё не готова: ничего не рисуем, чтобы не вводить в заблуждение
          }
        }
        if (layerStatus(layer) !== 'ready') selected = null;
        syncPending();
        renderList();
      }

      async function start() {
        if (disposed) return;
        setState('loading');
        setProgress(0, mi.sizeBytes, false);
        if (!hasWebGL()) { showError('webgl'); return; }
        let mod;
        try {
          mod = await import('../engine3d/viewer-core.js');
        } catch {
          if (!disposed) showError(navigator.onLine === false ? 'offline' : 'chunk');
          return;
        }
        if (disposed) return;
        try {
          if (viewer) { viewer.dispose(); viewer = null; }
          viewer = new mod.AnatomyViewer(stage, {
            onSelect: (id) => { selected = id; renderInfo(); },
            onContextLost: () => { if (!disposed) showError('context-lost'); },
          });
        } catch (e) {
          showError((e && e.code) || 'webgl');
          return;
        }
        try {
          const res = await viewer.load(url, { expectedBytes: mi.sizeBytes, onProgress: setProgress });
          if (disposed) return;
          box.dataset.fromCache = res.fromCache ? '1' : '0';
          setState('ready');
          applyLayer(active);
          isModelCached(url).then((c) => { if (!disposed && c) $('#attr-cache').textContent = t('lab3d.attrCached'); });
        } catch (e) {
          if (disposed) return;
          if (viewer) { viewer.dispose(); viewer = null; }
          showError((e && e.code) || 'unknown');
        }
      }

      // --- события ---
      $('#layer-chips').addEventListener('click', (e) => {
        const b = e.target.closest('[data-layer]');
        if (b) applyLayer(b.dataset.layer);
      });
      $('#layer-list').addEventListener('click', (e) => {
        const b = e.target.closest('[data-struct]');
        if (!b || !viewer || state !== 'ready') return;
        const id = b.dataset.struct;
        viewer.select(selected === id ? null : id, 'list');
        box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      $('#info').addEventListener('click', (e) => { if (e.target.closest('#info-clear') && viewer) viewer.select(null, 'api'); });
      $('#v-reset').addEventListener('click', () => viewer && viewer.resetView());
      $('#v-rotate').addEventListener('click', () => {
        if (!viewer) return;
        const on = $('#v-rotate').getAttribute('aria-pressed') !== 'true';
        $('#v-rotate').setAttribute('aria-pressed', String(on));
        $('#v-rotate').setAttribute('aria-label', t(on ? 'lab3d.rotateOff' : 'lab3d.rotate'));
        viewer.setAutoRotate(on);
      });
      const setFull = (on) => {
        box.classList.toggle('viewer--full', on);
        document.documentElement.classList.toggle('viewer-open', on);
        $('#v-close').hidden = !on;
        if (viewer) viewer.resize();
      };
      $('#v-full').addEventListener('click', () => setFull(true));
      $('#v-close').addEventListener('click', () => setFull(false));
      $('#v-retry').addEventListener('click', start);
      $('#v-load').addEventListener('click', start);
      $('#v-pending-go').addEventListener('click', () => { if (readyLayers.length) applyLayer(readyLayers[0]); });
      stage.addEventListener('pointerdown', () => { if (!hintDismissed) { hintDismissed = true; $('#v-hint').hidden = true; } }, { passive: true });

      renderList();
      box.dataset.layer = active;
      (async () => {
        if (shouldAskBeforeLoading() && !(await isModelCached(url))) { if (!disposed) setState('ask'); return; }
        start();
      })();

      return () => {
        disposed = true;
        document.documentElement.classList.remove('viewer-open');
        if (viewer) { viewer.dispose(); viewer = null; }
      };
    },
  };
}
