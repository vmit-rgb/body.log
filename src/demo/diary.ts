import { lang } from '../i18n/lang';
import type { KeyValue } from '../storage/store';
import sample from './diary.json';
import english from './diary-en.json';

/*
 * The invented diary the scenes play on: nobody's records. In English its
 * names and notes come from diary-en.json, keyed by the Ukrainian line.
 */

/** The scenes' «today»: the last day of the sample, still empty. */
export const SCENE_START = new Date(2026, 10, 20, 8, 30);

const words = english as Readonly<Record<string, string>>;

function inEnglish(value: unknown): unknown {
  if (typeof value === 'string') return words[value] ?? value;
  if (Array.isArray(value)) return value.map(inEnglish);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, inEnglish(inner)]));
}

/** The diary as the phone would store it; `food`: the section is off in the sample. */
export function sceneDiary(food: boolean): string {
  const diary = (lang() === 'en' ? inEnglish(sample) : sample) as typeof sample;
  const profile = { ...diary.profile, lang: lang(), ...(food ? { food: { enabled: true } } : {}) };
  return JSON.stringify({ ...diary, profile });
}

/** A phone's storage that is gone with the scene; the person's own is never read or written. */
export function sceneStorage(): KeyValue {
  const kept = new Map<string, string>();
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  };
}

const HEALTH_DAYS = [14, 15, 16, 17, 18, 19, 20];

/** What the Health shortcut would have copied for the scene's week. */
export const HEALTH_TEXT = [
  'body.log health 1',
  ...HEALTH_DAYS.flatMap((day, i) => [
    `2026-11-${day} steps ${5200 + i * 613}`,
    `2026-11-${day} km ${(3.9 + i * 0.4).toFixed(2)}`,
  ]),
].join('\n');
