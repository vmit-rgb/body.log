import { describe, expect, it } from 'vitest';
import { askedAt, askedOn } from './asking';
import type { DayKey } from './dates';
import { readDay, type Day } from './day';
import { readSettings } from './settings';

// Invented data only: nothing from a real log.
const key = (text: string) => text as DayKey;

const settings = readSettings({
  trackers: [
    { id: 'pain', name: 'біль', kind: 'scale', ask: ['morning'] },
    { id: 'weight', name: 'вага', kind: 'number', units: ['кг'], ask: ['morning', 'evening'], everyDays: 7 },
  ],
});
const [pain, weight] = settings.trackers as [typeof settings.trackers[0], typeof settings.trackers[0]];

function diary(records: Record<string, object>) {
  const days: Record<string, Day> = {};
  for (const [date, t] of Object.entries(records)) days[date] = readDay({ t }, key(date));
  return (at: DayKey) => days[at];
}

describe('askedOn', () => {
  it('asks a daily question every day', () => {
    expect(askedOn(pain, key('2026-12-02'), diary({}))).toBe(true);
  });

  it('asks a question every N days when it has never been answered', () => {
    expect(askedOn(weight, key('2026-12-02'), diary({}))).toBe(true);
  });

  it('hides it for N − 1 days after an answer and asks again on the Nth', () => {
    const dayAt = diary({ '2026-11-25': { morning: { weight: 62.4 } } });
    expect(askedOn(weight, key('2026-11-26'), dayAt)).toBe(false);
    expect(askedOn(weight, key('2026-12-01'), dayAt)).toBe(false);
    expect(askedOn(weight, key('2026-12-02'), dayAt)).toBe(true);
  });

  it('keeps asking day after day until it gets an answer', () => {
    const dayAt = diary({ '2026-11-01': { morning: { weight: 63 } } });
    expect(askedOn(weight, key('2026-12-02'), dayAt)).toBe(true);
    expect(askedOn(weight, key('2026-12-03'), dayAt)).toBe(true);
  });

  it('keeps showing it on the day of the answer, so it can be changed', () => {
    const dayAt = diary({ '2026-11-25': { morning: { weight: 62.4 } }, '2026-11-27': { evening: { weight: 62 } } });
    expect(askedOn(weight, key('2026-11-27'), dayAt)).toBe(true);
  });

  it('counts an answer at any of its moments', () => {
    const dayAt = diary({ '2026-11-30': { evening: { weight: 62.1 } } });
    expect(askedOn(weight, key('2026-12-02'), dayAt)).toBe(false);
  });

  it('does not count answers to other questions', () => {
    const dayAt = diary({ '2026-11-30': { morning: { pain: 3 } } });
    expect(askedOn(weight, key('2026-12-02'), dayAt)).toBe(true);
  });
});

describe('askedAt', () => {
  it('gives the questions a moment asks that day, in the settings order', () => {
    const dayAt = diary({ '2026-11-30': { morning: { weight: 62.1 } } });
    expect(askedAt(settings, 'morning', key('2026-12-02'), dayAt).map((tracker) => tracker.id)).toEqual(['pain']);
    expect(askedAt(settings, 'morning', key('2026-12-07'), dayAt).map((tracker) => tracker.id)).toEqual(['pain', 'weight']);
    expect(askedAt(settings, 'evening', key('2026-12-02'), dayAt)).toEqual([]);
  });
});
