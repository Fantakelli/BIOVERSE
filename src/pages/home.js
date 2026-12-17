import { t, tn } from '../i18n/index.js';
import { esc } from '../utils/dom.js';
import { CATEGORIES } from '../data/categories.js';
import { icon } from '../components/icons.js';
import { art } from '../components/art.js';
import { organismCard, favButton } from '../components/card.js';
import { sectionHead } from '../components/ui.js';
import { heroArt, logoMark } from '../components/hero-art.js';
import { search } from '../services/search.js';
import { APP_VERSION, APP_STAGE } from '../version.js';

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return t('home.greet.morning');
  if (h >= 12 && h < 18) return t('home.greet.day');
  if (h >= 18 && h < 23) return t('home.greet.evening');
  return t('home.greet.night');
}

/** Организм дня выбирается по номеру дня, поэтому в течение суток он один и тот же. */
export function organismOfDay(list, date = new Date()) {
  if (!list.length) return null;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return list[day % list.length];
}

export function homePage({ data }) {
  const { all, byCategory, facts } = data;
  const popular = all.filter((o) => o.popular);
  const dayOrg = organismOfDay(all);
  const factStart = facts.length ? Math.floor(Date.now() / 86400000) % facts.length : 0;

  const categories = CATEGORIES.map((c) => {
    const n = (byCategory[c.id] || []).length;
    return `<a class="cat-tile" href="#/catalog?cat=${c.id}" style="--c1:${c.colors[0]};--c2:${c.colors[1]}">
      <span class="cat-tile__icon">${icon(c.icon, { size: 26 })}</span>
      <span class="cat-tile__name">${esc(t('cat.' + c.id))}</span>
      <span class="cat-tile__desc">${esc(t('catDesc.' + c.id))}</span>
      <span class="cat-tile__count">${esc(tn('common.organisms', n))}</span>
    </a>`;
  }).join('');

  const html = `
    <header class="home-top">
      <a class="logo" href="#/" aria-label="BIOVERSE">${logoMark()}<span class="logo__word">BIOVERSE</span></a>
      <a class="icon-btn" href="#/favorites" aria-label="${esc(t('nav.favorites'))}">${icon('heart')}</a>
    </header>

    <section class="welcome">
      <p class="welcome__greet">${esc(greeting())}</p>
      <h1 class="welcome__title">${esc(t('home.title'))}</h1>
    </section>

    <form class="searchbar" id="home-search-form" role="search" autocomplete="off">
      ${icon('search', { size: 20 })}
      <input id="home-search" type="search" enterkeyhint="search" placeholder="${esc(t('home.searchPlaceholder'))}" aria-label="${esc(t('home.searchLabel'))}">
    </form>
    <div class="suggest" id="home-suggest" hidden></div>

    <section class="hero">
      <span class="hero__blob hero__blob--a"></span>
      <span class="hero__blob hero__blob--b"></span>
      ${heroArt()}
      <div class="hero__text">
        <p class="hero__slogan">${esc(t('app.slogan'))}</p>
        <h2 class="hero__title">${esc(t('home.heroTitle'))}</h2>
        <p class="hero__lead">${esc(t('home.heroText'))}</p>
        <a class="btn btn--earth" href="#/catalog">${esc(t('home.heroCta'))}</a>
      </div>
    </section>

    <section class="block">
      ${sectionHead(t('home.categories'), '#/catalog', t('home.allCatalog'))}
      <div class="cat-grid">${categories}</div>
    </section>

    ${popular.length ? `<section class="block">
      ${sectionHead(t('home.popular'))}
      <div class="carousel">${popular.map((o) => organismCard(o, { cls: 'org-card--carousel' })).join('')}</div>
    </section>` : ''}

    ${dayOrg ? `<section class="block">
      ${sectionHead(t('home.ofDay'))}
      <article class="day-card">
        <a class="day-card__link" href="#/organism/${esc(dayOrg.id)}">
          ${art(dayOrg, { cls: 'art--wide' })}
          <div class="day-card__body">
            <span class="badge">${esc(t('cat.' + dayOrg.category))}</span>
            <h3>${esc(dayOrg.nameRu)}</h3>
            <p class="sci">${esc(dayOrg.nameSci)}</p>
            <p class="day-card__text">${esc(dayOrg.tagline)}</p>
            <span class="day-card__cta">${esc(t('home.details'))}</span>
          </div>
        </a>
        ${favButton(dayOrg.id)}
      </article>
    </section>` : ''}

    ${facts.length ? `<section class="block">
      ${sectionHead(t('home.factTitle'))}
      <div class="fact-card">
        <span class="fact-card__icon">${icon('spark', { size: 22 })}</span>
        <p class="fact-card__text" id="fact-text" aria-live="polite"></p>
        <div class="fact-card__foot">
          <span class="fact-card__count" id="fact-count"></span>
          <button type="button" class="btn btn--ghost btn--small" id="fact-next">${esc(t('home.factNext'))}</button>
        </div>
      </div>
    </section>` : ''}

    <section class="block">
      <a class="lab-promo" href="#/lab">
        <span class="lab-promo__icon">${icon('layers', { size: 30 })}</span>
        <h2>${esc(t('home.labTitle'))}</h2>
        <p>${esc(t('home.labText'))}</p>
        <span class="btn btn--earth">${esc(t('home.labCta'))}</span>
      </a>
    </section>

    <p class="app-version">${esc(t('home.version', { v: APP_VERSION, s: APP_STAGE }))}</p>`;

  return {
    nav: 'home',
    title: 'BIOVERSE',
    html,
    mount(root) {
      // Поиск с подсказками
      const form = root.querySelector('#home-search-form');
      const input = root.querySelector('#home-search');
      const box = root.querySelector('#home-suggest');
      const showSuggest = () => {
        const q = input.value.trim();
        if (!q) { box.hidden = true; box.innerHTML = ''; return; }
        const found = search(all, q).slice(0, 5);
        box.innerHTML = found.length
          ? found.map((o) => `<a class="suggest__row" href="#/organism/${esc(o.id)}"><span class="suggest__name">${esc(o.nameRu)}</span><span class="suggest__sci">${esc(o.nameSci)}</span></a>`).join('')
          : `<p class="suggest__empty">${esc(t('home.noResults'))}</p>`;
        box.hidden = false;
      };
      input.addEventListener('input', showSuggest);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = input.value.trim();
        location.hash = q ? `#/catalog?q=${encodeURIComponent(q)}` : '#/catalog';
      });

      // Карточка фактов
      if (facts.length) {
        let i = factStart;
        const text = root.querySelector('#fact-text');
        const count = root.querySelector('#fact-count');
        const draw = () => {
          text.textContent = facts[i].text;
          count.textContent = t('home.factCounter', { n: i + 1, m: facts.length });
        };
        draw();
        root.querySelector('#fact-next').addEventListener('click', () => {
          i = (i + 1) % facts.length;
          draw();
        });
      }
    },
  };
}
