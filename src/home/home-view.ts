import { askedAt, type DayAt } from '../domain/asking';
import { formatShort, type DayKey } from '../domain/dates';
import type { Day } from '../domain/day';
import { kindDone, type WeekGoal } from '../domain/progress';
import type { Moment, Settings } from '../domain/settings';
import type { SectionId } from '../domain/layout';
import { t } from '../i18n/lang';

/*
 * What the home screen shows, decided without the DOM. Texts: COPY.md
 * («Home», «Bottom bar»), Olesia's decisions of 2026-10-29 and 2026-11-08.
 */

export type { SectionId };

export interface SectionSpec {
  readonly id: SectionId;
  readonly title: string;
  readonly description: string;
}

const CHECK_IN = t('познач, як ти зараз. правильних відповідей тут немає.');
const LISTEN_TO_BODY = `${t('слухай тіло. якщо щось не так — зупинись')} <3`;

/* Olesia, 2026-11-23: the warning of the settings stands as the section's description. */
export const FOOD_WARNING = t('підрахунок їжі комусь допомагає, а комусь шкодить. якщо через нього тривожно — вимкни секцію в налаштуваннях, без неї теж ок.');

const asked = (settings: Settings, moment: Moment) => settings.trackers.some((tracker) => tracker.ask.includes(moment));

/* the two check-ins in one word each (Olesia, 2026-12-11); the history keeps «самопочуття зранку» among the other moments */
export const SECTION_TITLES: Record<SectionId, string> = {
  'ck-morning': t('вранці'),
  mw: t('ранкова розминка'),
  dw: t('денна розминка'),
  wo: t('тренування'),
  mv: t('рух'),
  food: t('їжа'),
  'ck-evening': t('ввечері'),
  note: t('нотатка'),
};

/** Whether a section shows on home: switched on, or (a check-in) has questions; the note always. */
export function sectionShown(settings: Settings, id: SectionId): boolean {
  switch (id) {
    case 'ck-morning': return asked(settings, 'morning');
    case 'ck-evening': return asked(settings, 'evening');
    case 'mw': return settings.morningWarmup.enabled;
    case 'dw': return settings.daytimeWarmup.enabled;
    case 'wo': return settings.workout.enabled;
    case 'mv': return settings.movement.enabled;
    // FOOD-SECTION.md: switched on by hand in the settings; never «done», no grades
    case 'food': return settings.food.enabled;
    default: return true;
  }
}

const DESCRIPTIONS: Record<SectionId, string> = {
  'ck-morning': CHECK_IN,
  mw: LISTEN_TO_BODY,
  dw: LISTEN_TO_BODY,
  wo: LISTEN_TO_BODY,
  mv: t('запиши, скільки вийшло.'),
  food: FOOD_WARNING,
  'ck-evening': CHECK_IN,
  note: t('усе, що хочеш запамʼятати про цей день.'),
};

/** The day home shows, for the questions asked only every few days. */
export interface ShownDay {
  readonly date: DayKey;
  readonly dayAt: DayAt;
}

/** A check-in shows on a day only when that day asks one of its questions. */
function askedThatDay(settings: Settings, id: SectionId, on: ShownDay): boolean {
  if (id === 'ck-morning') return askedAt(settings, 'morning', on.date, on.dayAt).length > 0;
  if (id === 'ck-evening') return askedAt(settings, 'evening', on.date, on.dayAt).length > 0;
  return true;
}

/** The sections that show, in the order of «порядок секцій»; with a day, without the check-ins it doesn't ask. */
export function homeSections(settings: Settings, on?: ShownDay): SectionSpec[] {
  return settings.layout.sections
    .filter((id) => sectionShown(settings, id) && (on === undefined || askedThatDay(settings, id, on)))
    .map((id) => ({ id, title: SECTION_TITLES[id], description: DESCRIPTIONS[id] }));
}

const answered = (day: Day, moment: Moment) => Object.values(day.t[moment] ?? {}).some((value) => value !== null && value !== undefined && value !== '');

/**
 * Something is done in a section: then its header gets a tick and its line
 * says «хороша робота <3», in the wellbeing sections and the note «записано <3» (Olesia, MY-FIXES; wave 5b, 2026-11-17). The
 * morning warm-up counts from a finished level; the workout from
 * «закінчити тренування» (`wo.done`, in the day since wave 5c); daytime from the
 * first zone, movement from the first lap, a check-in from the first answer,
 * the note from its first letter. A section's own wellbeing questions don't count as doing it.
 */
export function sectionDone(id: SectionId, day: Day, settings: Settings): boolean {
  switch (id) {
    case 'ck-morning': return answered(day, 'morning');
    case 'ck-evening': return answered(day, 'evening');
    case 'mw': return kindDone(day, 'morningWarmup', settings);
    case 'dw': return kindDone(day, 'daytimeWarmup', settings);
    case 'wo': return day.wo?.done === true;
    case 'mv': return kindDone(day, 'movement', settings);
    case 'note': return day.note.trim() !== '';
    default: return false;
  }
}

export type Hero =
  | { readonly kind: 'phrase'; readonly text: string }
  | { readonly kind: 'past'; readonly text: string; readonly bold: string };

const DAY_MS = 86_400_000;

/** The phrases take turns, one per day (as in «бета 0.81»). */
export function phraseFor(date: DayKey, phrases: readonly string[]): string {
  if (phrases.length === 0) return '';
  const days = Math.round(Math.abs(Date.parse(date) - Date.parse('2026-01-01')) / DAY_MS);
  return phrases[days % phrases.length]!;
}

/** A past day says whose record it is instead of the phrase (Figma `example/home-past-day`). */
export function heroFor(date: DayKey, today: DayKey, settings: Settings): Hero {
  if (date < today) {
    const shown = formatShort(date);
    return { kind: 'past', text: `${t('це запис за')} ${shown}${t('.\nзміни збережуться в цей день.')}`, bold: shown };
  }
  return { kind: 'phrase', text: phraseFor(date, settings.encouragement) };
}

/** «з 1 дня», «з 5 днів»: the genitive after «з». */
function days(n: number): string {
  return n % 10 === 1 && n % 100 !== 11 ? t('дня') : t('днів');
}

export function goalLine(goal: WeekGoal | null): string | null {
  return goal && `${t('цей тиждень:')} ${goal.done} ${t('з')} ${goal.target} ${days(goal.target)}`;
}
