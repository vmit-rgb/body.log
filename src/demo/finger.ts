/*
 * The finger of a scene: it presses the app's own controls, nothing here
 * draws the interface. All motion is one frame loop with a slow start and a
 * slow end, so a move has no kick. The finger is on the glass only while it
 * has something to press.
 */

const FADE_MS = 180;
const PRESS_MS = 140;
/** How far the bar and the top edge reach over the page. */
const EDGE = { top: 60, bottom: 100 } as const;

/** Motion is off on this phone: only the end of the scene is wanted, at once. */
export const still = () => document.documentElement.hasAttribute('data-scene-still');

export const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** A wait that only exists to be seen. */
const beat = (ms: number) => (still() ? Promise.resolve() : sleep(ms));
/** Without motion nothing waits, yet the app still draws the next thing in its own time. */
export const settle = () => (still() ? sleep(80) : Promise.resolve());

let finger: HTMLElement | undefined;
let x = 0;
let y = 0;
let shown = false;

/** Puts the finger on the page, unseen until it has something to press. */
export function mountFinger(): void {
  finger = document.createElement('div');
  finger.className = 'scene-finger';
  document.body.append(finger);
}

export function need<T extends HTMLElement = HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`scene: ${selector} is missing`);
  return el;
}

/** Those that can be seen. */
export function seen(selector: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => el.offsetParent !== null);
}

export function byText(selector: string, text: string): HTMLElement {
  const el = seen(selector).find((one) => one.textContent!.trim().startsWith(text));
  if (!el) throw new Error(`scene: ${selector} «${text}» is missing`);
  return el;
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function run(ms: number, step: (part: number) => void): Promise<void> {
  if (still()) {
    step(1);
    return Promise.resolve();
  }
  return new Promise((done) => {
    let start: number | undefined;
    const frame = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / ms);
      step(ease(t));
      if (t < 1) requestAnimationFrame(frame);
      else done();
    };
    requestAnimationFrame(frame);
  });
}

export function place(nextX: number, nextY: number): void {
  x = nextX;
  y = nextY;
  if (finger) finger.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

export const fingerAt = () => ({ x, y });

/** The finger leaves the glass. */
export async function hide(): Promise<void> {
  if (!shown) return;
  shown = false;
  finger?.classList.remove('scene-finger--on', 'scene-finger--down');
  await beat(FADE_MS);
}

/** A wait with nobody touching the screen. */
export async function rest(ms: number): Promise<void> {
  const from = performance.now();
  await hide();
  await beat(Math.max(0, ms - (performance.now() - from)));
}

/** Comes in next to the control when it was away; from where it is otherwise. */
export async function moveTo(nextX: number, nextY: number): Promise<void> {
  if (!shown) {
    place(Math.min(innerWidth - 24, nextX + 36), Math.min(innerHeight - 24, nextY + 56));
    shown = true;
    if (!still()) finger?.classList.add('scene-finger--on');
  }
  const from = fingerAt();
  const far = Math.hypot(nextX - x, nextY - y);
  await run(Math.min(800, 320 + far * 1.2), (p) => {
    place(from.x + (nextX - from.x) * p, from.y + (nextY - from.y) * p);
  });
}

export function pointer(el: Element, type: string): void {
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    pointerType: 'touch',
    button: 0,
    clientX: x,
    clientY: y,
  }));
}

export function press(down: boolean): void {
  finger?.classList.toggle('scene-finger--down', down);
}

export async function glideTo(el: Element, gap: number): Promise<void> {
  const from = scrollY;
  const lowest = document.documentElement.scrollHeight - innerHeight;
  const goal = Math.max(0, Math.min(el.getBoundingClientRect().top + from - gap, lowest));
  const ms = Math.min(1000, 500 + Math.abs(goal - from) * 0.8);
  await run(ms, (p) => scrollTo(0, from + (goal - from) * p));
}

/** The nearest box around `el` that scrolls inside the page; null when only the page does. */
export function scrollerOf(el: Element): HTMLElement | null {
  let box = el.parentElement;
  while (box && box !== document.body && box !== document.documentElement) {
    const scrolls = /auto|scroll/.test(getComputedStyle(box).overflowY);
    if (scrolls && box.scrollHeight > box.clientHeight + 1) return box;
    box = box.parentElement;
  }
  return null;
}

/** A sheet that has grown scrolls inside itself. */
async function bringInSheet(el: Element): Promise<void> {
  const sheet = scrollerOf(el);
  if (!sheet) return;
  const lowest = Math.min(innerHeight, sheet.getBoundingClientRect().bottom);
  const by = el.getBoundingClientRect().bottom + 16 - lowest;
  if (by <= 0) return;
  await hide();
  const from = sheet.scrollTop;
  await run(500, (p) => {
    sheet.scrollTop = from + by * p;
  });
}

/** Only what lies under the page's edge is brought up; the bar stays where it is. */
export async function bring(el: Element): Promise<void> {
  if (el.closest('.bar')) return;
  if (el.closest('.filter-sheet, .export-sheet, .list-sheet, .text-edit, [role="dialog"]')) return bringInSheet(el);
  const r = el.getBoundingClientRect();
  if (r.top >= EDGE.top && r.bottom <= innerHeight - EDGE.bottom) return;
  await hide();
  await glideTo(el, innerHeight / 2 - r.height / 2);
}

export async function reach(el: Element): Promise<void> {
  await bring(el);
  const r = el.getBoundingClientRect();
  await moveTo(r.left + Math.min(r.width / 2, 130), r.top + r.height / 2);
}

export async function tap(el: HTMLElement): Promise<void> {
  await reach(el);
  press(true);
  pointer(el, 'pointerdown');
  await beat(PRESS_MS);
  pointer(el, 'pointerup');
  press(false);
  // a label's own click puts the focus into its field, and the browser then scrolls the page around the phone
  const target = el instanceof HTMLLabelElement && el.control ? el.control : el;
  target.click();
  await beat(160);
}

/** Letters come one after another, as from a keyboard. */
export async function type(field: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  await tap(field);
  await hide();
  for (let i = still() ? text.length : 1; i <= text.length; i++) {
    field.value = text.slice(0, i);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await beat(70);
  }
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await beat(260);
}

/** Puts a place on screen before anything plays; the last move goes up, so the bar is out. */
export function top(el: Element, gap = 12): void {
  const to = el.getBoundingClientRect().top + scrollY - gap;
  scrollTo(0, to + 60);
  requestAnimationFrame(() => scrollTo(0, to));
}
