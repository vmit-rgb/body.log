import { addDays, formatShort, type DayKey } from './dates';
import { hasData, type Day } from './day';
import { dayBlocks, filterGroups, questionKey, type FilterKey, type HistoryFilter } from './journal';
import type { Settings } from './settings';
import { t } from '../i18n/lang';

/*
 * What goes into an export of the records (FIXES-1.3 item 19, Olesia
 * 2026-11-29): the same filter as in «історія» and a period. Nothing chosen
 * and «весь час» is everything, as before.
 */

export type ExportPeriod = 'all' | 'week' | 'month' | 'own';

export interface ExportChoice {
  readonly filter: HistoryFilter;
  readonly period: ExportPeriod;
  /** «свої дати»: the first and the last day; either may be empty (no end on that side). */
  readonly from: DayKey | null;
  readonly to: DayKey | null;
}

export const EVERYTHING: ExportChoice = { filter: new Set(), period: 'all', from: null, to: null };

/** The first and the last day of the period, inclusive; null for an open end. */
export function periodRange(choice: ExportChoice, today: DayKey): { readonly from: DayKey | null; readonly to: DayKey | null } {
  if (choice.period === 'week') return { from: addDays(today, -6), to: today };
  if (choice.period === 'month') return { from: addDays(today, -29), to: today };
  if (choice.period === 'all') return { from: null, to: null };
  const { from, to } = choice;
  // dates put the other way round still mean the days between them
  return from && to && from > to ? { from: to, to: from } : { from, to };
}

/** The day with only what the filter keeps; with no filter, the day itself. */
export function filterDay(day: Day, filter: HistoryFilter): Day {
  if (filter.size === 0) return day;
  const has = (key: FilterKey) => filter.has(key);
  const { dt, hl, food, ...rest } = day;
  const checkIns = Object.fromEntries(Object.entries(day.t).map(([moment, answers]) =>
    [moment, Object.fromEntries(Object.entries(answers).filter(([id]) => has(questionKey(id))))]));
  return {
    ...rest,
    t: checkIns,
    note: has('note') ? day.note : '',
    mw: has('morningWarmup') ? day.mw : { times: {}, rows: {}, ticks: [] },
    dw: has('daytimeWarmup') ? day.dw : [],
    ...(dt && has('daytimeWarmup') ? { dt } : {}),
    wo: has('workout') ? day.wo : null,
    // «Здоровʼя» lives in «рух», as in the history
    mv: has('movement') ? day.mv : {},
    ...(hl && has('movement') ? { hl } : {}),
    ...(food && has('food') ? { food } : {}),
  };
}

/**
 * The days that go into the export, newest first, each with only what the
 * filter keeps. A day counts when the history would show it under this
 * filter: something the filter keeps is there.
 */
export function chosenDays(days: Readonly<Record<DayKey, Day>>, settings: Settings, choice: ExportChoice, today: DayKey): Day[] {
  const { from, to } = periodRange(choice, today);
  const on = choice.filter.size > 0;
  return Object.values(days)
    .filter((day) => (!from || day.date >= from) && (!to || day.date <= to) && hasData(day))
    .filter((day) => !on || dayBlocks(day, days, settings, choice.filter).length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((day) => filterDay(day, choice.filter));
}

/** «ср, 01.11.2026» without the weekday */
const dateOnly = (key: DayKey) => formatShort(key).replace(/^.*, /, '');

/**
 * What a reader is told about the choice, under the title of the PDF and the
 * text for an AI: «період: 01.11.2026 – 29.11.2026», «вибрано: рух, нотатка дня».
 * Nothing for everything.
 */
export function choiceLines(choice: ExportChoice, settings: Settings, today: DayKey): string[] {
  const { from, to } = periodRange(choice, today);
  const period = from || to ? [`${t('період:')} ${from ? dateOnly(from) : '…'} – ${to ? dateOnly(to) : '…'}`] : [];
  const labels = filterGroups(settings).flatMap((group) => group.items).filter((item) => choice.filter.has(item.key)).map((item) => item.label);
  const chosen = labels.length ? [`${t('вибрано:')} ${labels.join(', ')}`] : [];
  return [...period, ...chosen];
}
