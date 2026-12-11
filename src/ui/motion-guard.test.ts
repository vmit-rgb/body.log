import { describe, expect, it } from 'vitest';
import tokens from '../styles/tokens.css?raw';
import { EFFECTS, SPATIAL } from './motion';

/*
 * Every move in the app takes its time and curve from the Material 3 tokens:
 * SPATIAL and EFFECTS in motion.ts, the same values as CSS variables in
 * tokens.css. Left out on purpose: the symbols' flight and the header scenes
 * (their own timing), the help demos (a finger's choreography), and the install
 * demo (a scripted phone).
 */

const code = import.meta.glob<string>([
  '../**/*.ts',
  '!../**/*.test.ts',
  '!./motion.ts',
  '!./flight.ts',
  '!./hero-scene.ts',
  '!./hero/**',
  '!../demo/**',
  '!./install-demo.ts',
], { query: '?raw', import: 'default', eager: true });

const styles = import.meta.glob<string>(['../styles/*.css', '!../styles/tokens.css', '!../styles/install-demo.css'], {
  query: '?raw', import: 'default', eager: true,
});

const squash = (text: string) => text.replace(/\s+/g, '');

/** The value of a CSS variable in tokens.css. */
const variable = (name: string) => {
  const found = new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens);
  if (!found) throw new Error(`no --${name} in tokens.css`);
  return squash(found[1]!);
};

describe('the Material 3 motion tokens', () => {
  it('are the same in tokens.css as in motion.ts', () => {
    for (const size of ['fast', 'default', 'slow'] as const) {
      expect(variable(`spatial-${size}`)).toBe(`${SPATIAL[size].duration}ms`);
      expect(variable('spatial-ease')).toBe(squash(SPATIAL[size].easing));
      expect(variable(`effects-${size}`)).toBe(`${EFFECTS[size].duration}ms`);
      expect(variable(`effects-${size}-ease`)).toBe(squash(EFFECTS[size].easing));
    }
  });

  it('are the only times and curves the code plays', () => {
    const own = [/cubic-bezier\(/, /easing:\s*['"`]/, /duration:\s*\d/];
    const offenders = Object.entries(code).flatMap(([file, text]) =>
      text.split('\n').filter((line) => own.some((rule) => rule.test(line))).map((line) => `${file}: ${line.trim()}`));
    expect(offenders).toEqual([]);
  });

  it('are the only times and curves CSS animates with', () => {
    // a loop or a timer keeps its own beat: the shake of group mode, the toast's life bar, the help demo's finger
    const ownBeat = (selector: string, value: string) =>
      /st-pick|st-shaking|scene-finger/.test(selector) || /toast-life/.test(value);
    const offenders: string[] = [];
    for (const [file, text] of Object.entries(styles)) {
      for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        for (const [, property, value] of body!.matchAll(/(transition|animation)[\w-]*\s*:\s*([^;]+);?/g)) {
          if (ownBeat(selector!, value!)) continue;
          const own = value!.replace(/var\(--[\w-]+\)/g, '');
          if (/\d+m?s\b|cubic-bezier|\bease(-in|-out|-in-out)?\b|steps\(/.test(own)) offenders.push(`${file}: ${property}: ${value!.trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
