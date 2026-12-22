import { t } from '../i18n/lang';
import {
  bring, byText, fingerAt, glideTo, hide, moveTo, need, place, pointer, press, reach, rest, run, seen, settle, sleep,
  still, tap, top, type,
} from './finger';
import type { SceneName } from './names';

/*
 * What every scene shows. `prepare` gets the app to its place while nobody
 * sees it; `play` is what the finger does. A control that is missing stops
 * the scene with an error.
 */
export interface Scene {
  /** The home section open from the start. */
  readonly open?: string;
  prepare(): Promise<void> | void;
  play(): Promise<void>;
}

/** What a scene asks of the phone around the app. */
export interface ScenePhone {
  /** The last text the app copied. */
  copied(): string;
}

/** «3, 2, 1» and three seconds of the watch. */
const WATCH_MS = 6300;
/** Longer than the app's long press. */
const HOLD_MS = 750;
/** A screen or a menu has come in. */
const SCREEN_MS = 420;

const input = (selector: string) => need<HTMLInputElement>(selector);
/** «питати щодня» of the sample's weight, the last of its questions. */
const WEIGHT_EVERY = '#st-wellbeing [data-path="trackers.7.everyDays"]';
const exercise = (id: string) => need(`.ex-check [data-input="tick"][data-ex="${id}"]`).closest<HTMLElement>('.ex-check')!;

async function menuTo(name: string): Promise<void> {
  need('.bar .bar__menu').click();
  await sleep(SCREEN_MS);
  byText('.menu__link', name).click();
  await sleep(SCREEN_MS);
}

const toSettings = () => menuTo(t('налаштування'));
const toHistory = () => menuTo(t('історія'));

async function openPart(id: string): Promise<HTMLElement> {
  const trigger = need(`[data-part="${id}"]`);
  if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
  await sleep(SCREEN_MS);
  return need(`[data-part="${id}"]`);
}

/** ▶, the watch runs with nobody touching the screen, ■. */
async function timed(button: () => HTMLElement): Promise<void> {
  await tap(button());
  await hide();
  await sleep(WATCH_MS);
  await tap(button());
}

async function dragSlider(range: () => HTMLInputElement, to: number): Promise<void> {
  await bring(range());
  const { left, width } = range().getBoundingClientRect();
  const at = (value: number) => left + 12 + (width - 24) * (value / Number(range().max));
  // the row moves down a little when its number appears: the finger stays on the line
  const line = () => {
    const now = range().getBoundingClientRect();
    return now.top + now.height / 2;
  };
  await moveTo(at(0), line());
  press(true);
  pointer(range(), 'pointerdown');
  if (!still()) await sleep(160);
  let last = 0;
  await run(1200, (p) => {
    place(at(to * p), line());
    const value = Math.round(to * p);
    if (value === last) return;
    last = value;
    range().value = String(value);
    range().dispatchEvent(new Event('input', { bubbles: true }));
  });
  pointer(range(), 'pointerup');
  range().dispatchEvent(new Event('change', { bubbles: true }));
  press(false);
}

async function dragRow(row: HTMLElement, goal: number): Promise<void> {
  await reach(row);
  press(true);
  pointer(row.querySelector('.st-grow') ?? row, 'pointerdown');
  await sleep(HOLD_MS);
  const from = fingerAt();
  await run(1300, (p) => {
    place(from.x, from.y + (goal - from.y) * p);
    pointer(document.documentElement, 'pointermove');
  });
  if (!still()) await sleep(200);
  pointer(document.documentElement, 'pointerup');
  press(false);
}

async function longPress(el: () => HTMLElement): Promise<void> {
  await reach(el());
  press(true);
  pointer(el(), 'pointerdown');
  await sleep(HOLD_MS);
  pointer(el(), 'pointerup');
  press(false);
  el().click();
}

/** The answer an AI would give: the copied settings with another accent. */
function aiAnswer(copied: string): string {
  const settings = copied.slice(copied.indexOf('{'), copied.lastIndexOf('}') + 1);
  return settings.replace(/"accent": ?"pink"/, '"accent": "blue"');
}

export const scenesOn = (phone: ScenePhone): Record<SceneName, Scene> => ({
  check: {
    open: 'mw',
    prepare: () => top(exercise('cat-cow'), 170),
    async play() {
      for (const id of ['cat-cow', 'pelvic-tilt', 'bird-dog']) {
        await tap(exercise(id).querySelector('label')!);
        if (!still()) await sleep(160);
      }
      await rest(1200);
    },
  },
  watch: {
    open: 'mw',
    prepare: () => top(exercise('knee-hug'), 190),
    async play() {
      await timed(() => exercise('knee-hug').querySelector<HTMLElement>('[data-act="sw"]')!);
      await rest(1400);
    },
  },
  day: {
    open: 'dw',
    prepare: () => top(need('[data-act="chip"]'), 190),
    async play() {
      for (const i of [0, 1]) {
        await tap(seen('[data-act="chip"]')[i]!);
        await rest(500);
      }
      const how = () => byText('.how-acc button', t('як робити'));
      await tap(how());
      await rest(500);
      await glideTo(how(), 90);
      await rest(1500);
    },
  },
  workout: {
    open: 'wo',
    prepare: () => top(need('[data-act="pick"]'), 260),
    async play() {
      await tap(need('[data-act="pick"]'));
      await rest(700);
      await type(input('[data-input="set"][data-i="0"][data-f="w"]'), '8');
      await type(input('[data-input="set"][data-i="0"][data-f="r"]'), '10');
      await rest(500);
      await tap(need('[data-act="finish"]'));
      await rest(1500);
    },
  },
  health: {
    open: 'mv',
    prepare: () => top(need('.health'), 190),
    async play() {
      await tap(need('[data-act="health-connect"]'));
      await rest(2200);
      await settle();
      await tap(need('[data-act="health-sync"]'));
      await rest(1800);
      await settle();
      await tap(need('[data-act="health-paste"]'));
      await rest(600);
      await settle();
      await glideTo(need('.mv-kind--health'), 260);
      await rest(1600);
    },
  },
  food: {
    open: 'food',
    prepare: () => top(need('[data-act="meal-add"]'), 260),
    async play() {
      await tap(need('[data-act="meal-add"]'));
      await rest(800);
      await type(input('[data-food="name"]'), t('вівсянка'));
      for (const [field, grams] of [['p', '12'], ['f', '8'], ['c', '54']] as const) {
        await type(input(`[data-food="num"][data-f="${field}"]`), grams);
      }
      await rest(700);
      await tap(need('[data-food="save"]'));
      await rest(1400);
    },
  },
  slider: {
    open: 'ck-morning',
    prepare: () => top(need('[data-section="ck-morning"]')),
    async play() {
      await dragSlider(() => input('input[data-input="slide"]'), 4);
      await rest(700);
      await tap(need('[data-act="slide-save"]'));
      await rest(1400);
    },
  },
  period: {
    async prepare() {
      await toHistory();
      top(need('.history [data-cal="day"]'), 110);
    },
    async play() {
      const day = (date: string) => need(`[data-cal="day"][data-day="2026-11-${date}"]`);
      await longPress(() => day('03'));
      await rest(700);
      await tap(day('15'));
      await rest(900);
      await glideTo(need('.history .carousel'), 12);
      await rest(1600);
    },
  },
  edit: {
    async prepare() {
      await toSettings();
      await openPart('morning');
      need('#st-morning [data-act="inner"]').click();
      await sleep(SCREEN_MS);
      top(need('#st-morning [data-path="ex:cat-cow.name"]'), 170);
    },
    async play() {
      await tap(need('#st-morning [data-path="ex:cat-cow.name"]'));
      await rest(600);
      await type(need<HTMLTextAreaElement>('.text-edit__input'), t('кішка-корова стоячи'));
      await rest(300);
      await tap(need('.text-edit [data-answer="done"]'));
      await rest(800);
      await settle();
      await tap(need('[data-part="accent"]'));
      await rest(500);
      // one of those on screen: the rest are behind a swipe
      await tap(seen('[data-act="accent"]')[5]!);
      await rest(700);
      await tap(need('[data-act="save"]'));
      await rest(1500);
    },
  },
  ai: {
    async prepare() {
      await toSettings();
      top(await openPart('ai'), 60);
    },
    async play() {
      await tap(need('[data-act="copy-prompt"]'));
      await rest(800);
      await tap(need('[data-act="copy-settings"]'));
      await rest(1100);
      await settle();
      const field = need<HTMLTextAreaElement>('[data-input="paste"]');
      await tap(field);
      field.value = aiAnswer(phone.copied());
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await rest(600);
      await tap(need('[data-act="apply"]'));
      await rest(500);
      await settle();
      await glideTo(need('[data-paste-result]'), 160);
      await rest(1200);
      await tap(need('[data-paste-act="save-copy"]'));
      await rest(1600);
    },
  },
  access: {
    async prepare() {
      await toSettings();
      top(await openPart('access'), 60);
    },
    async play() {
      const row = (key: string) => need(`[data-act="access"][data-key="${key}"]`).closest('label')!;
      await tap(row('largerText'));
      await rest(1300);
      await tap(row('noMotion'));
      await rest(800);
      await tap(need('[data-act="save"]'));
      await rest(1400);
    },
  },
  filter: {
    async prepare() {
      await toHistory();
      top(need('[data-filter="open"]'), 300);
    },
    async play() {
      await tap(need('[data-filter="open"]'));
      await rest(800);
      await tap(byText('.filter-sheet__item', t('тренування')));
      await rest(700);
      await tap(need('.filter-sheet__show'));
      await rest(700);
      await glideTo(need('[data-filter="open"]'), 20);
      await rest(1600);
    },
  },
  order: {
    async prepare() {
      await toSettings();
      top(await openPart('order'));
    },
    async play() {
      const rows = seen('.st-ord[data-family]');
      await dragRow(rows[3]!, rows[1]!.getBoundingClientRect().top + 6);
      await rest(1100);
      await tap(need('[data-act="save"]'));
      await rest(1400);
    },
  },
  export: {
    async prepare() {
      await toSettings();
      await openPart('backup');
      top(need('[data-act="export-pdf"]'), 380);
    },
    async play() {
      await tap(need('[data-act="export-pdf"]'));
      await rest(1000);
      await tap(need('[data-period="month"]'));
      await rest(700);
      await tap(byText('.export-sheet .filter-sheet__item', t('тренування')));
      await rest(1400);
    },
  },
  daytime: {
    open: 'dw',
    prepare: () => top(need('.dw-timers'), 200),
    async play() {
      await timed(() => need('.dw-timers [data-act="sw"]'));
      await rest(900);
      await tap(need('.dw-timers [data-act="more-dw"]'));
      await rest(1400);
    },
  },
  portion: {
    open: 'food',
    prepare: () => top(need('[data-act="meal-add"]'), 260),
    async play() {
      await tap(need('[data-act="meal-add"]'));
      await rest(800);
      await type(input('[data-food="name"]'), t('овочеве рагу'));
      await rest(600);
      await tap(need('[data-food="portion-note"]'));
      await rest(600);
      await type(need<HTMLTextAreaElement>('.text-edit__input'), t('тарілка, 300 г'));
      await rest(300);
      await tap(need('.text-edit [data-answer="done"]'));
      await rest(900);
      await settle();
      await tap(need('[data-food="save"]'));
      await rest(1400);
    },
  },
  every: {
    async prepare() {
      await toSettings();
      await openPart('wellbeing');
      need('#st-wellbeing [data-act="inner"][data-id="k:number"]').click();
      await sleep(SCREEN_MS);
      top(need(WEIGHT_EVERY), 220);
    },
    async play() {
      await tap(need(WEIGHT_EVERY));
      await rest(600);
      await type(need<HTMLTextAreaElement>('.text-edit__input'), '7');
      await rest(300);
      await tap(need('.text-edit [data-answer="done"]'));
      await rest(800);
      await settle();
      await tap(need('[data-act="save"]'));
      await rest(1500);
    },
  },
});
