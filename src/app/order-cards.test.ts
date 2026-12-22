// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { DayKey } from '../domain/dates';
import { parseDiary, type Diary } from '../domain/diary';
import { EXAMPLE_DIARY } from '../domain/examples';
import { browserChoice, DIARY_KEY, diaryStore, sectionMemory } from '../storage/store';
import { mountToast } from '../ui/toast';
import { startApp } from './app';
import { fakeDevice } from './test-env';

/* FIXES-1.3 items 12 and 13 (Olesia, 2026-11-29). Invented data only. */

const TODAY = '2026-11-09' as DayKey;
let host: HTMLElement;
let device: ReturnType<typeof fakeDevice>['device'];

function start(diary: Diary): void {
  diaryStore(localStorage, () => new Date()).save(diary);
  document.body.innerHTML = '<main id="app"></main>';
  host = document.querySelector<HTMLElement>('#app')!;
  const fake = fakeDevice();
  device = fake.device;
  startApp({
    host,
    store: diaryStore(localStorage, () => new Date('2026-11-09T08:00:00Z')),
    browser: browserChoice(localStorage),
    platform: 'android',
    installed: true,
    toast: mountToast(document.body),
    onDiary: () => {},
    today: () => TODAY,
    sections: sectionMemory(localStorage, () => 'today'),
    whenHidden: () => {},
    ...fake.env,
  });
}

const withDots: Diary = { ...EXAMPLE_DIARY, profile: { ...EXAMPLE_DIARY.profile, accessibility: { showDots: true } } } as Diary;
const named = (b: HTMLElement) => (b.getAttribute('aria-label') ?? (b.querySelector('.accordion__title') ?? b).textContent!.trim());
const button = (name: string, root: ParentNode = document) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => named(b) === name)!;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const tap = async (name: string, root?: ParentNode) => {
  button(name, root).click();
  await settle();
};
const stored = (): Diary => parseDiary(localStorage.getItem(DIARY_KEY) ?? '')!;
const homeTitles = () => [...host.querySelectorAll('.home-section__heading .accordion__title')].map((el) => el.textContent);
const cardTitles = () => [...host.querySelectorAll('.avg-card__title')].map((el) => el.textContent);
const menuItems = () => [...host.querySelectorAll('.st-menu button')].map((b) => b.textContent);
const rows = (family: string) => [...host.querySelectorAll<HTMLElement>(`.st-item[data-family="${family}"]`)].map((el) => el.dataset.name);

async function openSettings(diary: Diary): Promise<void> {
  start(diary);
  await tap('меню');
  await tap('налаштування');
}

afterEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('«порядок секцій» (FIXES-1.3 item 12)', () => {
  it('stands in «вигляд і доступність» and lists every section, a switched-off one faint, no checkbox', async () => {
    const profile = { ...withDots.profile, movement: { enabled: false } };
    await openSettings({ ...withDots, profile } as Diary);
    const group = host.querySelector('[aria-labelledby="settings-group-look"]')!;
    expect([...group.querySelectorAll('.st-part .accordion__title')].map((el) => el.textContent)).toContain('порядок секцій');
    await tap('порядок секцій');
    expect(rows('ord')).toEqual(['вранці', 'ранкова розминка', 'денна розминка', 'тренування', 'рух', 'їжа', 'ввечері', 'нотатка']);
    const movement = host.querySelector<HTMLElement>('.st-item[data-family="ord"][data-name="рух"]')!;
    expect(movement.classList.contains('st-ord--off')).toBe(true);
    expect(movement.textContent).toContain('вимкнено');
    expect(host.querySelectorAll('.st-item[data-family="ord"] input')).toHaveLength(0);
  });

  it('⋯ moves a section; 💾 keeps the order and home follows it', async () => {
    await openSettings(withDots);
    await tap('порядок секцій');
    await tap('дії: нотатка');
    expect(menuItems()).toEqual(['вище', 'на початок', 'скасувати']);
    await tap('на початок');
    await tap('дії: їжа');
    expect(menuItems()).toEqual(['вище', 'нижче', 'на початок', 'в кінець', 'скасувати']);
    await tap('в кінець');
    expect(rows('ord')[0]).toBe('нотатка');
    expect(rows('ord').at(-1)).toBe('їжа');
    await tap('зберегти налаштування');
    expect((stored().profile.layout as { sections: string[] }).sections).toEqual(['note', 'ck-morning', 'mw', 'dw', 'wo', 'mv', 'ck-evening', 'food']);
    await tap('закрити налаштування');
    expect(homeTitles()).toEqual(['нотатка', 'вранці', 'ранкова розминка', 'денна розминка', 'тренування', 'рух', 'ввечері', 'їжа']);
  });

  it('stays the app\'s: the copy for the AI leaves it out', async () => {
    await openSettings({ ...withDots, profile: { ...withDots.profile, layout: { sections: ['note'] } } } as Diary);
    await tap('налаштування через ШІ');
    await tap('скопіювати мої налаштування для ШІ');
    await settle();
    expect(device.copied).toHaveLength(1);
    expect(device.copied[0]).not.toContain('"layout"');
  });
});

describe('«картки підсумків» (FIXES-1.3 item 13)', () => {
  it('a card hidden on home still shows in the history; the order is one for both', async () => {
    await openSettings(withDots);
    await tap('картки підсумків');
    expect(rows('card')).toEqual(['енергія', 'пульс', 'було важко?', 'втома', 'їжа: білки, жири, вуглеводи', 'їжа: час прийомів']);
    host.querySelector<HTMLInputElement>('input[aria-label="показувати на головній: пульс"]')!.click();
    await settle();
    await tap('дії: втома');
    await tap('на початок');
    expect(button('картки підсумків').getAttribute('aria-expanded')).toBe('true');
    await tap('зберегти налаштування');
    const layout = stored().profile.layout as { cards: string[]; hiddenCards: string[] };
    expect(layout.hiddenCards).toEqual(['pulse']);
    expect(layout.cards.slice(0, 2)).toEqual(['tired', 'energy']);
    await tap('закрити налаштування');
    expect(cardTitles()).toEqual(['втома', 'енергія', 'було важко?', 'їжа: білки, жири, вуглеводи', 'їжа: час прийомів']);
    await tap('меню');
    await tap('історія');
    expect(cardTitles()).toEqual(['втома', 'енергія', 'пульс', 'було важко?', 'їжа: білки, жири, вуглеводи', 'їжа: час прийомів']);
  });

  it('with every card hidden there is no carousel on home', async () => {
    const hidden = ['energy', 'pulse', 'hard', 'tired', 'food-macros', 'food-times'];
    start({ ...EXAMPLE_DIARY, profile: { ...EXAMPLE_DIARY.profile, layout: { hiddenCards: hidden } } } as Diary);
    await settle();
    expect(host.querySelector('.home .carousel')).toBeNull();
  });

  it('a paste from the AI leaves the order and the hidden cards as they were', async () => {
    const layout = { sections: ['food', 'note'], cards: ['tired'], hiddenCards: ['pulse'] };
    await openSettings({ ...EXAMPLE_DIARY, profile: { ...EXAMPLE_DIARY.profile, layout } } as Diary);
    await tap('налаштування через ШІ');
    const field = host.querySelector<HTMLTextAreaElement>('textarea[data-input="paste"]')!;
    const { layout: _gone, ...forAi } = stored().profile;
    field.value = JSON.stringify({ ...forAi, encouragement: ['інша фраза'] });
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await tap('переглянути зміни');
    await tap('застосувати без копії');
    const kept = stored().profile.layout as typeof layout;
    expect(kept.hiddenCards).toEqual(['pulse']);
    expect(kept.sections[0]).toBe('food');
    expect(stored().profile.encouragement).toEqual(['інша фраза']);
    expect(kept.cards[0]).toBe('tired');
  });
});

describe('«порядок самопочуття»', () => {
  const morningOnHome = () => [...new Set([...host.querySelectorAll<HTMLElement>('[data-moment="morning"][data-tracker]')]
    .map((el) => el.dataset.tracker))];

  it('stands in «вигляд і доступність» and lists every question in home order, whatever its kind', async () => {
    await openSettings(withDots);
    const group = host.querySelector('[aria-labelledby="settings-group-look"]')!;
    expect([...group.querySelectorAll('.st-part .accordion__title')].map((el) => el.textContent)).toContain('порядок самопочуття');
    await tap('порядок самопочуття');
    expect(rows('qord')).toEqual(['енергія', 'пульс', 'було важко?', 'втома']);
  });

  it('⋯ moves a question past another kind; 💾 keeps it, home and the copy follow it, and a restart too', async () => {
    await openSettings(withDots);
    await tap('порядок самопочуття');
    await tap('дії: втома');
    expect(menuItems()).toEqual(['вище', 'на початок', 'скасувати']);
    await tap('дії: пульс');
    await tap('на початок');
    expect(rows('qord')).toEqual(['пульс', 'енергія', 'було важко?', 'втома']);
    await tap('зберегти налаштування');
    expect((stored().profile.trackers as { id: string }[]).map((tr) => tr.id)).toEqual(['pulse', 'energy', 'hard', 'tired']);
    await tap('закрити налаштування');
    expect(morningOnHome()).toEqual(['pulse', 'energy']);
    await tap('меню');
    await tap('зберегти копію');
    const copy = parseDiary(device.saved[0]!.text)!;
    expect((copy.profile.trackers as { id: string }[]).map((tr) => tr.id)).toEqual(['pulse', 'energy', 'hard', 'tired']);
    start(stored());
    await settle();
    expect(morningOnHome()).toEqual(['pulse', 'energy']);
  });
});
