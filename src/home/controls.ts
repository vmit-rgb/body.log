import type { Answer, Day, SetLog } from '../domain/day';
import {
  addExercise, addLap, answer, dropSession, finishWorkout, markLevel, pickSession, removeAdded, removeLap, removeRound, removeSet, roundRows, setLap, setNote, setRound, setRows,
  setLate, setSet, showMoreRounds, showMoreSets, toggleAddedField, toggleChip, toggleTick, type Edit, type RoundsPart,
} from '../domain/log';
import { parseNumber } from '../domain/numbers';
import { MOMENTS, type Moment, type Settings, type WorkoutField, type WorkoutItem } from '../domain/settings';
import { undo, type ToastMessage } from '../ui/toast';
import { bpm } from '../domain/stats';
import {
  comesIn, control, rowAdded, rowLeaving, rowsBack, rowsNow, sliderReset, sliderSaved, stopwatchMoved, stopwatchSeen, timeDissolves,
  workoutAssembles,
} from './control-motion';
import { forgetTyped, wireNumberErrors } from './number-errors';
import { announce } from '../ui/announce';
import { dropPulse, pulseRunning, PULSE_READY_MS, PULSE_SAYS, READY_MS, schedulePulse, STOPWATCH_GO, type HomeSession } from './session';
import { endSignal, prepareSound, startSignal } from './signal';
import { addedItem, countdownOf, daytimeCountdown, warmupCountdown, REMOVE_TIP, ROUNDS_TIP, SETS_TIP, SLIDER_TIP, SLIDER_TIP_TEXT, SW_RUNNING_LABEL, tip } from './sections';

/** What a screen reader hears when a workout timer reaches zero (beta 1.2.2; Нитка's draft). */
const TIMER_DONE = t('час вийшов');
import { t } from '../i18n/lang';
import { openMeal, type FoodControls } from '../food/food-controls';
import { applyHealthField, connectHealth, pasteHealth, syncHealth, type HealthControls } from '../health/health-controls';

/*
 * What a tap or a keystroke inside the sections does. The markup
 * (sections.ts) names the action in data-act / data-input; this turns it
 * into an edit of the day or a change of the session. One listener per
 * render, on the element the render makes.
 */

export interface SectionControls {
  readonly settings: Settings;
  readonly session: HomeSession;
  /** The day shown, as it is now. */
  day(): Day;
  /** Applies an edit to the day shown; `render` draws the screen again. */
  edit(edit: Edit, render: boolean): void;
  /** Puts a day back as it was before something was removed («скасувати»). */
  restore(day: Day): void;
  /** Draws the screen again without changing the day. */
  render(): void;
  /** The screen as drawn now: a change draws it anew, and the motion plays on the new one. */
  screen(): HTMLElement;
  toast(message: ToastMessage): void;
  /** Whether a tip for newcomers still shows. */
  tipOpen?(id: string): boolean;
  /** The person did what a tip explains; after three times it stops showing (wave 5b). */
  tipDone?(id: string): void;
  /** iPhone only: the «Здоровʼя» buttons in «рух» (beta 1.1.1). */
  readonly health?: HealthControls | undefined;
  /** «їжа»: the clipboard and «мої страви» (FOOD-SECTION.md). */
  readonly food?: FoodControls | undefined;
}

const AI_LINK: ToastMessage = { message: t('це посилання дав ШІ. перевір його, перш ніж повторювати.') };

const data = (element: HTMLElement, name: string) => String(element.dataset[name]);
const asMoment = (value: string): Moment => MOMENTS.find((m) => m === value) ?? 'morning';
const moment = (element: HTMLElement): Moment => asMoment(data(element, 'moment'));
const index = (element: HTMLElement) => Number(data(element, 'i'));
const dayKey = (c: SectionControls, key: string) => `${c.day().date}|${key}`;

function workoutItem(c: SectionControls, exercise: string): WorkoutItem | undefined {
  const session = c.settings.workout.sessions.find((s) => s.id === c.day().wo?.session);
  const planned = session?.items.flatMap((entry) => ('set' in entry ? entry.set : [entry])).find((item) => item.exercise === exercise);
  const added = c.day().wo?.add?.find((entry) => entry.id === exercise);
  return planned ?? (added && addedItem(added));
}

const planned = (c: SectionControls, exercise: string) => workoutItem(c, exercise)?.sets ?? null;

/** Applies an edit that removes something and offers «скасувати». */
function removeWithUndo(c: SectionControls, edit: Edit, message: string): void {
  const before = c.day();
  forgetTyped(c.session, before.date);
  c.edit(edit, true);
  c.toast({
    message,
    showIcon: true,
    // F-01: the day comes back under its own date, also when another day or screen is shown by now
    action: undo(() => {
      const rows = rowsNow(c.screen());
      forgetTyped(c.session, before.date);
      c.restore(before);
      rowsBack(c.screen(), rows);
    }),
  });
}

/** × → ✓: the first tap arms, the second removes (ACCESSIBILITY.md, deleting). */
function remove(c: SectionControls, target: string, button: HTMLElement): void {
  const key = dayKey(c, target);
  if (c.session.armed !== key) {
    c.session.armed = key;
    c.render();
    return;
  }
  forget(c.session, key);
  const [kind = '', id = '', at = '0'] = target.split('|');
  const { edit, message, rowStays } = REMOVALS[removalKind(kind)](c, id, at);
  // before the edit: the render it makes already leaves out a tip done for the third time
  c.tipDone?.(REMOVE_TIP);
  if (removalKind(kind) === 'set' && !rowStays) c.tipDone?.(SETS_TIP);
  const row = button.closest('.set-row, .wo-ex');
  const was = row?.querySelector('[data-sw-time]')?.textContent ?? '';
  const leave = rowStays ? () => {} : rowLeaving(row);
  removeWithUndo(c, edit, message);
  leave();
  if (rowStays) timeDissolves([...c.screen().querySelectorAll<HTMLElement>('[data-sw-time]')].find((time) => time.dataset.swTime === key), was);
}

/** What the session held for a removed target: its ✓, its stopwatch, its «знову». */
function forget(session: HomeSession, key: string): void {
  session.armed = null;
  session.running.delete(key);
  session.retry.delete(key);
}

/** What × does: the edit, its toast, and whether the row stays (the only timer is reset to zero, not removed). */
interface Removal { readonly edit: Edit; readonly message: string; readonly rowStays: boolean }

const removed = (edit: Edit, message: string): Removal => ({ edit, message, rowStays: false });
const reset = (edit: Edit): Removal => ({ edit, message: t('таймер скинуто'), rowStays: true });

/**
 * What × removes: a lap; a round, or the only round's time; a set, or the
 * only timed set's time. The pulse has no × since wave 6: its number is
 * corrected in its field (Olesia, 2026-11-15).
 */
type RemovalKind = 'lap' | 'round' | 'dw' | 'set' | 'addex';
const removalKind = (kind: string): RemovalKind => (kind === 'lap' || kind === 'round' || kind === 'dw' || kind === 'addex' ? kind : 'set');

/** The part of the day a warm-up round lives in, by its stopwatch kind: morning `round`, daytime `dw` (FIXES-1.3 item 16). */
const ROUND_PART: Readonly<Record<string, RoundsPart>> = { round: 'mw', dw: 'dt' };

/** A round of either warm-up: × removes it, or resets the only one to zero. */
const roundRemoval = (part: RoundsPart) => (c: SectionControls, id: string, at: string): Removal => {
  const i = Number(at);
  return roundRows(c.day(), id, part) > 1 ? removed(removeRound(id, i, part), t('таймер видалено')) : reset(setRound(id, i, null, part));
};

const REMOVALS: Record<RemovalKind, (c: SectionControls, id: string, at: string) => Removal> = {
  addex: (_c, id) => removed(removeAdded(id), t('вправу прибрано')),
  lap: (_c, id, at) => removed(removeLap(id, Number(at)), t('коло видалено')),
  round: roundRemoval('mw'),
  dw: roundRemoval('dt'),
  set: (c, id, at) => {
    const i = Number(at);
    const timed = workoutItem(c, id)?.fields.includes('seconds') ?? false;
    if (!timed) return removed(removeSet(id, i, planned(c, id)), t('підхід видалено'));
    return setRows(c.day(), id, planned(c, id)) === 1 ? reset(setSet(id, i, 's', null)) : removed(removeSet(id, i, planned(c, id)), t('таймер видалено'));
  },
};

/** A tap on the stopwatch, and its motion on the stopwatch drawn after it. */
function stopwatch(c: SectionControls, target: string, button: HTMLElement): void {
  const seen = stopwatchSeen(button);
  tapStopwatch(c, target);
  stopwatchMoved(control(c.screen(), 'sw', 'sw', target), seen);
}

/**
 * ▶ starts «3 · 2 · 1», then counts up (F-05); ■ stops and saves whole
 * seconds, or during «3 · 2 · 1» calls the start off and saves nothing;
 * ✓ asks to overwrite, ↻ starts again from zero.
 */
function tapStopwatch(c: SectionControls, target: string): void {
  const key = dayKey(c, target);
  const started = c.session.running.get(key);
  if (started === undefined) return startStopwatch(c, key, target, savedTime(c.day(), target));
  c.session.running.delete(key);
  if (Date.now() < started) return c.render();
  c.edit(timeEdit(target, Math.round((Date.now() - started) / 1000)), true);
}

/** The time a stopwatch already saved: a round of either warm-up, or a workout set. */
function savedTime(day: Day, target: string): number | null | undefined {
  const [kind = '', id = '', at = '0'] = target.split('|');
  const part = ROUND_PART[kind];
  if (part) return (part === 'mw' ? day.mw : day.dt)?.times[id]?.[Number(at)];
  return day.wo?.ex[id]?.[Number(at)]?.s;
}

/** Saves a stopwatch's seconds where its target lives. */
function timeEdit(target: string, seconds: number): Edit {
  const [kind = '', id = '', at = '0'] = target.split('|');
  const part = ROUND_PART[kind];
  return part ? setRound(id, Number(at), seconds, part) : setSet(id, Number(at), 's', seconds);
}

/**
 * A saved time asks first (↻ «знову»); then, or without a time, «3 · 2 · 1»
 * and the count from zero, with the start signal (F-05, F-06: as the pulse timer).
 */
function startStopwatch(c: SectionControls, key: string, target: string, saved: number | null | undefined): void {
  if (saved != null && !c.session.retry.has(key)) c.session.retry.add(key);
  else {
    c.session.retry.delete(key);
    const started = Date.now() + READY_MS;
    c.session.running.set(key, started);
    prepareSound();
    announce(PULSE_SAYS.ready);
    setTimeout(() => stopwatchStarts(c, key, target, started), READY_MS);
  }
  c.render();
}

/** «3 · 2 · 1» is over: the signal, unless ■ called it off (or it was started anew). A timer's end is set now. */
function stopwatchStarts(c: SectionControls, key: string, target: string, started: number): void {
  if (c.session.running.get(key) !== started) return;
  startSignal(c.settings.accessibility);
  announce(STOPWATCH_GO);
  const countdown = countdownFor(c, target);
  if (countdown !== null) setTimeout(() => timerEnds(c, key, target, started, countdown), countdown * 1000);
  // the label of ■ now says it saves; the digits are counted by the screen (tickStopwatches)
  for (const button of document.querySelectorAll<HTMLElement>('[data-act="sw"]')) {
    if (button.dataset.sw === target && button.closest('.home')) button.setAttribute('aria-label', `${SW_RUNNING_LABEL}, ${button.dataset.swN ?? ''}`);
  }
}

/** The timer of a workout set, if its exercise has one (beta 1.2.2). */
function countdownFor(c: SectionControls, target: string): number | null {
  const [kind = '', id = ''] = target.split('|');
  if (kind === 'round') return warmupCountdown(c.settings, id);
  if (kind === 'dw') return daytimeCountdown(c.settings, id);
  const item = kind === 'set' ? workoutItem(c, id) : undefined;
  return item ? countdownOf(item) : null;
}

/**
 * The timer reached zero, unless ■ stopped it before (or it was started
 * anew): its whole time is saved, with the end signal of the pulse timer
 * (vibration, sound, flash), so it is noticed without looking.
 */
function timerEnds(c: SectionControls, key: string, target: string, started: number, seconds: number): void {
  if (c.session.running.get(key) !== started) return;
  c.session.running.delete(key);
  endSignal(c.settings.accessibility);
  announce(TIMER_DONE);
  // another day shown by now: its edit would land there, so only the signal comes
  if (key.startsWith(`${c.day().date}|`)) c.edit(timeEdit(target, seconds), true);
}

/* ---- exercises added right in the workout (beta 1.2.2, Olesia) ---- */

const ONE_FIELD: ToastMessage = { message: `${t('хоч одне поле має лишитися')} >_<`, error: true, brief: true };
const focusOn = (c: SectionControls, selector: string) => c.screen().querySelector<HTMLElement>(selector)?.focus({ preventScroll: false });

function openAdding(c: SectionControls): void {
  c.session.adding = dayKey(c, 'add-ex');
  c.render();
  focusOn(c, '[data-add-ex]');
}

function closeAdding(c: SectionControls): void {
  c.session.adding = null;
  c.render();
  focusOn(c, '[data-act="add-ex-open"]');
}

/**
 * The name typed becomes an exercise of this day with all three fields.
 * A name of an exercise from the settings that isn't in this workout yet
 * takes its id, so «минулого разу» and the history meet it; any other name
 * gets an id of its own. Nothing typed adds nothing.
 */
function addTyped(c: SectionControls): void {
  const field = c.screen().querySelector<HTMLInputElement>('[data-add-ex]');
  const name = field?.value.trim() ?? '';
  if (!name) return void field?.focus();
  const used = new Set([
    ...Object.keys(c.day().wo?.ex ?? {}),
    ...(c.day().wo?.add ?? []).map((entry) => entry.id),
    ...(c.settings.workout.sessions.find((s) => s.id === c.day().wo?.session)?.items ?? []).flatMap((entry) => ('set' in entry ? entry.set : [entry])).map((item) => item.exercise),
  ]);
  const known = c.settings.exercises.find((exercise) => exercise.name.trim().toLowerCase() === name.toLowerCase() && !used.has(exercise.id));
  let id = known?.id ?? `day-${Date.now().toString(36)}`;
  while (!known && used.has(id)) id = `${id}x`;
  c.session.adding = null;
  c.edit(addExercise(id, name), true);
  announce(t('вправу додано'));
  focusOn(c, '[data-act="add-ex-open"]');
}

function toggleField(c: SectionControls, element: HTMLElement): void {
  const id = data(element, 'ex');
  const field = data(element, 'field') as WorkoutField;
  const entry = c.day().wo?.add?.find((added) => added.id === id);
  if (entry?.fields.length === 1 && entry.fields.includes(field)) return c.toast(ONE_FIELD);
  c.edit(toggleAddedField(id, field), true);
}

function dropWorkout(c: SectionControls): void {
  const day = c.day();
  const logged = Object.values(day.wo?.ex ?? {}).some((sets) => sets.some((set) => set.w !== null || set.r !== null || set.s !== null));
  const key = dayKey(c, 'drop');
  if (logged && c.session.armed !== key) {
    c.session.armed = key;
    c.render();
    return;
  }
  c.session.armed = null;
  removeWithUndo(c, dropSession, t('тренування прибрано'));
  workoutAssembles(c.screen());
}

/*
 * ---- the slider: a draft until «зберегти», nothing else saves it (wave 5c; Olesia,
 * 2026-11-17: no 20 s, no saving on leaving). The draft stays while the app is open,
 * also across days; closing the app drops it. ----
 */

function sliderKey(c: SectionControls, element: HTMLElement): string {
  return dayKey(c, `slide|${moment(element)}|${data(element, 'tracker')}`);
}

function setDraft(c: SectionControls, element: HTMLElement, value: number): void {
  const id = data(element, 'tracker');
  c.session.drafts.set(sliderKey(c, element), { moment: moment(element), tracker: id, value });
}

function step(c: SectionControls, element: HTMLElement): void {
  const [min, max] = [Number(data(element, 'min')), Number(data(element, 'max'))];
  const current = c.session.drafts.get(sliderKey(c, element))?.value;
  const next = current === undefined ? min + Math.max(0, Number(data(element, 'delta'))) : current + Number(data(element, 'delta'));
  setDraft(c, element, Math.min(max, Math.max(min, next)));
  c.render();
}

/** The slider of `key` on the screen drawn now. */
const sliderAt = (c: SectionControls, key: string) =>
  [...c.screen().querySelectorAll<HTMLInputElement>('input.slider')].find((slider) => slider.dataset.key === key);

function saveDraft(c: SectionControls, element: HTMLElement): void {
  const key = sliderKey(c, element);
  const draft = c.session.drafts.get(key);
  c.session.drafts.delete(key);
  if (!draft) return;
  c.tipDone?.(SLIDER_TIP);
  c.edit(answer(draft.moment, draft.tracker, draft.value), true);
  sliderSaved(sliderAt(c, key));
}

function resetSlider(c: SectionControls, element: HTMLElement): void {
  c.edit(answer(moment(element), data(element, 'tracker'), null), true);
  sliderReset(sliderAt(c, sliderKey(c, element)));
}

/* ---- pulse timer: 3 s to get ready, count down, ask for the beats, save beats per minute ---- */

/** The pulse question of `element`, on the screen drawn now. */
const pulseOf = (c: SectionControls, element: HTMLElement) =>
  [...c.screen().querySelectorAll<HTMLElement>('[data-pulse]')].find((box) => box.dataset.moment === data(element, 'moment') && box.dataset.tracker === data(element, 'tracker'));

/**
 * A tap on the pulse timer's button: ▶ starts, ■ cancels (wave 6: no ✓ and
 * no ↻ any more; a saved number is corrected in its field). The timer stays
 * on the right under the field (wave 7a: no slide); its button turns by frames
 * as the stopwatch.
 */
function pulseButton(c: SectionControls, button: HTMLElement): void {
  const target = data(button, 'pulseSw');
  const seen = stopwatchSeen(button);
  tapPulse(c, button, dayKey(c, target));
  stopwatchMoved(control(c.screen(), 'pulse', 'pulseSw', target), seen);
}

function tapPulse(c: SectionControls, button: HTMLElement, key: string): void {
  const run = c.session.pulse;
  if (run?.key === key && pulseRunning(run)) {
    dropPulse(c.session);
    return c.render();
  }
  startPulse(c, button, key);
}

function startPulse(c: SectionControls, element: HTMLElement, key: string): void {
  const tracker = c.settings.trackers.find((t) => t.id === data(element, 'tracker'));
  if (tracker?.kind !== 'number' || tracker.timer === null) return;
  prepareSound();
  c.session.pulse = { key, seconds: tracker.timer, phase: 'ready', ends: Date.now() + PULSE_READY_MS, typed: '' };
  announce(PULSE_SAYS.ready);
  schedulePulse(c.session, PULSE_READY_MS);
  c.render();
}

/** After «готово» or «скасувати» the timer is back in its place, and the focus on its ▶. */
function timerBack(c: SectionControls, element: HTMLElement): void {
  const box = pulseOf(c, element);
  comesIn(box?.querySelector('.pulse__row .sw'));
  box?.querySelector<HTMLElement>('[data-act="pulse"]')?.focus({ preventScroll: true });
}

/** «готово»: beats per minute go into the pulse field, the timer returns to its starting look. */
function finishPulse(c: SectionControls, element: HTMLElement): void {
  const run = c.session.pulse;
  const field = element.closest('[data-pulse]')?.querySelector<HTMLInputElement>('[data-input="beats"]');
  const beats = parseNumber(field?.value ?? '');
  if (!run || beats === null || beats <= 0) {
    field?.focus();
    return;
  }
  // the run ends here: the timer is back at ▶, no line about the count under it (Olesia, 2026-11-17)
  dropPulse(c.session);
  // what was typed in the pulse field by hand gives way to the counted number
  c.session.typed.delete(`${c.day().date}|num|${moment(element)}|${data(element, 'tracker')}|0`);
  c.edit(answer(moment(element), data(element, 'tracker'), bpm(Math.round(beats), run.seconds)), true);
  timerBack(c, element);
}

/* ---- taps ---- */

/** A row added by `button`: the edit, then the new row floats in next to the same button drawn anew. */
function adding(c: SectionControls, button: HTMLElement, name: string, edit: Edit): void {
  c.edit(edit, true);
  rowAdded(control(c.screen(), data(button, 'act'), name, data(button, name)));
}

type Tap = (c: SectionControls, element: HTMLElement) => void;

/**
 * «закінчити тренування» / «продовжити тренування» (waves 5b, 5c): an edit of
 * the day, so the copy keeps it. The button changes its words in place and
 * the focus stays on it.
 */
function finishTap(c: SectionControls, element: HTMLElement): void {
  const done = data(element, 'done') === 'true';
  c.edit(finishWorkout(done), true);
  if (done) announce(t('тренування закінчено'));
  // a tap doesn't always focus the button (Safari): the focus goes to it on purpose
  c.screen().querySelector<HTMLElement>('[data-act="finish"]')?.focus({ preventScroll: true });
}

const TAPS: Record<string, Tap> = {
  level: (c, el) => {
    const level = c.settings.morningWarmup.levels.find((l) => l.id === data(el, 'level'));
    if (level) c.edit(markLevel(level, data(el, 'done') === 'true'), true);
  },
  chip: (c, el) => c.edit(toggleChip(data(el, 'group')), true),
  pick: (c, el) => {
    // a workout picked anew starts unfinished (pickSession), also after «прибрати з цього дня»
    c.edit(pickSession(data(el, 'session')), true);
    workoutAssembles(c.screen());
  },
  drop: (c) => dropWorkout(c),
  'more-sets': (c, el) => adding(c, el, 'ex', showMoreSets(data(el, 'ex'), planned(c, data(el, 'ex')))),
  'more-rounds': (c, el) => {
    c.tipDone?.(ROUNDS_TIP);
    adding(c, el, 'ex', showMoreRounds(data(el, 'ex')));
  },
  // the daytime warm-up's «ще раз» (FIXES-1.3 item 16): its own action, the same exercise can be in the morning one too
  'more-dw': (c, el) => adding(c, el, 'ex', showMoreRounds(data(el, 'ex'), 'dt')),
  finish: finishTap,
  'add-lap': (c, el) => adding(c, el, 'kind', addLap(data(el, 'kind'))),
  rm: (c, el) => remove(c, data(el, 'rm'), el),
  sw: (c, el) => stopwatch(c, data(el, 'sw'), el),
  'slide-step': step,
  'slide-save': saveDraft,
  'slide-reset': resetSlider,
  'ai-tip': (c) => c.toast(AI_LINK),
  pulse: pulseButton,
  'pulse-done': finishPulse,
  'pulse-cancel': (c, el) => {
    dropPulse(c.session);
    c.render();
    timerBack(c, el);
  },
  'health-connect': connectHealth,
  'health-sync': syncHealth,
  'health-paste': (c) => void pasteHealth(c),
  'health-apply': applyHealthField,
  'add-ex-open': openAdding,
  'add-ex-cancel': closeAdding,
  'add-ex': addTyped,
  'added-field': toggleField,
  'meal-add': (c) => void openMeal(c, null),
  meal: (c, el) => void openMeal(c, index(el)),
};

/* ---- typing ---- */

const textOrNull = (text: string) => (text === '' ? null : text);

function numbersAnswer(element: HTMLElement): Answer | null {
  const n = Number(data(element, 'n'));
  const fields = [...(element.closest('.labeled__fields')?.querySelectorAll<HTMLInputElement>('input') ?? [])];
  const values = fields.map((field) => parseNumber(field.value));
  if (n === 1) return values[0] ?? null;
  return values.every((v) => v === null) ? null : values;
}

type Typing = (c: SectionControls, element: HTMLInputElement) => void;

const TYPING: Record<string, Typing> = {
  note: (c, el) => c.edit(setNote(el.value), false),
  'tracker-note': (c, el) => c.edit(answer(moment(el), data(el, 'tracker'), textOrNull(el.value)), false),
  number: (c, el) => c.edit(answer(moment(el), data(el, 'tracker'), numbersAnswer(el)), false),
  set: (c, el) => {
    const value = parseNumber(el.value);
    const field = data(el, 'f') as keyof SetLog;
    c.edit(setSet(data(el, 'ex'), index(el), field, field === 'r' && value !== null ? Math.round(value) : value), false);
  },
  lap: (c, el) => c.edit(setLap(data(el, 'kind'), index(el), data(el, 'f') as 'km', parseNumber(el.value)), false),
  // the beats typed while counting stay through the renders of its phases
  beats: (c, el) => {
    const run = c.session.pulse;
    if (run) c.session.pulse = { ...run, typed: el.value };
  },
  slide: (c, el) => {
    setDraft(c, el, Number(el.value));
    const tracker = el.closest<HTMLElement>('.tracker')!;
    tracker.classList.remove('tracker--unset');
    tracker.querySelector('.tracker__value')!.textContent = `${el.value}/${el.max}`;
    el.setAttribute('aria-valuetext', `${el.value} ${t('з')} ${el.max}`);
    if (!tracker.querySelector('[data-act="slide-save"]')) {
      tracker.querySelector('.tracker__value')!.insertAdjacentHTML('afterend',
        `<button type="button" class="ctl btn btn--tertiary" data-act="slide-save" data-moment="${moment(el)}">${t('зберегти')}</button>`);
      tracker.querySelector<HTMLElement>('[data-act="slide-save"]')!.dataset.tracker = data(el, 'tracker');
    }
    // the tip above «зберегти» of the first slider moved without a render (one at a time)
    if (c.tipOpen?.(SLIDER_TIP) && !c.screen().querySelector(`[data-tip-id="${SLIDER_TIP}"]`)) {
      tracker.querySelector('.tracker__head')!.insertAdjacentHTML('beforeend', tip(SLIDER_TIP, SLIDER_TIP_TEXT, true));
    }
  },
};

const CHANGES: Record<string, Typing> = {
  tick: (c, el) => c.edit(toggleTick(data(el, 'ex')), true),
  late: (c, el) => c.edit(setLate(el.checked), true),
  yesno: (c, el) => c.edit(answer(moment(el), data(el, 'tracker'), el.checked ? 'yes' : null), false),
};

export function wireSections(root: HTMLElement, c: SectionControls): void {
  root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-act]');
    const tap = button && TAPS[data(button, 'act')];
    if (!tap || !button) return;
    if (data(button, 'act') !== 'rm' && data(button, 'act') !== 'drop') c.session.armed = null;
    tap(c, button);
  });
  root.addEventListener('input', (event) => {
    const field = event.target as HTMLInputElement;
    TYPING[data(field, 'input')]?.(c, field);
  });
  // Enter in the name of a new exercise adds it, as «додати»
  root.addEventListener('keydown', (event) => {
    const field = event.target as HTMLElement;
    if (event.key !== 'Enter' || !field.matches('[data-add-ex]') || event.isComposing) return;
    event.preventDefault();
    addTyped(c);
  });
  root.addEventListener('change', (event) => {
    const field = event.target as HTMLInputElement;
    CHANGES[data(field, 'input')]?.(c, field);
  });
  wireNumberErrors(root, c.session);
}
