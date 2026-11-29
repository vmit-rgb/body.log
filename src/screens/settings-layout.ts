import { HEALTH_CARD, FOOD_CARDS } from '../domain/layout';
import { CARD_ORDER, SECTION_ORDER } from '../domain/sections-edit';
import type { Settings } from '../domain/settings';
import { MACROS_NAME, TIMES_NAME } from '../food/food-cards';
import { HEALTH_NAME } from '../health/health';
import { SECTION_TITLES, sectionShown, type SectionId } from '../home/home-view';
import { esc } from '../ui/html';
import { act, checkbox } from './settings-bits';
import { entry, list, type Ctx } from './settings-sections';
import { t } from '../i18n/lang';

/*
 * FIXES-1.3 items 12 and 13 (Olesia, 2026-11-29), in «вигляд і доступність»:
 * «порядок секцій» only moves the home sections (a section is switched off in
 * its own settings); «картки підсумків» moves the cards of the carousel (home
 * and history) and hides some on home. Both move as the exercises do: a long
 * press and drag, or the menu (⋯ with «показувати ⋯» in «доступність»).
 * Texts: Нитка's drafts.
 */

const ORDER_HINT = t('затисни секцію й веди, щоб змінити порядок на головній. вимикається секція в її власних налаштуваннях.');
const CARDS_HINT = t('порядок карток — і на головній, і в історії. галочка — картка видна на головній; в історії видно всі.');
const NO_CARDS = t('карток поки немає: вони зʼявляються з питань самопочуття.');
const SHOW_ON_HOME = t('показувати на головній');

/** Why a section doesn't show on home now. */
const offLine = (id: SectionId) => (id === 'ck-morning' || id === 'ck-evening' ? t('немає питань') : t('вимкнено'));

export function orderBody(ctx: Ctx): string {
  const rows = ctx.settings.layout.sections.map((id, index) => {
    const off = !sectionShown(ctx.settings, id);
    const inner = `<div class="st-row"><span class="t-1st-regular st-grow${off ? ' muted' : ''}">${SECTION_TITLES[id]}</span>${
      off ? `<span class="t-3rd-regular muted">${offLine(id)}</span>` : ''}</div>`;
    return entry(ctx, 'ord', { list: SECTION_ORDER, index }, id, SECTION_TITLES[id], inner, ` st-ord${off ? ' st-ord--off' : ''}`);
  });
  return `<p class="t-2nd-regular muted">${ORDER_HINT}</p>${list('ord', SECTION_ORDER, rows)}`;
}

/** What a card is called: its question, «зі Здоровʼя», the food cards. */
export function cardName(settings: Settings, id: string): string {
  if (id === HEALTH_CARD) return HEALTH_NAME;
  if (id === FOOD_CARDS[0]) return MACROS_NAME;
  if (id === FOOD_CARDS[1]) return TIMES_NAME;
  return settings.trackers.find((tracker) => tracker.id === id)?.name.trim() || t('без назви');
}

export function cardsBody(ctx: Ctx): string {
  const { cards, hiddenCards } = ctx.settings.layout;
  if (!cards.length) return `<p class="t-2nd-regular muted">${NO_CARDS}</p>`;
  const rows = cards.map((id, index) => {
    const name = cardName(ctx.settings, id);
    const inner = `<div class="st-row"><span class="t-1st-regular st-grow">${esc(name)}</span></div>
        ${checkbox(SHOW_ON_HOME, !hiddenCards.includes(id), `${act('card-home')} data-card="${esc(id)}" aria-label="${SHOW_ON_HOME}: ${esc(name)}"`)}`;
    return entry(ctx, 'card', { list: CARD_ORDER, index }, id, name, inner, ' st-ord');
  });
  return `<p class="t-2nd-regular muted">${CARDS_HINT}</p>${list('card', CARD_ORDER, rows)}`;
}

/** The closed parts' lines: the first sections on home; how many cards show on home. */
export function layoutMetas(settings: Settings): { order: string; cards: string } {
  const shown = settings.layout.sections.filter((id) => sectionShown(settings, id)).map((id) => SECTION_TITLES[id]);
  const { cards, hiddenCards } = settings.layout;
  const onHome = cards.filter((id) => !hiddenCards.includes(id)).length;
  return {
    order: shown.length > 3 ? `${shown.slice(0, 3).join(', ')}…` : shown.join(', '),
    cards: cards.length ? t('{n} з {all} на головній', { n: String(onHome), all: String(cards.length) }) : t('немає'),
  };
}
