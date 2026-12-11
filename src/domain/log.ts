import { hasSet, type AddedExercise, type Answer, type Day, type MovementLog, type Rounds, type SetLog } from './day';
import { sortMeals, type Meal } from '../food/food';
import type { Level, Moment, Settings, WorkoutField } from './settings';

/*
 * Logging on the home screen: every change to a day is an `Edit`, a pure
 * function from the day to a new day. The screen applies edits; nothing here
 * touches the DOM or the storage. Rules follow «бета 0.81».
 *
 * Glossary
 * - row: a line shown for a set (workout) or a round (timed exercise of the morning or daytime warm-up).
 *   The plan says how many show; «додати підхід» / «ще раз» show one more,
 *   × shows one less. Shown rows live in `rows`, the logged values in `ex` / `times`.
 * - lap («коло»): one entry of a kind of movement; «додати коло» adds an empty one.
 */

export type Edit = (day: Day) => Day;

const toggle = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const padTo = <T>(list: readonly T[], index: number, empty: T): T[] => [...list, ...Array<T>(Math.max(0, index + 1 - list.length)).fill(empty)];
const replaceAt = <T>(list: readonly T[], index: number, value: T, empty: T): T[] => padTo(list, index, empty).map((x, i) => (i === index ? value : x));
/** One field of the entry at `index` (a set, a lap), adding empty entries before it. */
const fillAt = <T>(list: readonly T[], index: number, change: Partial<T>, empty: T): T[] =>
  padTo(list, index, empty).map((x, i) => (i === index ? { ...x, ...change } : x));
const without = <T>(list: readonly T[], index: number): T[] => list.filter((_, i) => i !== index);
const omit = <T>(table: Readonly<Record<string, T>>, key: string): Record<string, T> => Object.fromEntries(Object.entries(table).filter(([k]) => k !== key));

export const toggleTick = (exercise: string): Edit => (day) => ({ ...day, mw: { ...day.mw, ticks: toggle(day.mw.ticks, exercise) } });

/** «сталось не зранку»: the morning warm-up was done later in the day. */
export const setLate = (late: boolean): Edit => (day) => {
  const { late: _late, ...mw } = day.mw;
  return { ...day, mw: late ? { ...mw, late: true } : mw };
};

/** «позначити весь рівень» / «зняти позначку з рівня» */
export const markLevel = (level: Level, done: boolean): Edit => (day) => {
  const ids = level.items.map((item) => item.exercise);
  const ticks = done ? [...day.mw.ticks, ...ids.filter((id) => !day.mw.ticks.includes(id))] : day.mw.ticks.filter((id) => !ids.includes(id));
  return { ...day, mw: { ...day.mw, ticks } };
};

export const toggleChip = (group: string): Edit => (day) => ({ ...day, dw: toggle(day.dw, group) });

/** An answer to a wellbeing question; null takes it back. */
export const answer = (moment: Moment, tracker: string, value: Answer | null): Edit => (day) => {
  const answers = omit(day.t[moment] ?? {}, tracker);
  return { ...day, t: { ...day.t, [moment]: value === null ? answers : { ...answers, [tracker]: value } } };
};

export const setNote = (note: string): Edit => (day) => ({ ...day, note });

export const pickSession = (session: string): Edit => (day) => ({ ...day, wo: { session, ex: {}, rows: {} } });
export const dropSession: Edit = (day) => ({ ...day, wo: null });

/** «закінчити тренування» / «продовжити тренування» (waves 5b, 5c): kept in the day, so the copy has it too. */
export const finishWorkout = (done: boolean): Edit => (day) => {
  if (!day.wo) return day;
  const { done: _was, ...wo } = day.wo;
  return { ...day, wo: done ? { ...wo, done: true } : wo };
};

const EMPTY_SET: SetLog = { w: null, r: null, s: null };

/** Edits the picked workout; without one there is nothing to change. */
const inWorkout = (change: (wo: NonNullable<Day['wo']>) => NonNullable<Day['wo']>): Edit => (day) => (day.wo ? { ...day, wo: change(day.wo) } : day);

/** Rows shown for an exercise: the plan's sets (or one) until the person adds or removes a row. */
export function setRows(day: Day, exercise: string, planned: number | null): number {
  const logged = day.wo?.ex[exercise]?.length ?? 0;
  return Math.max(day.wo?.rows[exercise] ?? planned ?? 1, logged);
}

export const setSet = (exercise: string, index: number, field: keyof SetLog, value: number | null): Edit => inWorkout((wo) => ({
  ...wo, ex: { ...wo.ex, [exercise]: fillAt(wo.ex[exercise] ?? [], index, { [field]: value }, EMPTY_SET) },
}));

/** «додати підхід» */
export const showMoreSets = (exercise: string, planned: number | null): Edit => (day) =>
  inWorkout((wo) => ({ ...wo, rows: { ...wo.rows, [exercise]: setRows(day, exercise, planned) + 1 } }))(day);

export const removeSet = (exercise: string, index: number, planned: number | null): Edit => (day) => inWorkout((wo) => ({
  ...wo,
  ex: { ...wo.ex, [exercise]: without(wo.ex[exercise] ?? [], index) },
  rows: { ...wo.rows, [exercise]: Math.max(1, setRows(day, exercise, planned) - 1) },
}))(day);

/**
 * Where a warm-up keeps its timed rounds: the morning one in `mw`, the daytime one in `dt`
 * (FIXES-1.3 item 16, Olesia, 2026-11-29: «ще раз» and saved times as in the morning warm-up).
 */
export type RoundsPart = 'mw' | 'dt';

const NO_ROUNDS: Rounds = { times: {}, rows: {} };
const roundsOf = (day: Day, part: RoundsPart): Rounds => (part === 'mw' ? day.mw : day.dt ?? NO_ROUNDS);
const withRounds = (day: Day, part: RoundsPart, change: (rounds: Rounds) => Rounds): Day =>
  part === 'mw' ? { ...day, mw: { ...day.mw, ...change(day.mw) } } : { ...day, dt: change(roundsOf(day, 'dt')) };

/** Rounds shown for a timed warm-up exercise: one until «ще раз». */
export function roundRows(day: Day, exercise: string, part: RoundsPart = 'mw'): number {
  const { rows, times } = roundsOf(day, part);
  return Math.max(rows[exercise] ?? 1, times[exercise]?.length ?? 0);
}

/** The seconds of one round; null clears it. */
export const setRound = (exercise: string, index: number, seconds: number | null, part: RoundsPart = 'mw'): Edit => (day) =>
  withRounds(day, part, (rounds) => ({ ...rounds, times: { ...rounds.times, [exercise]: replaceAt(rounds.times[exercise] ?? [], index, seconds, null) } }));

/** «ще раз» */
export const showMoreRounds = (exercise: string, part: RoundsPart = 'mw'): Edit => (day) =>
  withRounds(day, part, (rounds) => ({ ...rounds, rows: { ...rounds.rows, [exercise]: roundRows(day, exercise, part) + 1 } }));

export const removeRound = (exercise: string, index: number, part: RoundsPart = 'mw'): Edit => (day) => withRounds(day, part, (rounds) => ({
  times: { ...rounds.times, [exercise]: without(rounds.times[exercise] ?? [], index) },
  rows: { ...rounds.rows, [exercise]: Math.max(1, roundRows(day, exercise, part) - 1) },
}));

const EMPTY_LAP: MovementLog = { km: null, min: null, steps: null };

/** Laps shown for a kind of movement: at least one. */
export function lapRows(day: Day, kind: string): number {
  return Math.max(1, day.mv[kind]?.length ?? 0);
}

export const setLap = (kind: string, index: number, field: keyof MovementLog, value: number | null): Edit => (day) => ({
  ...day, mv: { ...day.mv, [kind]: fillAt(day.mv[kind] ?? [], index, { [field]: value }, EMPTY_LAP) },
});

/** «додати коло» */
export const addLap = (kind: string): Edit => (day) => ({ ...day, mv: { ...day.mv, [kind]: padTo(day.mv[kind] ?? [], lapRows(day, kind), EMPTY_LAP) } });

export const removeLap = (kind: string, index: number): Edit => (day) => {
  const laps = without(day.mv[kind] ?? [], index);
  return { ...day, mv: laps.length ? { ...day.mv, [kind]: laps } : omit(day.mv, kind) };
};

/**
 * Keeps the names of the exercises used that day, so a deleted exercise still reads fine later (0.81).
 * A workout exercise without a single filled field was not done: nothing of it goes into the
 * records, its name included (Olesia, 2026-11-14), also when a field was filled and emptied again.
 * Only the day being edited is touched; days stored before stay as they are.
 */
export const rememberNames = (settings: Settings): Edit => (day) => {
  const done = Object.entries(day.wo?.ex ?? {}).filter(([, sets]) => sets.some(hasSet)).map(([id]) => id);
  const used = [...day.mw.ticks, ...done];
  const kept = Object.entries(day.names).filter(([id]) => used.includes(id));
  const added = (day.wo?.add ?? []).filter((entry) => used.includes(entry.id)).map((entry) => [entry.id, entry.name] as const);
  const named = settings.exercises.filter((exercise) => used.includes(exercise.id));
  return {
    ...day,
    names: { ...Object.fromEntries(kept), ...Object.fromEntries(added), ...Object.fromEntries(named.map((exercise) => [exercise.id, exercise.name])) },
  };
};

/* ---- exercises added right in the workout (beta 1.2.2, Olesia) ---- */

/** All three fields at first (кг, повтори, секундомір); the person takes away what isn't needed. */
export const ADDED_START: readonly WorkoutField[] = ['weight', 'reps', 'seconds'];

const withAdded = (wo: NonNullable<Day['wo']>, add: readonly AddedExercise[]): NonNullable<Day['wo']> => {
  const { add: _was, ...rest } = wo;
  return add.length ? { ...rest, add } : rest;
};

export const addExercise = (id: string, name: string): Edit =>
  inWorkout((wo) => withAdded(wo, [...(wo.add ?? []), { id, name, fields: ADDED_START }]));

/** The exercise and what was logged in it are gone from the day. */
export const removeAdded = (id: string): Edit => inWorkout((wo) => {
  const { [id]: _sets, ...ex } = wo.ex;
  const { [id]: _rows, ...rows } = wo.rows;
  return withAdded({ ...wo, ex, rows }, (wo.add ?? []).filter((entry) => entry.id !== id));
});

/** A field on or off, in the order кг, повтори, секундомір; the last one stays. */
export const toggleAddedField = (id: string, field: WorkoutField): Edit => inWorkout((wo) => withAdded(wo, (wo.add ?? []).map((entry) => {
  if (entry.id !== id) return entry;
  const fields = ADDED_START.filter((f) => (f === field ? !entry.fields.includes(f) : entry.fields.includes(f)));
  return fields.length ? { ...entry, fields } : entry;
})));

/* ---- «їжа» (FOOD-SECTION.md): meals kept by time ---- */

/** «+ прийом» saved, or a meal changed: `index` is its place among the day's meals; none adds it. */
export const putMeal = (meal: Meal, index?: number): Edit => (day) => {
  const meals = [...(day.food ?? [])];
  if (index === undefined || index < 0 || index >= meals.length) meals.push(meal);
  else meals[index] = meal;
  return { ...day, food: sortMeals(meals) };
};

/** «видалити прийом» */
export const removeMeal = (index: number): Edit => (day) => {
  const meals = without(day.food ?? [], index);
  const { food: _was, ...rest } = day;
  return meals.length ? { ...rest, food: meals } : rest;
};
