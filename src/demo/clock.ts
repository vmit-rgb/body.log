/*
 * The clock of a scene. The real app plays inside it, with its own timers,
 * frames and animations; a pause has to stop all of them together, and the
 * way to the scene's start, which nobody sees, runs faster than real time.
 * Installed on the scene's own frame only, before the app starts there.
 */

export interface SceneClock {
  hold(on: boolean): void;
  /** 1 is real time. */
  speed(rate: number): void;
}

/** The part of a window the clock takes over. */
export interface ClockScope {
  performance: { now(): number };
  setTimeout: typeof setTimeout;
  clearTimeout: typeof clearTimeout;
  setInterval: typeof setInterval;
  clearInterval: typeof clearInterval;
  requestAnimationFrame: typeof requestAnimationFrame;
  cancelAnimationFrame: typeof cancelAnimationFrame;
  Date: DateConstructor;
  document: { getAnimations?(): Animation[] };
}

interface Timer {
  readonly run: () => void;
  readonly every: number | undefined;
  at: number;
  real: number;
}

interface Frame {
  readonly run: FrameRequestCallback;
  real: number;
}

/** `start`: what the scene's calendar and clock show when it begins. */
export function installClock(scope: ClockScope, start: Date): SceneClock {
  const realNow = scope.performance.now.bind(scope.performance);
  const setReal = scope.setTimeout.bind(scope) as (run: () => void, ms: number) => number;
  const clearReal = scope.clearTimeout.bind(scope);
  const askReal = scope.requestAnimationFrame.bind(scope);
  const dropReal = scope.cancelAnimationFrame.bind(scope);

  let held = false;
  let rate = 1;
  // scene time = `count` + what has passed since `from`, times the rate
  let from = realNow();
  let count = from;
  const now = () => (held ? count : count + (realNow() - from) * rate);

  let ids = 1;
  const timers = new Map<number, Timer>();
  const frames = new Map<number, Frame>();
  /** Animations that were running when the scene was held. */
  let stood: Animation[] = [];

  const arm = (id: number, timer: Timer) => {
    timer.real = setReal(() => {
      if (timer.every === undefined) {
        timers.delete(id);
      } else {
        timer.at = now() + timer.every;
        arm(id, timer);
      }
      timer.run();
    }, Math.max(0, (timer.at - now()) / rate));
  };
  const add = (handler: TimerHandler, ms: number | undefined, repeat: boolean, args: unknown[]) => {
    if (typeof handler !== 'function') throw new TypeError('a scene takes no code as text');
    const id = ids++;
    const wait = Number(ms) || 0;
    const timer: Timer = {
      run: () => void handler(...args),
      every: repeat ? Math.max(4, wait) : undefined,
      at: now() + wait,
      real: 0,
    };
    timers.set(id, timer);
    if (!held) arm(id, timer);
    return id;
  };
  const remove = (id: number | undefined) => {
    const timer = id === undefined ? undefined : timers.get(id);
    if (!timer) return;
    clearReal(timer.real);
    timers.delete(id!);
  };
  const ask = (id: number, frame: Frame) => {
    frame.real = askReal(() => {
      frames.delete(id);
      frame.run(now());
    });
  };
  const rearm = () => {
    for (const [id, timer] of timers) arm(id, timer);
  };
  const disarm = () => {
    for (const timer of timers.values()) clearReal(timer.real);
  };

  scope.performance.now = now;
  scope.setTimeout = ((handler: TimerHandler, ms?: number, ...args: unknown[]) =>
    add(handler, ms, false, args)) as typeof setTimeout;
  scope.setInterval = ((handler: TimerHandler, ms?: number, ...args: unknown[]) =>
    add(handler, ms, true, args)) as typeof setInterval;
  scope.clearTimeout = remove as typeof clearTimeout;
  scope.clearInterval = remove as typeof clearInterval;
  scope.requestAnimationFrame = (run) => {
    const id = ids++;
    const frame: Frame = { run, real: 0 };
    frames.set(id, frame);
    if (!held) ask(id, frame);
    return id;
  };
  scope.cancelAnimationFrame = (id) => {
    const frame = frames.get(id);
    if (!frame) return;
    dropReal(frame.real);
    frames.delete(id);
  };

  const shift = start.getTime() - now();
  const today = () => Math.round(now() + shift);
  scope.Date = new Proxy(scope.Date, {
    construct: (RealDate, args: [string]) => (args.length ? new RealDate(...args) : new RealDate(today())),
    get: (RealDate, key) => (key === 'now' ? today : Reflect.get(RealDate, key) as unknown),
  });

  const animations = () => scope.document.getAnimations?.() ?? [];

  return {
    hold(on) {
      if (on === held) return;
      if (on) {
        count = now();
        held = true;
        disarm();
        for (const frame of frames.values()) dropReal(frame.real);
        stood = animations().filter((animation) => animation.playState === 'running');
        for (const animation of stood) animation.pause();
        return;
      }
      from = realNow();
      held = false;
      for (const animation of stood) animation.play();
      stood = [];
      rearm();
      for (const [id, frame] of frames) ask(id, frame);
    },
    speed(next) {
      if (!held) {
        count = now();
        from = realNow();
      }
      rate = next;
      disarm();
      if (!held) rearm();
      for (const animation of animations()) animation.playbackRate = next;
    },
  };
}
