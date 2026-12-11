import { describe, expect, it } from 'vitest';
import { DAILY_UP_TO, MAX_LINES, trackerCards, weekTo } from './cards';
import type { DayKey } from './dates';
import { emptyDay, readDay, type Day } from './day';
import { readSettings } from './settings';
import { daysFrom } from './stats';

// Invented data only: nothing from a real log.
const key = (text: string) => text as DayKey;

const settings = readSettings({
  trackers: [
    { id: 'pain', name: 'біль у запʼястках', kind: 'scale', min: 0, max: 10, ask: ['morning', 'afterMorningWarmup', 'evening'] },
    { id: 'pulse', name: 'пульс', kind: 'number', units: ['уд/хв'], ask: ['morning'] },
    { id: 'bp', name: 'тиск', kind: 'numbers', units: ['мм', 'мм'], ask: ['morning', 'evening'] },
    { id: 'slept', name: 'спала добре?', kind: 'yesno', ask: ['morning'] },
    { id: 'dizzy', name: 'запаморочення', kind: 'scale', ask: ['morning'] },
    { id: 'note', name: 'що ще', kind: 'note', ask: ['evening'] },
  ],
});

const days: Record<string, Day> = {
  '2026-11-16': readDay({ t: { morning: { pain: 4, pulse: 66, bp: [118, 76], slept: 'yes' }, evening: { pain: 2 } } }, key('2026-11-16')),
  '2026-11-17': readDay({ t: { morning: { pain: 3, slept: 'no' }, afterMorningWarmup: { pain: 2 }, evening: { bp: [121, null] } } }, key('2026-11-17')),
  '2026-11-18': readDay({ t: { morning: { pain: 2, pulse: 61, slept: 'yes' }, evening: { note: 'текст' } } }, key('2026-11-18')),
};
const dayAt = (at: DayKey) => days[at] ?? emptyDay(at);
const WEEK = weekTo(key('2026-11-18'));

describe('trackerCards', () => {
  it('gives a card to every question but the notes, in the settings order', () => {
    expect(trackerCards(WEEK, dayAt, settings).map((card) => card.name)).toEqual(['біль у запʼястках', 'пульс', 'тиск', 'спала добре?', 'запаморочення']);
  });

  it('averages a slider per moment, with «—» left for a moment without answers', () => {
    const [pain] = trackerCards(WEEK, dayAt, settings);
    expect(pain!.kind).toBe('averages');
    if (pain!.kind !== 'averages') return;
    expect(pain!.rows.map((row) => [row.label, row.value])).toEqual([['зранку', 3], ['після ранкової', 2], ['ввечері', 2]]);
  });

  it('draws a line per moment over the 7 days, a point per day, with gaps for days without answers', () => {
    const [pain] = trackerCards(WEEK, dayAt, settings);
    if (pain!.kind !== 'averages') throw new Error('no chart');
    const chart = pain!.chart!;
    expect(chart.starts).toEqual(WEEK);
    expect(chart.weekly).toBe(false);
    expect([chart.min, chart.max]).toEqual([0, 10]);
    expect(chart.lines.map((line) => line.label)).toEqual(['зранку', 'після ранкової', 'ввечері']);
    expect(chart.lines[0]!.points).toEqual([null, null, null, null, 4, 3, 2]);
    expect(chart.lines[1]!.points).toEqual([null, null, null, null, null, 2, null]);
  });

  it('scales a number to whole fives around its values', () => {
    const pulse = trackerCards(WEEK, dayAt, settings)[1]!;
    if (pulse.kind !== 'averages') throw new Error('no chart');
    expect(pulse.rows.map((row) => row.value)).toEqual([63.5]);
    expect([pulse.chart!.min, pulse.chart!.max]).toEqual([60, 70]);
  });

  it('lists every pressure record, a missing number as null', () => {
    const bp = trackerCards(WEEK, dayAt, settings)[2]!;
    expect(bp).toMatchObject({
      kind: 'pairs',
      entries: [
        { date: '2026-11-16', label: 'зранку', a: 118, b: 76 },
        { date: '2026-11-17', label: 'ввечері', a: 121, b: null },
      ],
    });
  });

  it('says «так» out of the days with anything logged for a morning yes / no', () => {
    expect(trackerCards(WEEK, dayAt, settings)[3]).toMatchObject({ kind: 'yesno', rows: [{ label: 'зранку', yes: 2, total: 3, of: 'day' }] });
  });

  it('counts a yes / no after a warm-up out of the warm-ups done, not out of the ticks (Olesia, 2026-11-27)', () => {
    const asked = readSettings({
      morningWarmup: { enabled: true, levels: [{ id: 'l1', name: 'рівень 1', items: [{ exercise: 'neck' }] }] },
      workout: { enabled: true },
      trackers: [{ id: 'dizzy', name: 'було запаморочення?', kind: 'yesno', ask: ['afterMorningWarmup', 'afterWorkout'] }],
    });
    const warmed = (date: string, dizzy: boolean) => readDay({ mw: { ticks: ['neck'] }, t: dizzy ? { afterMorningWarmup: { dizzy: 'yes' } } : {} }, key(date));
    const log: Record<string, Day> = {
      '2026-11-12': warmed('2026-11-12', true),
      '2026-11-13': warmed('2026-11-13', false),
      '2026-11-14': warmed('2026-11-14', false),
      '2026-11-15': warmed('2026-11-15', true),
      '2026-11-16': readDay({ note: 'без розминки' }, key('2026-11-16')),
    };
    const [card] = trackerCards(WEEK, (at) => log[at] ?? emptyDay(at), asked);
    // no workout that week, so no row for it
    expect(card).toMatchObject({ kind: 'yesno', rows: [{ label: 'після ранкової', yes: 2, total: 4, of: 'morningWarmup' }] });
  });

  it('leaves a warm-up done later in the day out of «після ранкової»', () => {
    const asked = readSettings({
      morningWarmup: { enabled: true, levels: [{ id: 'l1', name: 'рівень 1', items: [{ exercise: 'neck' }] }] },
      trackers: [{ id: 'dizzy', name: 'було запаморочення?', kind: 'yesno', ask: ['afterMorningWarmup'] }],
    });
    const log: Record<string, Day> = {
      '2026-11-12': readDay({ mw: { ticks: ['neck'] }, t: { afterMorningWarmup: { dizzy: 'yes' } } }, key('2026-11-12')),
      '2026-11-13': readDay({ mw: { ticks: ['neck'] } }, key('2026-11-13')),
      '2026-11-14': readDay({ mw: { ticks: ['neck'], late: true } }, key('2026-11-14')),
    };
    const [card] = trackerCards(WEEK, (at) => log[at] ?? emptyDay(at), asked);
    expect(card).toMatchObject({ kind: 'yesno', rows: [{ label: 'після ранкової', yes: 1, total: 2 }] });
  });

  it('keeps «так у 0 з …» when the moment came but nothing was ticked', () => {
    const asked = readSettings({ trackers: [{ id: 'ok', name: 'добре?', kind: 'yesno', ask: ['evening'] }] });
    expect(trackerCards(WEEK, dayAt, asked)[0]).toMatchObject({ kind: 'yesno', rows: [{ label: 'ввечері', yes: 0, total: 3 }] });
  });

  it('is empty without answers', () => {
    expect(trackerCards(WEEK, dayAt, settings)[4]).toMatchObject({ kind: 'empty', name: 'запаморочення' });
    expect(trackerCards(daysFrom(key('2026-10-01'), key('2026-10-31')), dayAt, settings).every((card) => card.kind === 'empty')).toBe(true);
  });

  it('takes a point per week over 31 days', () => {
    const keys = daysFrom(key('2026-10-01'), key('2026-11-18'));
    expect(keys.length).toBeGreaterThan(DAILY_UP_TO);
    const [pain] = trackerCards(keys, dayAt, settings);
    if (pain!.kind !== 'averages') throw new Error('no chart');
    expect(pain!.chart!.weekly).toBe(true);
    expect(pain!.chart!.starts).toHaveLength(Math.ceil(keys.length / 7));
    expect(pain!.chart!.end).toBe('2026-11-18');
    // 12.11–18.11 is the last week: (4 + 3 + 2) / 3
    expect(pain!.chart!.lines[0]!.points.at(-1)).toBe(3);
  });

  it('draws at most 5 lines, the first moments of the day', () => {
    const moments = ['morning', 'afterMorningWarmup', 'beforeDaytimeWarmup', 'afterDaytimeWarmup', 'beforeWorkout', 'afterWorkout', 'evening'] as const;
    const many = readSettings({ trackers: [{ id: 'e', name: 'енергія', kind: 'scale', ask: moments }] });
    const day = readDay({ t: Object.fromEntries(moments.map((moment, i) => [moment, { e: i }])) }, key('2026-11-18'));
    const [card] = trackerCards([key('2026-11-18')], () => day, many);
    if (card!.kind !== 'averages') throw new Error('no chart');
    expect(card!.rows).toHaveLength(7);
    expect(card!.chart!.lines).toHaveLength(MAX_LINES);
    expect(card!.chart!.lines.at(-1)!.label).toBe('до тренування');
  });
});

describe('trackerCards: a question asked every few days', () => {
  const weekly = readSettings({
    trackers: [
      { id: 'weight', name: 'вага', kind: 'number', units: ['кг'], ask: ['morning'], everyDays: 7 },
      { id: 'bp', name: 'тиск', kind: 'numbers', units: ['мм', 'мм'], ask: ['morning'], everyDays: 7 },
    ],
  });
  const answers: Record<string, Day> = {
    '2026-10-20': readDay({ t: { morning: { weight: 63.1 } } }, key('2026-10-20')),
    '2026-11-04': readDay({ t: { morning: { weight: 62.8, bp: [120, 80] } } }, key('2026-11-04')),
    '2026-11-11': readDay({ t: { morning: { weight: 62.9 } } }, key('2026-11-11')),
    '2026-11-18': readDay({ t: { morning: { weight: 62.3 } } }, key('2026-11-18')),
  };
  const at = (date: DayKey) => answers[date] ?? emptyDay(date);
  const NOVEMBER = daysFrom(key('2026-11-01'), key('2026-11-30'));

  it('shows the last answer of the period and the answer before it', () => {
    const [weight] = trackerCards(NOVEMBER, at, weekly);
    expect(weight).toMatchObject({
      kind: 'latest', last: { date: '2026-11-18', value: 62.3 }, before: { date: '2026-11-11', value: 62.9 },
    });
  });

  it('looks for the answer before outside the period', () => {
    const [weight] = trackerCards(weekTo(key('2026-11-06')), at, weekly);
    expect(weight).toMatchObject({ last: { date: '2026-11-04' }, before: { date: '2026-10-20', value: 63.1 }, chart: null });
  });

  it('charts a dated point per answer, from two answers on', () => {
    const [weight] = trackerCards(NOVEMBER, at, weekly);
    if (weight!.kind !== 'latest') throw new Error('not the latest card');
    expect(weight!.chart).toMatchObject({ starts: ['2026-11-04', '2026-11-11', '2026-11-18'], dated: true, weekly: false });
    expect(weight!.chart!.lines[0]!.points).toEqual([62.8, 62.9, 62.3]);
  });

  it('is empty when the period has no answer', () => {
    expect(trackerCards(weekTo(key('2026-11-30')), at, weekly)[0]).toMatchObject({ kind: 'empty' });
  });

  it('keeps every record for two numbers', () => {
    expect(trackerCards(NOVEMBER, at, weekly)[1]).toMatchObject({ kind: 'pairs', entries: [{ date: '2026-11-04', a: 120, b: 80 }] });
  });

  it('counts a yes / no question only on the days it was asked', () => {
    const sometimes = readSettings({ trackers: [{ id: 'swell', name: 'набряки?', kind: 'yesno', ask: ['morning'], everyDays: 7 }] });
    const logged: Record<string, Day> = {};
    for (const date of daysFrom(key('2026-11-01'), key('2026-11-14'))) {
      logged[date] = readDay({ note: 'день', t: date === '2026-11-03' ? { morning: { swell: 'yes' } } : {} }, date);
    }
    const [card] = trackerCards(daysFrom(key('2026-11-01'), key('2026-11-14')), (date) => logged[date] ?? emptyDay(date), sometimes);
    // asked 01.11–03.11 until the «yes», then again from 10.11 on
    expect(card).toMatchObject({ kind: 'yesno', rows: [{ yes: 1, total: 8 }] });
  });
});
