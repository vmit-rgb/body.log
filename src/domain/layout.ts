import { readFoodSettings } from '../food/food';

/*
 * FIXES-1.3 items 12 and 13 (Olesia, 2026-11-29): the order of the sections
 * on home, and the order of the summary cards with some of them hidden on
 * home. Kept in the profile as `layout` (not in the AI's schema: the paste
 * leaves it as it was, the copy for the AI leaves it out):
 *
 *   layout.sections    every home section, in the order on home
 *   layout.cards       every card the settings can give, in the order of the carousel
 *   layout.hiddenCards cards not shown on home (history shows them all)
 *
 * A section only moves here; it is switched off in its own settings.
 */

export const SECTION_IDS = ['ck-morning', 'mw', 'dw', 'wo', 'mv', 'food', 'ck-evening', 'note'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const HEALTH_CARD = 'health';
export const FOOD_CARDS = ['food-macros', 'food-times'] as const;

export interface Layout {
  readonly sections: readonly SectionId[];
  readonly cards: readonly string[];
  readonly hiddenCards: readonly string[];
}

type Raw = { readonly [key: string]: unknown };
const raw = (value: unknown): Raw => (typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Raw : {});
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && x !== '') : []);
const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

/**
 * Every section once: the stored order first; one that isn't there yet (a
 * new section some day) stands before «нотатка», or at the end.
 */
export function sectionOrder(stored: unknown): SectionId[] {
  const known = unique(strings(stored).filter((id): id is SectionId => (SECTION_IDS as readonly string[]).includes(id)));
  for (const id of SECTION_IDS) {
    if (known.includes(id)) continue;
    const note = known.indexOf('note');
    if (note < 0 || id === 'note') known.push(id);
    else known.splice(note, 0, id);
  }
  return known;
}

export function readLayout(profile: Raw): Layout {
  const layout = raw(profile.layout);
  return { sections: sectionOrder(layout.sections), cards: unique(strings(layout.cards)), hiddenCards: unique(strings(layout.hiddenCards)) };
}

/**
 * The cards the settings can give (as `trackerCards` makes them): a question
 * but a note, «зі Здоровʼя» once the diary has steps or km, the food cards
 * switched on. In the stored order; a new one goes at the end.
 */
export function cardOrder(profile: Raw, health: boolean): string[] {
  const food = readFoodSettings(profile.food);
  const trackers = (Array.isArray(profile.trackers) ? profile.trackers : [])
    .map(raw).filter((tracker) => tracker.kind !== 'note' && typeof tracker.id === 'string' && tracker.id !== '').map((tracker) => tracker.id as string);
  const stored = strings(raw(profile.layout).cards);
  const possible = unique([
    ...trackers,
    ...(health || stored.includes(HEALTH_CARD) ? [HEALTH_CARD] : []),
    ...(food.enabled && food.macros && food.cardMacros ? [FOOD_CARDS[0]] : []),
    ...(food.enabled && food.cardTimes ? [FOOD_CARDS[1]] : []),
  ]);
  return unique([...stored.filter((id) => possible.includes(id)), ...possible]);
}

/**
 * `layout` filled in: every section, every possible card. A hidden card stays
 * hidden while it can't show (food switched off for a while), so the choice
 * comes back with it.
 */
export function tidyLayout(profile: Raw, health = false): Raw {
  return { sections: sectionOrder(raw(profile.layout).sections), cards: cardOrder(profile, health), hiddenCards: readLayout(profile).hiddenCards };
}

/** Things with an id, in the stored order; ones the order doesn't name keep theirs, after the named. */
export function inOrder<T extends { readonly id: string }>(items: readonly T[], order: readonly string[]): T[] {
  const at = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  return items.map((item, i) => ({ item, i })).sort((a, b) => at(a.item.id) - at(b.item.id) || a.i - b.i).map(({ item }) => item);
}
