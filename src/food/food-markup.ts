import { esc, SEP_HTML } from '../ui/html';
import { dayTotals, dishNames, hasNumbers, mealsCount, totalsFields, type FoodSettings, type Meal, type Totals, type TotalsField } from './food';

/*
 * The sums and names of «їжа» as markup (FIXES-1.3 item 14, Figma «правки по хавці», 544:1580).
 * The words «ккал / б / ж / в» get `kbju__l`, so the open section and a meal can make them
 * semibold while the numbers stay regular; the closed header leaves them as they are.
 * A field never wraps inside; the «|» keeps to the field before it.
 */

const NB = '&nbsp;';

function fieldHtml({ key, label, value }: TotalsField): string {
  const word = `<span class="kbju__l">${esc(label)}</span>`;
  return `<span class="kbju__f">${key === 'kcal' ? `${esc(value)}${NB}${word}` : `${word}${NB}${esc(value)}`}</span>`;
}

const joined = (fields: readonly TotalsField[]) => fields.map(fieldHtml).join(`${NB}${SEP_HTML} `);

/** «765 / 1980 ккал | б 45 / 60 | …»; grouped, kcal stands apart from б | ж | в (the open section). */
export function totalsHtml(totals: Totals, ref: FoodSettings['ref'] = {}, grouped = false): string {
  const fields = totalsFields(totals, ref);
  if (!grouped) return joined(fields);
  return `<span class="kbju__line">${fieldHtml(fields[0]!)}</span> <span class="kbju__line">${joined(fields.slice(1))}</span>`;
}

/**
 * The day's sum: in the open section kcal apart from б | ж | в, with the guide lines; in the closed
 * header in one line, only what was eaten (Figma 544:1580). Without numbers, «2 прийоми».
 */
export function daySummaryHtml(meals: readonly Meal[], settings: FoodSettings, open: boolean): string {
  if (meals.length === 0) return '';
  if (!settings.macros || !meals.some(hasNumbers)) return esc(mealsCount(meals.length));
  return totalsHtml(dayTotals(meals), open ? settings.ref : {}, open);
}

/**
 * The dishes of a meal, each in its own box: a dish that doesn't fit the line moves
 * to the next one whole; only a dish longer than the line breaks inside (Olesia, 2026-11-29).
 */
export function dishNamesHtml(meal: Meal): string {
  const names = dishNames(meal);
  return names.map((name, i) => `<span class="food-meal__dish">${esc(name)}${i < names.length - 1 ? ',' : ''}</span>`).join(' ');
}
