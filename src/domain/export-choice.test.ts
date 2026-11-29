import { describe, expect, it } from 'vitest';
import type { DayKey } from './dates';
import { readDay } from './day';
import type { Diary } from './diary';
import { EXAMPLE_DIARY } from './examples';
import { chosenDays, choiceLines, EVERYTHING, filterDay, periodRange, type ExportChoice } from './export-choice';
import { exportFile, pdfDocument, recordsText, type PdfBlock } from './export';
import { dayBlocks, questionKey, type FilterKey } from './journal';
import { readSettings } from './settings';

// Invented data only.
const TODAY = '2026-11-09' as DayKey;
const d = (key: string) => key as DayKey;
const MEAL = { t: '08:00', items: [{ name: 'каша', portion: 1, p: null, f: null, c: null, kcal: null }] };
const DIARY: Diary = {
  ...EXAMPLE_DIARY,
  days: {
    [d('2026-10-01')]: readDay({ note: 'давно' }, d('2026-10-01')),
    [d('2026-11-07')]: readDay({ t: { morning: { energy: 4 } }, dw: ['back'] }, d('2026-11-07')),
    [d('2026-11-08')]: readDay({ note: 'рядок', mw: { ticks: ['exercise-1'] }, food: [MEAL] }, d('2026-11-08')),
  },
};
const SETTINGS = readSettings(DIARY.profile);
const choice = (filter: readonly FilterKey[], more: Partial<ExportChoice> = {}): ExportChoice => ({ ...EVERYTHING, filter: new Set(filter), ...more });
const dates = (c: ExportChoice) => chosenDays(DIARY.days, SETTINGS, c, TODAY).map((day) => day.date);
const texts = (lines: readonly PdfBlock[]) => lines.map((line) => ('text' in line ? line.text : 'table'));

describe('the period', () => {
  it('counts 7 and 30 days back from today, today included', () => {
    expect(periodRange(choice([], { period: 'week' }), TODAY)).toEqual({ from: '2026-11-03', to: TODAY });
    expect(periodRange(choice([], { period: 'month' }), TODAY)).toEqual({ from: '2026-10-11', to: TODAY });
    expect(periodRange(EVERYTHING, TODAY)).toEqual({ from: null, to: null });
  });

  it('takes own dates either way round, and an empty end as open', () => {
    expect(periodRange(choice([], { period: 'own', from: d('2026-11-08'), to: d('2026-11-01') }), TODAY)).toEqual({ from: '2026-11-01', to: '2026-11-08' });
    expect(periodRange(choice([], { period: 'own', from: null, to: d('2026-11-01') }), TODAY)).toEqual({ from: null, to: '2026-11-01' });
  });

  it('keeps only the days inside it, newest first', () => {
    expect(dates(EVERYTHING)).toEqual(['2026-11-08', '2026-11-07', '2026-10-01']);
    expect(dates(choice([], { period: 'week' }))).toEqual(['2026-11-08', '2026-11-07']);
    expect(dates(choice([], { period: 'own', from: d('2026-11-08'), to: null }))).toEqual(['2026-11-08']);
  });
});

describe('the filter, the same as in the history', () => {
  it('keeps the days the history would show, and in them what it would show', () => {
    expect(dates(choice(['note']))).toEqual(['2026-11-08', '2026-10-01']);
    expect(dates(choice(['daytimeWarmup']))).toEqual(['2026-11-07']);
    for (const filter of [['note'], ['food', 'morningWarmup'], [questionKey('energy')], ['daytimeWarmup', 'note']] as FilterKey[][]) {
      const set = new Set(filter);
      for (const day of Object.values(DIARY.days)) {
        expect(dayBlocks(filterDay(day, set), DIARY.days, SETTINGS)).toEqual(dayBlocks(day, DIARY.days, SETTINGS, set));
      }
    }
  });

  it('leaves a day whole with nothing chosen', () => {
    const day = DIARY.days[d('2026-11-08')]!;
    expect(filterDay(day, new Set())).toBe(day);
  });
});

describe('what the reader is told', () => {
  it('names the period and what was chosen, by the names in the filter', () => {
    expect(choiceLines(EVERYTHING, SETTINGS, TODAY)).toEqual([]);
    expect(choiceLines(choice(['note', 'movement'], { period: 'week' }), SETTINGS, TODAY))
      .toEqual(['період: 03.11.2026 – 09.11.2026', 'вибрано: рух, нотатка дня']);
    expect(choiceLines(choice([], { period: 'own', from: d('2026-11-01'), to: null }), SETTINGS, TODAY)).toEqual(['період: 01.11.2026 – …']);
  });
});

describe('the exports with a choice', () => {
  const NOTES = choice(['note'], { period: 'month' });

  it('PDF: the choice under the title, only the chosen days and parts', () => {
    const lines = texts(pdfDocument('records', DIARY.days, SETTINGS, TODAY, 'body.log', NOTES).lines);
    expect(lines.slice(0, 5)).toEqual([
      'щоденник руху й самопочуття', 'експорт пн, 09.11.2026 | це щоденник, а не медичний документ',
      'період: 11.10.2026 – 09.11.2026', 'вибрано: нотатка дня', '',
    ]);
    expect(lines).toContain('рядок');
    expect(lines).not.toContain('ранкова розминка');
    expect(lines).not.toContain('їжа');
    expect(lines).not.toContain('ср, 01.10.2026');
  });

  it('text for an AI: the same', () => {
    const text = recordsText(DIARY.days, SETTINGS, TODAY, NOTES);
    expect(text).toContain('вибрано: нотатка дня');
    expect(text).toContain('нотатка: рядок');
    expect(text).not.toContain('давно');
    expect(text).not.toContain('ранкова розминка');
  });

  it('JSON: only the chosen days and parts, oldest first', () => {
    const data = JSON.parse(exportFile('records', DIARY, TODAY, new Date(), choice(['note'])).text);
    expect(Object.keys(data.days)).toEqual(['2026-10-01', '2026-11-08']);
    expect(data.days['2026-11-08'].note).toBe('рядок');
    expect(data.days['2026-11-08'].food).toBeUndefined();
  });
});

describe('«їжа» in the PDF', () => {
  it('has its heading and a bullet per meal, before the note', () => {
    const lines = texts(pdfDocument('records', DIARY.days, SETTINGS, TODAY, 'body.log').lines);
    const food = lines.indexOf('їжа');
    expect(food).toBeGreaterThan(0);
    expect(lines[food + 1]).toMatch(/^• 08:00: /);
    expect(food).toBeLessThan(lines.indexOf('нотатка'));
  });
});
