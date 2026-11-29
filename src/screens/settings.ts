import { ACCENTS, type Accent } from '../domain/accents';
import type { PasteAct, PasteView } from '../app/paste-flow';
import type { ExportTab } from '../domain/export';
import { plural } from '../domain/numbers';
import type { Slot } from '../domain/sections-edit';
import {
  ACCESSIBILITY_KEYS, ACTIVITY_KINDS, type AccessibilityKey, type ActivityKind, type Moment, type PulseSeconds, type Settings, type Tracker,
} from '../domain/settings';
import { esc } from '../ui/html';
import { iconSvg } from '../ui/icons';
import { withGrip } from '../ui/grip';
import { wireDrag, type DropTarget } from './drag';
import { motionFor } from './settings-motion';
import { FOOTER, part, wireRestore } from './parts';
import { pasteActOf, pasteResultBox, showPasteResult } from './paste-result';
import { act, checkbox, daysSlider, destructive, secondary, tertiary } from './settings-bits';
import {
  daytimeBody, KIND_NAMES, morningBody, movementBody, QUESTIONS, sectionMetas, wellbeingBody, workoutBody, type EditKind, type SectionsView,
} from './settings-sections';
import { goalKinds } from '../domain/progress';
import { cardsBody, layoutMetas, orderBody } from './settings-layout';
import { t } from '../i18n/lang';
import { foodMeta, foodSettingsBody, type FoodSwitch, type FoodView } from '../food/food-settings';
import { key, onlyNumber, type FoodNumber } from '../food/food';

/** Shown only with two or more sections ticked: with one, «any» and «all» are the same (Нитка, 2026-11-19). */
export const GOAL_ANY = t('будь-яка активність зараховує день');

/*
 * «налаштування» (Figma screen/edit-profile 186:3278): the parts goal,
 * phrase, accent, «доступність», «самопочуття» and the four sections
 * (stage 6d, screens/settings-sections.ts), the AI, copy and export,
 * deleting. Each part is `accordion/trigger` (group) + `group/section-body`,
 * closed until opened, with a line of what it holds while closed («бета
 * 0.81»). The bar is navigation `edit-profile`: 💾 ✕. Texts: COPY.md
 * «Settings» and «Added 2026-11-08 in Figma».
 */

export type PartId = 'goal' | 'phrase' | 'accent' | 'access' | 'order' | 'cards' | 'wellbeing' | 'morning' | 'daytime' | 'workout' | 'movement' | 'food' | 'ai' | 'backup' | 'delete';

export interface SettingsState {
  /** The settings as edited, not saved yet. */
  readonly settings: Settings;
  readonly open: ReadonlySet<PartId>;
  /** The phone's «reduce motion»: animations are off whatever the checkboxes say. */
  readonly motionReduced: boolean;
  readonly backupLine: string;
  readonly exportTab: ExportTab;
  /** What is in the paste field, kept over a redraw. */
  readonly pasted: string;
  /** What «застосувати» answered. */
  readonly pasteView: PasteView;
  readonly sections: SectionsView;
  /** The page holds changes that 💾 has not kept yet (F-02). */
  readonly unsaved: boolean;
  /** «їжа»: the AI import field and what it answered. */
  readonly food: FoodView;
}

export type AddWhat = 'tracker' | 'level' | 'zone' | 'session' | 'movement' | 'exercise';

/** What a tap asks for; the page decides. Values come from the markup's data attributes. */
export type SettingsAct =
  | { readonly act: 'part'; readonly part: PartId }
  | { readonly act: 'goal-on'; readonly on: boolean }
  | { readonly act: 'goal-kind'; readonly on: boolean; readonly kind: ActivityKind }
  | { readonly act: 'goal-any'; readonly on: boolean }
  | { readonly act: 'goal-days'; readonly delta: number }
  | { readonly act: 'phrase'; readonly index: number }
  | { readonly act: 'phrase-rm'; readonly index: number }
  | { readonly act: 'phrase-add' | 'save' | 'close' | 'copy-prompt' | 'copy-settings' | 'apply' | 'backup' | 'export-ai' | 'export-json' | 'export-pdf' | 'delete-records' | 'delete-all' }
  | { readonly act: 'pick-start' | 'pick-done' | 'pick-cancel' }
  | { readonly act: 'paste-act'; readonly name: PasteAct }
  | { readonly act: 'accent'; readonly accent: Accent }
  | { readonly act: 'access'; readonly key: AccessibilityKey; readonly on: boolean }
  | { readonly act: 'card-home'; readonly card: string; readonly on: boolean }
  | { readonly act: 'timer'; readonly tracker: string; readonly on: boolean }
  | { readonly act: 'timer-length'; readonly tracker: string; readonly seconds: PulseSeconds }
  | { readonly act: 'export-tab'; readonly tab: ExportTab }
  | { readonly act: 'edit'; readonly path: string; readonly edit: EditKind; readonly label: string }
  | { readonly act: 'rm'; readonly slot: Slot }
  | { readonly act: 'inner'; readonly id: string }
  | { readonly act: 'add'; readonly what: AddWhat; readonly kind: Tracker['kind']; readonly list: string }
  /** `toggle`: from ⋯, whose second tap closes the menu (wave 7a); a long press only opens it. */
  | { readonly act: 'menu'; readonly slot: Slot; readonly family: string; readonly toggle?: boolean }
  | { readonly act: 'menu-item'; readonly key: string }
  | { readonly act: 'ask'; readonly path: string; readonly moment: Moment; readonly on: boolean }
  | { readonly act: 'timed'; readonly path: string; readonly on: boolean }
  | { readonly act: 'wfield'; readonly path: string; readonly field: string; readonly on: boolean }
  | { readonly act: 'wtimer'; readonly path: string; readonly on: boolean }
  | { readonly act: 'mfield'; readonly path: string; readonly field: string; readonly on: boolean }
  | { readonly act: 'kind-on'; readonly kind: ActivityKind; readonly on: boolean }
  | { readonly act: 'target'; readonly kind: ActivityKind; readonly delta: number }
  | { readonly act: 'pick'; readonly slot: Slot }
  | { readonly act: 'drop'; readonly from: Slot; readonly target: DropTarget }
  | { readonly act: 'food-on'; readonly key: FoodSwitch; readonly on: boolean }
  | { readonly act: 'food-ref'; readonly key: FoodNumber; readonly value: string }
  | { readonly act: 'food-dish'; readonly index: number }
  | { readonly act: 'food-paste'; readonly text: string }
  | { readonly act: 'food-dish-add' | 'food-prompt' | 'food-import' };

export interface SettingsActions {
  act(action: SettingsAct): void;
  paste(text: string): void;
  restore(file: File): void;
  /** A dragged entry is up: a short vibration, if allowed. */
  lifted(): void;
  /** A tap anywhere hid the «затисни» tip until the settings are opened again. */
  tipHushed?(): void;
}

/* COPY.md: accent names; blue is «синій» since sky took «блакитний» (2026-11-12). */
export const ACCENT_NAMES: Record<Accent, string> = {
  gray: t('сірий'), orange: t('помаранчевий'), pink: t('рожевий'), magenta: t('пурпуровий'), purple: t('фіолетовий'),
  violet: t('лавандовий'), blue: t('синій'), sky: t('блакитний'), cyan: t('бірюзовий'), mint: t('мʼятний'), green: t('зелений'),
};

/* ACCESSIBILITY.md and Figma section/accessibility; «вимкнути звук» added by Olesia 2026-11-10. */
const ACCESS_LABELS: Record<AccessibilityKey, string> = {
  noMotion: t('вимкнути всі анімації'),
  noBackgroundMotion: t('вимкнути фонові анімації (ASCII)'),
  noVibration: t('вимкнути тактильний відгук'),
  noSound: t('вимкнути звук'),
  largerTargets: t('збільшити зони натискання'),
  largerText: t('збільшити розмір тексту'),
  mirrored: t('віддзеркалити нижню панель'),
  keepToasts: t('вимкнути зникання повідомлень'),
  showDots: t('показувати ⋯ біля пунктів, що потребують затискання'),
};
/* Small text under a checkbox whose name needs it (Olesia, 2026-11-15: words that work without «тост»). */
const ACCESS_HINTS: Partial<Record<AccessibilityKey, string>> = {
  keepToasts: t('повідомлення внизу екрана лишаються, поки не натиснеш ×'),
};
/* The closed part's line (Figma layer 347:9003: «без анімацій, більші зони натискання»); Нитка's words for the rest. */
export const ACCESS_SHORT: Record<AccessibilityKey, string> = {
  noMotion: t('без анімацій'),
  noBackgroundMotion: t('без фонових анімацій'),
  noVibration: t('без тактильного відгуку'),
  noSound: t('без звуку'),
  largerTargets: t('більші зони натискання'),
  largerText: t('більший текст'),
  mirrored: t('дзеркальна панель'),
  keepToasts: t('повідомлення не зникають'),
  showDots: t('видно ⋯'),
};
const MOTION_KEYS: readonly AccessibilityKey[] = ['noMotion', 'noBackgroundMotion'];

const DAYS = ['день', 'дні', 'днів'] as const;
const PHRASES = ['фраза', 'фрази', 'фраз'] as const;

/**
 * E-14 (Olesia, 2026-11-18): the 12 parts stand in groups with a background
 * of their own; a group never folds, every part stays in sight. Names and
 * what goes where: Нитка's proposal, Olesia may change them.
 */
export const GROUPS: readonly (readonly [id: string, name: string, parts: readonly PartId[]])[] = [
  ['tracked', t('що відстежую'), ['wellbeing', 'morning', 'daytime', 'workout', 'movement', 'food', 'goal']],
  ['look', t('вигляд і доступність'), ['accent', 'phrase', 'access', 'order', 'cards']],
  ['data', t('дані'), ['ai', 'backup', 'delete']],
];

/** One part: accordion/trigger (group) and its body; the line under the title only while closed. */
function partMarkup(id: PartId, title: string, meta: string, open: boolean, body: () => string): string {
  return `
    <section class="st-part" aria-labelledby="st-${id}-title">
      <h3 class="st-part__heading">
        <button type="button" class="ctl accordion accordion--group" id="st-${id}-title" data-part="${id}" aria-expanded="${open}" aria-controls="st-${id}">
          <span class="accordion__title">${title}</span><span class="accordion__icon">${iconSvg(open ? 'remove' : 'add')}</span>${
  !open && meta ? `<span class="accordion__meta">${esc(meta)}</span>` : ''}
        </button>
      </h3>
      <div class="st-part__body" id="st-${id}"${open ? '' : ' hidden'}>${open ? body() : ''}</div>
    </section>`;
}

/* ---- the parts ---- */

function goalBody({ goal, ...settings }: Settings): string {
  const on = ACTIVITY_KINDS.filter((kind) => settings[kind].enabled);
  const details = `
      <div class="st-indent">
        <p class="t-2nd-bold">${t('що треба виконати, щоб день зарахувався')}</p>
        ${on.map((kind) => checkbox(KIND_NAMES[kind], goal.done.includes(kind), `${act('goal-kind')} data-kind="${kind}"`)).join('')}
        ${goalKinds({ goal, ...settings }).length > 1 ? checkbox(GOAL_ANY, goal.any, act('goal-any')) : ''}
        ${daysSlider({ label: t('ціль: днів на тиждень'), value: goal.days, name: 'goal-days', spoken: t('днів на тиждень') })}
      </div>`;
  return `${checkbox(t('рахувати тижневу ціль'), goal.enabled, act('goal-on'))}${goal.enabled ? details : ''}`;
}

function phraseBody(settings: Settings): string {
  const rows = settings.encouragement.map((phrase, i) => `
      <div class="st-row">
        <button type="button" class="ctl st-text t-1st-regular" ${act('phrase', `data-index="${i}"`)}>${esc(phrase)}</button>
        <button type="button" class="ctl icon-btn icon-btn--secondary icon-btn--small" ${act('phrase-rm', `data-index="${i}"`)} aria-label="${t('видалити:')} ${esc(phrase)}">${iconSvg('close')}</button>
      </div>`);
  return `${rows.join('')}<div class="st-end">${tertiary(t('додати фразу'), act('phrase-add'))}</div>`;
}

function accentBody(settings: Settings): string {
  const swatch = (accent: Accent) => `<button type="button" class="ctl swatch" data-swatch="${accent}" ${act('accent', `data-accent="${accent}"`)}
      aria-pressed="${settings.accent === accent}" aria-label="${ACCENT_NAMES[accent]}"><span class="swatch__dot"></span></button>`;
  return `<p class="t-3rd-regular muted">${t('гортай, щоб побачити всі')}</p>
      <div class="swatches" role="group" aria-label="${t('акцентний колір')}">${ACCENTS.map(swatch).join('')}</div>`;
}

function accessBody(settings: Settings, reduced: boolean): string {
  const row = (key: AccessibilityKey) => {
    const locked = reduced && MOTION_KEYS.includes(key);
    const hint = ACCESS_HINTS[key];
    return checkbox(ACCESS_LABELS[key], locked || settings.accessibility[key], `${act('access')} data-key="${key}"`, locked, hint ? [{ id: `access-${key}-hint`, text: hint }] : []);
  };
  const note = reduced ? `<p class="t-2nd-regular muted">${t('на телефоні ввімкнено «зменшити рух», тож анімації вимкнені.')}</p>` : '';
  return `${ACCESSIBILITY_KEYS.map(row).join('')}${note}`;
}

function aiBody(state: SettingsState): string {
  return `
      <p class="t-2nd-regular muted">${t('попроси свій ШІ змінити налаштування: скопіюй поточні, встав йому разом з промптом, а його відповідь — сюди. записи лишаться як були.')}</p>
      ${secondary(t('скопіювати промпт'), act('copy-prompt'))}
      ${secondary(t('скопіювати мої налаштування для ШІ'), act('copy-settings'))}
      <div class="paste">
        ${withGrip(`<textarea class="field paste__field" rows="3" aria-label="${t('відповідь ШІ')}" placeholder="${t('встав сюди відповідь ШІ')}" data-input="paste">${esc(state.pasted)}</textarea>`)}
        <button type="button" class="ctl btn btn--primary btn--wide" ${act('apply')}${state.pasted.trim() ? '' : ' disabled'}>${t('застосувати')}</button>
        ${pasteResultBox(state.pasteView)}
      </div>`;
}

function backupBody(state: SettingsState): string {
  const tab = (name: ExportTab, label: string) =>
    `<button type="button" class="ctl tab" ${act('export-tab', `data-tab="${name}"`)} aria-pressed="${state.exportTab === name}">${label}</button>`;
  // E-13: a copy, a JSON and a PDF carry the same health data as the text for an AI, so the warning covers all three buttons
  const warning = state.exportTab === 'records'
    ? `<p class="t-2nd-bold st-warning">${t('записи — це дані про твоє здоровʼя. надсилай їх лише тим, кому довіряєш; у чаті з ШІ вони потрапляють до стороннього сервісу.')}</p>` : '';
  // A-07: «відновити з копії» lives here, right under «зберегти копію», not in «налаштування через ШІ»
  return `
      <div class="st-backup">
        <p class="t-3rd-regular muted" data-backup-line>${esc(state.backupLine)}</p>
        <div>${tertiary(t('зберегти копію'), act('backup'))}</div>
        <div>${tertiary(t('відновити з копії'), 'data-restore')}</div>
        <input type="file" accept=".json,application/json,text/plain" hidden data-restore-file />
      </div>
      <p class="t-2nd-regular muted">${t('копія — один файл з усіма записами й налаштуваннями. з нього все відновиться на новому телефоні.')}</p>
      <p class="t-2nd-bold st-warning">${t('у копії всі записи про здоровʼя.')}</p>
      <h4 class="t-2nd-bold">${t('експорт')}</h4>
      <div class="segmented" role="group" aria-label="${t('що експортувати')}">${tab('records', t('записи'))}${tab('exercises', t('вправи'))}</div>
      ${warning}
      ${secondary(t('скопіювати для ШІ'), act('export-ai'))}
      ${secondary(t('зберегти JSON'), act('export-json'))}
      ${secondary(t('зберегти PDF'), act('export-pdf'))}`;
}

function deleteBody(): string {
  return `
      <div class="st-backup">
        <p class="t-2nd-bold">${t('спершу збережи копію.')}</p>
        <div>${tertiary(t('зберегти копію'), act('backup'))}</div>
      </div>
      <div>${destructive(t('видалити тільки записи'), act('delete-records'))}</div>
      <div>${destructive(t('стерти все разом з налаштуваннями'), act('delete-all'))}</div>
      <p class="t-2nd-regular muted">${t('після натискання зʼявиться вікно з підтвердженням. утримувати нічого не треба.')}</p>`;
}

/* ---- the lines of closed parts ---- */

function accessMeta(settings: Settings, reduced: boolean): string {
  const on = ACCESSIBILITY_KEYS.filter((key) => settings.accessibility[key] || (reduced && MOTION_KEYS.includes(key)));
  return on.length ? on.map((key) => ACCESS_SHORT[key]).join(', ') : t('стандартно');
}

function metas(state: SettingsState): Record<PartId, string> {
  const { settings } = state;
  const { goal, encouragement } = settings;
  const fields = settings.trackers.length;
  const sections = sectionMetas(settings);
  const layout = layoutMetas(settings);
  return {
    goal: goal.enabled ? `${goal.days} ${plural(goal.days, DAYS)} ${t('на тиждень')}${goal.any && goalKinds(settings).length > 1 ? t(', будь-яка активність') : ''}` : t('вимкнено'),
    phrase: `${encouragement.length} ${plural(encouragement.length, PHRASES)}`,
    accent: ACCENT_NAMES[settings.accent],
    access: accessMeta(settings, state.motionReduced),
    order: layout.order,
    cards: layout.cards,
    wellbeing: `${fields} ${plural(fields, QUESTIONS)}`,
    morning: sections.morningWarmup,
    daytime: sections.daytimeWarmup,
    workout: sections.workout,
    movement: sections.movement,
    food: foodMeta(settings.food),
    ai: '',
    backup: state.backupLine,
    delete: '',
  };
}

function markup(state: SettingsState): string {
  const { settings } = state;
  const ctx = { settings, view: state.sections };
  const meta = metas(state);
  const parts: Record<PartId, [string, () => string]> = {
    goal: [t('тижнева ціль'), () => goalBody(settings)],
    phrase: [t('підбадьорлива фраза'), () => phraseBody(settings)],
    accent: [t('акцентний колір'), () => accentBody(settings)],
    access: [t('доступність'), () => accessBody(settings, state.motionReduced)],
    order: [t('порядок секцій'), () => orderBody(ctx)],
    cards: [t('картки підсумків'), () => cardsBody(ctx)],
    wellbeing: [t('самопочуття'), () => wellbeingBody(ctx)],
    morning: [t('ранкова розминка'), () => morningBody(ctx)],
    daytime: [t('денна розминка'), () => daytimeBody(ctx)],
    workout: [t('тренування'), () => workoutBody(ctx)],
    movement: [t('рух'), () => movementBody(ctx)],
    food: [t('їжа'), () => foodSettingsBody(settings.food, state.food)],
    ai: [t('налаштування через ШІ'), () => aiBody(state)],
    backup: [t('копія й експорт'), () => backupBody(state)],
    delete: [t('видалення'), deleteBody],
  };
  const group = ([gid, name, ids]: (typeof GROUPS)[number]) => `
      <section class="settings__group" aria-labelledby="settings-group-${gid}">
        <h2 class="settings__group-title t-2nd-bold" id="settings-group-${gid}">${name}</h2>
        ${ids.map((id) => partMarkup(id, parts[id][0], meta[id], state.open.has(id), parts[id][1])).join('')}
      </section>`;
  return `
    <div class="settings">
      <h1 class="visually-hidden">${t('налаштування')}</h1>
      <div class="settings__intro">
        <p class="t-2nd-regular">${t('натисни на будь-який текст, щоб змінити його. коли закінчиш — збережи внизу.')}</p>
        <p class="t-2nd-regular muted">${t('усе всередині розділів можна перетягувати: вправи, рівні, питання. затисни запис і веди: так міняється порядок, а вправа може переїхати в інший рівень чи тренування.')}</p>
        <p class="t-2nd-regular muted">${state.settings.accessibility.showDots
    ? t('без перетягування: натисни ⋯ біля запису або затисни запис.')
    : t('без перетягування: затисни запис.')}</p>
      </div>
      <div class="settings__parts">${GROUPS.map(group).join('')}</div>
      ${FOOTER}
    </div>
    <nav class="bar bar--edit" aria-label="${t('навігація')}">
      ${saveButton(state.unsaved)}
      <button type="button" class="ctl icon-btn icon-btn--secondary bar__menu" ${act('close')} aria-label="${t('закрити налаштування')}">${iconSvg('close')}</button>
    </nav>`;
}

/** 💾; with changes not saved yet it carries a dot, and a screen reader hears «є незбережені зміни» after its name (F-02). */
function saveButton(unsaved: boolean): string {
  const mark = unsaved ? ' bar__menu--unsaved' : '';
  const note = unsaved ? ' aria-describedby="unsaved-note"' : '';
  return `<button type="button" class="ctl icon-btn icon-btn--secondary bar__menu${mark}" ${act('save')} aria-label="${t('зберегти налаштування')}"${note}>${iconSvg('save')}</button>${
    unsaved ? `<span class="visually-hidden" id="unsaved-note">${t('є незбережені зміни')}</span>` : ''}`;
}

/* ---- taps ---- */

type Read = (element: HTMLElement, checked: boolean) => SettingsAct;

const d = (element: HTMLElement, name: string) => String(element.dataset[name]);
const slot = (el: HTMLElement): Slot => ({ list: d(el, 'list'), index: Number(d(el, 'index')) });

/** Turns a tapped element into what it asks for. */
const READ: Record<string, Read> = {
  'goal-on': (_, on) => ({ act: 'goal-on', on }),
  'goal-kind': (el, on) => ({ act: 'goal-kind', on, kind: d(el, 'kind') as ActivityKind }),
  'goal-any': (_, on) => ({ act: 'goal-any', on }),
  'goal-days': (el) => ({ act: 'goal-days', delta: Number(d(el, 'delta')) }),
  phrase: (el) => ({ act: 'phrase', index: Number(d(el, 'index')) }),
  'phrase-rm': (el) => ({ act: 'phrase-rm', index: Number(d(el, 'index')) }),
  accent: (el) => ({ act: 'accent', accent: d(el, 'accent') as Accent }),
  access: (el, on) => ({ act: 'access', key: d(el, 'key') as AccessibilityKey, on }),
  'card-home': (el, on) => ({ act: 'card-home', card: d(el, 'card'), on }),
  timer: (el, on) => ({ act: 'timer', tracker: d(el, 'tracker'), on }),
  'timer-length': (el) => ({ act: 'timer-length', tracker: d(el, 'tracker'), seconds: Number(d(el, 'seconds')) as PulseSeconds }),
  'export-tab': (el) => ({ act: 'export-tab', tab: d(el, 'tab') as ExportTab }),
  edit: (el) => ({ act: 'edit', path: d(el, 'path'), edit: d(el, 'edit') as EditKind, label: d(el, 'label') }),
  rm: (el) => ({ act: 'rm', slot: slot(el) }),
  inner: (el) => ({ act: 'inner', id: d(el, 'id') }),
  add: (el) => ({ act: 'add', what: d(el, 'what') as AddWhat, kind: d(el, 'kind') as Tracker['kind'], list: d(el, 'list') }),
  menu: (el) => ({ act: 'menu', slot: slot(el), family: d(el, 'family'), toggle: true }),
  'menu-item': (el) => ({ act: 'menu-item', key: d(el, 'key') }),
  ask: (el, on) => ({ act: 'ask', path: d(el, 'path'), moment: d(el, 'moment') as Moment, on }),
  timed: (el, on) => ({ act: 'timed', path: d(el, 'path'), on }),
  wfield: (el, on) => ({ act: 'wfield', path: d(el, 'path'), field: d(el, 'field'), on }),
  wtimer: (el) => ({ act: 'wtimer', path: d(el, 'path'), on: d(el, 'on') === 'true' }),
  mfield: (el, on) => ({ act: 'mfield', path: d(el, 'path'), field: d(el, 'field'), on }),
  'kind-on': (el, on) => ({ act: 'kind-on', kind: d(el, 'kind') as ActivityKind, on }),
  target: (el) => ({ act: 'target', kind: d(el, 'kind') as ActivityKind, delta: Number(d(el, 'delta')) }),
  pick: (el) => ({ act: 'pick', slot: slot(el) }),
  'food-on': (el, on) => ({ act: 'food-on', key: d(el, 'key') as FoodSwitch, on }),
  'food-dish': (el) => ({ act: 'food-dish', index: Number(d(el, 'index')) }),
};

/** A tap on a part's title or on a button with `data-act`. */
function tapped(target: Element): SettingsAct | null {
  const trigger = target.closest<HTMLElement>('[data-part]');
  if (trigger) return { act: 'part', part: trigger.dataset.part as PartId };
  const pasteAct = pasteActOf(target);
  if (pasteAct) return { act: 'paste-act', name: pasteAct };
  const button = target.closest<HTMLElement>('button[data-act]');
  if (!button) return null;
  const name = d(button, 'act');
  return READ[name]?.(button, false) ?? { act: name } as SettingsAct;
}

/** Typing: a days slider moved by itself, or text in the paste field. */
function typed(host: HTMLElement, input: HTMLInputElement, actions: SettingsActions): void {
  const moved = Number(input.value) - Number(input.defaultValue);
  if (input.dataset.input === 'goal-days') return actions.act({ act: 'goal-days', delta: moved });
  if (input.dataset.input === 'target') return actions.act({ act: 'target', kind: d(input, 'kind') as ActivityKind, delta: moved });
  if (input.dataset.input === 'food-find') return findDishes(host, input.value);
  if (input.dataset.input === 'food-paste') {
    actions.act({ act: 'food-paste', text: input.value });
    part<HTMLButtonElement>(host, '[data-act="food-import"]').disabled = input.value.trim() === '';
    return;
  }
  if (input.dataset.input === 'food-ref') {
    // only numbers get in (Olesia, 2026-11-23)
    const clean = onlyNumber(input.value);
    part<HTMLElement>(host, '[data-ref-note]').hidden = clean === input.value;
    if (clean !== input.value) input.value = clean;
    input.style.setProperty('--len', String(input.value.length));
  }
  // checkboxes say «input» too: only the paste field is text
  if (input.dataset.input !== 'paste') return;
  actions.paste(input.value);
  // the result shown spoke about the text before this change
  showPasteResult(host, { kind: 'none' });
  part<HTMLButtonElement>(host, '[data-act="apply"]').disabled = input.value.trim() === '';
}

/** «мої страви»: the search hides the dishes that don't match, without drawing the page anew. */
function findDishes(host: HTMLElement, query: string): void {
  const q = key(query);
  for (const item of host.querySelectorAll<HTMLElement>('[data-dish-name]')) item.hidden = q !== '' && !String(item.dataset.dishName).includes(q);
}

/** Does what a tap asks, then plays what moves on the page drawn anew. */
function actMoving(host: HTMLElement, actions: SettingsActions, action: SettingsAct): void {
  const after = motionFor(action, host);
  actions.act(action);
  after();
}

function wire(host: HTMLElement, actions: SettingsActions, state: SettingsState): void {
  host.addEventListener('click', (event) => {
    const action = tapped(event.target as Element);
    if (action) actMoving(host, actions, action);
  });
  // only checkboxes say «change» here: the paste field and the sliders are heard on «input»
  host.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.type === 'checkbox') actions.act(READ[d(input, 'act')]!(input, input.checked));
    // a guide line is kept when the field is left, so typing never redraws the page under the finger
    if (input.dataset.input === 'food-ref') actions.act({ act: 'food-ref', key: d(input, 'ref') as FoodNumber, value: input.value });
  });
  host.addEventListener('input', (event) => typed(host, event.target as HTMLInputElement, actions));
  // the «затисни» tip is a bubble that a tap anywhere hides, as on home; the tap still does what it was for
  host.addEventListener('pointerdown', () => {
    const tips = host.querySelectorAll('.tip');
    if (!tips.length) return;
    tips.forEach((tip) => tip.remove());
    actions.tipHushed?.();
  }, { capture: true });
  // an open menu closes with Escape
  host.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.sections.menu) actions.act({ act: 'menu-item', key: 'cancel' });
  });
  // «відновити з копії» is there while its part is open
  if (state.open.has('backup')) wireRestore(host, actions.restore);
  wireDrag(host, {
    drop: (from, target) => actions.act({ act: 'drop', from, target }),
    menu: (from, family) => actMoving(host, actions, { act: 'menu', slot: from, family }),
    lifted: actions.lifted,
  });
}

/**
 * Draws the page (again, after every change: the scroll and the focused
 * control stay; an open menu gets the focus).
 */
export function showSettings(host: HTMLElement, state: SettingsState, actions: SettingsActions): void {
  const focused = document.activeElement instanceof HTMLElement && host.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  const y = scrollY;
  host.innerHTML = `<div class="settings-screen">${markup(state)}</div>`;
  // listeners live on the new root, so a redraw drops the old ones with the old markup
  wire(part(host, '.settings-screen'), actions, state);
  const menu = host.querySelector<HTMLElement>('.st-menu button');
  if (menu) menu.focus({ preventScroll: true });
  else if (focused) host.querySelector<HTMLElement>(focused)?.focus({ preventScroll: true });
  scrollTo(0, y);
}

const FOCUS_KEYS = ['part', 'act', 'card', 'index', 'kind', 'key', 'accent', 'tracker', 'seconds', 'tab', 'input', 'path', 'list', 'id', 'moment', 'field', 'what', 'delta'];

/** A selector that finds the same control after a redraw. */
function focusKey(element: HTMLElement): string | null {
  const attrs = FOCUS_KEYS.filter((key) => element.dataset[key] !== undefined)
    .map((key) => `[data-${key}="${element.dataset[key]!.replace(/["\\]/g, '\\$&')}"]`);
  return attrs.length ? attrs.join('') : null;
}
