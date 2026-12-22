// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DayKey } from '../domain/dates';
import { emptyDay, writeDay } from '../domain/day';
import { parseDiary, type Diary } from '../domain/diary';
import { EXAMPLE_DIARY } from '../domain/examples';
import { readFoodSettings } from '../food/food';
import { withFood } from '../food/food-profile';
import { browserChoice, DIARY_KEY, diaryStore, tipMemory, type TipMemory } from '../storage/store';
import { mountToast } from '../ui/toast';
import { startApp } from './app';
import { PasteFlow } from './paste-flow';
import { ACCENT_NAMES, ACCESS_SHORT } from '../screens/settings';
import { fakeDevice, openSections } from './test-env';

/** The sums keep their fields whole with no-break spaces (beta 1.2.3); compare them as plain text. */
const plain = (text: string | null | undefined) => (text ?? '').replace(/[  ]/g, ' ');

/* «їжа» on home: the sheet «+ прийом» (FOOD-SECTION.md). Invented data only. */

const TODAY = '2026-11-23' as DayKey;
let host: HTMLElement;
let copied: string[];

function start(diary: Diary, tips?: TipMemory): void {
  diaryStore(localStorage, () => new Date()).save(diary);
  document.body.innerHTML = '<main id="app"></main>';
  host = document.querySelector<HTMLElement>('#app')!;
  const device = fakeDevice();
  startApp({
    host,
    store: diaryStore(localStorage, () => new Date('2026-11-23T08:00:00Z')),
    browser: browserChoice(localStorage),
    platform: 'android',
    installed: true,
    toast: mountToast(document.body),
    onDiary: () => {},
    today: () => TODAY,
    sections: openSections,
    whenHidden: () => {},
    ...(tips ? { tips } : {}),
    ...device.env,
    copyText: async (text: string) => {
      copied.push(text);
      return true;
    },
  });
}

const withFoodOn = (patch = {}) => ({ ...EXAMPLE_DIARY, profile: withFood(EXAMPLE_DIARY.profile, { enabled: true, ...patch }) });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const section = () => host.querySelector<HTMLElement>('#sec-food');
const hint = () => host.querySelector('#sec-food')!.closest('section')!.querySelector<HTMLElement>('.home-section__hint');
const sheet = () => document.querySelector<HTMLElement>('.food-sheet:not([inert])');
const inSheet = <T extends HTMLElement = HTMLElement>(selector: string) => sheet()!.querySelector<T>(selector)!;
const sheetButton = (name: string) => [...sheet()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.trim() === name)!;
const stored = () => parseDiary(localStorage.getItem(DIARY_KEY) ?? '')!;
const toastSays = () => document.querySelector<HTMLElement>('.toast:not([hidden]) .toast__message')?.textContent;

function type(element: HTMLElement, text: string): void {
  (element as HTMLInputElement).value = text;
  element.dispatchEvent(new Event('input', { bubbles: true }));
}

async function save(): Promise<void> {
  sheetButton('зберегти').click();
  await settle();
  // the keeper writes a moment later; leaving home writes at once
  host.querySelector<HTMLElement>('.bar__menu')?.click();
  await settle();
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  copied = [];
});

// the keeper writes 400 ms after the last change: written now, so it can't land in the next test's storage
afterEach(() => {
  host?.querySelector<HTMLElement>('.bar__menu')?.click();
});

describe('the section «їжа»', () => {
  it('is on in «почати без ШІ» (Olesia, 2026-11-23), off elsewhere until switched on, the warning as its description', () => {
    start(withFoodOn({ enabled: false }));
    expect(section()).toBeNull();
    start(EXAMPLE_DIARY);
    expect(section()).not.toBeNull();
    expect(hint()!.textContent).toContain('підрахунок їжі комусь допомагає, а комусь шкодить');
    start(withFoodOn());
    expect(section()).not.toBeNull();
    expect(section()!.textContent).toContain('калорії рахуються самі з білків, жирів і вуглеводів');
  });

  it('looks as Figma «правки по хавці» (FIXES-1.3 item 14): sums in markup, names and sum on their own lines', () => {
    const meal = {
      t: '08:40',
      items: [
        { name: 'вівсянка з бананом', portion: 1, p: 20, f: 10, c: 40, kcal: 330 },
        { name: 'грецький йогурт', portion: 1.5, p: 7, f: 4, c: 20, kcal: 140 },
      ],
    };
    const diary = withFoodOn({ ref: { kcal: 1980, p: 60 }, refKcalAuto: false });
    start({ ...diary, days: { ...diary.days, [TODAY]: writeDay({ ...emptyDay(TODAY), food: [meal] })! } });
    // the warning is a second-order text
    expect(section()!.querySelector('[data-lead]')!.className).toBe('t-2nd-regular');
    // the closed header: one line, only what was eaten, «|» in the accent
    expect(hint()!.querySelector('.kbju__line')).toBeNull();
    expect(plain(hint()!.textContent)).toBe('546 ккал | б 31 | ж 16 | в 70');
    expect(hint()!.querySelectorAll('.sep')).toHaveLength(3);
    // the open section: kcal as a group of its own, then б | ж | в, with the guide lines
    const lines = [...section()!.querySelectorAll('.food-day .kbju__line')].map((line) => plain(line.textContent));
    expect(lines).toEqual(['546 / 1 980 ккал', 'б 31 / 60 | ж 16 | в 70']);
    // a meal: each dish whole, then the sum with its words marked
    const row = section()!.querySelector('.food-meal')!;
    expect([...row.querySelectorAll('.food-meal__dish')].map((d) => d.textContent)).toEqual(['вівсянка з бананом,', 'грецький йогурт ×1½']);
    expect([...row.querySelectorAll('.food-meal__sum .kbju__l')].map((l) => l.textContent)).toEqual(['ккал', 'б', 'ж', 'в']);
    expect(row.querySelector('.food-meal__names + .food-meal__sum')).not.toBeNull();
    expect(section()!.querySelector('.food-add [data-act="meal-add"]')).not.toBeNull();
  });

  it('«+ прийом»: a dish typed by hand, kcal counted live, kept in the day and in «мої страви»', async () => {
    start(withFoodOn());
    [...section()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === '+ прийом')!.click();
    await settle();
    expect(sheet()).not.toBeNull();
    type(inSheet('[data-food="time"]'), '08:30');
    type(inSheet('[data-food="name"]'), 'вівсянка');
    type(inSheet('[data-f="p"]'), '12');
    type(inSheet('[data-f="f"]'), '8');
    type(inSheet('[data-f="c"]'), '45,5');
    expect(inSheet<HTMLInputElement>('[data-food="kcal"]')).toHaveProperty('placeholder', '302');
    expect(plain(inSheet('[data-sum]').textContent)).toContain('302 ккал');
    await save();
    expect(stored().days[TODAY]!.food).toEqual([{ t: '08:30', items: [{ name: 'вівсянка', portion: 1, p: 12, f: 8, c: 45.5, kcal: 302 }] }]);
    expect(readFoodSettings(stored().profile.food).dishes.map((d) => d.name)).toEqual(['вівсянка']);
  });

  it('the header sums the day; a portion multiplies; a kcal written by hand wins and is marked', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'сирник');
    type(inSheet('[data-f="p"]'), '10');
    inSheet('[data-portion="2"]').click();
    type(inSheet('[data-food="kcal"]'), '250');
    expect(inSheet('[data-own]').hidden).toBe(false);
    expect(plain(inSheet('[data-sum]').textContent)).toContain('500 ккал | б 20');
    sheetButton('зберегти').click();
    await settle();
    expect(plain(hint()!.textContent)).toContain('500 ккал | б 20 | ж 0 | в 0');
    expect(section()!.querySelector('.food-meal')!.textContent).toContain('сирник ×2');
  });

  it('a dish from «мої страви» by the hint under the name; changing it changes only this meal', async () => {
    start(withFoodOn({ dishes: [{ name: 'гречка', p: 6, f: 2, c: 30, kcal: 162, portion: 'тарілка' }] }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'гре');
    inSheet('.food-suggest [data-food="pick"]').click();
    expect(inSheet<HTMLInputElement>('[data-food="name"]')).toHaveProperty('value', 'гречка');
    type(inSheet('[data-f="p"]'), '7');
    // a dish of «мої страви» is not offered again
    expect(inSheet('[data-keep-box]').hidden).toBe(true);
    await save();
    expect(stored().days[TODAY]!.food![0]!.items[0]).toMatchObject({ name: 'гречка', p: 7 });
    expect(readFoodSettings(stored().profile.food).dishes[0]!.p).toBe(6);
  });

  it('a known dish says what one portion is, between the search and the portions', async () => {
    start(withFoodOn({ dishes: [{ name: 'гречка', p: 6, f: 2, c: 30, kcal: 162, portion: 'тарілка' }] }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    const what = () => inSheet('[data-portion-what]');
    expect(what().hidden).toBe(true);
    type(inSheet('[data-food="name"]'), 'гречка');
    expect(what().hidden).toBe(false);
    expect(plain(what().textContent).trim()).toBe('1 порція = тарілка');
    expect(what().nextElementSibling!.classList.contains('food-portions')).toBe(true);
    type(inSheet('[data-food="name"]'), 'гречка з грибами');
    expect(plain(what().textContent).trim()).toBe('1 порція = ?');
    expect(what().classList.contains('st-text--empty')).toBe(true);
    type(inSheet('[data-food="name"]'), '');
    expect(what().hidden).toBe(true);
  });

  async function writePortion(text: string): Promise<void> {
    inSheet('[data-portion-what]').click();
    await settle();
    const field = document.querySelector<HTMLTextAreaElement>('.text-edit__input')!;
    expect(document.activeElement).toBe(field);
    field.value = text;
    document.querySelector<HTMLElement>('.text-edit [data-answer="done"]')!.click();
    await settle();
  }

  it('a new dish: a tap on «1 порція = ?» opens the field of the settings; the dish is kept with it', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'рагу');
    await writePortion('тарілка');
    expect(document.querySelector('.text-edit')).toBeNull();
    expect(plain(inSheet('[data-portion-what]').textContent).trim()).toBe('1 порція = тарілка');
    expect(document.activeElement).toBe(inSheet('[data-portion-what]'));
    await save();
    expect(readFoodSettings(stored().profile.food).dishes.find((d) => d.name === 'рагу')!.portion).toBe('тарілка');
  });

  it('Escape closes only the portion\'s field; the sheet stays as it was', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'рагу');
    inSheet('[data-portion-what]').click();
    await settle();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(document.querySelector('.text-edit')).toBeNull();
    expect(document.querySelector('.confirm, [role="alertdialog"]')).toBeNull();
    expect(inSheet<HTMLInputElement>('[data-food="name"]').value).toBe('рагу');
    expect(plain(inSheet('[data-portion-what]').textContent).trim()).toBe('1 порція = ?');
  });

  it('a dish of «мої страви»: its portion written here changes it there too (Olesia, 2026-12-11)', async () => {
    start(withFoodOn({ dishes: [{ name: 'гречка', p: 6, f: 2, c: 30, kcal: 162, portion: 'тарілка' }] }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'Гречка');
    await writePortion('миска, 200 г');
    await save();
    expect(readFoodSettings(stored().profile.food).dishes[0])
      .toMatchObject({ name: 'гречка', portion: 'миска, 200 г' });
  });

  it('the dish name has no 🔍 beside it, so it is wider; «мої страви» come as hints under the name', async () => {
    const dish = (name: string) => ({ name, p: 1, f: 1, c: 1, kcal: 17, portion: '' });
    start(withFoodOn({ dishes: ['гречка', 'суп', 'омлет'].map(dish) }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    expect(sheet()!.querySelector('[data-food="find"]')).toBeNull();
    expect(sheet()!.querySelector('[data-food="search"]')).toBeNull();
    type(inSheet<HTMLInputElement>('[data-food="name"]'), 'су');
    expect([...sheet()!.querySelectorAll('[data-suggest] [data-food="pick"]')].map((b) => b.textContent)).toEqual(['суп']);
  });

  it('a meal opens again to change it, and «видалити прийом» has «скасувати»', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'яблуко');
    sheetButton('зберегти').click();
    await settle();
    section()!.querySelector<HTMLElement>('[data-act="meal"]')!.click();
    await settle();
    expect(inSheet<HTMLInputElement>('[data-food="name"]')).toHaveProperty('value', 'яблуко');
    sheetButton('видалити прийом').click();
    await settle();
    expect(section()!.querySelector('.food-meal')).toBeNull();
    expect(toastSays()).toBe('прийом видалено');
    [...document.querySelectorAll<HTMLButtonElement>('.toast button')].find((b) => b.textContent === 'скасувати')!.click();
    await settle();
    expect(section()!.querySelector('.food-meal')!.textContent).toContain('яблуко');
  });

  it('the only dish has «видалити» once something is typed; it clears the row, «скасувати» brings it back (Olesia, 2026-11-27)', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    const rm = () => inSheet('[data-food="rm"]');
    expect(rm().hidden).toBe(true);
    type(inSheet('[data-food="name"]'), 'яблуко');
    expect(rm().hidden).toBe(false);
    rm().click();
    rm().click();
    await settle();
    expect(sheet()!.querySelectorAll('.food-row')).toHaveLength(1);
    expect(inSheet<HTMLInputElement>('[data-food="name"]').value).toBe('');
    expect(rm().hidden).toBe(true);
    expect(toastSays()).toBe('страву прибрано');
    [...document.querySelectorAll<HTMLButtonElement>('.toast button')].find((b) => b.textContent === 'скасувати')!.click();
    await settle();
    expect(sheet()!.querySelectorAll('.food-row')).toHaveLength(1);
    expect(inSheet<HTMLInputElement>('[data-food="name"]').value).toBe('яблуко');
  });

  it('the sheet opens with no field focused, so no keyboard until a tap (beta 1.2.4)', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    expect(document.activeElement).toBe(inSheet('#food-sheet-title'));
    sheetButton('+ ще страва').click();
    expect(sheet()!.querySelectorAll('[data-food="name"]')).toHaveLength(2);
    expect(document.activeElement).toBe(sheetButton('+ ще страва'));
  });

  it('«вставити від ШІ»: copies the prompt by itself (toast), «скопіювати запит ще раз» is tertiary; the answer fills the rows marked as an estimate; a wrong one says why', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    sheetButton('вставити від ШІ').click();
    await settle();
    expect(copied).toHaveLength(1);
    expect(copied[0]).toContain('body.log-food');
    expect(document.querySelector('.toast')!.textContent).toContain('скопійовано');
    expect(document.activeElement).not.toBe(inSheet('[data-food="paste-text"]'));
    expect(sheet()!.textContent).toContain('запит уже скопійовано');
    expect(sheetButton('скопіювати запит ще раз').classList.contains('btn--tertiary')).toBe(true);
    sheetButton('скопіювати запит ще раз').click();
    await settle();
    expect(copied).toHaveLength(2);
    type(inSheet('[data-food="paste-text"]'), 'не те');
    sheetButton('застосувати').click();
    expect(sheet()!.querySelector('.food-errors')!.textContent).toContain('не схоже на відповідь про їжу');
    type(inSheet('[data-food="paste-text"]'), JSON.stringify({ format: 'body.log-food', lang: 'uk', dishes: [{ name: 'борщ', p: 8, f: 6, c: 20 }, { name: 'хліб', p: 3, f: 1, c: 15 }] }));
    sheetButton('застосувати').click();
    expect([...sheet()!.querySelectorAll<HTMLInputElement>('[data-food="name"]')].map((x) => x.value)).toEqual(['борщ', 'хліб']);
    expect(sheet()!.textContent).toContain('оцінка ШІ, приблизно');
    await save();
    expect(stored().days[TODAY]!.food![0]!.items.every((item) => item.ai)).toBe(true);
  });

  it('«вставити від ШІ»: what one portion is comes from the answer, into the sheet and into «мої страви»', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    inSheet('[data-food="paste-own"]').click();
    await settle();
    const dishes = [
      { name: 'чізбургер', portion: '1 шт', p: 38, f: 36, c: 32 },
      { name: 'хліб', p: 3, f: 1, c: 15 },
    ];
    type(inSheet('[data-food="paste-text"]'), JSON.stringify({ format: 'body.log-food', lang: 'uk', dishes }));
    sheetButton('застосувати').click();
    const what = [...sheet()!.querySelectorAll<HTMLElement>('.food-row__portion-what')]
      .map((x) => x.lastElementChild!.textContent);
    expect(what).toEqual(['1 шт', '?']);
    await save();
    const saved = readFoodSettings(stored().profile.food).dishes.find((d) => d.name === 'чізбургер');
    expect(saved!.portion).toBe('1 шт');
  });

  it('the round pen beside «вставити від ШІ» opens the field without copying (FIXES-1.3 item 8)', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    const pen = inSheet('[data-food="paste-own"]');
    expect(pen.getAttribute('aria-label')).toBe('вставити від ШІ без копіювання запиту');
    expect(pen.classList.contains('icon-btn--round')).toBe(true);
    pen.click();
    await settle();
    expect(copied).toHaveLength(0);
    expect(document.querySelector('.toast:not([hidden])')).toBeNull();
    expect(sheet()!.textContent).toContain('скопіюй запит, встав його');
    expect(sheetButton('скопіювати запит')).toBeDefined();
    expect(document.activeElement).not.toBe(inSheet('[data-food="paste-text"]'));
  });

  it('a tip says what the second pen does, until it has been used three times', async () => {
    const openSheet = async () => {
      start(withFoodOn(), tipMemory(localStorage));
      section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
      await settle();
    };
    for (let used = 0; used < 3; used++) {
      await openSheet();
      expect(sheet()!.querySelector('[data-tip-id="paste-own"]')!.textContent).toContain('копіювати його не треба');
      inSheet('[data-food="paste-own"]').click();
      await settle();
      expect(sheet()!.querySelector('[data-tip-id="paste-own"]')).toBeNull();
      inSheet('[data-food="scrim"]').click();
      await settle();
    }
    await openSheet();
    expect(sheet()!.querySelector('[data-tip-id="paste-own"]')).toBeNull();
  });

  it('«своя порція»: the pen beside the chips takes any portion from 0,1 to 99 in place of a chip (FIXES-1.3 item 9)', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'сирник');
    type(inSheet('[data-f="p"]'), '10');
    inSheet('[data-food="portion-own"]').click();
    expect(inSheet('[data-food="portion-own"]').getAttribute('aria-pressed')).toBe('true');
    expect(sheet()!.querySelectorAll('[data-portion][aria-pressed="true"]')).toHaveLength(0);
    expect(document.activeElement).toBe(inSheet('[data-food="portion-text"]'));
    type(inSheet('[data-food="portion-text"]'), '0.75');
    expect(inSheet<HTMLInputElement>('[data-food="portion-text"]').value).toBe('0.7');
    expect(plain(inSheet('[data-sum]').textContent)).toContain('б 7');
    type(inSheet('[data-food="portion-text"]'), '120');
    expect(inSheet('[data-portion-note]').hidden).toBe(false);
    expect(inSheet('[data-food="portion-text"]').hasAttribute('aria-invalid')).toBe(true);
    expect(plain(inSheet('[data-sum]').textContent)).toContain('б 7');
    type(inSheet('[data-food="portion-text"]'), '2,5');
    expect(inSheet('[data-portion-note]').hidden).toBe(true);
    sheetButton('зберегти').click();
    await settle();
    expect(section()!.querySelector('.food-meal')!.textContent).toContain('сирник ×2,5');
    section()!.querySelector<HTMLElement>('.food-meal')!.click();
    await settle();
    expect(inSheet<HTMLInputElement>('[data-food="portion-text"]').value).toBe('2,5');
    inSheet('[data-portion="1"]').click();
    expect(sheet()!.querySelector('[data-food="portion-text"]')).toBeNull();
    expect(inSheet('[data-portion="1"]').getAttribute('aria-pressed')).toBe('true');
    await save();
    expect(stored().days[TODAY]!.food![0]!.items[0]!.portion).toBe(1);
  });

  it('only numbers get into the numbers; the full name of a dish still offers it', async () => {
    start(withFoodOn({ dishes: [{ name: 'гречка', p: 6, f: 2, c: 30, kcal: 162, portion: 'тарілка' }] }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-f="p"]'), '1о2');
    expect(inSheet<HTMLInputElement>('[data-f="p"]').value).toBe('12');
    expect(inSheet('[data-num-note]').hidden).toBe(false);
    type(inSheet('[data-f="p"]'), '12,5');
    expect(inSheet('[data-num-note]').hidden).toBe(true);
    type(inSheet('[data-food="name"]'), 'гречка');
    expect(inSheet('.food-suggest').textContent).toContain('гречка');
  });

  it('«скасувати» with something typed asks first', async () => {
    start(withFoodOn());
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    type(inSheet('[data-food="name"]'), 'чай');
    sheetButton('скасувати').click();
    await settle();
    expect(document.querySelector('.dialog')!.textContent).toContain('не зберігати прийом?');
  });

  it('without the numbers: only names; without names too: only the time', async () => {
    start(withFoodOn({ macros: false }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    expect(sheet()!.querySelector('[data-f="p"]')).toBeNull();
    expect(sheet()!.querySelector('[data-food="name"]')).not.toBeNull();
    start(withFoodOn({ macros: false, names: false }));
    section()!.querySelector<HTMLElement>('[data-act="meal-add"]')!.click();
    await settle();
    expect(sheet()!.querySelector('[data-food="name"]')).toBeNull();
    type(inSheet('[data-food="time"]'), '12:00');
    sheetButton('зберегти').click();
    await settle();
    expect(hint()!.textContent).toBe('1 прийом');
  });
});

describe('«мої страви» in the settings', () => {
  const byText = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('button')]
    .find((b) => b.textContent!.trim() === text)!;

  it('the search keeps its text and its list when a dish is deleted', async () => {
    const names = ['гречка', 'суп гороховий', 'суп овочевий', 'омлет', 'банан', 'чай', 'сирник'];
    start(withFoodOn({ dishes: names.map((name) => ({ name, p: 1, f: 1, c: 1, kcal: 17, portion: '' })) }));
    host.querySelector<HTMLElement>('.bar__menu')!.click();
    await settle();
    byText('налаштування').click();
    await settle();
    host.querySelector<HTMLElement>('[data-part="food"]')!.click();
    await settle();
    const field = () => host.querySelector<HTMLInputElement>('[data-input="food-find"]')!;
    const shown = () => [...host.querySelectorAll<HTMLElement>('[data-dish-name]')]
      .filter((li) => !li.hidden).map((li) => li.dataset.dishName);
    expect(field().closest('.search__field')).not.toBeNull();
    type(field(), 'суп');
    expect(shown()).toEqual(['суп гороховий', 'суп овочевий']);
    host.querySelector<HTMLElement>('[data-dish-name="суп гороховий"] button')!.click();
    await settle();
    document.querySelector<HTMLElement>('[data-dish-act="delete"]')!.click();
    await settle();
    await settle();
    expect(field().value).toBe('суп');
    expect(shown()).toEqual(['суп овочевий']);
  });
});

describe('«їжа» and the settings from an AI', () => {
  it('a paste of new settings keeps «їжа» as it was: it is not in the AI\'s settings', () => {
    const now = withFood(EXAMPLE_DIARY.profile, { enabled: true, dishes: [{ name: 'чай', p: 0, f: 0, c: 0, kcal: 0, portion: '' }] });
    let saved: Record<string, unknown> | null = null;
    const flow = new PasteFlow({
      current: () => now, names: { accents: ACCENT_NAMES, accessibility: ACCESS_SHORT }, copyText: async () => true, say: () => {}, show: () => {},
      save: (profile) => {
        saved = profile;
      },
    });
    flow.apply(JSON.stringify(EXAMPLE_DIARY.profile));
    flow.act('save');
    expect(saved!.food).toEqual(now.food);
  });
});
