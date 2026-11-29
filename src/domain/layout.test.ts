import { describe, expect, it } from 'vitest';
import { EXAMPLE_DIARY } from './examples';
import { cardOrder, inOrder, readLayout, sectionOrder, tidyLayout } from './layout';
import { readSettings } from './settings';
import { homeSections } from '../home/home-view';

describe('the order of the home sections (FIXES-1.3 item 12)', () => {
  it('without a stored order, the order of before', () => {
    expect(sectionOrder(undefined)).toEqual(['ck-morning', 'mw', 'dw', 'wo', 'mv', 'food', 'ck-evening', 'note']);
  });

  it('keeps the stored order; drops strangers and twins; a missing section stands before the note', () => {
    expect(sectionOrder(['food', 'food', 'odd', 'mw', 'note'])).toEqual(['food', 'mw', 'ck-morning', 'dw', 'wo', 'mv', 'ck-evening', 'note']);
    expect(sectionOrder(['food', 'note', 'mw'])).toEqual(['food', 'ck-morning', 'dw', 'wo', 'mv', 'ck-evening', 'note', 'mw']);
  });

  it('home follows it; a switched-off section still doesn\'t show', () => {
    const sections = ['note', 'food', 'mv', 'ck-evening', 'wo', 'dw', 'mw', 'ck-morning'];
    const profile = { ...EXAMPLE_DIARY.profile, layout: { sections }, movement: { enabled: false } };
    expect(homeSections(readSettings(profile)).map((section) => section.id)).toEqual(['note', 'food', 'ck-evening', 'wo', 'dw', 'mw', 'ck-morning']);
  });
});

describe('the summary cards (FIXES-1.3 item 13)', () => {
  const profile = EXAMPLE_DIARY.profile;

  it('every card the settings can give: questions but notes, «зі Здоровʼя» once there is data, the food cards switched on', () => {
    expect(cardOrder(profile, false)).toEqual(['energy', 'pulse', 'hard', 'tired', 'food-macros', 'food-times']);
    expect(cardOrder(profile, true)).toEqual(['energy', 'pulse', 'hard', 'tired', 'health', 'food-macros', 'food-times']);
    expect(cardOrder({ trackers: [{ id: 'n', kind: 'note' }], food: { enabled: true, cardTimes: false } }, false)).toEqual(['food-macros']);
  });

  it('the stored order first, a new card at the end, a gone one left out; «зі Здоровʼя» stays once stored', () => {
    const stored = { ...profile, layout: { cards: ['tired', 'gone', 'health', 'energy'] } };
    expect(cardOrder(stored, false)).toEqual(['tired', 'health', 'energy', 'pulse', 'hard', 'food-macros', 'food-times']);
  });

  it('a hidden card stays hidden while it can\'t show, so the choice comes back', () => {
    const off = { ...profile, food: { enabled: false }, layout: { hiddenCards: ['food-times'] } };
    expect(tidyLayout(off).hiddenCards).toEqual(['food-times']);
    expect(readLayout({ layout: tidyLayout(off) }).cards).toEqual(['energy', 'pulse', 'hard', 'tired']);
  });

  it('puts things in the stored order; ones it doesn\'t name keep theirs, after', () => {
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    expect(inOrder(items, ['c', 'a']).map((item) => item.id)).toEqual(['c', 'a', 'b', 'd']);
  });
});
