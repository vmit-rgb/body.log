import { parseAccent, type Accent } from './accents';
import { readFoodSettings, type FoodSettings } from '../food/food';
import { readLayout, type Layout } from './layout';

/**
 * Settings as the screens read them. The stored profile stays as it came
 * (PROFILE-FORMAT.md, format 0.1; older ones are converted where a diary is
 * read, format/profile-upgrade.ts); this is a checked, filled-in view of
 * it: anything missing or broken gets a default (a missing section is
 * switched off, no `goal` means no weekly goal), so a screen never meets
 * a hole. The strict check with limits is for the paste (format/profile-check.ts).
 *
 * Glossary
 * - activity kind: one of the four fixed sections with exercises.
 * - moment: when a wellbeing question is asked («зранку», «після тренування»…).
 * - tracker: one wellbeing question (scale, yes/no, one or two numbers, note).
 * - level: a morning warm-up variant («рівень 1»); it counts when all its exercises are ticked.
 * - «для чого» (`groups` in the format): a daytime warm-up chip.
 * - session: one workout («тренування а»); its items are exercises or groups of exercises (`set`).
 */

export const ACTIVITY_KINDS = ['morningWarmup', 'daytimeWarmup', 'workout', 'movement'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const MOMENTS = [
  'morning', 'afterMorningWarmup', 'beforeDaytimeWarmup', 'afterDaytimeWarmup',
  'beforeWorkout', 'afterWorkout', 'beforeMovement', 'afterMovement', 'evening',
] as const;
export type Moment = (typeof MOMENTS)[number];

export type Source = { readonly type: 'user' } | { readonly type: 'link'; readonly url: string; readonly by: 'ai' | 'user' };

export interface Exercise {
  readonly id: string;
  readonly name: string;
  readonly how: string;
  readonly source: Source;
}

/** A warm-up exercise: done by count (`reps`, free text like «10», «8–10», «10 на кожну ногу») or by time (`seconds`). */
export interface WarmupItem {
  readonly exercise: string;
  readonly reps: string;
  readonly seconds: number | null;
  /** A countdown from `seconds` to zero on home instead of the stopwatch (beta 1.2.2, Olesia). */
  readonly timer?: boolean;
}

export type WorkoutField = 'weight' | 'reps' | 'seconds';

export interface WorkoutItem {
  readonly exercise: string;
  readonly reps: string;
  readonly seconds: number | null;
  readonly weight: number | null;
  readonly sets: number | null;
  readonly fields: readonly WorkoutField[];
  /** A countdown from `seconds` to zero on home instead of the stopwatch (beta 1.2.2, Olesia). */
  readonly timer?: boolean;
}

export type WorkoutEntry = WorkoutItem | { readonly set: readonly WorkoutItem[] };

/**
 * Workout exercises on the timer without their seconds (beta 1.2.2): the timer has nothing
 * to count from, so settings like these are not saved (Olesia, 2026-11-23). A warm-up
 * exercise by time always has its seconds.
 */
export function timersWithoutSeconds(settings: Settings): string[] {
  const items = settings.workout.sessions.flatMap((session) => session.items.flatMap((entry) => ('set' in entry ? entry.set : [entry])));
  return items.filter((item) => item.timer === true && item.fields.includes('seconds') && item.seconds === null).map((item) => item.exercise);
}

export interface Level { readonly id: string; readonly name: string; readonly duration: string; readonly items: readonly WarmupItem[] }
export interface DaytimeGroup { readonly id: string; readonly name: string; readonly items: readonly WarmupItem[] }
export interface Session { readonly id: string; readonly name: string; readonly how: string; readonly items: readonly WorkoutEntry[] }

export type MovementField = 'km' | 'minutes' | 'steps';
export interface MovementKind { readonly id: string; readonly name: string; readonly fields: readonly MovementField[]; readonly source: Source }

/** The pulse timer's countdown (ACCESSIBILITY.md: 15 / 30 / 60 s). */
export const PULSE_SECONDS = [15, 30, 60] as const;
export type PulseSeconds = (typeof PULSE_SECONDS)[number];

/** How rarely a question may be asked: once in this many days at most. */
export const EVERY_DAYS_MIN = 2;
export const EVERY_DAYS_MAX = 365;

interface TrackerBase {
  readonly id: string;
  readonly name: string;
  readonly hint: string;
  readonly ask: readonly Moment[];
  /**
   * Asked once in this many days, counted from the last answer; none: every day.
   * A yes / no question stores only «yes», so after a «no» it is asked again the next day.
   */
  readonly everyDays?: number;
}
export type Tracker = TrackerBase & (
  | { readonly kind: 'scale'; readonly min: number; readonly max: number }
  | { readonly kind: 'yesno' }
  | { readonly kind: 'number'; readonly unit: string; readonly timer: PulseSeconds | null }
  | { readonly kind: 'numbers'; readonly units: readonly [string, string] }
  | { readonly kind: 'note' }
);

interface Activity { readonly enabled: boolean; readonly weeklyTarget: number; readonly hint: string }

/**
 * Settings section «доступність» (ACCESSIBILITY.md; stored in the profile,
 * Olesia 2026-11-08). `noSound` is the seventh checkbox (Olesia, 2026-11-10),
 * `keepToasts` («вимкнути зникання повідомлень») the eighth (Olesia, 2026-11-15),
 * `showDots` («показувати ⋯ біля пунктів, що потребують затискання») the ninth
 * (wave 7a, Olesia 2026-11-18). All off by default.
 */
export const ACCESSIBILITY_KEYS = [
  'noMotion', 'noBackgroundMotion', 'noVibration', 'noSound', 'largerTargets', 'largerText', 'mirrored', 'keepToasts', 'showDots',
] as const;
export type AccessibilityKey = (typeof ACCESSIBILITY_KEYS)[number];
export type Accessibility = Readonly<Record<AccessibilityKey, boolean>>;

export interface Settings {
  readonly accent: Accent;
  readonly accessibility: Accessibility;
  /** `any`: a day counts when any one kind of `done` is done, not all of them (Olesia, 2026-11-19); no `any` = all. */
  readonly goal: { readonly enabled: boolean; readonly days: number; readonly done: readonly ActivityKind[]; readonly any: boolean };
  readonly encouragement: readonly string[];
  readonly morningWarmup: Activity & { readonly levels: readonly Level[] };
  readonly daytimeWarmup: Activity & { readonly groups: readonly DaytimeGroup[] };
  readonly workout: Activity & { readonly sessions: readonly Session[] };
  readonly movement: Activity & { readonly kinds: readonly MovementKind[] };
  readonly exercises: readonly Exercise[];
  readonly trackers: readonly Tracker[];
  /** «їжа» (FOOD-SECTION.md): off unless switched on; kept in the profile, not in the AI's schema. */
  readonly food: FoodSettings;
  /** The order of the home sections and of the summary cards, cards hidden on home (FIXES-1.3 items 12, 13); not in the AI's schema. */
  readonly layout: Layout;
}

type Raw = { readonly [key: string]: unknown };

const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const raw = (value: unknown): Raw => (isRaw(value) ? value : {});
const text = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');
const numberOr = <T>(value: unknown, fallback: T): number | T => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);
const oneOf = <T extends string>(options: readonly T[], value: unknown): value is T => options.includes(value as T);
const pick = <T extends string>(options: readonly T[], value: unknown): T[] => list(value).filter((x): x is T => oneOf(options, x));
const id = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** Keeps the entries that have an id; the rest can't be logged against and are left out. */
function withIds<T>(value: unknown, read: (entry: Raw, id: string) => T): T[] {
  return list(value).flatMap((entry) => {
    const entryId = id(raw(entry).id);
    return entryId === null ? [] : [read(raw(entry), entryId)];
  });
}

function readSource(value: unknown): Source {
  const source = raw(value);
  const url = text(source.url);
  if (source.type !== 'link' || !/^https?:\/\//i.test(url)) return { type: 'user' };
  return { type: 'link', url, by: source.by === 'ai' ? 'ai' : 'user' };
}

function readWarmupItems(value: unknown): WarmupItem[] {
  return list(value).flatMap((entry) => {
    const item = raw(entry);
    const exercise = id(item.exercise);
    if (exercise === null) return [];
    const seconds = numberOr(item.seconds, null);
    return [{ exercise, reps: seconds === null ? text(item.reps) : '', seconds, ...(item.timer === true ? { timer: true } : {}) }];
  });
}

const WORKOUT_FIELDS: readonly WorkoutField[] = ['weight', 'reps', 'seconds'];

function readWorkoutItem(entry: unknown): WorkoutItem | null {
  const item = raw(entry);
  const exercise = id(item.exercise);
  if (exercise === null) return null;
  const fields = pick(WORKOUT_FIELDS, item.fields);
  return {
    exercise,
    reps: text(item.reps),
    seconds: numberOr(item.seconds, null),
    weight: numberOr(item.weight, null),
    sets: numberOr(item.sets, null),
    fields: fields.length ? fields : ['reps'],
    ...(item.timer === true ? { timer: true } : {}),
  };
}

function readWorkoutEntries(value: unknown): WorkoutEntry[] {
  return list(value).flatMap((entry): WorkoutEntry[] => {
    const group = raw(entry).set;
    if (Array.isArray(group)) {
      const set = group.map(readWorkoutItem).filter((item) => item !== null);
      return set.length ? [{ set }] : [];
    }
    const item = readWorkoutItem(entry);
    return item ? [item] : [];
  });
}

const MOVEMENT_FIELDS: readonly MovementField[] = ['km', 'minutes', 'steps'];

/** `timer: { enabled, seconds }` on a one-number tracker (PROFILE-FORMAT, 2026-11-08); an odd length counts 30 s. */
function readTimer(value: unknown): PulseSeconds | null {
  const timer = raw(value);
  if (timer.enabled !== true) return null;
  return PULSE_SECONDS.find((seconds) => seconds === timer.seconds) ?? 30;
}

/** `everyDays` that can be kept: a whole number of days in range. */
function readEveryDays(entry: Raw): { everyDays?: number } {
  const days = entry.everyDays;
  if (typeof days !== 'number' || !Number.isInteger(days)) return {};
  return days >= EVERY_DAYS_MIN && days <= EVERY_DAYS_MAX ? { everyDays: days } : {};
}

function readTracker(entry: Raw, trackerId: string): Tracker {
  const base = {
    id: trackerId, name: text(entry.name), hint: text(entry.hint), ask: pick(MOMENTS, entry.ask), ...readEveryDays(entry),
  };
  const units = list(entry.units).map(text);
  switch (entry.kind) {
    case 'yesno':
    case 'note':
      return { ...base, kind: entry.kind };
    case 'number':
      return { ...base, kind: 'number', unit: units[0] ?? '', timer: readTimer(entry.timer) };
    case 'numbers':
      return { ...base, kind: 'numbers', units: [units[0] ?? '', units[1] ?? ''] };
    default:
      return { ...base, kind: 'scale', min: numberOr(entry.min, 0), max: numberOr(entry.max, 10) };
  }
}

function readActivity(value: Raw): Activity {
  return { enabled: value.enabled === true, weeklyTarget: numberOr(value.weeklyTarget, 0), hint: text(value.hint) };
}

export function readAccessibility(profile: Raw): Accessibility {
  const stored = raw(profile.accessibility);
  return Object.fromEntries(ACCESSIBILITY_KEYS.map((key) => [key, stored[key] === true])) as Record<AccessibilityKey, boolean>;
}

/** Morning warm-up levels, from the profile or from a day that kept its own (day.ts `mw.lv`). */
export function readLevels(value: unknown): Level[] {
  return withIds(value, (level, levelId) => ({
    id: levelId, name: text(level.name), duration: text(level.duration), items: readWarmupItems(level.items),
  }));
}

export function readSettings(profile: Raw): Settings {
  const theme = raw(profile.theme);
  const goal = raw(profile.goal);
  const morning = raw(profile.morningWarmup);
  const daytime = raw(profile.daytimeWarmup);
  const workout = raw(profile.workout);
  const movement = raw(profile.movement);
  return {
    accent: parseAccent(theme.accent),
    accessibility: readAccessibility(profile),
    // no `goal` = no weekly goal (Olesia, 2026-11-15); 5 is where the days start when it is switched on
    goal: { enabled: goal.enabled === true, days: numberOr(goal.days, 5), done: pick(ACTIVITY_KINDS, goal.done), any: goal.any === true },
    encouragement: list(profile.encouragement).map(text).filter((phrase) => phrase.trim() !== ''),
    morningWarmup: {
      ...readActivity(morning),
      levels: readLevels(morning.levels),
    },
    daytimeWarmup: {
      ...readActivity(daytime),
      groups: withIds(daytime.groups, (group, groupId) => ({ id: groupId, name: text(group.name), items: readWarmupItems(group.items) })),
    },
    workout: {
      ...readActivity(workout),
      sessions: withIds(workout.sessions, (session, sessionId) => ({
        id: sessionId, name: text(session.name), how: text(session.how), items: readWorkoutEntries(session.items),
      })),
    },
    movement: {
      ...readActivity(movement),
      kinds: withIds(movement.kinds, (kind, kindId) => {
        const fields = pick(MOVEMENT_FIELDS, kind.fields);
        return { id: kindId, name: text(kind.name), fields: fields.length ? fields : ['minutes'], source: readSource(kind.source) };
      }),
    },
    exercises: withIds(profile.exercises, (exercise, exerciseId) => ({
      id: exerciseId, name: text(exercise.name), how: text(exercise.how), source: readSource(exercise.source),
    })),
    trackers: withIds(profile.trackers, readTracker),
    food: readFoodSettings(profile.food),
    layout: readLayout(profile),
  };
}
