/*
 * The month's ASCII scene in the header of home (Olesia, 2026-11-17: «задній
 * фон постійно один, в залежності від місяця змінюється тільки шапка»;
 * 2026-11-29: the series v15, header-animations/v15/ in the workspace).
 * The scene is the month the calendar on home shows: the day shown, or the
 * month the calendar was turned to (wave 7a, Olesia 2026-11-18: «сцена в шапці
 * має відповідати обраному місяцю»).
 *
 * v15 (Олеся + Нитка / AI): every scene is a 430 × 460 frame on a 6 × 10 grid
 * that dissolves into the plate from y = 336 to 446 by itself; the header is
 * that frame scaled to its width (Olesia, 2026-11-29: «шапка = кадр»), the
 * phrase stands on the calm bottom part. The engine and the scenes
 * (./hero/engine.js, ./hero/scenes/*.js) are generated from the previews and
 * draw pixel for pixel what they draw; here only the frames are run, as the
 * previews run them: 30 frames a second, one second played ahead at the
 * start; one still frame (three seconds in) with the phone's «reduce motion»,
 * «вимкнути всі анімації» or «вимкнути фонові анімації (ASCII)».
 *
 * Home is drawn anew on every change, so the scene lives here, outside the
 * screen: its canvas moves into the new header and nothing starts again.
 * It moves only while the header is on screen and the app is shown.
 * Decor: hidden from screen readers.
 */

import type { DayKey } from '../domain/dates';
import { flightMoves } from './flight';
import { moving as motionOn } from './motion';
import { createEngine, FRAME_H, FRAME_W } from './hero/engine.js';
import * as sichen from './hero/scenes/01-sichen.js';
import * as lyutyi from './hero/scenes/02-lyutyi.js';
import * as berezen from './hero/scenes/03-berezen.js';
import * as kviten from './hero/scenes/04-kviten.js';
import * as traven from './hero/scenes/05-traven.js';
import * as cherven from './hero/scenes/06-cherven.js';
import * as lypen from './hero/scenes/07-lypen.js';
import * as serpen from './hero/scenes/08-serpen.js';
import * as veresen from './hero/scenes/09-veresen.js';
import * as zhovten from './hero/scenes/10-zhovten.js';
import * as lystopad from './hero/scenes/11-lystopad.js';
import * as hruden from './hero/scenes/12-hruden.js';

type Engine = ReturnType<typeof createEngine>;

interface Month {
  readonly SEED: number;
  readonly scene: Parameters<typeof createEngine>[0]['scene'];
}

/** Scenes by month number (1–12). */
export const SCENES: Readonly<Record<number, Month>> = {
  1: sichen, 2: lyutyi, 3: berezen, 4: kviten, 5: traven, 6: cherven,
  7: lypen, 8: serpen, 9: veresen, 10: zhovten, 11: lystopad, 12: hruden,
};

const monthOf = (day: DayKey) => Number(day.slice(5, 7));

/** The scene of `month` on `canvas`, in `family` on `bg`. `makeCanvas` makes its blurred layers (tests pass a fake). */
export function sceneFor(month: number, canvas: HTMLCanvasElement, family: string, bg: string, makeCanvas?: () => HTMLCanvasElement): Engine {
  const m = SCENES[month] ?? SCENES[1]!;
  return createEngine({ canvas, seed: m.SEED, scene: m.scene, font: family, bg, ...(makeCanvas ? { makeCanvas } : {}) });
}

/** The previews step when 1/31 s has gathered: 30 frames a second on a 60 Hz screen. */
const FRAME = 1 / 31;
/** The longest step after a stall, s (as in the previews). */
const MAX_DT = 0.1;

interface Running {
  month: number;
  canvas: HTMLCanvasElement;
  engine: Engine;
  /** scene time, s; 0 = not drawn yet */
  t: number;
  w: number;
  h: number;
  dpr: number;
}

let running: Running | null = null;

/** A new scene plays ahead this many frames per screen frame: one frame costs up to ~8 ms. */
const AHEAD_PER_FRAME = 1;

/* The scenes' grid (engine.js): 6 × 10 design px cells, one column more than fits, centred. */
const CELL_W = 6;
const CELL_H = 10;
const COLS = Math.ceil(FRAME_W / CELL_W) + 1;
const ROWS = Math.ceil(FRAME_H / CELL_H);
const OX = Math.round((FRAME_W - COLS * CELL_W) / 2);
/** One scene re-forms into the next, s: each cell turns at its own moment, a little later lower down. */
const MORPH_S = 1.1;
/** How long one cell takes to turn, s (the engine's own glyphs take 0.26). */
const CELL_TURN_S = 0.22;

/**
 * The scene on `stage` re-forms into `to`, cell by cell: the last frame of the
 * old one stays under, the new one runs and shows through each cell as its
 * moment comes, top to bottom with a scatter. `done` when every cell is new.
 */
function morph(stage: HTMLCanvasElement, to: Running, alive: () => boolean, done: () => void): void {
  const g = stage.getContext('2d');
  const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const before = canvas(stage.width, stage.height);
  const layer = canvas(stage.width, stage.height);
  const mask = canvas(COLS, ROWS);
  const lg = layer.getContext('2d');
  const mg = mask.getContext('2d');
  const bg = before.getContext('2d');
  if (!g || !lg || !mg || !bg) return done();
  bg.drawImage(stage, 0, 0);
  const cells = mg.createImageData(COLS, ROWS);
  const at = Float32Array.from({ length: COLS * ROWS }, (_, i) => (0.4 * Math.floor(i / COLS) / ROWS + 0.6 * Math.random()) * (MORPH_S - CELL_TURN_S));
  const k = stage.width / FRAME_W;
  let start = 0;
  let last = 0;
  let gathered = 0;
  const frame = (now: number) => {
    if (!alive()) return;
    if (!start) start = last = now;
    const p = (now - start) / 1000;
    gathered += Math.min(MAX_DT, (now - last) / 1000);
    last = now;
    if (gathered >= FRAME) {
      to.t += gathered;
      to.engine.step(to.t, gathered);
      gathered = 0;
    }
    for (let i = 0; i < at.length; i++) cells.data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (p - at[i]!) / CELL_TURN_S)));
    mg.putImageData(cells, 0, 0);
    lg.globalCompositeOperation = 'copy';
    lg.drawImage(to.canvas, 0, 0);
    lg.globalCompositeOperation = 'destination-in';
    // smoothed, the cells' edges blur into each other: the glyphs turn one by one, the sky and the glow don't fall into squares
    lg.imageSmoothingEnabled = true;
    lg.drawImage(mask, OX * k, 0, COLS * CELL_W * k, ROWS * CELL_H * k);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'copy';
    g.drawImage(before, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(layer, 0, 0);
    g.restore();
    if (p < MORPH_S) requestAnimationFrame(frame);
    else done();
  };
  requestAnimationFrame(frame);
}

/** Sizes `r`'s canvas to `width` × `height` css px; true when that cleared it. */
function sized(r: Running, width: number, height: number): boolean {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (r.w === width && r.h === height && r.dpr === dpr) return false;
  r.w = width;
  r.h = height;
  r.dpr = dpr;
  r.canvas.width = Math.round(width * dpr);
  r.canvas.height = Math.round(height * dpr);
  r.engine.setScale((dpr * width) / FRAME_W);
  return true;
}

/**
 * Plays a new scene ahead to `to` s as `sim` does (from scratch, 30 frames a
 * second), a few frames per screen frame, so building it never holds the
 * screen still; `done` once it is there.
 */
function playAhead(r: Running, to: number, alive: () => boolean, done: () => void): void {
  const frames = Math.round(to * 30);
  r.engine.sim(0, 0);
  let n = 0;
  const chunk = () => {
    if (!alive()) return;
    for (let k = 0; k < AHEAD_PER_FRAME && n < frames; k++) {
      n++;
      r.engine.step(n / 30, 1 / 30);
    }
    if (n < frames) requestAnimationFrame(chunk);
    else {
      r.t = to;
      done();
    }
  };
  requestAnimationFrame(chunk);
}

export interface SceneHost {
  readonly root: HTMLElement;
  /** the empty canvas in the new header; a running scene's canvas takes its place */
  readonly canvas: HTMLCanvasElement;
  /** A day of the month to show. */
  readonly day: DayKey;
  readonly reducedMotion: { matches: boolean; addEventListener(type: 'change', listener: () => void, options?: { signal: AbortSignal }): void };
}

export interface HeroSceneRun {
  /** Shows the scene of the month of `day` (the calendar was turned); the same month changes nothing. */
  show(day: DayKey): void;
  stop(): void;
}

/** Frame times in a dev build: what a phone spends on one frame, ms (task 2026-11-29, item 10). */
function devMeter(): ((ms: number) => void) | null {
  if (!import.meta.env.DEV) return null;
  let n = 0;
  let sum = 0;
  let max = 0;
  return (ms) => {
    n++;
    sum += ms;
    max = Math.max(max, ms);
    if (n < 90) return;
    const text = `hero ${(sum / n).toFixed(1)} ms avg · ${max.toFixed(1)} max`;
    console.info(text);
    let badge = document.querySelector<HTMLElement>('.hero__ms');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'hero__ms';
      badge.setAttribute('aria-hidden', 'true');
      badge.style.cssText = 'position:absolute;top:calc(env(safe-area-inset-top,0px) + 4px);left:4px;z-index:2;font:10px/1 monospace;color:#9f9;background:#000a;padding:2px 4px;pointer-events:none';
      document.querySelector('.hero')?.append(badge);
    }
    badge.textContent = text;
    n = 0;
    sum = 0;
    max = 0;
  };
}

/** Starts the scene of `day`'s month in the header that holds `canvas`. */
export function mountHeroScene({ root, canvas, day, reducedMotion }: SceneHost): HeroSceneRun {
  if (!canvas.getContext('2d')) return { show: () => {}, stop: () => {} };
  const style = getComputedStyle(root);
  const family = style.getPropertyValue('--font').trim() || 'monospace';
  // the dark theme's page colour, in both themes (Olesia, 2026-11-18)
  const bg = style.getPropertyValue('--scene-bg').trim() || '#161616';
  let shown = canvas;
  const take = (next: DayKey): Running => {
    const month = monthOf(next);
    if (running?.month !== month) {
      // a new scene draws on the header's own canvas, or on a new one once that is taken
      const el = shown === canvas ? canvas : document.createElement('canvas');
      running = { month, canvas: el, engine: sceneFor(month, el, family, bg), t: 0, w: 0, h: 0, dpr: 0 };
    }
    if (shown !== running.canvas) {
      shown.replaceWith(running.canvas);
      shown = running.canvas;
    }
    return running;
  };
  let scene = take(day);
  const stop = new AbortController();
  const meter = devMeter();
  let frame = 0;
  let last = 0;
  let gathered = 0;
  let onScreen = true;

  const moves = () => onScreen && flightMoves(root, reducedMotion.matches) && document.visibilityState !== 'hidden';
  const step = (dt: number) => {
    scene.t += dt;
    const from = meter ? performance.now() : 0;
    scene.engine.step(scene.t, dt);
    meter?.(performance.now() - from);
  };
  /** The canvas takes the size of its header; a new size clears it, so the frame is drawn again. */
  const fit = () => {
    const { width, height } = scene.canvas.getBoundingClientRect();
    if (!width || !height) return false;
    if (sized(scene, width, height) && scene.t) scene.engine.step(scene.t, 0);
    return true;
  };
  const tick = (now: number) => {
    const dt = Math.min(MAX_DT, (now - last) / 1000);
    last = now;
    gathered += dt;
    if (gathered >= FRAME) {
      step(gathered);
      gathered = 0;
    }
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (stop.signal.aborted || !fit()) return;
    const moving = moves();
    if (!scene.t) {
      // as the previews: a second played ahead, or the still frame three seconds in
      scene.engine.sim(0, moving ? 1 : 3);
      scene.t = moving ? 1 : 3;
    }
    if (moving) {
      frame = requestAnimationFrame((now) => {
        last = now;
        gathered = 0;
        frame = requestAnimationFrame(tick);
      });
    }
  };

  const watch = new MutationObserver(run);
  watch.observe(root, { attributes: true, attributeFilter: ['data-no-motion', 'data-no-background-motion'] });
  reducedMotion.addEventListener('change', run, { signal: stop.signal });
  document.addEventListener('visibilitychange', run, { signal: stop.signal });
  addEventListener('resize', run, { signal: stop.signal });
  const seen = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      run();
    })
    : null;

  // a running scene goes on at once in the new header; a new one waits for the font
  const fonts = document.fonts;
  const begin = () => {
    if (stop.signal.aborted) return;
    seen?.disconnect();
    seen?.observe(scene.canvas);
    run();
  };
  const start = () => {
    if (scene.t || !fonts) begin();
    else void fonts.load(`10px ${family}`).catch(() => undefined).finally(begin);
  };
  start();

  /*
   * Another month: the old scene re-forms into the new one at once, cell by
   * cell; the new one starts from scratch, so its glyphs come in as the cells
   * turn. Still (no motion, or off screen): the new one is played ahead a
   * frame at a time, so building it never holds the screen, then simply shown.
   * Turning on before it is there builds only the month the turns stop at.
   */
  let coming: { month: number; ends: AbortController } | null = null;
  const change = (month: number) => {
    const ends = new AbortController();
    coming = { month, ends };
    const leaving = shown;
    const { width, height } = leaving.getBoundingClientRect();
    const el = document.createElement('canvas');
    const next: Running = { month, canvas: el, engine: sceneFor(month, el, family, bg), t: 0, w: 0, h: 0, dpr: 0 };
    if (width && height) sized(next, width, height);
    const alive = () => !ends.signal.aborted && !stop.signal.aborted;
    // a turn during the re-forming: the old scene goes on from where it stood
    ends.signal.addEventListener('abort', () => {
      if (!stop.signal.aborted) run();
    });
    const arrive = () => {
      coming = null;
      running = next;
      scene = next;
      leaving.replaceWith(el);
      shown = el;
      begin();
    };
    if (!motionOn() || !moves() || !leaving.width) return playAhead(next, moves() ? 1 : 3, alive, arrive);
    cancelAnimationFrame(frame);
    frame = 0;
    next.engine.sim(0, 0);
    morph(leaving, next, alive, () => {
      if (alive()) arrive();
    });
  };

  return {
    show(next) {
      const month = monthOf(next);
      if (stop.signal.aborted || month === (coming?.month ?? scene.month)) return;
      coming?.ends.abort();
      coming = null;
      if (month === scene.month) return;
      // no font yet, or nothing on screen to fade: the old way, at once
      if (!scene.t) {
        cancelAnimationFrame(frame);
        scene = take(next);
        return start();
      }
      change(month);
    },
    stop() {
      coming?.ends.abort();
      stop.abort();
      watch.disconnect();
      seen?.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
