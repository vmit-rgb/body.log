import { askedAt as askedOn } from '../domain/asking';
import type { DayKey } from '../domain/dates';
import type { AddedExercise, Day, MovementLog } from '../domain/day';
import { formatLaps, formatSets, lastLaps, lastSets } from '../domain/history';
import { exerciseName as nameOf, MOMENT_TITLES, sessionName } from '../domain/journal';
import { lapRows, roundRows, setRows, type RoundsPart } from '../domain/log';
import { countLabel, formatNumber } from '../domain/numbers';
import { levelDone } from '../domain/progress';
import type {
  DaytimeGroup, Exercise, Level, Moment, MovementField, MovementKind, Settings, Source, Tracker, WarmupItem, WorkoutEntry, WorkoutField, WorkoutItem,
} from '../domain/settings';
import { esc, pipes, SEP_HTML } from '../ui/html';
import { iconSvg } from '../ui/icons';
import { smallUnits } from '../ui/units';
import { withGrip } from '../ui/grip';
import {
  formatCountdown, formatStopwatch, PULSE_SAYS, pulseQuestion, pulseRunning, pulseTime, runningTime, stopwatchState, type HomeSession, type PulseRun,
} from './session';
import { t } from '../i18n/lang';
import { formatHealth, hasHealth, HEALTH_NAME, SHORTCUT_LINK, SHORTCUT_RUN } from '../health/health';
import { hasNumbers, mealLine, mealTotals } from '../food/food';
import { daySummaryHtml, dishNamesHtml, totalsHtml } from '../food/food-markup';

/*
 * The inside of the home sections (Figma `activity/section` 112:4468 and its
 * parts), as HTML. Every text from the settings or the log goes through esc().
 * Buttons say what they do in `data-act`; screens/home.ts listens for them.
 * Texts: COPY.md (Home); behaviour: «бета 0.81» and ACCESSIBILITY.md.
 */

export interface SectionContext {
  readonly settings: Settings;
  readonly day: Day;
  readonly days: Readonly<Record<DayKey, Day>>;
  readonly session: HomeSession;
  /** Whether a tip for newcomers still shows (the person hasn't closed it on this phone). */
  readonly tipOpen?: ((id: string) => boolean) | undefined;
  /** iPhone only (beta 1.1.1): the «Здоровʼя» buttons in «рух»; `connected`, «підключити Здоровʼя» was pressed. */
  readonly health?: { readonly connected: boolean } | undefined;
}


const CHECK_IN = t('познач, як ти зараз. правильних відповідей тут немає.');
const AI_LINK = t('це посилання дав ШІ. перевір його, перш ніж повторювати.');

/** A key for things the session remembers about the day shown. */
const dayKey = (ctx: SectionContext, key: string) => `${ctx.day.date}|${key}`;

let ids = 0;
/** A fresh id for aria-controls; ids from the settings are not safe in selectors. */
const nextId = () => `p${++ids}`;

/** The key a new render finds a field by, to give it the focus back. */
const keyed = (key: string) => `data-key="${esc(key)}"`;
const muted = (text: string) => (text ? `<p class="t-2nd-regular muted">${esc(text)}</p>` : '');
const hint = (tracker: Tracker) => (tracker.hint ? `<p class="t-2nd-regular muted">${esc(tracker.hint)}</p>` : '');

const exerciseName = (ctx: SectionContext, id: string) => nameOf(ctx.settings, [ctx.day, ...Object.values(ctx.days)], id);
const exerciseById = (ctx: SectionContext, id: string): Exercise | undefined => ctx.settings.exercises.find((x) => x.id === id);

/** An accordion the session remembers; open unless closed (or `openFirst` says otherwise). */
function remembered(ctx: SectionContext, key: string, openFirst: boolean): boolean {
  return ctx.session.open.get(dayKey(ctx, key)) ?? openFirst;
}

function accordion(kind: 'group' | 'paragraph' | 'mini', title: string, memo: string, open: boolean, body: string, meta = ''): string {
  const id = nextId();
  return `
    <button type="button" class="ctl accordion accordion--${kind}" aria-expanded="${open}" aria-controls="${id}" data-memo="${esc(memo)}">
      <span class="accordion__title">${title}</span>${meta ? `<span class="accordion__meta">${meta}</span>` : ''}
    </button>
    <div class="acc-body acc-body--${kind}" id="${id}"${open ? '' : ' hidden'}>${body}</div>`;
}

function link(source: Source): string {
  if (source.type !== 'link') return '';
  const ai = source.by === 'ai'
    ? `<button type="button" class="ctl ai-mark" data-act="ai-tip" aria-label="${t('про посилання від ШІ')}" title="${AI_LINK}">*</button>` : '';
  return `<span class="ex-link"><a class="ctl btn btn--tertiary" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${t('посилання')}</a>${ai}</span>`;
}

/** «як робити» text: an empty line starts a new paragraph, a single line break stays (Olesia, MY-FIXES). */
export function howParagraphs(text: string, cls = 'how t-2nd-regular'): string {
  return text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).map((part) => `<p class="${cls}">${esc(part)}</p>`).join('');
}

function howTo(exercise: Exercise | undefined): string {
  if (!exercise || (!exercise.how && exercise.source.type !== 'link')) return '';
  return `${exercise.how ? `<div class="how-text">${howParagraphs(exercise.how)}</div>` : ''}${link(exercise.source)}`;
}

function howAccordion(ctx: SectionContext, memo: string, body: string, title = t('як робити')): string {
  return body ? `<div class="how-acc">${accordion('mini', title, dayKey(ctx, memo), remembered(ctx, memo, false), body)}</div>` : '';
}

/*
 * ---- tips for newcomers (waves 5, 5b, 5c): bubbles over the content that a tap anywhere
 * hides until the app is opened again; after three successes never again (Olesia, 2026-11-17) ----
 */

/* Нитка's drafts. */
export const SETS_TIP = 'sets';
const SETS_TIP_TEXT = t('зайвий підхід прибирає × праворуч від нього: натисни ×, а потім ✓.');
export const SLIDER_TIP = 'slider';
export const SLIDER_TIP_TEXT = t('значення запишеться, коли натиснеш «зберегти».');
export const REMOVE_TIP = 'remove';
/** Olesia, 2026-11-19: the tip names what goes: a round or lap («коло») or a set («підхід»). */
const removeTipText = (what: string) => `${t('× не стирає')} ${what} ${t('одразу: натисни ✓, щоб видалити.')}`;
export const ROUNDS_TIP = 'rounds';
const ROUNDS_TIP_TEXT = t('«ще раз» додає ще одне коло.');

/**
 * A bubble over the content (wave 5c): under its row it hangs from a
 * zero-height anchor, so it moves nothing. `above`: inside the slider's head,
 * over «зберегти», pointing down at it.
 */
export function tip(id: string, text: string, above = false): string {
  const bubble = `<div class="tip${above ? ' tip--above' : ''}" role="note" data-tip-id="${esc(id)}"><p class="t-3rd-regular tip__text">${text}</p></div>`;
  return above ? bubble : `<div class="tip-anchor">${bubble}</div>`;
}

const tipOpen = (ctx: SectionContext, id: string) => ctx.tipOpen?.(id) ?? false;

/** Under a row whose × has turned into ✓: what the ✓ does. `quiet` where the sets tip already says it. */
function armedTip(ctx: SectionContext, target: string, what: string, quiet = false): string {
  return !quiet && ctx.session.armed === dayKey(ctx, target) && tipOpen(ctx, REMOVE_TIP) ? tip(REMOVE_TIP, removeTipText(what)) : '';
}

/** The first slider with a value not saved yet gets the tip above its «зберегти» (one at a time). */
function firstDraft(ctx: SectionContext): string | undefined {
  const prefix = `${ctx.day.date}|`;
  return [...ctx.session.drafts.keys()].find((key) => key.startsWith(prefix));
}

/* ---- wellbeing questions (Figma tracker/field, tracker/yes-no, input/labeled) ---- */

interface Field { readonly key: string; readonly label: string; readonly value: string; readonly unit: string; readonly data: string }

/* Figma input/base number: [ 0000____ ] одиниці; --len tells the line where the digits end (ui/number-fill). */
function numberInput(field: Field): string {
  return `<span class="number__bracket" aria-hidden="true">[</span>
      <input class="number__input" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="${esc(field.label)}"
        value="${esc(field.value)}" style="--len: ${field.value.length}" ${keyed(field.key)} ${field.data} />
      <span class="number__bracket" aria-hidden="true">]</span>`;
}

function numberField(field: Field): string {
  return `
    <label class="number">${numberInput(field)}${field.unit ? `<span class="number__unit">${esc(field.unit)}</span>` : ''}</label>`;
}

/** input/base number-pair: [ ] / [ ] and one unit (both, when they differ). */
function numberPair(first: Field, second: Field): string {
  const unit = first.unit === second.unit ? first.unit : `${first.unit} / ${second.unit}`;
  return `
    <div class="number number--pair">
      <label class="number__half">${numberInput(first)}</label>
      <span class="number__slash" aria-hidden="true">/</span>
      <label class="number__half">${numberInput(second)}</label>
      <span class="number__unit">${esc(unit)}</span>
    </div>`;
}

function trackerData(moment: Moment, tracker: Tracker): string {
  return `data-moment="${moment}" data-tracker="${esc(tracker.id)}"`;
}

function scaleTracker(ctx: SectionContext, moment: Moment, tracker: Tracker & { kind: 'scale' }): string {
  const saved = ctx.day.t[moment]?.[tracker.id];
  const key = dayKey(ctx, `slide|${moment}|${tracker.id}`);
  const draft = ctx.session.drafts.get(key)?.value;
  const value = typeof saved === 'number' ? saved : draft;
  const locked = typeof saved === 'number';
  const state = locked ? ' tracker--locked' : value === undefined ? ' tracker--unset' : '';
  return `
    <div class="tracker tracker--scale${state}">
      <div class="tracker__head">
        <span class="t-1st-semibold tracker__name">${esc(tracker.name || t('без назви'))}</span>
        <span class="tracker__value t-3rd-semibold" aria-live="polite">${value === undefined ? '' : `${formatNumber(value)}/${formatNumber(tracker.max)}`}</span>${
          sliderAction(locked, draft !== undefined, trackerData(moment, tracker))}${
          !locked && draft !== undefined && firstDraft(ctx) === key && tipOpen(ctx, SLIDER_TIP) ? tip(SLIDER_TIP, SLIDER_TIP_TEXT, true) : ''}
      </div>
      ${sliderRow({ tracker, key, value, locked, data: trackerData(moment, tracker) })}
      ${hint(tracker)}
    </div>`;
}

/** «скинути» on a saved value, «зберегти» on a draft, nothing on an empty slider. */
function sliderAction(locked: boolean, drafted: boolean, data: string): string {
  if (locked) return `<button type="button" class="ctl btn btn--tertiary" data-act="slide-reset" ${data}>${t('скинути')}</button>`;
  return drafted ? `<button type="button" class="ctl btn btn--tertiary" data-act="slide-save" ${data}>${t('зберегти')}</button>` : '';
}

interface SliderRow { readonly tracker: Tracker & { kind: 'scale' }; readonly key: string; readonly value: number | undefined; readonly locked: boolean; readonly data: string }

/** − slider + (tracker/field, 2026-11-08); a saved value locks all three. */
function sliderRow({ tracker, key, value, locked, data }: SliderRow): string {
  const name = esc(tracker.name || t('без назви'));
  const off = locked ? ' disabled' : '';
  const step = (delta: number, label: string, icon: 'add' | 'remove') => `<button type="button" class="ctl icon-btn icon-btn--secondary" data-act="slide-step"
    data-delta="${delta}" data-min="${tracker.min}" data-max="${tracker.max}" ${data} aria-label="${label}: ${name}"${off}>${iconSvg(icon)}</button>`;
  const spoken = value === undefined ? t('не записано') : `${formatNumber(value)} ${t('з')} ${formatNumber(tracker.max)}`;
  return `
    <div class="slider-row">${step(-1, t('менше'), 'remove')}
      <input type="range" class="slider" min="${tracker.min}" max="${tracker.max}" step="1" value="${value ?? tracker.min}"
        aria-label="${name}" aria-valuetext="${spoken}" ${keyed(key)} data-input="slide" ${data}${off} />${step(1, t('більше'), 'add')}
    </div>`;
}

function yesNoTracker(ctx: SectionContext, moment: Moment, tracker: Tracker): string {
  const checked = ctx.day.t[moment]?.[tracker.id] === 'yes';
  return `
    <div class="tracker">
      <label class="ctl checkbox"><input class="checkbox__input" type="checkbox" data-input="yesno" ${trackerData(moment, tracker)}
        ${keyed(dayKey(ctx, `yes|${moment}|${tracker.id}`))}${checked ? ' checked' : ''} /><span class="checkbox__box" aria-hidden="true"></span>
        <span class="checkbox__label t-1st-semibold">${esc(tracker.name || t('без назви'))}</span></label>${hint(tracker)}
    </div>`;
}

/**
 * A one-number tracker with the pulse timer (wave 6; Olesia, MY-FIXES and
 * 2026-11-15): the field and «уд/хв» on one row, the timer on the next. ▶
 * moves the timer to the right of its row and the «скільки ударів» field comes
 * on the left; when the count ends «готово» and «скасувати» take the timer's
 * place. The number itself is corrected in its field: no ✓, no ×.
 */
function timedTracker(ctx: SectionContext, moment: Moment, tracker: Tracker & { kind: 'number' }): string {
  const own = ctx.session.pulse;
  const run = own?.key === pulseKey(ctx, moment, tracker) ? own : null;
  const data = trackerData(moment, tracker);
  const [field] = trackerFields(ctx, moment, tracker);
  const busy = pulseRunning(run) || run?.phase === 'beats';
  return `
    <div class="tracker pulse" data-pulse ${data}>
      <div class="labeled"><span class="t-1st-semibold labeled__name">${esc(tracker.name || t('без назви'))}</span><div class="labeled__fields">${numberField(field!)}</div></div>
      <div class="pulse__row${busy ? ' pulse__row--busy' : ''}">${busy ? beatsField(run!) : ''}${
        run?.phase === 'beats' ? pulseEnd(data) : pulseTimer(ctx, moment, tracker, run)}</div>${pulseNote(run)}${hint(tracker)}
    </div>`;
}

function trackerFields(ctx: SectionContext, moment: Moment, tracker: Tracker & { kind: 'number' | 'numbers' }): Field[] {
  const saved = ctx.day.t[moment]?.[tracker.id];
  const values = Array.isArray(saved) ? saved : [typeof saved === 'number' ? saved : null];
  const units = tracker.kind === 'numbers' ? tracker.units : [tracker.unit];
  const name = tracker.name || t('без назви');
  return units.map((unit, i): Field => ({
    key: dayKey(ctx, `num|${moment}|${tracker.id}|${i}`),
    label: numberLabel(name, units.length, i, unit),
    value: formatNumber(values[i] ?? null),
    unit,
    data: `data-input="number" ${trackerData(moment, tracker)} data-i="${i}" data-n="${units.length}"`,
  }));
}

function numbersTracker(ctx: SectionContext, moment: Moment, tracker: Tracker & { kind: 'number' | 'numbers' }): string {
  const parts = trackerFields(ctx, moment, tracker);
  const fields = parts.length === 2 ? [numberPair(parts[0]!, parts[1]!)] : parts.map(numberField);
  return `
    <div class="tracker">
      <div class="labeled"><span class="t-1st-semibold labeled__name">${esc(tracker.name || t('без назви'))}</span><div class="labeled__fields">${fields.join('')}</div></div>${hint(tracker)}
    </div>`;
}

/* ---- pulse timer (Figma tracker/pulse-timer 398:11959; COPY.md «Pulse timer»; as the stopwatch, Olesia 2026-11-12) ---- */

export const pulseKey = (ctx: SectionContext, moment: Moment, tracker: Tracker) => dayKey(ctx, `pulse|${moment}|${tracker.id}`);

/** ▶ waits, ■ gets ready or counts (and cancels); no ✓ or ↻ any more (wave 6). */
type PulseState = 'default' | 'running';

const PULSE_LABELS: Record<PulseState, (seconds: number) => string> = {
  default: (seconds) => `${t('запустити таймер,')} ${seconds} ${t('с')}`,
  running: () => t('зупинити й скасувати'),
};

/** The button and the time, as the stopwatch. Its key keeps the focus on it when the row rebuilds. */
function pulseTimer(ctx: SectionContext, moment: Moment, tracker: Tracker & { kind: 'number' }, run: PulseRun | null): string {
  const target = `pulse|${moment}|${tracker.id}`;
  const key = dayKey(ctx, target);
  const state: PulseState = pulseRunning(run) ? 'running' : 'default';
  const seconds = tracker.timer ?? 0;
  const counting = run !== null && state === 'running';
  const time = counting ? pulseTime(run, Date.now()) : formatCountdown(seconds * 1000);
  return `
    <div class="sw" data-state="${state}">
      <button type="button" class="ctl icon-btn icon-btn--secondary sw__btn" data-act="pulse" data-pulse-sw="${esc(target)}" ${trackerData(moment, tracker)}
        ${keyed(`${key}|timer`)} aria-label="${PULSE_LABELS[state](seconds)}">${iconSvg(SW_ICONS[state])}</button>
      <span class="sw__time t-1st-bold" data-sw-time="${esc(key)}"${counting ? ' data-pulse-left' : ''}>${time}</span>
    </div>`;
}

/** «скільки ударів»: on the left from ▶ on, so the beats can be typed while counting or after. */
function beatsField(run: PulseRun): string {
  return numberField({ key: `${run.key}|beats`, label: pulseQuestion(run.seconds), value: run.typed, unit: t('ударів'), data: 'data-input="beats"' });
}

/** In the timer's place when the count ends: «готово» (first level) and «скасувати» (third, a text button). */
function pulseEnd(data: string): string {
  return `<div class="pulse__end">
      <button type="button" class="ctl btn btn--primary" data-act="pulse-done" ${data}>${t('готово')}</button>
      <button type="button" class="ctl btn btn--destructive" data-act="pulse-cancel" ${data}>${t('скасувати')}</button></div>`;
}

/** «приготуйся» / «рахуй удари» / «скільки ударів за 30 с?»; nothing after «готово» (Olesia, 2026-11-17). */
function pulseNote(run: PulseRun | null): string {
  if (run?.phase === 'ready' || run?.phase === 'counting') return `<p class="pulse__note t-3rd-regular muted">${PULSE_SAYS[run.phase]}</p>`;
  if (run?.phase === 'beats') return `<p class="pulse__note t-3rd-regular muted">${pulseQuestion(run.seconds)}</p>`;
  return '';
}

/** «тиск, перше число, мм рт. ст.» */
function numberLabel(name: string, count: number, i: number, unit: string): string {
  const which = count > 1 ? [t(', перше число'), t(', друге число')][i] : '';
  return `${name}${which}${unit ? `, ${unit}` : ''}`;
}

function noteTracker(ctx: SectionContext, moment: Moment, tracker: Tracker): string {
  const saved = ctx.day.t[moment]?.[tracker.id];
  return `
    <div class="tracker">
      <label class="tracker__note"><span class="t-1st-semibold">${esc(tracker.name || t('без назви'))}</span>
        ${withGrip(`<textarea class="field note-field" rows="3" placeholder="${t('напиши щось')}" data-input="tracker-note" ${trackerData(moment, tracker)}
          ${keyed(dayKey(ctx, `tnote|${moment}|${tracker.id}`))}>${esc(typeof saved === 'string' ? saved : '')}</textarea>`)}</label>${hint(tracker)}
    </div>`;
}

function trackerMarkup(ctx: SectionContext, moment: Moment, tracker: Tracker): string {
  switch (tracker.kind) {
    case 'scale': return scaleTracker(ctx, moment, tracker);
    case 'yesno': return yesNoTracker(ctx, moment, tracker);
    case 'note': return noteTracker(ctx, moment, tracker);
    case 'number': return tracker.timer === null ? numbersTracker(ctx, moment, tracker) : timedTracker(ctx, moment, tracker);
    default: return numbersTracker(ctx, moment, tracker);
  }
}

/** The diary as this screen sees it: the day shown as it is now, the others as stored. */
const dayAtOf = (ctx: SectionContext) => (key: DayKey) => (key === ctx.day.date ? ctx.day : ctx.days[key]);

const askedAt = (ctx: SectionContext, moment: Moment) => askedOn(ctx.settings, moment, ctx.day.date, dayAtOf(ctx));

/** The questions of a moment, as the body of the morning and evening sections. */
export function checkInBody(ctx: SectionContext, moment: Moment): string {
  return askedAt(ctx, moment).map((tracker) => trackerMarkup(ctx, moment, tracker)).join('');
}

/** «самопочуття після розминки» and the like, inside a section (Figma accordion/subsection, check-in). */
function checkInSub(ctx: SectionContext, moment: Moment): string {
  if (askedAt(ctx, moment).length === 0) return '';
  const body = `<p class="t-1st-regular">${CHECK_IN}</p>${checkInBody(ctx, moment)}`;
  return `<div class="sub">${accordion('group', MOMENT_TITLES[moment], dayKey(ctx, `ck|${moment}`), remembered(ctx, `ck|${moment}`, true), body)}</div>`;
}

/* ---- remove × → ✓, stopwatch ---- */

const NO_REMOVE = '<span class="rm-space" aria-hidden="true"></span>';

/** `idle`: the only timer without a time has nothing to reset, so its × waits hidden (Olesia, 2026-11-11). */
function removeButton(ctx: SectionContext, target: string, label: string, idle = false): string {
  if (idle) return NO_REMOVE;
  const armed = ctx.session.armed === dayKey(ctx, target);
  return `<button type="button" class="ctl icon-btn icon-btn--secondary rm${armed ? ' rm--armed' : ''}" data-act="rm" data-rm="${esc(target)}"
    aria-label="${armed ? `${t('точно')} ${label}` : label}">${iconSvg(armed ? 'check' : 'close')}</button>`;
}

/** The only timer that never ran has nothing to reset (0.81). */
const idleTimer = (ctx: SectionContext, target: string, n: number, saved: number | null) =>
  n === 1 && saved === null && !ctx.session.running.has(dayKey(ctx, target));

export const SW_RUNNING_LABEL = t('зупинити й зберегти');
const SW_LABELS = {
  default: t('запустити секундомір'),
  running: SW_RUNNING_LABEL,
  saved: t('збережено. натисни, щоб перезаписати'),
  retry: t('натисни ще раз — і час запишеться заново'),
} as const;
const SW_ICONS = { default: 'play', running: 'rectangle', saved: 'check', retry: 'restart' } as const;

/** F-05: during «3 · 2 · 1» ■ only calls the start off; nothing is counted yet. */
const SW_READY_LABEL = t('зупинити відлік і не запускати');

/** A timer (beta 1.2.2) starts with its own words; the rest is as the stopwatch. */
const TIMER_START_LABEL = t('запустити таймер');

/**
 * The stopwatch, or with `countdown` the timer (beta 1.2.2, Olesia): it
 * shows its seconds before the start and counts them down to zero.
 */
function stopwatch(ctx: SectionContext, target: string, saved: number | null, n: number | string, countdown: number | null = null): string {
  const key = dayKey(ctx, target);
  const state = stopwatchState(ctx.session, key, saved);
  const started = ctx.session.running.get(key);
  const now = Date.now();
  const idle = formatStopwatch((saved ?? countdown ?? 0) * 1000);
  const time = started === undefined ? idle : runningTime(started, now, countdown);
  const label = started !== undefined && now < started ? SW_READY_LABEL : countdown !== null && state === 'default' ? TIMER_START_LABEL : SW_LABELS[state];
  const left = countdown === null ? '' : ` data-sw-left="${countdown}"`;
  return `
    <div class="sw${countdown === null ? '' : ' sw--timer'}" data-state="${state}">
      <button type="button" class="ctl icon-btn icon-btn--secondary sw__btn" data-act="sw" data-sw="${esc(target)}" data-sw-n="${esc(String(n))}"
        aria-label="${label}, ${esc(String(n))}">${iconSvg(SW_ICONS[state])}</button>
      <span class="sw__time t-1st-bold" data-sw-time="${esc(key)}"${left}>${time}</span>
      ${state === 'retry' ? `<span class="sw__again t-3rd-regular muted">${t('знову')}</span>` : ''}
    </div>`;
}

/* ---- morning warm-up (Figma accordion/subsection checklist, checklist/exercise) ---- */

function repsLabel(item: WarmupItem): string {
  return item.seconds === null ? countLabel(item.reps) : `${formatNumber(item.seconds)} ${t('с')}`;
}

/** How the rounds of each warm-up are addressed: the stopwatch target and the «ще раз» action. */
const ROUNDS_KIND: Record<RoundsPart, { readonly target: string; readonly more: string }> = {
  mw: { target: 'round', more: 'more-rounds' },
  dt: { target: 'dw', more: 'more-dw' },
};

/**
 * The timed rounds of a warm-up exercise: one stopwatch or timer per row, × on each, «ще раз» under them.
 * The morning warm-up and, since FIXES-1.3 item 16 (Olesia, 2026-11-29), the daytime one, which keeps its times the same way.
 */
function timerRounds(ctx: SectionContext, exercise: string, part: RoundsPart, countdown: number | null, showTip = false): string {
  const times = (part === 'mw' ? ctx.day.mw : ctx.day.dt)?.times[exercise] ?? [];
  const n = roundRows(ctx.day, exercise, part);
  const kind = ROUNDS_KIND[part];
  const rows = Array.from({ length: n }, (_, i) => {
    const target = `${kind.target}|${exercise}|${i}`;
    const label = n > 1 ? `${t('видалити таймер')} ${i + 1}` : t('скинути таймер до нуля');
    // one round has no number (stopwatch 157:2903)
    return `<div class="set-row"><span class="set-row__n t-2nd-regular">${n > 1 ? i + 1 : ''}</span>${stopwatch(ctx, target, times[i] ?? null, i + 1, countdown)}${removeButton(ctx, target, label, idleTimer(ctx, target, n, times[i] ?? null))}</div>${armedTip(ctx, target, t('коло'))}`;
  });
  // checklist/exercise: the rows on the right, «ще раз» under them
  return `<div class="sw-block"><div class="sets">${rows.join('')}</div>
    <button type="button" class="ctl btn btn--tertiary" data-act="${kind.more}" data-ex="${esc(exercise)}">${t('ще раз')}</button>${showTip ? tip(ROUNDS_TIP, ROUNDS_TIP_TEXT) : ''}</div>`;
}

/** A morning warm-up exercise's rounds; the tip under the first «ще раз» of the warm-up. */
const morningRounds = (ctx: SectionContext, item: WarmupItem) =>
  timerRounds(ctx, item.exercise, 'mw', warmupCountdown(ctx.settings, item.exercise), tipOpen(ctx, ROUNDS_TIP) && firstTimed(ctx) === item);

/** The first timed exercise of the morning warm-up (the item itself: one exercise can be in two levels) carries the «ще раз» tip. */
const firstTimed = (ctx: SectionContext) =>
  ctx.settings.morningWarmup.levels.flatMap((level) => level.items).find((item) => item.seconds !== null);

/** + on the right of the row opens the stopwatch (open from the start), how-to and link (checklist/exercise expanded). */
function exerciseDetails(ctx: SectionContext, item: WarmupItem, name: string): { readonly more: string; readonly details: string } {
  const body = `${item.seconds === null ? '' : morningRounds(ctx, item)}${howTo(exerciseById(ctx, item.exercise))}`;
  if (!body) return { more: '', details: '' };
  const memo = `how|${item.exercise}`;
  const open = remembered(ctx, memo, item.seconds !== null);
  const id = nextId();
  return {
    more: `<button type="button" class="ctl icon-btn icon-btn--secondary accordion ex-check__more" aria-label="${t('як робити:')} ${esc(name)}"
      aria-expanded="${open}" aria-controls="${id}" data-memo="${esc(dayKey(ctx, memo))}"></button>`,
    details: `<div class="ex-check__details" id="${id}"${open ? '' : ' hidden'}>${body}</div>`,
  };
}

function warmupItem(ctx: SectionContext, item: WarmupItem): string {
  const name = exerciseName(ctx, item.exercise);
  const ticked = ctx.day.mw.ticks.includes(item.exercise);
  const { more, details } = exerciseDetails(ctx, item, name);
  return `
    <li class="ex-check">
      <div class="ex-check__head">
        <label class="ctl checkbox ex-check__row"><input class="checkbox__input" type="checkbox" data-input="tick" data-ex="${esc(item.exercise)}"
          ${keyed(dayKey(ctx, `tick|${item.exercise}`))}${ticked ? ' checked' : ''} /><span class="checkbox__box" aria-hidden="true"></span>
          <span class="ex-check__name"><span class="checkbox__label t-1st-semibold">${esc(name)}</span> <span class="ex-check__reps t-3rd-semibold">${esc(repsLabel(item))}</span></span></label>
        ${more}
      </div>
      ${details}
    </li>`;
}

function levelMarkup(ctx: SectionContext, level: Level, index: number): string {
  const done = levelDone(ctx.day, level);
  const ticked = level.items.filter((item) => ctx.day.mw.ticks.includes(item.exercise)).length;
  const meta = [level.duration, done ? t('готово') : `${ticked} ${t('з')} ${level.items.length}`].filter(Boolean).map(esc).join(` ${SEP_HTML} `);
  const markAll = `<button type="button" class="ctl btn btn--tertiary" data-act="level" data-level="${esc(level.id)}" data-done="${!done}">${
    done ? t('зняти позначку з рівня') : t('позначити весь рівень')}</button>`;
  // accordion/subsection: the button under the «5 хв · 1 з 2» line, on the left
  const body = `${markAll}<ul class="ex-list">${level.items.map((item) => warmupItem(ctx, item)).join('')}</ul>`;
  const open = remembered(ctx, `level|${level.id}`, !done);
  return `<div class="sub${done ? ' sub--done' : ''}">${accordion('group', esc(level.name || `${t('рівень')} ${index + 1}`), dayKey(ctx, `level|${level.id}`), open, body, meta)}${
    done && !open ? markAll : ''}</div>`;
}

/** «сталось не зранку»: the warm-up still counts, the questions after it are not asked. */
function lateBox(ctx: SectionContext): string {
  const late = ctx.day.mw.late === true;
  return `
    <label class="ctl checkbox warmup-late">
      <input class="checkbox__input" type="checkbox" data-input="late"
        ${keyed(dayKey(ctx, 'late'))}${late ? ' checked' : ''} />
      <span class="checkbox__box" aria-hidden="true"></span>
      <span class="checkbox__label t-1st-regular">${t('сталось не зранку')}</span>
    </label>`;
}

export function morningBody(ctx: SectionContext): string {
  const { levels } = ctx.settings.morningWarmup;
  const list = levels.length
    ? `${levels.map((level, i) => levelMarkup(ctx, level, i)).join('')}${lateBox(ctx)}`
    : muted(t('рівнів ще немає. додай їх у налаштуваннях.'));
  const checkIn = ctx.day.mw.late ? '' : checkInSub(ctx, 'afterMorningWarmup');
  return `${muted(ctx.settings.morningWarmup.hint)}${list}${checkIn}`;
}

/* ---- daytime warm-up (Figma chip/multi-select-group, accordion/paragraph zones) ---- */

/**
 * One «для чого» inside «як робити»: an outlined region (common region,
 * Olesia, MY-FIXES); its exercises are paragraphs, 14 px, no boxes of their own.
 */
function zone(ctx: SectionContext, group: DaytimeGroup): string {
  const items = group.items.map((item) => {
    const reps = repsLabel(item);
    return `<div class="zone__item"><p class="t-2nd-semibold">${esc(exerciseName(ctx, item.exercise))}${reps ? ` ${SEP_HTML} <span class="muted">${esc(reps)}</span>` : ''}</p>${
      howTo(exerciseById(ctx, item.exercise))}</div>`;
  });
  return `<div class="zone"><p class="t-1st-semibold">${esc(group.name)}</p>${items.join('')}</div>`;
}

/** The seconds a daytime warm-up exercise's timer counts down from: the first group that sets one wins. */
export function daytimeCountdown(settings: Settings, exercise: string): number | null {
  const items = settings.daytimeWarmup.groups.flatMap((group) => group.items).filter((item) => item.exercise === exercise);
  return items.map(countdownOf).find((seconds) => seconds !== null) ?? null;
}

/** A daytime timer: the exercise and its seconds on the left, its rounds and «ще раз» on the right (FIXES-1.3 item 16). */
function daytimeTimer(ctx: SectionContext, item: WarmupItem): string {
  const name = exerciseName(ctx, item.exercise);
  return `<div class="dw-timer"><p class="t-2nd-semibold">${esc(name)} ${SEP_HTML} <span class="muted">${esc(repsLabel(item))}</span></p>${
    timerRounds(ctx, item.exercise, 'dt', daytimeCountdown(ctx.settings, item.exercise))}</div>`;
}

/**
 * «секундомір» and «таймер» of the daytime warm-up (FIXES-1.3 item 2, Olesia, 2026-11-29): a subsection
 * between the chips and «як робити», the exercises with seconds in two parts, a line of dashes between them.
 * An exercise in two groups has one row. Its times are kept in the day, «ще раз» adds a round (item 16).
 */
function daytimeTimers(ctx: SectionContext, groups: readonly DaytimeGroup[]): string {
  const seen = new Set<string>();
  const timed = groups.flatMap((group) => group.items).filter((item) => {
    if (item.seconds === null || seen.has(item.exercise)) return false;
    seen.add(item.exercise);
    return true;
  });
  const timers = timed.filter((item) => daytimeCountdown(ctx.settings, item.exercise) !== null);
  const stopwatches = timed.filter((item) => !timers.includes(item));
  const parts: readonly (readonly [string, readonly WarmupItem[]])[] = [[t('секундомір'), stopwatches], [t('таймер'), timers]];
  const shown = parts.filter(([, items]) => items.length > 0);
  const first = shown[0];
  if (!first) return '';
  const both = shown.length === 2;
  const rule = `<p class="dw-rule muted" aria-hidden="true">${'-'.repeat(120)}</p>`;
  const body = shown.map(([title, items]) => `<div class="dw-timers">${both ? `<p class="t-1st-semibold">${title}</p>` : ''}${
    items.map((item) => daytimeTimer(ctx, item)).join('')}</div>`).join(rule);
  const title = both ? t('секундомір і таймер') : first[0];
  return `<div class="sub">${accordion('group', title, dayKey(ctx, 'tm|dw'), remembered(ctx, 'tm|dw', true), body)}</div>`;
}

export function daytimeBody(ctx: SectionContext): string {
  const { groups, hint: note } = ctx.settings.daytimeWarmup;
  const chips = groups.map((group) => `<button type="button" class="ctl chip" data-act="chip" data-group="${esc(group.id)}"
    aria-pressed="${ctx.day.dw.includes(group.id)}">${esc(group.name || t('без назви'))}</button>`).join('');
  // the fill covers the whole accordion, its title and its body (Olesia, MY-FIXES)
  const how = groups.length ? `<div class="how-acc how-acc--filled">${accordion('paragraph', t('як робити'), dayKey(ctx, 'how|dw'), remembered(ctx, 'how|dw', false),
    groups.map((group) => zone(ctx, group)).join(''))}</div>` : '';
  return `${muted(note)}${checkInSub(ctx, 'beforeDaytimeWarmup')}<div class="chips" role="group" aria-label="${t('денна розминка: для чого')}">${chips}</div>${daytimeTimers(ctx, groups)}${how}${
    checkInSub(ctx, 'afterDaytimeWarmup')}`;
}

/* ---- workout (Figma workout/exercise, workout/exercise-set, exercise/input, stopwatch) ---- */

function prescription(item: WorkoutItem): string {
  const amount = item.reps || (item.seconds === null ? '' : formatNumber(item.seconds));
  const timedOnly = item.fields.includes('seconds') && !item.fields.includes('reps') && amount !== '';
  return `${item.sets ? `${item.sets} × ` : ''}${amount}${timedOnly ? t(' с') : ''}`;
}

function setFields(ctx: SectionContext, item: WorkoutItem, i: number): string {
  const set = ctx.day.wo?.ex[item.exercise]?.[i];
  const name = exerciseName(ctx, item.exercise);
  const field = (f: 'w' | 'r', label: string, unit: string) => numberField({
    key: dayKey(ctx, `set|${item.exercise}|${i}|${f}`),
    label: `${name}${t(', підхід')} ${i + 1}, ${label}`,
    value: formatNumber(set?.[f] ?? null),
    unit,
    data: `data-input="set" data-ex="${esc(item.exercise)}" data-i="${i}" data-f="${f}"`,
  });
  const cells = [
    ...(item.fields.includes('weight') ? [field('w', t('вага, кг'), t('кг'))] : []),
    ...(item.fields.includes('reps') ? [field('r', t('повторення'), t('повт.'))] : []),
  ];
  return cells.length ? `<div class="set-row__fields">${cells.join('<span class="set-row__x" aria-hidden="true">×</span>')}</div>` : '';
}

function setRow(ctx: SectionContext, item: WorkoutItem, i: number, n: number, quiet: boolean): string {
  const target = `set|${item.exercise}|${i}`;
  const timed = item.fields.includes('seconds');
  const seconds = ctx.day.wo?.ex[item.exercise]?.[i]?.s ?? null;
  const remove = setRemove(ctx, target, timed, i, n, seconds);
  return `<div class="set-row${timed ? ' set-row--timed' : ''}"><span class="set-row__n t-2nd-regular">${n > 1 ? i + 1 : ''}</span>
    <div class="set-row__main">${timed ? stopwatch(ctx, target, seconds, i + 1, countdownOf(item)) : ''}${setFields(ctx, item, i)}</div>${remove}</div>${armedTip(ctx, target, t('підхід'), quiet)}`;
}

/** The seconds an exercise's timer counts down from; null for the stopwatch (beta 1.2.2). */
export const countdownOf = (item: WorkoutItem | WarmupItem): number | null =>
  item.timer === true && (!('fields' in item) || item.fields.includes('seconds')) && item.seconds !== null && item.seconds > 0 ? item.seconds : null;

/**
 * The timer of a morning warm-up exercise. Its rounds are kept by the exercise, so one in two
 * levels has one timer: the first level that sets it one wins, on screen and at zero alike.
 */
export function warmupCountdown(settings: Settings, exercise: string): number | null {
  const items = settings.morningWarmup.levels.flatMap((level) => level.items).filter((item) => item.exercise === exercise);
  return items.map(countdownOf).find((seconds) => seconds !== null) ?? null;
}

/** × from the second set; a timer has × always, and the only timer's × resets it. */
function setRemove(ctx: SectionContext, target: string, timed: boolean, i: number, n: number, seconds: number | null): string {
  if (!timed && i === 0) return NO_REMOVE;
  if (!timed || n > 1) return removeButton(ctx, target, `${t('видалити підхід')} ${i + 1}`);
  return removeButton(ctx, target, t('скинути таймер до нуля'), idleTimer(ctx, target, n, seconds));
}

/**
 * A workout exercise in its own filled box; its name folds it like a warm-up
 * level, for an exercise skipped today or already done (Olesia, MY-FIXES).
 */
function workoutExercise(ctx: SectionContext, item: WorkoutItem, showTip: boolean, added?: AddedExercise): string {
  const exercise = exerciseById(ctx, item.exercise);
  const n = setRows(ctx.day, item.exercise, item.sets);
  const last = lastSets(ctx.days, ctx.day.date, item.exercise);
  const cue = exercise?.how.split('\n')[0] ?? '';
  const memo = `wo|${item.exercise}`;
  const open = remembered(ctx, memo, true);
  const id = nextId();
  const name = added?.name || exerciseName(ctx, item.exercise);
  return `
    <li class="wo-ex${added ? ' wo-ex--added' : ''}">
      <button type="button" class="ctl accordion accordion--exercise" aria-expanded="${open}" aria-controls="${id}" data-memo="${esc(dayKey(ctx, memo))}">
        <span class="accordion__title t-1st-semibold">${esc(name)}</span><span class="accordion__meta t-3rd-semibold">${esc(prescription(item))}</span>
      </button>
      <div class="acc-body acc-body--exercise" id="${id}"${open ? '' : ' hidden'}>
        <div class="wo-ex__sub">${cue ? `<p class="t-2nd-regular">${esc(cue)}</p>` : ''}${last ? `<p class="t-2nd-regular"><b>${t('минулого разу:')}</b> ${smallUnits(esc(formatSets(last)))}</p>` : ''}</div>
        ${added ? addedFields(ctx, added, name) : ''}<div class="sets">${Array.from({ length: n }, (_, i) => setRow(ctx, item, i, n, showTip)).join('')}</div>${showTip ? tip(SETS_TIP, SETS_TIP_TEXT) : ''}
        <div class="wo-ex__actions">${howAccordion(ctx, `how|${item.exercise}`, howTo(exercise)) || '<span></span>'}
          <button type="button" class="ctl btn btn--tertiary" data-act="more-sets" data-ex="${esc(item.exercise)}">${t('додати підхід')}</button></div>
        ${added ? addedRemove(ctx, added, name) : ''}
      </div>
    </li>`;
}

/* ---- exercises added right in the workout (beta 1.2.2, Olesia) ---- */

const ADDED_FIELD_NAMES: readonly (readonly [WorkoutField, string])[] = [['weight', t('кг')], ['reps', t('повтори')], ['seconds', t('секундомір')]];

/** As a planned exercise, from what the day keeps: no plan, only the fields shown. */
export const addedItem = (added: AddedExercise): WorkoutItem => ({ exercise: added.id, reps: '', seconds: null, weight: null, sets: null, fields: added.fields });

/** All three fields at first; a chip takes one away or brings it back (the last one stays). */
function addedFields(ctx: SectionContext, added: AddedExercise, name: string): string {
  const chip = ([field, label]: readonly [WorkoutField, string]) => `<button type="button" class="ctl chip" data-act="added-field" data-ex="${esc(added.id)}"
      data-field="${field}" aria-pressed="${added.fields.includes(field)}" ${keyed(dayKey(ctx, `added-field|${added.id}|${field}`))}>${label}</button>`;
  return `<div class="chips wo-ex__fields" role="group" aria-label="${esc(name)}${t(': що записувати')}">${ADDED_FIELD_NAMES.map(chip).join('')}</div>`;
}

/** «прибрати вправу»: a first tap asks, the second removes (ACCESSIBILITY.md, deleting); «скасувати» in the toast brings it back. */
function addedRemove(ctx: SectionContext, added: AddedExercise, name: string): string {
  const target = `addex|${added.id}`;
  const armed = ctx.session.armed === dayKey(ctx, target);
  const label = armed ? `${t('так, прибрати вправу')} «${esc(name)}»` : `${t('прибрати вправу')} «${esc(name)}»`;
  return `<div class="wo-ex__drop"><button type="button" class="ctl btn ${armed ? 'btn--destructive' : 'btn--tertiary'}" data-act="rm" data-rm="${esc(target)}"
      aria-label="${label}" ${keyed(dayKey(ctx, target))}>${armed ? t('так, прибрати вправу') : t('прибрати вправу')}</button></div>`;
}

/**
 * «додати вправу» under the exercises; tapped, a one-line field for the name, and under it
 * «додати» (second level) and «скасувати» (red, as other destructive buttons) across its width (Olesia, 2026-11-23).
 */
function addExerciseBlock(ctx: SectionContext): string {
  if (ctx.session.adding !== dayKey(ctx, 'add-ex')) {
    return `<div class="wo-add"><button type="button" class="ctl btn btn--secondary" data-act="add-ex-open" ${keyed(dayKey(ctx, 'add-ex-open'))}>${t('додати вправу')}</button></div>`;
  }
  const names = [...new Set(ctx.settings.exercises.map((exercise) => exercise.name.trim()).filter(Boolean))];
  const list = names.length ? `<datalist id="wo-add-names">${names.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>` : '';
  return `
    <div class="wo-add wo-add--open">
      <input class="field wo-add__field" type="text" maxlength="120" autocomplete="off" enterkeyhint="done" aria-label="${t('назва вправи')}"
        placeholder="${t('назва вправи')}" data-add-ex${names.length ? ' list="wo-add-names"' : ''} ${keyed(dayKey(ctx, 'add-ex-field'))}>${list}
      <div class="wo-add__buttons">
        <button type="button" class="ctl btn btn--secondary" data-act="add-ex">${t('додати')}</button>
        <button type="button" class="ctl btn btn--destructive" data-act="add-ex-cancel">${t('скасувати')}</button>
      </div>
    </div>`;
}

/** The tip goes under the first exercise that has an × to explain (two sets or more). */
function tipExercise(ctx: SectionContext, items: readonly WorkoutItem[]): string | null {
  if (!tipOpen(ctx, SETS_TIP)) return null;
  return items.find((item) => setRows(ctx.day, item.exercise, item.sets) > 1)?.exercise ?? null;
}

/** A group: an outline only; each exercise in it keeps its own fill (Olesia, MY-FIXES). */
function workoutEntry(ctx: SectionContext, entry: WorkoutEntry, tipFor: string | null): string {
  if ('set' in entry) {
    return `<li class="wo-group"><p class="t-3rd-regular muted">${t('група вправ')}</p><ol class="ex-list">${
      entry.set.map((item) => workoutExercise(ctx, item, item.exercise === tipFor)).join('')}</ol></li>`;
  }
  return workoutExercise(ctx, entry, entry.exercise === tipFor);
}

function pickedWorkout(ctx: SectionContext, sessionId: string): string {
  const session = ctx.settings.workout.sessions.find((s) => s.id === sessionId);
  if (!session) return muted(t('цього тренування вже немає в налаштуваннях. записи збережено.'));
  const how = session.how ? `<div class="how-acc">${accordion('paragraph', t('як проходить тренування'), dayKey(ctx, 'how|session'),
    remembered(ctx, 'how|session', false), howParagraphs(session.how))}</div>` : '';
  const rules = ctx.settings.workout.hint ? `<p class="wo-rules t-1st-regular">${esc(ctx.settings.workout.hint)}</p>` : '';
  const tipFor = tipExercise(ctx, session.items.flatMap((entry) => ('set' in entry ? entry.set : [entry])));
  const added = (ctx.day.wo?.add ?? []).map((entry) => workoutExercise(ctx, addedItem(entry), false, entry)).join('');
  return `${how}<h3 class="t-h5 wo-title">${esc(sessionName(session.name))}</h3>${rules}
    <ol class="ex-list">${session.items.map((entry) => workoutEntry(ctx, entry, tipFor)).join('')}${added}</ol>${addExerciseBlock(ctx)}${finishButton(ctx)}`;
}

/**
 * «закінчити тренування» (first level, at the bottom; Olesia, 2026-11-17):
 * the workout is done from it. Finished, «продовжити тренування» (third
 * level) opens it again; the fields stay open either way.
 */
function finishButton(ctx: SectionContext): string {
  const key = keyed(dayKey(ctx, 'finish'));
  return `<div class="wo-finish">${ctx.day.wo?.done
    ? `<button type="button" class="ctl btn btn--tertiary" data-act="finish" data-done="false" ${key}>${t('продовжити тренування')}</button>`
    : `<button type="button" class="ctl btn btn--primary" data-act="finish" data-done="true" ${key}>${t('закінчити тренування')}</button>`}</div>`;
}

/** «прибрати з цього дня»: at the very top, under the section's title (Olesia, MY-FIXES). */
function dropButton(ctx: SectionContext): string {
  const armed = ctx.session.armed === dayKey(ctx, 'drop');
  return `<div class="wo-drop">${armed
    ? `<p class="t-2nd-regular">${t('записи цього тренування видаляться.')}</p><button type="button" class="ctl btn btn--destructive" data-act="drop">${t('так, прибрати з цього дня')}</button>`
    : `<button type="button" class="ctl btn btn--destructive" data-act="drop">${t('прибрати з цього дня')}</button>`}</div>`;
}

/** What a section shows above its description: «прибрати з цього дня» once a workout is picked. */
export function sectionTop(id: string, ctx: SectionContext): string {
  return id === 'wo' && ctx.day.wo ? dropButton(ctx) : '';
}

export function workoutBody(ctx: SectionContext): string {
  const { sessions } = ctx.settings.workout;
  const before = checkInSub(ctx, 'beforeWorkout');
  if (!ctx.day.wo) {
    const picks = sessions.map((s) => `<button type="button" class="ctl btn btn--secondary pick" data-act="pick" data-session="${esc(s.id)}">${esc(sessionName(s.name))}</button>`);
    return `${before}${picks.join('') || muted(t('тренувань ще немає. додай їх у налаштуваннях.'))}`;
  }
  return `${before}${pickedWorkout(ctx, ctx.day.wo.session)}${checkInSub(ctx, 'afterWorkout')}`;
}

/* ---- movement (Figma activity/section movement): laps («додати коло», Olesia 2026-11-09) ---- */

const MOVEMENT_UNITS: Record<MovementField, { readonly key: keyof MovementLog; readonly unit: string }> = {
  km: { key: 'km', unit: t('км') },
  minutes: { key: 'min', unit: t('хв') },
  steps: { key: 'steps', unit: t('кроків') },
};

function lapRow(ctx: SectionContext, kind: MovementKind, i: number, n: number): string {
  const lap = ctx.day.mv[kind.id]?.[i];
  const fields = kind.fields.map((f) => {
    const { key, unit } = MOVEMENT_UNITS[f];
    return numberField({
      key: dayKey(ctx, `lap|${kind.id}|${i}|${key}`),
      label: `${kind.name}${n > 1 ? `${t(', коло')} ${i + 1}` : ''}, ${unit}`,
      value: formatNumber(lap?.[key] ?? null),
      unit,
      data: `data-input="lap" data-kind="${esc(kind.id)}" data-i="${i}" data-f="${key}"`,
    });
  });
  const remove = i > 0 ? removeButton(ctx, `lap|${kind.id}|${i}`, `${t('видалити коло')} ${i + 1}`) : NO_REMOVE;
  return `<div class="set-row"><span class="set-row__n t-2nd-regular">${n > 1 ? i + 1 : ''}</span><div class="set-row__main lap">${fields.join('')}</div>${remove}</div>${armedTip(ctx, `lap|${kind.id}|${i}`, t('коло'))}`;
}

function movementKind(ctx: SectionContext, kind: MovementKind): string {
  const n = lapRows(ctx.day, kind.id);
  const last = lastLaps(ctx.days, ctx.day.date, kind.id);
  return `
    <div class="mv-kind">
      <p class="t-1st-semibold">${esc(kind.name || t('без назви'))}</p>
      ${last ? `<div class="wo-ex__sub"><p class="t-2nd-regular"><b>${t('минулого разу:')}</b> ${pipes(esc(formatLaps(last)))}</p></div>` : ''}
      <div class="sets">${Array.from({ length: n }, (_, i) => lapRow(ctx, kind, i, n)).join('')}</div>
      <div class="wo-ex__actions">${howAccordion(ctx, `how|mv|${kind.id}`, link(kind.source)) || '<span></span>'}
        <button type="button" class="ctl btn btn--tertiary" data-act="add-lap" data-kind="${esc(kind.id)}">${t('додати коло')}</button></div>
    </div>`;
}

/*
 * ---- «Здоровʼя» on an iPhone (beta 1.1.1, HEALTH-IMPORT.md, A3, A4; texts are Нитка's drafts) ----
 * «підключити Здоровʼя» opens the shortcut's iCloud link and the bubble «як підключити»;
 * from then on «синхронізувати» runs the shortcut, which copies 7 days; back in the
 * app «вставити дані» reads them (iOS reads the clipboard only after a tap).
 * One button, the same pill across the screen in every step (Olesia, 2026-11-22).
 */

export const HEALTH_TIP = 'health';
/*
 * Olesia, 2026-11-22: say where «body.log health» turns up. The names of Apple's
 * buttons («Додати швидку команду», «Команди») are Нитка's guess for iOS 16 in
 * Ukrainian, not checked on a phone.
 */
const HEALTH_HOW = [
  t('1. відкриється команда «body.log health»: натисни «Додати швидку команду». вона зʼявиться в застосунку «Команди».'),
  t('2. повернись сюди й натисни «синхронізувати». при першому запуску дозволь команді доступ до «Здоровʼя».'),
  t('3. команда скопіює кроки й км. повернись сюди й натисни «вставити дані».'),
];
const HEALTH_FALLBACK = t('команда не відкривається? відкрий застосунок «Команди», запусти там body.log health, повернись сюди й натисни «вставити дані».');

/*
 * After «синхронізувати» the same button says «вставити дані»: iOS reads the clipboard only
 * after a tap, so a second tap is needed, and that isn't obvious (Olesia, 2026-11-22). Нитка's draft.
 */
const HEALTH_PASTE = t('коли команда скопіює кроки й км, повернись сюди й натисни цю кнопку ще раз — «вставити дані». iOS спитає дозволу: натисни «Вставити».');

function healthTip(synced: boolean): string {
  if (synced) return tip(HEALTH_TIP, esc(HEALTH_PASTE));
  const lines = [...HEALTH_HOW, HEALTH_FALLBACK].map((line) => `<span class="health__line">${esc(line)}</span>`).join('');
  const again = `<a class="ctl btn btn--tertiary" href="${esc(SHORTCUT_LINK)}" target="_blank" rel="noopener noreferrer" data-act="health-connect">${t('підключити знову')}</a>`;
  return tip(HEALTH_TIP, `${lines}${again}`);
}

/** One pill across the screen; only its words and what it does change (Olesia, 2026-11-22). */
const PILL = 'ctl btn btn--secondary health__main';

function healthButtons(ctx: SectionContext): string {
  if (!ctx.health) return '';
  const { synced, field, tip: tipShown } = ctx.session.health;
  const buttons = !ctx.health.connected
    ? `<a class="${PILL}" href="${esc(SHORTCUT_LINK)}" target="_blank" rel="noopener noreferrer" data-act="health-connect">${t('підключити Здоровʼя')}</a>`
    : synced
      ? `<button type="button" class="${PILL}" data-act="health-paste">${t('вставити дані')}</button>`
      : `<a class="${PILL}" href="${esc(SHORTCUT_RUN)}" data-act="health-sync">${t('синхронізувати')}</a>`;
  const paste = field ? `
    <label class="health__paste"><span class="t-2nd-regular">${t('встав сюди текст, який скопіювала команда:')}</span>
      ${withGrip(`<textarea class="field" rows="3" data-health-field ${keyed(dayKey(ctx, 'health-field'))}></textarea>`)}</label>
    <button type="button" class="ctl btn btn--primary" data-act="health-apply">${t('застосувати')}</button>` : '';
  return `<div class="health"><div class="health__buttons">${buttons}</div>${tipShown ? healthTip(synced) : ''}${paste}</div>`;
}

/** The record from «Здоровʼя» of the day shown: read only, only what came; on any phone, e.g. after a copy moved. */
function healthRecord(ctx: SectionContext): string {
  const log = ctx.day.hl;
  if (!hasHealth(log)) return '';
  return `
    <div class="mv-kind mv-kind--health">
      <p class="t-1st-semibold">${esc(HEALTH_NAME)}</p>
      <p class="t-2nd-regular">${pipes(esc(formatHealth(log)))}</p>
    </div>`;
}

export function movementBody(ctx: SectionContext): string {
  const { kinds, hint: note } = ctx.settings.movement;
  return `${muted(note)}${healthButtons(ctx)}${checkInSub(ctx, 'beforeMovement')}${healthRecord(ctx)}${
    kinds.map((kind) => movementKind(ctx, kind)).join('')}${checkInSub(ctx, 'afterMovement')}`;
}

/* ---- note ---- */

export function noteBody(ctx: SectionContext): string {
  return `${withGrip(`<textarea class="field note-field" rows="3" aria-label="${t('нотатка')}" placeholder="${t('як минув день? пиши як є')}" data-input="note"
    ${keyed(dayKey(ctx, 'note'))}>${esc(ctx.day.note)}</textarea>`)}<p class="t-3rd-regular muted" data-saving>${t('зберігається, поки пишеш')}</p>`;
}

/*
 * ---- «їжа» (FOOD-SECTION.md): the meals of the day and «+ прийом»; the sheet itself is food/meal-sheet.ts.
 * The day's sum stands at the top, also in the header while the section is closed. No grades, no colours of «enough».
 */

/** Under the description, small (FOOD-SECTION.md, «Калорії»). */
export const KCAL_HINT = t('калорії рахуються самі з білків, жирів і вуглеводів');

export function foodBody(ctx: SectionContext): string {
  const settings = ctx.settings.food;
  const meals = ctx.day.food ?? [];
  const summary = daySummaryHtml(meals, settings, true);
  const counted = settings.macros && meals.some(hasNumbers);
  // FIXES-1.3 item 14 (Figma 544:1580): the names and the sum on their own lines, the time centred on the row
  const list = meals.map((meal, i) => {
    const what = mealLine(meal, settings);
    const names = settings.macros || settings.names ? `<span class="food-meal__names t-2nd-semibold">${dishNamesHtml(meal)}</span>` : '';
    const sum = settings.macros && hasNumbers(meal) ? `<span class="food-meal__sum kbju t-3rd-regular">${totalsHtml(mealTotals(meal))}</span>` : '';
    return `<li><button type="button" class="ctl food-meal" data-act="meal" data-i="${i}" aria-label="${t('змінити прийом')} ${esc(meal.t)}${what ? `: ${esc(what)}` : ''}">
      <span class="food-meal__time t-1st-bold">${esc(meal.t)}</span>${names || sum ? `<span class="food-meal__what">${names}${sum}</span>` : ''}</button></li>`;
  }).join('');
  return `${settings.macros ? `<p class="t-3rd-regular muted">${KCAL_HINT}</p>` : ''}${
    summary ? `<p class="food-day kbju ${counted ? 't-1st-regular' : 't-1st-semibold'}">${summary}</p>` : ''}${
    list ? `<ul class="food-meals" role="list">${list}</ul>` : ''}
    <div class="food-add"><button type="button" class="ctl btn btn--secondary" data-act="meal-add">${t('+ прийом')}</button></div>`;
}
