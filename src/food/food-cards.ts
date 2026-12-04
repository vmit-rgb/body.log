import { formatLong, type DayKey } from '../domain/dates';
import type { Day } from '../domain/day';
import { esc } from '../ui/html';
import { t } from '../i18n/lang';
import { dayTotals, hasNumbers, LETTERS, whole, type FoodNumber, type FoodSettings, type Meal } from './food';

/*
 * Two cards of «їжа» in the carousel «середнє за 7 днів» (FOOD-SECTION.md,
 * «Картки з графіками»), each can be switched off. Neutral colours: no red,
 * no green, nothing «done» or «not done».
 * 1. protein, fat, carbs: bars per day (protein in the accent, fat and carbs
 *    muted), kcal as a number over the day (up to 7 days), the guide lines
 *    dashed with «орієнтир»; over 31 days a bar per week.
 * 2. «час прийомів»: a row per day with its date, today last; hours across
 *    (6–24, from 0 when a meal was earlier) with a line every 3 hours; a dot
 *    per meal, all of one size, and a line from the first to the last. Under it
 *    the averages: the first meal, the last one, meals a day, over the days
 *    with meals and without today, which isn't over yet.
 * Drawn in HTML and CSS, so the width of the phone doesn't matter.
 */

export interface FoodBar { readonly start: DayKey; readonly p: number; readonly f: number; readonly c: number; readonly kcal: number }

export type FoodCard =
  | { readonly id: 'food-macros'; readonly name: string; readonly kind: 'food-macros'; readonly averages: Readonly<Record<FoodNumber, number>>; readonly bars: readonly (FoodBar | null)[]; readonly starts: readonly DayKey[]; readonly weekly: boolean; readonly ref: FoodSettings['ref'] }
  | { readonly id: 'food-times'; readonly name: string; readonly kind: 'food-times'; readonly days: readonly MealDay[]; readonly from: number; readonly averages: MealAverages | null; readonly cut: boolean; readonly recent: boolean }
  | { readonly id: 'food-macros' | 'food-times'; readonly name: string; readonly kind: 'empty' };

export const MACROS_NAME = t('їжа: білки, жири, вуглеводи');
export const TIMES_NAME = t('їжа: час прийомів');

/** A row of «час прийомів»: its meals in hours from midnight (8.5 is 08:30) and as written. */
export interface MealDay { readonly date: DayKey; readonly today: boolean; readonly meals: readonly { readonly at: number; readonly t: string }[] }
/** Hours from midnight, rounded to 10 minutes; the count to a whole meal. */
export interface MealAverages { readonly first: number; readonly last: number; readonly count: number }

/** Where the hours start: 6, or 0 when a meal was earlier. */
export const hoursFrom = (days: readonly MealDay[]) => (days.some((day) => day.meals.some((meal) => meal.at < 6)) ? 0 : 6);
/** The hour lines and their labels: every 3 hours from `from` to 24. */
export const hourLines = (from: number) => Array.from({ length: (24 - from) / 3 + 1 }, (_, i) => from + i * 3);
/** Where an hour stands across the row, 0–1; the dots, the lines and the labels all use it. */
export const hourAt = (hour: number, from: number) => (hour - from) / (24 - from);
/** Up to this many days the times card shows every day; past it, the last ones. */
const TIME_ROWS = 14;
const DAILY_UP_TO = 31;

const mealsOf = (day: Day): readonly Meal[] => day.food ?? [];

function macrosCard(keys: readonly DayKey[], dayAt: (key: DayKey) => Day, settings: FoodSettings): FoodCard {
  const counted = keys.map(dayAt).filter((day) => mealsOf(day).some(hasNumbers));
  if (counted.length === 0) return { id: 'food-macros', name: MACROS_NAME, kind: 'empty' };
  const totals = counted.map((day) => dayTotals(mealsOf(day)));
  const mean = (key: FoodNumber) => Math.round(totals.reduce((sum, x) => sum + x[key], 0) / totals.length);
  const groups = keys.length <= DAILY_UP_TO ? keys.map((key) => [key]) : Array.from({ length: Math.ceil(keys.length / 7) }, (_, i) => keys.slice(i * 7, i * 7 + 7));
  const bars = groups.map((group) => {
    const days = group.map(dayAt).filter((day) => mealsOf(day).some(hasNumbers)).map((day) => dayTotals(mealsOf(day)));
    if (days.length === 0) return null;
    const avg = (key: FoodNumber) => days.reduce((sum, x) => sum + x[key], 0) / days.length;
    return { start: group[0]!, p: avg('p'), f: avg('f'), c: avg('c'), kcal: avg('kcal') };
  });
  return {
    id: 'food-macros', name: MACROS_NAME, kind: 'food-macros',
    averages: { kcal: mean('kcal'), p: mean('p'), f: mean('f'), c: mean('c') },
    bars, starts: groups.map((group) => group[0]!), weekly: groups.length !== keys.length, ref: settings.ref,
  };
}

const hours = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3)) / 60;

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const tenMinutes = (hour: number) => Math.min(Math.round(hour * 6) / 6, 23 + 5 / 6);

/** The averages of «час прийомів»: over the days with meals, today left out; null when there are none. */
export function mealAverages(keys: readonly DayKey[], dayAt: (key: DayKey) => Day, today?: DayKey): MealAverages | null {
  const days = keys.filter((key) => key !== today).map((key) => mealsOf(dayAt(key)).map((meal) => hours(meal.t))).filter((at) => at.length);
  if (days.length === 0) return null;
  return {
    first: tenMinutes(mean(days.map((at) => Math.min(...at)))),
    last: tenMinutes(mean(days.map((at) => Math.max(...at)))),
    count: Math.round(mean(days.map((at) => at.length))),
  };
}

function timesCard(keys: readonly DayKey[], dayAt: (key: DayKey) => Day, today: DayKey | undefined, recent: boolean): FoodCard {
  if (!keys.some((key) => mealsOf(dayAt(key)).length)) return { id: 'food-times', name: TIMES_NAME, kind: 'empty' };
  const shown = keys.slice(-TIME_ROWS);
  const days = shown.map((date) => ({ date, today: date === today, meals: mealsOf(dayAt(date)).map((meal) => ({ at: hours(meal.t), t: meal.t })) }));
  return {
    id: 'food-times', name: TIMES_NAME, kind: 'food-times', cut: shown.length < keys.length, recent,
    days, from: hoursFrom(days), averages: mealAverages(keys, dayAt, today),
  };
}

/** Where the cards are: `today` leaves today out of the averages; `recent` on home, where the card is the last 7 days. */
export interface CardsAt { readonly today?: DayKey; readonly recent?: boolean }

/** The cards of «їжа» that are switched on; none while the section is off. */
export function foodCards(keys: readonly DayKey[], dayAt: (key: DayKey) => Day, settings: FoodSettings, at: CardsAt = {}): FoodCard[] {
  if (!settings.enabled || keys.length === 0) return [];
  return [
    ...(settings.macros && settings.cardMacros ? [macrosCard(keys, dayAt, settings)] : []),
    ...(settings.cardTimes ? [timesCard(keys, dayAt, at.today, at.recent ?? false)] : []),
  ];
}

/* ---- markup ---- */

const WEEKDAYS = [t('нд'), t('пн'), t('вт'), t('ср'), t('чт'), t('пт'), t('сб')];
const weekday = (key: DayKey) => WEEKDAYS[new Date(`${key}T12:00:00Z`).getUTCDay()]!;
const dayMonth = (key: DayKey) => `${key.slice(8)}.${key.slice(5, 7)}`;
const pct = (value: number) => `${Math.max(0, Math.min(100, value)).toFixed(1)}%`;

/** A round step for 3–5 lines of the y axis: 1, 2 or 5 times a power of ten. */
export function gridStep(max: number): number {
  const rough = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((k) => k * power).find((step) => step >= rough)!;
}

/*
 * The y axis in grams with a line per step (Olesia, 2026-11-23: the labels on
 * the guide lines overlapped the bars); a guide line is dashed in its bar's
 * colour, and the legend says what the dashes are.
 */
function macrosMarkup(card: Extract<FoodCard, { kind: 'food-macros' }>): string {
  const grams = (['p', 'f', 'c'] as const);
  const highest = Math.max(1, ...card.bars.flatMap((bar) => (bar ? grams.map((key) => bar[key]) : [])), ...grams.map((key) => card.ref[key] ?? 0));
  const step = gridStep(highest);
  const top = Math.ceil(highest / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const at = (value: number) => (value / top).toFixed(3);
  const axis = ticks.map((v) => `<span class="food-bars__tick t-3rd-regular" style="--at: ${at(v)}">${whole(v)}</span>`).join('');
  const grid = ticks.slice(1).map((v) => `<span class="food-bars__grid" style="--at: ${at(v)}"></span>`).join('');
  const few = card.bars.length <= 7;
  const guided = grams.filter((key) => card.ref[key] !== undefined);
  const refs = guided.map((key) => `<span class="food-bars__ref food-bars__ref--${key}" style="--at: ${at(card.ref[key]!)}"></span>`).join('');
  const days = card.bars.map((bar, i) => `
      <div class="food-bars__day">${bar && few ? `<span class="food-bars__kcal t-3rd-semibold">${whole(bar.kcal)}</span>` : ''}
        <div class="food-bars__group">${bar ? grams.map((key) => `<span class="food-bar food-bar--${key}" style="height: ${pct((bar[key] / top) * 100)}"></span>`).join('') : ''}</div>
        <span class="food-bars__x t-3rd-regular">${few ? weekday(card.starts[i]!) : i === 0 || i === card.bars.length - 1 ? dayMonth(card.starts[i]!) : ''}</span>
      </div>`).join('');
  const avg = card.averages;
  const kcalRef = card.ref.kcal === undefined ? '' : ` / ${whole(card.ref.kcal)}`;
  return `<ul class="avgs" role="list">
      <li class="avg"><span class="avg__label t-3rd-semibold">${LETTERS.kcal}</span> <b class="avg__value t-1st-bold">${whole(avg.kcal)}${kcalRef}</b></li>${grams.map((key) => `
      <li class="avg"><span class="avg__label t-3rd-semibold">${LETTERS[key]}</span> <b class="avg__value t-1st-bold">${whole(avg[key])}${card.ref[key] === undefined ? '' : ` / ${whole(card.ref[key]!)}`}</b></li>`).join('')}</ul>
    <div class="food-bars" aria-hidden="true"><div class="food-bars__y">${axis}</div><div class="food-bars__plot">${grid}${refs}${days}</div></div>
    <ul class="chart__legend t-3rd-regular" role="list">
      <li><span class="food-key food-bar--p"></span>${t('білки')}</li><li><span class="food-key food-bar--f"></span>${t('жири')}</li><li><span class="food-key food-bar--c"></span>${t('вуглеводи')}</li>${
  guided.length ? `<li><span class="food-key food-key--ref"></span>${t('орієнтир')}</li>` : ''}${
  card.weekly ? `<li>${t('по тижнях')}</li>` : ''}</ul>
    <p class="t-3rd-regular muted">${t('у середньому за день, г; дні без записів не враховано')}</p>`;
}

/** «9:40»: hours and minutes of an hour from midnight. */
export function clock(hour: number): string {
  const minutes = Math.round(hour * 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

const KEY = t('точка = прийом, лінія = від першого до останнього');

/*
 * The rows, the hour lines and the axis are one grid: the dates in the first
 * column, everything with hours in the second, all placed by `hourAt`, so a
 * meal at 12:00 stands on the line of 12 and under the label «12».
 */
function timesMarkup(card: Extract<FoodCard, { kind: 'food-times' }>): string {
  const at = (hour: number) => pct(hourAt(hour, card.from) * 100);
  const lines = hourLines(card.from);
  const rows = card.days.map((day) => {
    const first = day.meals.length ? Math.min(...day.meals.map((meal) => meal.at)) : 0;
    const last = day.meals.length ? Math.max(...day.meals.map((meal) => meal.at)) : 0;
    const span = day.meals.length > 1 ? `<span class="food-times__span" style="left: ${at(first)}; width: ${pct((hourAt(last, card.from) - hourAt(first, card.from)) * 100)}"></span>` : '';
    const name = day.today ? `<span class="food-times__day food-times__day--today t-3rd-semibold">${t('сьогодні')}</span>` : `<span class="food-times__day t-3rd-regular">${weekday(day.date)} ${dayMonth(day.date)}</span>`;
    return `${name}<span class="food-times__track">${span}${day.meals.map((meal) => `<span class="food-times__dot" style="left: ${at(meal.at)}"></span>`).join('')}</span>`;
  }).join('');
  const said = card.days.map((day) => `<li>${day.today ? t('сьогодні') : formatLong(day.date)}: ${day.meals.length ? day.meals.map((meal) => meal.t).join(', ') : t('без записів')}</li>`).join('');
  const avg = card.averages;
  const tiles = avg ? `<ul class="avgs avgs--three" role="list">
      <li class="avg"><span class="avg__label t-3rd-semibold">${t('перший прийом')}</span> <b class="avg__value t-1st-bold">~${clock(avg.first)}</b></li>
      <li class="avg"><span class="avg__label t-3rd-semibold">${t('останній')}</span> <b class="avg__value t-1st-bold">~${clock(avg.last)}</b></li>
      <li class="avg"><span class="avg__label t-3rd-semibold">${t('прийомів на день')}</span> <b class="avg__value t-1st-bold">${avg.count}</b></li></ul>` : '';
  return `<p class="t-3rd-regular muted">${card.recent ? `${t('останні 7 днів')} · ` : ''}${KEY}</p>
    <div class="food-times" aria-hidden="true">
      <div class="food-times__hours" style="grid-row: 1 / span ${card.days.length}">${lines.map((hour) => `<span class="food-times__hour" style="left: ${at(hour)}"></span>`).join('')}</div>${rows}
      <span></span><div class="food-times__axis t-3rd-regular">${lines.map((hour) => `<span class="food-times__tick" style="left: ${at(hour)}">${hour}</span>`).join('')}</div>
    </div>
    <ul class="visually-hidden" role="list">${said}</ul>${tiles}
    ${card.cut ? `<p class="t-3rd-regular muted">${t('останні 14 днів')}</p>` : ''}`;
}

/** The inside of a food card. */
export function foodCardBody(card: FoodCard): string {
  if (card.kind === 'food-macros') return macrosMarkup(card);
  if (card.kind === 'food-times') return timesMarkup(card);
  return `<p class="avg-card__empty t-2nd-regular muted">${esc(t('записів немає'))}</p>`;
}
