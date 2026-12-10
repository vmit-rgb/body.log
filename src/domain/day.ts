import type { DayKey } from './dates';
import { readMeals, type Meal } from '../food/food';

/**
 * What was logged on one day, in the shape «бета 0.81» stores (`v: 2`),
 * so a copy moves between the two without conversion.
 *
 * Glossary (stored key → meaning)
 * - `t`: answers to wellbeing questions, by moment, then by tracker id.
 *   scale and number → a number; yes/no → 'yes' | 'no'; two numbers → [a, b]; note → text.
 * - `note`: the day's note.
 * - `mw`: morning warm-up. `ticks` = ticked exercise ids; `times` = seconds per
 *   round of a timed exercise; `rows` = how many timer rows the person opened.
 *   `lv`: the warm-up levels as they were that day, kept once the levels in the settings
 *   change (Olesia, 2026-11-27: a new exercise must not undo levels done before it);
 *   left out while the day follows the settings, so a copy without it reads as before.
 *   `late: true`: the warm-up happened later in the day; it still counts as done, but
 *   the questions «after the morning warm-up» are not asked. Left out otherwise.
 * - `dw`: the daytime warm-up chips («для чого») marked today.
 * - `dt`: the daytime warm-up stopwatches and timers, as `mw` keeps them: `times` = seconds per
 *   round, `rows` = rows opened with «ще раз» (FIXES-1.3 item 16, Olesia, 2026-11-29).
 *   Left out when there are none, so a copy without it reads as before.
 * - `wo`: the workout picked today (`session`), sets per exercise (`ex`: weight `w`,
 *   reps `r`, seconds `s`) and opened set rows (`rows`); null when none was picked.
 *   `done: true` once «закінчити тренування» was pressed (wave 5c, Olesia 2026-11-17);
 *   left out otherwise, so a copy without it reads as not finished.
 *   `add`: exercises added right in the workout that day (beta 1.2.2, Olesia): `id`, `name` and
 *   the `fields` shown (`weight`, `reps`, `seconds`); left out when none, so a copy reads as before.
 * - `mv`: movement per kind, as laps («кола», Olesia 2026-11-09): `km`, `min`, `steps`.
 *   Stored as 0.81 stores one entry (the first lap) plus `more` for the next laps,
 *   so 0.81 still reads the first lap and a copy keeps moving both ways.
 * - `names`: the names of exercises used that day, so a deleted exercise still reads fine.
 * - `hl`: what came from «Здоров'я» on an iPhone (beta 1.1.1, HEALTH-IMPORT.md): `steps`, `km`,
 *   `exmin` (exercise minutes), `kcal` (active energy), `floors`, `workouts` (`min`, `km`, `name`).
 *   Its own record, apart from `mv`: a sync replaces it, and it never makes «рух» done.
 *   Left out when nothing came, so a copy without it reads as before.
 * - `food`: meals («їжа», FOOD-SECTION.md): `t` = «HH:MM», `items` = dishes with their own
 *   numbers per portion (`portion`, `p`, `f`, `c`, `kcal`, `kcalManual`, `ai`). Left out when
 *   there are none, so a copy without it reads as before.
 */

import { readLevels, type Level, type WorkoutField } from './settings';

/** An exercise added right in the workout, for that day only (beta 1.2.2). */
export interface AddedExercise { readonly id: string; readonly name: string; readonly fields: readonly WorkoutField[] }

export type Answer = number | string | readonly (number | null)[];
export interface SetLog { readonly w: number | null; readonly r: number | null; readonly s: number | null }
export interface MovementLog { readonly km: number | null; readonly min: number | null; readonly steps: number | null }
export interface HealthWorkout { readonly min: number; readonly km: number | null; readonly name: string }
export interface HealthLog {
  readonly steps: number | null;
  readonly km: number | null;
  readonly exmin: number | null;
  readonly kcal: number | null;
  readonly floors: number | null;
  readonly workouts: readonly HealthWorkout[];
}

type Table<T> = Readonly<Record<string, T>>;

/** Timed rounds of a warm-up: seconds per round and the rows opened, per exercise. */
export interface Rounds { readonly times: Table<readonly (number | null)[]>; readonly rows: Table<number> }

export interface Day {
  readonly date: DayKey;
  readonly t: Table<Table<Answer>>;
  readonly note: string;
  readonly mw: Rounds & {
    readonly ticks: readonly string[];
    /** The levels this day was lived with; none: today's settings. */
    readonly lv?: readonly Level[];
    /** Done later in the day, not in the morning. */
    readonly late?: true;
  };
  readonly dw: readonly string[];
  /** The daytime warm-up timers (FIXES-1.3 item 16); none when nothing was opened or timed. */
  readonly dt?: Rounds;
  readonly wo: {
    readonly session: string; readonly ex: Table<readonly SetLog[]>; readonly rows: Table<number>; readonly done?: true;
    readonly add?: readonly AddedExercise[];
  } | null;
  readonly mv: Table<readonly MovementLog[]>;
  readonly names: Table<string>;
  /** «Здоров'я» (beta 1.1.1); none when nothing came for the day. */
  readonly hl?: HealthLog;
  /** «їжа»; none when no meal was logged. */
  readonly food?: readonly Meal[];
}

type Raw = { readonly [key: string]: unknown };

const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const raw = (value: unknown): Raw => (isRaw(value) ? value : {});
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []);

/** Keeps the entries `read` can make sense of. */
function table<T>(value: unknown, read: (entry: unknown) => T | null): Record<string, T> {
  const result: Record<string, T> = {};
  for (const [key, entry] of Object.entries(raw(value))) {
    const parsed = read(entry);
    if (parsed !== null) result[key] = parsed;
  }
  return result;
}

const isBlank = (value: unknown) => value === null || value === undefined || value === '';

function readAnswer(value: unknown): Answer | null {
  if (typeof value === 'string') return value === '' ? null : value;
  if (Array.isArray(value)) return value.every(isBlank) ? null : value.map(num);
  return num(value);
}

const readNumbers = (value: unknown) => (Array.isArray(value) ? value.map(num) : null);
const readSet = (value: unknown): SetLog => ({ w: num(raw(value).w), r: num(raw(value).r), s: num(raw(value).s) });
export const hasSet = (set: SetLog) => set.w !== null || set.r !== null || set.s !== null;

const ADDED_FIELDS: readonly WorkoutField[] = ['weight', 'reps', 'seconds'];

function readAdded(value: unknown): AddedExercise | null {
  const entry = raw(value);
  if (typeof entry.id !== 'string' || entry.id === '' || typeof entry.name !== 'string') return null;
  const fields = ADDED_FIELDS.filter((field) => strings(entry.fields).includes(field));
  return { id: entry.id, name: entry.name, fields: fields.length ? fields : ['reps'] };
}

function readWorkout(value: unknown): Day['wo'] {
  const workout = raw(value);
  if (typeof workout.session !== 'string' || workout.session === '') return null;
  const add = Array.isArray(workout.add) ? workout.add.map(readAdded).filter((entry): entry is AddedExercise => entry !== null) : [];
  return {
    ...(add.length ? { add } : {}),
    session: workout.session,
    ex: table(workout.ex, (sets) => (Array.isArray(sets) ? sets.map(readSet) : null)),
    rows: table(workout.rows, num),
    ...(workout.done === true ? { done: true as const } : {}),
  };
}

const readLap = (value: unknown): MovementLog => ({ km: num(raw(value).km), min: num(raw(value).min), steps: num(raw(value).steps) });
export const hasLap = (lap: MovementLog) => lap.km !== null || lap.min !== null || lap.steps !== null;

function readMovement(value: unknown): MovementLog[] | null {
  const more = raw(value).more;
  const laps = [readLap(value), ...(Array.isArray(more) ? more.filter(isRaw).map(readLap) : [])];
  return laps.some(hasLap) ? laps : null;
}

const HEALTH_NUMBERS = ['steps', 'km', 'exmin', 'kcal', 'floors'] as const;

function readHealthWorkout(value: unknown): HealthWorkout | null {
  const workout = raw(value);
  const min = num(workout.min);
  return min === null ? null : { min, km: num(workout.km), name: typeof workout.name === 'string' ? workout.name : '' };
}

/** «Здоров'я» of a day, or null when nothing in it can be read. */
function readHealth(value: unknown): HealthLog | null {
  if (!isRaw(value)) return null;
  const workouts = Array.isArray(value.workouts) ? value.workouts.map(readHealthWorkout).filter((w): w is HealthWorkout => w !== null) : [];
  const [steps, km, exmin, kcal, floors] = HEALTH_NUMBERS.map((key) => num(value[key]));
  const log: HealthLog = { steps: steps!, km: km!, exmin: exmin!, kcal: kcal!, floors: floors!, workouts };
  return HEALTH_NUMBERS.some((key) => log[key] !== null) || workouts.length > 0 ? log : null;
}

const someHealth = (log: HealthLog | undefined) => log !== undefined && readHealth(log) !== null;

export function emptyDay(date: DayKey): Day {
  return { date, t: {}, note: '', mw: { ticks: [], times: {}, rows: {} }, dw: [], wo: null, mv: {}, names: {} };
}

/** Reads a stored day; anything broken inside is dropped, never guessed. */
export function readDay(value: unknown, date: DayKey): Day {
  const day = raw(value);
  const mw = raw(day.mw);
  const names = table(day.names, (name) => (typeof name === 'string' ? name : null));
  const hl = readHealth(day.hl);
  const food = readMeals(day.food);
  const dt = readRounds(day.dt);
  return {
    ...(hl ? { hl } : {}),
    ...(food ? { food } : {}),
    ...(dt ? { dt } : {}),
    date,
    t: table(day.t, (answers) => table(answers, readAnswer)),
    note: typeof day.note === 'string' ? day.note : '',
    mw: {
      ticks: strings(mw.ticks), times: table(mw.times, readNumbers), rows: table(mw.rows, num),
      ...(Array.isArray(mw.lv) ? { lv: readLevels(mw.lv) } : {}),
      ...(mw.late === true ? { late: true as const } : {}),
    },
    dw: strings(day.dw),
    wo: readWorkout(day.wo),
    mv: table(day.mv, readMovement),
    names,
  };
}

/** Entries without anything in them at the end of a list are left out, as 0.81 does with sets. */
function trimEnd<T>(list: readonly T[], has: (entry: T) => boolean): T[] {
  const last = list.reduce((found, entry, index) => (has(entry) ? index : found), -1);
  return list.slice(0, last + 1);
}

function writeMovement(mv: Day['mv']): Raw {
  const kinds = Object.entries(mv).map(([id, laps]) => [id, trimEnd(laps, hasLap)] as const).filter(([, laps]) => laps.length > 0);
  return Object.fromEntries(kinds.map(([id, [first, ...more]]) => [id, more.length ? { ...first, more } : first]));
}

const someTime = (times: Rounds['times']) => Object.values(times).some((list) => list.some((x) => x !== null));
/** Daytime rounds worth keeping: a time, or a row opened with «ще раз». */
const someRounds = (rounds: Rounds | undefined) =>
  rounds !== undefined && (someTime(rounds.times) || Object.values(rounds.rows).some((rows) => rows > 1));

/** The daytime rounds of a stored day, or null when there is nothing in them. */
function readRounds(value: unknown): Rounds | null {
  const rounds: Rounds = { times: table(raw(value).times, readNumbers), rows: table(raw(value).rows, num) };
  return someRounds(rounds) ? rounds : null;
}
const someAnswer = (t: Day['t']) => Object.values(t).some((answers) => Object.keys(answers).length > 0);

/** Whether anything at all was logged (0.81 `hasData`); an empty day isn't stored. */
export function hasData(day: Day): boolean {
  return someAnswer(day.t) || someTime(day.mw.times) || someTime(day.dt?.times ?? {}) || day.note !== '' || day.mw.ticks.length > 0
    || day.dw.length > 0 || day.wo !== null || Object.values(day.mv).some((laps) => laps.some(hasLap)) || someHealth(day.hl) || (day.food?.length ?? 0) > 0;
}

/** The day as stored, or null when there is nothing to keep (0.81 `compactDay`). */
export function writeDay(day: Day): Raw | null {
  if (!hasData(day)) return null;
  const t = Object.fromEntries(Object.entries(day.t).filter(([, answers]) => Object.keys(answers).length > 0));
  const wo = day.wo && {
    ...day.wo,
    ex: Object.fromEntries(Object.entries(day.wo.ex).map(([id, sets]) => [id, trimEnd(sets, hasSet)] as const).filter(([, sets]) => sets.length > 0)),
  };
  const hl = someHealth(day.hl) ? { hl: day.hl } : {};
  const food = day.food?.length ? { food: day.food } : {};
  const dt = someRounds(day.dt) ? { dt: day.dt } : {};
  return { v: 2, date: day.date, t, note: day.note, mw: day.mw, dw: day.dw, ...dt, wo, mv: writeMovement(day.mv), names: day.names, ...hl, ...food };
}
