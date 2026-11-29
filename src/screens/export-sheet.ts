import { isDayKey, addDays, type DayKey } from '../domain/dates';
import type { ExportChoice, ExportPeriod } from '../domain/export-choice';
import type { FilterGroup, FilterKey, HistoryFilter } from '../domain/journal';
import { plural } from '../domain/numbers';
import { layer } from '../ui/dialog';
import { esc } from '../ui/html';
import { iconSvg } from '../ui/icons';
import { M3, play, whenDone } from '../ui/motion';
import { filterFieldsets } from './history-filter';
import { t } from '../i18n/lang';

/*
 * What goes into an export of the records (FIXES-1.3 item 19, Olesia
 * 2026-11-29): a tap on «зберегти PDF», «зберегти JSON» or «скопіювати для
 * ШІ» opens a pop-up. The button grows into it (Material 3 container
 * transform) and it shrinks back into the button when closed. Inside: the
 * period, then the same filter as in «історія». At the top ×, at the bottom
 * «експортувати N днів»; a tap outside, Escape and «назад» close it. Nothing
 * is remembered: it opens with everything each time.
 */

export interface ExportSheetSpec {
  /** «зберегти PDF» */
  readonly title: string;
  /** «експортувати» or «скопіювати», before «N днів». */
  readonly verb: string;
  readonly groups: readonly FilterGroup[];
  readonly today: DayKey;
  /** How many days this choice takes. */
  count(choice: ExportChoice): number;
  /** The button that opened it: the pop-up grows out of it. */
  readonly from: HTMLElement | null;
}

const PERIODS: readonly [ExportPeriod, string][] = [
  ['all', t('весь час')], ['week', t('7 днів')], ['month', t('30 днів')], ['own', t('свої дати')],
];

const DAYS = ['день', 'дні', 'днів'] as const;

/** «експортувати 12 днів» */
export function exportLabel(verb: string, n: number): string {
  return `${verb} ${n} ${plural(n, DAYS)}`;
}

const chip = ([period, label]: readonly [ExportPeriod, string]) =>
  `<button type="button" class="ctl chip" data-period="${period}" aria-pressed="${period === 'all'}">${label}</button>`;

const dateField = (which: 'from' | 'to', label: string, value: DayKey, today: DayKey) => `
            <label class="export-sheet__date"><span class="t-3rd-regular muted">${label}</span><input class="field" type="date" data-date="${which}" value="${value}" max="${today}" /></label>`;

/**
 * The container transform: the panel starts where the button is, as big as
 * it and in its colour, and grows into place while its content fades in;
 * `back` plays it the other way. Null when there is nothing to grow from.
 */
function transform(root: HTMLElement, from: HTMLElement | null, back: boolean): Animation | null {
  const panel = root.querySelector<HTMLElement>('.export-sheet__panel')!;
  const b = from?.isConnected ? from.getBoundingClientRect() : null;
  const p = panel.getBoundingClientRect();
  if (!b || !b.width || !b.height || !p.width || !p.height) return null;
  const look = getComputedStyle(panel);
  const button = getComputedStyle(from!);
  const small: Keyframe = {
    transform: `translate(${b.left - p.left}px, ${b.top - p.top}px) scale(${b.width / p.width}, ${b.height / p.height})`,
    backgroundColor: button.backgroundColor,
    borderRadius: button.borderRadius,
  };
  const big: Keyframe = { transform: 'none', backgroundColor: look.backgroundColor, borderRadius: look.borderRadius };
  const timing = back
    ? { duration: M3.transformBackMs, easing: M3.emphasizedAccelerate, fill: 'forwards' as const }
    : { duration: M3.transformMs, easing: M3.emphasized };
  // the content shows only once the panel is big enough to hold it (M3: fade through)
  const content = back ? [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }];
  play(panel.querySelector('.export-sheet__content'), content, timing);
  play(root.querySelector('.export-sheet__scrim'), back ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], timing);
  return play(panel, back ? [big, small] : [small, big], timing);
}

/** The choice made, or null when the pop-up was closed without exporting. */
export function openExportSheet(spec: ExportSheetSpec): Promise<ExportChoice | null> {
  let answer: (value: ExportChoice | null) => void = () => {};
  const { today } = spec;
  const { root, close } = layer(`
    <div class="export-sheet" role="dialog" aria-modal="true" aria-labelledby="export-title">
      <div class="export-sheet__scrim" data-export="close"></div>
      <div class="export-sheet__panel">
        <div class="export-sheet__content">
          <div class="filter-sheet__head">
            <h2 class="t-h5" id="export-title">${esc(spec.title)}</h2>
            <button type="button" class="ctl icon-btn icon-btn--secondary" data-export="close" aria-label="${t('закрити')}">${iconSvg('close')}</button>
          </div>
          <div class="filter-sheet__groups">
            <fieldset class="filter-sheet__group">
              <legend class="filter-sheet__legend t-h6">${t('період')}</legend>
              <div class="chips" role="group" aria-label="${t('період')}">${PERIODS.map(chip).join('')}</div>
              <div class="export-sheet__dates" hidden>${dateField('from', t('від'), addDays(today, -29), today)}${dateField('to', t('до'), today, today)}
              </div>
            </fieldset>${filterFieldsets(spec.groups, new Set())}
          </div>
          <div class="export-sheet__actions">
            <p class="t-3rd-regular muted export-sheet__none" aria-live="polite"></p>
            <button type="button" class="ctl btn btn--primary btn--wide" data-export="go"></button>
          </div>
        </div>
      </div>
    </div>`, () => answer(null));
  const boxes = [...root.querySelectorAll<HTMLInputElement>('.checkbox__input')];
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-period]')];
  const dates = root.querySelector<HTMLElement>('.export-sheet__dates')!;
  const date = (which: 'from' | 'to') => {
    const value = root.querySelector<HTMLInputElement>(`[data-date="${which}"]`)!.value;
    return isDayKey(value) ? value : null;
  };
  const go = root.querySelector<HTMLButtonElement>('[data-export="go"]')!;
  const none = root.querySelector<HTMLElement>('.export-sheet__none')!;
  let period: ExportPeriod = 'all';
  const chosen = (): ExportChoice => {
    const filter: HistoryFilter = new Set(boxes.filter((b) => b.checked).map((b) => b.dataset.key as FilterKey));
    return { filter, period, from: period === 'own' ? date('from') : null, to: period === 'own' ? date('to') : null };
  };
  const recount = () => {
    const choice = chosen();
    const n = spec.count(choice);
    go.textContent = exportLabel(spec.verb, n);
    go.disabled = n === 0;
    none.textContent = n ? '' : choice.filter.size ? t('під фільтр нічого не підходить') : t('за цей період записів немає');
  };
  recount();
  root.querySelector<HTMLElement>('[data-period="all"]')!.focus();
  if (!transform(root, spec.from, false)) {
    // nothing to grow from: it just fades in
    play(root, [{ opacity: 0 }, { opacity: 1 }], { duration: M3.resizeMs, easing: M3.emphasized });
  }
  return new Promise((resolve) => {
    let answered = false;
    answer = (value) => {
      if (answered) return;
      answered = true;
      root.inert = true;
      // the work starts at once (a copy needs the tap); the pop-up goes back into the button meanwhile
      resolve(value);
      whenDone(transform(root, spec.from, true), close);
    };
    root.addEventListener('change', recount);
    root.addEventListener('click', (event) => {
      const target = (event.target as Element).closest<HTMLElement>('[data-export], [data-period]');
      if (!target) return;
      if (target.dataset.period) {
        period = target.dataset.period as ExportPeriod;
        for (const c of chips) c.setAttribute('aria-pressed', String(c === target));
        dates.hidden = period !== 'own';
        recount();
      } else if (target.dataset.export === 'close') answer(null);
      else if (target.dataset.export === 'go' && !go.disabled) answer(chosen());
    });
  });
}
