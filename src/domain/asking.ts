import { addDays, type DayKey } from './dates';
import type { Day } from './day';
import type { Moment, Settings, Tracker } from './settings';

/*
 * Which wellbeing questions a day asks. A daily question is asked every day.
 * One asked every N days counts from its last answer: it shows when none of
 * the N − 1 days before has an answer, and then stays day after day until it
 * gets one, so a missed day loses nothing. A day that already has the answer
 * keeps showing it, so it can still be changed.
 */

/** A day of the diary, or nothing when it has no record. */
export type DayAt = (key: DayKey) => Day | undefined;

/** The question has an answer on this day, at any of its moments. */
export function answeredOn(day: Day | undefined, tracker: Tracker): boolean {
  return day !== undefined && Object.values(day.t).some((answers) => answers[tracker.id] !== undefined);
}

export function askedOn(tracker: Tracker, date: DayKey, dayAt: DayAt): boolean {
  const every = tracker.everyDays;
  if (every === undefined || answeredOn(dayAt(date), tracker)) return true;
  for (let back = 1; back < every; back += 1) {
    if (answeredOn(dayAt(addDays(date, -back)), tracker)) return false;
  }
  return true;
}

/** The questions of a moment that this day asks, in the settings order. */
export function askedAt(settings: Settings, moment: Moment, date: DayKey, dayAt: DayAt): Tracker[] {
  return settings.trackers.filter((tracker) => tracker.ask.includes(moment) && askedOn(tracker, date, dayAt));
}
