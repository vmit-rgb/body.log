// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayKey } from '../domain/dates';
import { readDay } from '../domain/day';
import type { Diary, JsonObject } from '../domain/diary';
import { EXAMPLE_DIARY } from '../domain/examples';
import { browserChoice, diaryStore, sectionMemory, tipMemory } from '../storage/store';
import { mountToast } from '../ui/toast';
import { startApp } from './app';
import { fakeDevice } from './test-env';

/*
 * Wave 5 (`app/fix-sections`, ux-audit/FIXES-PLAN.md): the sections at
 * home and in the settings. Invented data only: the «почати без ШІ» example.
 */

const TODAY = '2026-11-09' as DayKey;
let host: HTMLElement;

function start(diary: Diary, tips = true): void {
  diaryStore(localStorage, () => new Date()).save(diary);
  document.body.innerHTML = '<main id="app"></main>';
  host = document.querySelector<HTMLElement>('#app')!;
  const fake = fakeDevice();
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
    ...(tips ? { tips: tipMemory(localStorage) } : {}),
    whenHidden: () => {},
    ...fake.env,
  });
}

const named = (b: HTMLElement) => (b.getAttribute('aria-label') ?? (b.querySelector('.accordion__title') ?? b).textContent!.trim());
const buttons = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].filter((b) => named(b) === name);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const tap = async (name: string, nth = 0) => {
  const found = buttons(name)[nth];
  if (!found) throw new Error(`no button «${name}»`);
  found.click();
  await settle();
};
const section = (id: string) => host.querySelector<HTMLElement>(`#sec-${id}-title`)!.closest<HTMLElement>('.home-section')!;
const leads = (id: string) => [...section(id).querySelectorAll('[data-lead]')].map((line) => line.textContent);
const collapse = (id: string) => section(id).querySelector<HTMLElement>('.home-section__end')!;

/** The example with a workout picked today and the first set of its first exercise typed in. */
function withWorkout(sets: JsonObject[] = [{ w: 5, r: 10 }]): Diary {
  return { profile: EXAMPLE_DIARY.profile, days: { [TODAY]: readDay({ wo: { session: 'a', ex: { 'exercise-6': sets } } }, TODAY) } } as unknown as Diary;
}

/** The example's workout with exercises 7 and 8 as a group. */
function grouped(): Diary {
  const profile = structuredClone(EXAMPLE_DIARY.profile) as JsonObject & { workout: { sessions: { items: unknown[] }[] } };
  const [first, second, third] = profile.workout.sessions[0]!.items;
  profile.workout.sessions[0]!.items = [first, { set: [second, third] }];
  return { profile, days: {} } as unknown as Diary;
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('home: «хороша робота <3» and «згорнути секцію» (Olesia, MY-FIXES)', () => {
  it('a section where nothing is done keeps its description and still has «згорнути секцію»', async () => {
    start(EXAMPLE_DIARY);
    await tap('ранкова розминка');
    expect(leads('mw')).toEqual(['слухай тіло. якщо щось не так — зупинись <3', 'слухай тіло. якщо щось не так — зупинись <3']);
    expect(collapse('mw').hidden).toBe(false);
    collapse('mw').querySelector<HTMLButtonElement>('[data-collapse]')!.click();
    await settle();
    expect(host.querySelector('#sec-mw-title')!.getAttribute('aria-expanded')).toBe('false');
  });

  it('every section has «згорнути секцію» before anything is typed', async () => {
    start({ ...EXAMPLE_DIARY, days: { ...EXAMPLE_DIARY.days, [TODAY]: readDay({}, TODAY) } });
    const ends = [...host.querySelectorAll<HTMLElement>('.home-section__end')];
    expect(ends.length).toBeGreaterThan(0);
    expect(ends.filter((end) => end.hidden)).toEqual([]);
  });

  it('a finished level turns the line into «хороша робота <3», <3 in the accent, open and closed (5b: not the first tick)', async () => {
    start(EXAMPLE_DIARY);
    await tap('ранкова розминка');
    host.querySelector<HTMLInputElement>('[data-input="tick"]')!.click();
    await settle();
    expect(leads('mw')[0]).not.toBe('хороша робота <3');
    await tap('позначити весь рівень');
    expect(leads('mw')).toEqual(['хороша робота <3', 'хороша робота <3']);
    expect(section('mw').querySelector('.emoticon')!.textContent).toBe('<3');
    expect(section('dw').querySelector('.emoticon')!.textContent).toBe('<3');
    expect(collapse('mw').hidden).toBe(false);
    expect(collapse('mw').querySelector('button')!.getAttribute('aria-label')).toBe('згорнути секцію: ранкова розминка');
    // other sections are untouched
    expect(leads('dw')[0]).toBe('слухай тіло. якщо щось не так — зупинись <3');
  });

  it('wellbeing and the note say «записано <3», not praise, under the title and before it', () => {
    const t = { morning: { energy: 6 }, evening: { tired: 3 } };
    start({ ...EXAMPLE_DIARY, days: { ...EXAMPLE_DIARY.days, [TODAY]: readDay({ t, note: 'спала добре' }, TODAY) } });
    for (const id of ['ck-morning', 'ck-evening', 'note']) {
      expect(leads(id)).toEqual(['записано <3', 'записано <3']);
      expect(section(id).querySelector('.accordion__done .visually-hidden')!.textContent).toBe('записано: ');
      expect(collapse(id).hidden).toBe(false);
    }
  });

  it('a note gets its tick from the first letter and loses it when emptied, as it is typed', async () => {
    start({ ...EXAMPLE_DIARY, days: { ...EXAMPLE_DIARY.days, [TODAY]: readDay({}, TODAY) } });
    expect(section('note').classList.contains('home-section--done')).toBe(false);
    await tap('нотатка');
    const field = section('note').querySelector<HTMLTextAreaElement>('textarea')!;
    for (const [text, done] of [['т', true], ['  ', false]] as const) {
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      expect(section('note').classList.contains('home-section--done')).toBe(done);
    }
  });

  it('typing a lap changes the line and the tick at once, without drawing home anew', async () => {
    start(EXAMPLE_DIARY);
    await tap('рух');
    expect(leads('mv')[0]).toBe('запиши, скільки вийшло.');
    const field = host.querySelector<HTMLInputElement>('[data-input="lap"]')!;
    field.value = '2';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    expect(host.querySelector('[data-input="lap"]')).toBe(field);
    expect(leads('mv')[0]).toBe('хороша робота <3');
    expect(section('mv').classList.contains('home-section--done')).toBe(true);
    expect(collapse('mv').hidden).toBe(false);
  });

  it('«згорнути секцію» closes it, remembers it and puts the focus on its title', async () => {
    start(withWorkout());
    await tap('тренування');
    await tap('закінчити тренування');
    section('wo').querySelector<HTMLButtonElement>('[data-collapse]')!.click();
    await settle();
    const title = host.querySelector<HTMLButtonElement>('#sec-wo-title')!;
    expect(title.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(title);
    expect(sectionMemory(localStorage, () => 'today').open('wo')).toBe(false);
  });
});

describe('home: the workout (Olesia, MY-FIXES)', () => {
  it('«прибрати з цього дня» is the first thing under the title, above the line', async () => {
    start(withWorkout());
    await tap('тренування');
    const body = host.querySelector('#sec-wo')!;
    expect(body.firstElementChild!.matches('.wo-drop')).toBe(true);
    expect(body.firstElementChild!.textContent!.trim()).toBe('прибрати з цього дня');
    expect(body.querySelectorAll('[data-act="drop"]')).toHaveLength(1);
  });

  it('each exercise folds by its name, and it stays folded on that day', async () => {
    start(withWorkout());
    await tap('тренування');
    expect(buttons('вправа 6')[0]!.getAttribute('aria-expanded')).toBe('true');
    await tap('вправа 6');
    expect(buttons('вправа 6')[0]!.getAttribute('aria-expanded')).toBe('false');
    // another tap that draws home anew keeps it folded
    await tap('додати підхід');
    expect(buttons('вправа 6')[0]!.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector(`#${buttons('вправа 6')[0]!.getAttribute('aria-controls')}`)!.hasAttribute('hidden')).toBe(true);
    // the workout as a whole still has its «прибрати з цього дня», the exercise none
    expect(host.querySelectorAll('.wo-ex [data-act="drop"]')).toHaveLength(0);
  });

  it('a group is an outline around exercises that each keep their own box', async () => {
    start(grouped());
    await tap('тренування');
    await tap('тренування А');
    const group = host.querySelector('.wo-group')!;
    expect(group.querySelectorAll(':scope > .ex-list > .wo-ex')).toHaveLength(2);
  });
});

describe('home: the tip about extra sets (Olesia, MY-FIXES)', () => {
  it('shows under the first exercise with more than one set, until a tap anywhere (wave 5c: a bubble); back on the next launch', async () => {
    start(withWorkout());
    await tap('тренування');
    const tips = host.querySelectorAll('#sec-wo .tip');
    expect(tips).toHaveLength(1);
    expect(tips[0]!.closest('.wo-ex')!.querySelector('.accordion__title')!.textContent).toBe('вправа 6');
    expect(tips[0]!.textContent).toContain('зайвий підхід прибирає ×');
    expect(tips[0]!.querySelector('button')).toBeNull();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(host.querySelector('#sec-wo .tip')).toBeNull();
    await tap('додати підхід');
    expect(host.querySelector('#sec-wo .tip')).toBeNull();
    expect(tipMemory(localStorage).open('sets')).toBe(true);
    start(withWorkout());
    expect(host.querySelectorAll('#sec-wo .tip')).toHaveLength(1);
  });

  it('no tip while no exercise has a set to remove, nor without a place to remember it', async () => {
    const profile = structuredClone(EXAMPLE_DIARY.profile) as JsonObject & { workout: { sessions: { items: { sets?: number }[] }[] } };
    for (const item of profile.workout.sessions[0]!.items) delete item.sets;
    start({ profile, days: { [TODAY]: readDay({ wo: { session: 'a' } }, TODAY) } } as unknown as Diary);
    await tap('тренування');
    expect(host.querySelector('#sec-wo .tip')).toBeNull();
    start(withWorkout(), false);
    await tap('тренування');
    expect(host.querySelector('.tip')).toBeNull();
  });
});

describe('home: daytime «як робити» (Olesia, MY-FIXES)', () => {
  it('one filled accordion; each «для чого» is its own region; an empty line in «як робити» starts a paragraph', async () => {
    const profile = structuredClone(EXAMPLE_DIARY.profile) as JsonObject & { exercises: { id: string; how: string }[] };
    profile.exercises.find((x) => x.id === 'exercise-4')!.how = 'сядь рівно.\nповернись.\n\nне через біль.';
    start({ profile, days: {} } as unknown as Diary);
    await tap('денна розминка');
    const how = host.querySelector('#sec-dw .how-acc')!;
    expect(how.classList.contains('how-acc--filled')).toBe(true);
    expect(how.querySelectorAll('.zone')).toHaveLength(1);
    const paragraphs = [...how.querySelectorAll('.zone__item')[0]!.querySelectorAll('.how')].map((p) => p.textContent);
    expect(paragraphs).toEqual(['сядь рівно.\nповернись.', 'не через біль.']);
  });
});

describe('settings: deleting, ⋯ and boxes (Olesia, MY-FIXES; B-06)', () => {
  async function openSettings(diary: Diary = EXAMPLE_DIARY): Promise<void> {
    start(diary);
    await tap('меню');
    await tap('налаштування');
  }

  it('an exercise says «видалити» right under its name; a level, a zone and a workout under their titles', async () => {
    await openSettings();
    await tap('ранкова розминка');
    await tap('розгорнути: рівень 1');
    const exercise = host.querySelector('.st-item.st-ex')!;
    const remove = exercise.querySelector<HTMLButtonElement>('[data-act="rm"]')!;
    expect(remove.textContent).toBe('видалити');
    expect(remove.getAttribute('aria-label')).toBe('видалити вправу: вправа 1');
    expect(remove.parentElement!.previousElementSibling!.matches('.st-row')).toBe(true);
    const level = buttons('видалити рівень: рівень 1')[0]!;
    expect(level.parentElement!.parentElement!.matches('.st-box__body')).toBe(true);
    expect(level.parentElement!.previousElementSibling).toBeNull();
  });

  it('exercises in a warm-up and a workout are boxes; a group is not one of them', async () => {
    await openSettings(grouped());
    await tap('тренування');
    await tap('розгорнути: тренування А');
    const group = host.querySelector('.st-item.st-group')!;
    expect(group.classList.contains('st-ex')).toBe(false);
    expect(group.querySelectorAll('.st-item.st-ex')).toHaveLength(2);
    await tap('ранкова розминка');
    await tap('розгорнути: рівень 1');
    expect(host.querySelectorAll('.st-item[data-family="mw-ex"].st-ex')).toHaveLength(2);
  });

  it('⋯ opens the same menu as a long press, and says how in small text (with ⋯ on, wave 7a)', async () => {
    await openSettings({ ...EXAMPLE_DIARY, profile: { ...EXAMPLE_DIARY.profile, accessibility: { showDots: true } } } as Diary);
    expect(host.querySelector('.settings__intro')!.textContent).toContain('без перетягування: натисни ⋯ біля запису.');
    await tap('ранкова розминка');
    const dots = buttons('дії: рівень 1')[0]!;
    expect(dots.classList.contains('st-actions')).toBe(true);
    expect(dots.closest('.st-item')!.classList.contains('st-item--movable')).toBe(true);
    dots.click();
    await settle();
    expect([...host.querySelectorAll('.st-menu button')].map((b) => b.textContent)).toEqual(['нижче', 'скасувати']);
  });
});
