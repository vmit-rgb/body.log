import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installClock, type ClockScope, type SceneClock } from './clock';

const START = new Date(2026, 10, 20, 8, 30);

/** A window of its own over vitest's fake time, so the test's own timers stay as they are. */
function scopeOfItsOwn() {
  const animation = { playState: 'running', playbackRate: 1, pause: vi.fn(), play: vi.fn() };
  const scope = {
    performance: { now: () => performance.now() },
    setTimeout: ((run: () => void, ms: number) => setTimeout(run, ms)) as unknown as typeof setTimeout,
    clearTimeout: (id?: number) => clearTimeout(id),
    setInterval: ((run: () => void, ms: number) => setInterval(run, ms)) as unknown as typeof setInterval,
    clearInterval: (id?: number) => clearInterval(id),
    requestAnimationFrame: (run: FrameRequestCallback) => setTimeout(() => run(0), 16) as unknown as number,
    cancelAnimationFrame: (id: number) => clearTimeout(id),
    Date,
    document: { getAnimations: () => [animation] as unknown as Animation[] },
  } as ClockScope;
  return { scope, animation };
}

describe('the clock of a scene', () => {
  let scope: ClockScope;
  let animation: ReturnType<typeof scopeOfItsOwn>['animation'];
  let clock: SceneClock;

  beforeEach(() => {
    vi.useFakeTimers();
    ({ scope, animation } = scopeOfItsOwn());
    clock = installClock(scope, START);
  });
  afterEach(() => vi.useRealTimers());

  it('shows the scene’s own day, and a date given as text stays what it is', () => {
    expect(new scope.Date().getTime()).toBe(START.getTime());
    vi.advanceTimersByTime(60_000);
    expect(scope.Date.now()).toBe(START.getTime() + 60_000);
    expect(new scope.Date('2026-11-09T08:00:00Z').toISOString()).toBe('2026-11-09T08:00:00.000Z');
  });

  it('runs a timer once, an interval until it is cleared', () => {
    const once = vi.fn();
    const often = vi.fn();
    scope.setTimeout(once, 100);
    const id = scope.setInterval(often, 100);
    vi.advanceTimersByTime(350);
    expect(once).toHaveBeenCalledTimes(1);
    expect(often).toHaveBeenCalledTimes(3);
    scope.clearInterval(id);
    vi.advanceTimersByTime(500);
    expect(often).toHaveBeenCalledTimes(3);
  });

  it('holds timers, frames, animations and time together, and goes on from the same place', () => {
    const timer = vi.fn();
    const frame = vi.fn();
    scope.setTimeout(timer, 1000);
    vi.advanceTimersByTime(400);
    scope.requestAnimationFrame(frame);
    clock.hold(true);
    const at = scope.performance.now();
    vi.advanceTimersByTime(60_000);
    expect(timer).not.toHaveBeenCalled();
    expect(frame).not.toHaveBeenCalled();
    expect(scope.performance.now()).toBe(at);
    expect(animation.pause).toHaveBeenCalledTimes(1);

    clock.hold(false);
    expect(animation.play).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(599);
    expect(frame).toHaveBeenCalledTimes(1);
    expect(timer).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(timer).toHaveBeenCalledTimes(1);
  });

  it('keeps a timer set while it is held', () => {
    const timer = vi.fn();
    clock.hold(true);
    scope.setTimeout(timer, 100);
    vi.advanceTimersByTime(1000);
    expect(timer).not.toHaveBeenCalled();
    clock.hold(false);
    vi.advanceTimersByTime(100);
    expect(timer).toHaveBeenCalledTimes(1);
  });

  it('runs faster on the way to the start', () => {
    const timer = vi.fn();
    clock.speed(10);
    scope.setTimeout(timer, 1000);
    vi.advanceTimersByTime(100);
    expect(timer).toHaveBeenCalledTimes(1);
    expect(animation.playbackRate).toBe(10);
    clock.speed(1);
    scope.setTimeout(timer, 1000);
    vi.advanceTimersByTime(999);
    expect(timer).toHaveBeenCalledTimes(1);
  });
});
