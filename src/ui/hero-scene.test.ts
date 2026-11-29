import { describe, expect, it } from 'vitest';
import css from '../styles/home.css?raw';
import tokens from '../styles/tokens.css?raw';
import { SCENES, sceneFor } from './hero-scene';

const sources = import.meta.glob<string>(['./hero/engine.js', './hero/scenes/*.js'], { query: '?raw', import: 'default', eager: true });

/**
 * A canvas that only records what is drawn. Any method the scenes call that
 * is not listed here does nothing and returns a gradient that takes stops.
 */
function fakeCanvas() {
  const drawn: { text: string; x: number; y: number }[] = [];
  const fills: string[] = [];
  const base: Record<string, unknown> = {
    fillStyle: '', font: '',
    measureText: () => ({ width: 6 }),
    fillRect(this: { fillStyle: string }) { fills.push(String(this.fillStyle)); },
    fillText: (text: string, x: number, y: number) => drawn.push({ text, x, y }),
  };
  const ctx = new Proxy(base, {
    get: (target, key: string) => (key in target ? target[key] : () => ({ addColorStop: () => {} })),
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  return { canvas, drawn, fills };
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** A scene played as the app starts it (a second ahead), then `frames` frames at 30 fps; what the last frame drew. */
function play(month: number, bg = '#161616', frames = 30) {
  const { canvas, drawn, fills } = fakeCanvas();
  const engine = sceneFor(month, canvas, 'monospace', bg, () => fakeCanvas().canvas);
  engine.setScale(2);
  engine.sim(0, 1);
  let t = 1;
  for (let i = 0; i < frames; i++) engine.step((t += 1 / 30), 1 / 30);
  drawn.length = 0;
  fills.length = 0;
  engine.step((t += 1 / 30), 1 / 30);
  return { drawn, fills };
}

describe('the month\'s scene in the header (v15)', () => {
  it('every month has its own scene', () => {
    expect(Object.keys(SCENES).map(Number)).toEqual(MONTHS);
    expect(new Set(MONTHS.map((m) => SCENES[m]!.scene)).size).toBe(12);
  });

  it.each(MONTHS)('month %i renders frames without errors: characters on the plate, inside the 430 × 460 frame', (month) => {
    const { drawn, fills } = play(month);
    expect(drawn.length).toBeGreaterThan(300);
    expect(fills[0]).toBe('#161616');
    const inside = drawn.filter((d) => d.x > -20 && d.x < 450 && d.y > -20 && d.y < 460);
    expect(inside.length / drawn.length).toBeGreaterThan(0.9);
  });

  it('is the same scene every time (seeded)', () => {
    expect(play(11, '#161616', 10).drawn).toEqual(play(11, '#161616', 10).drawn);
    expect(play(4, '#161616', 10).drawn).toEqual(play(4, '#161616', 10).drawn);
  });

  it('draws on the plate it is given, not on the previews\' #0c0c14', () => {
    const { fills } = play(12, '#161616', 2);
    expect(fills).toContain('#161616');
    expect(fills.join(' ')).not.toMatch(/#0c0c14|rgba\(12,12,20/);
  });

  it('keeps no debug hooks and no regex lookbehind (iOS 16.3.1, PR #86)', () => {
    expect(Object.keys(sources)).toHaveLength(13);
    for (const [file, code] of Object.entries(sources)) {
      expect(code, file).not.toMatch(/window\.|__sim|__ms|matchMedia/);
      expect(code, file).not.toMatch(/\(\?<[=!]/);
    }
  });
});

describe('the header block', () => {
  it('is the scene\'s 430 × 460 frame at the width of home; the phrase on its calm bottom (from 336)', () => {
    expect(css).toMatch(/\.home \{[^}]*--hero-h: calc\(min\(100vw, var\(--content-max\)\) \* 460 \/ 430\);/);
    expect(css).toMatch(/--hero-h: calc\(100cqw \* 460 \/ 430\)/);
    expect(css).toMatch(/\.hero__scene \{[^}]*height: var\(--hero-h\);/);
    expect(css).toMatch(/\.hero__words \{[^}]*height: calc\(var\(--hero-h\) \* 124 \/ 460\)/);
  });

  it('sits on the dark page colour in both themes, fades out below, and nothing veils the scene', () => {
    expect(tokens).toMatch(/:root \{[^}]*--scene-bg: #161616;/);
    expect(tokens.match(/--scene-bg:/g)).toHaveLength(1);
    expect(css).toMatch(/\.hero \{[^}]*background: var\(--scene-bg\)/);
    expect(css).toMatch(/\.home__fade \{[^}]*z-index: -1;[^}]*linear-gradient\(\s*to bottom/);
    expect(css).not.toMatch(/hero__scene::(before|after)|mask-image/);
  });

  describe('the fade below it (wave 11, item 5)', () => {
    const fade = css.slice(css.indexOf('.home__fade {'), css.indexOf('}', css.indexOf('.home__fade {')));
    const stops = [...fade.matchAll(/rgb\(var\(--scene-rgb\) \/ ([\d.]+)%\) (\d+)%/g)].map(([, alpha, at]) => [Number(alpha), Number(at)]);

    it('is the header colour, 112 px long', () => {
      const [r, g, b] = tokens.match(/--scene-rgb: (\d+) (\d+) (\d+);/)!.slice(1).map(Number);
      expect(`#${[r, g, b].map((c) => c!.toString(16).padStart(2, '0')).join('')}`).toBe('#161616');
      expect(css).toMatch(/\.home \{[^}]*--hero-fade: 112px;/);
      expect(fade).toMatch(/height: var\(--hero-fade\);/);
    });

    it('follows an S-curve every 10 %, so neither end shows as a line', () => {
      expect(stops.map(([, at]) => at)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
      for (const [alpha, at] of stops) {
        const t = at! / 100;
        expect(alpha! / 100).toBeCloseTo(1 - (3 * t ** 2 - 2 * t ** 3), 3);
      }
    });

    it('has room of its own in the light theme only', () => {
      expect(css).toMatch(/:root\[data-theme='light'\] \.hero \{\s*margin-bottom: calc\(var\(--hero-fade\) - 40px\);/);
      expect(css).not.toMatch(/(^|\n)\.hero \{[^}]*margin-bottom/);
    });
  });

  it('the phrase is white with a dark shadow in both themes', () => {
    expect(css).toMatch(/\.hero__text \{[^}]*color: #e9e9e9;[^}]*text-shadow: 0 0 2px #000/);
    expect(css).not.toMatch(/data-theme='light'\][^{]*hero__text/);
  });
});
