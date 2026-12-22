import { formatShort, type DayKey } from '../domain/dates';
import type { SearchHit } from '../domain/journal';
import { esc } from '../ui/html';
import { emoticonsHtml } from '../ui/emoticons';
import { iconSvg } from '../ui/icons';
import { circleOver, middleOf, play, SPATIAL, STAGGER_MS } from '../ui/motion';
import { part } from './parts';
import { t } from '../i18n/lang';

/*
 * search/panel (Figma 210:4110): the field (search/field 206:3754), then the
 * results (search/result 210:4040) over the bar. The matched word is bold on
 * an accent shade-3 fill (Olesia, 2026-11-03). Texts: COPY.md «Search».
 */

export interface SearchActions {
  find(query: string): SearchHit[];
  /** A result: that day. */
  pick(date: DayKey): void;
  /** The panel is gone (🔍 again, × on an empty field, «назад» or Escape). */
  closed(): void;
}

const PANEL = `
  <div class="search" role="search" data-own-place>
    <div class="search__field">
      ${iconSvg('search')}
      <input class="search__input" type="search" autocomplete="off" enterkeyhint="search" placeholder="${t('пошук у нотатках')}" aria-label="${t('пошук у нотатках')}" />
      <button type="button" class="ctl icon-btn icon-btn--secondary search__clear" aria-label="${t('закрити пошук')}">${iconSvg('close')}</button>
    </div>
    <div class="search__results" aria-live="polite"></div>
  </div>`;

const hit = ({ date, before, match, after }: SearchHit) => `
  <button type="button" class="ctl search__hit" data-day="${date}">
    <span class="search__date t-h6">${formatShort(date)}</span>
    <span class="search__snippet t-2nd-regular">${esc(before)}<mark>${esc(match)}</mark>${esc(after)}</span>
  </button>`;

function results(query: string, hits: readonly SearchHit[]): string {
  if (!query.trim()) return '';
  if (hits.length === 0) return `<p class="search__none t-h6">${emoticonsHtml(t('нічого не знайшлося :( спробуй інше слово'))}</p>`;
  return `<p class="search__count t-3rd-regular muted">${t('знайдено:')} ${hits.length}</p>${hits.map(hit).join('')}`;
}

/** search/panel opens from 🔍 as a circle (default spatial), as in «бета 0.81». */
function openFromButton(host: HTMLElement, panel: HTMLElement): void {
  const button = host.querySelector('.bar__search');
  if (!button) return;
  const { from, to } = circleOver(panel, middleOf(button), 20);
  play(panel, [{ clipPath: from }, { clipPath: to }], SPATIAL.default);
}

/** Results come in from the left while typing, one by one. */
function slideIn(list: HTMLElement): void {
  [...list.querySelectorAll('.search__hit')].slice(0, 12).forEach((found, i) => {
    play(found, [{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], {
      ...SPATIAL.fast, delay: i * STAGGER_MS, fill: 'backwards',
    });
  });
}

/**
 * The panel stands on what is visible: with the phone's keyboard up it sits
 * right above it and is no taller than what is left, so the results under the
 * field are seen and scroll (Olesia, 2026-11-29, М1: on Android the keyboard
 * lies over the page and `dvh` stays the same). Without the keyboard the CSS
 * places it over the bar. Returns the way to stop; stops by itself once the
 * panel is gone with its page.
 */
export function fitAboveKeyboard(panel: HTMLElement, view: VisualViewport | null = window.visualViewport): () => void {
  if (!view) return () => {};
  const fit = () => {
    if (!panel.isConnected) return stop();
    // the part of the layout viewport under what is seen: the keyboard
    const under = Math.round(innerHeight - view.offsetTop - view.height);
    if (under > 1) {
      panel.style.bottom = `${under}px`;
      panel.style.maxHeight = `${Math.round(view.height) - 16}px`;
    } else {
      panel.style.removeProperty('bottom');
      panel.style.removeProperty('max-height');
    }
  };
  const stop = () => {
    view.removeEventListener('resize', fit);
    view.removeEventListener('scroll', fit);
  };
  fit();
  view.addEventListener('resize', fit);
  view.addEventListener('scroll', fit);
  return stop;
}

/** How to close each open panel, for the phone's «назад». */
const closers = new WeakMap<Element, () => void>();

/** Closes the search panel open in `host`, if there is one; says whether there was. */
export function closeSearchIn(host: ParentNode): boolean {
  const panel = host.querySelector('.search');
  const close = panel && closers.get(panel);
  if (!close) return false;
  close();
  return true;
}

/**
 * The page under the panel still takes the focus (Tab, Switch Access): the
 * browser brings a focused element into view above the panel, not under it,
 * through --search-h in the page's scroll padding (base.css).
 */
function keepFocusAbove(panel: HTMLElement): () => void {
  const root = document.documentElement;
  if (!globalThis.ResizeObserver) return () => {};
  const watch = new ResizeObserver(() => root.style.setProperty('--search-h', `${panel.offsetHeight}px`));
  watch.observe(panel);
  return () => {
    watch.disconnect();
    root.style.removeProperty('--search-h');
  };
}

/** Opens the panel at the end of `host` with the focus in the field; returns how to close it. */
export function openSearch(host: HTMLElement, actions: SearchActions): () => void {
  host.insertAdjacentHTML('beforeend', PANEL);
  const panel = part<HTMLElement>(host, '.search');
  const input = part<HTMLInputElement>(panel, '.search__input');
  const clear = part<HTMLButtonElement>(panel, '.search__clear');
  const list = part<HTMLElement>(panel, '.search__results');

  const show = () => {
    clear.setAttribute('aria-label', input.value === '' ? t('закрити пошук') : t('очистити'));
    list.innerHTML = results(input.value, actions.find(input.value));
    slideIn(list);
  };
  const unfit = fitAboveKeyboard(panel);
  const unkeep = keepFocusAbove(panel);
  const close = () => {
    unfit();
    unkeep();
    panel.remove();
    actions.closed();
  };
  closers.set(panel, close);

  input.addEventListener('input', show);
  // × clears the query; with the field already empty it closes the search
  clear.addEventListener('click', () => {
    if (input.value === '') return close();
    input.value = '';
    show();
    input.focus();
  });
  list.addEventListener('click', (event) => {
    const found = (event.target as Element).closest<HTMLElement>('[data-day]');
    if (found) actions.pick(found.dataset.day as DayKey);
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  input.focus();
  openFromButton(host, panel);
  return close;
}
