import { iconSvg } from './icons';
import { FOLD, glyphs, play, SPATIAL, stagger, whenDone } from './motion';

const TRIGGER = 'button.accordion[aria-controls]';
/** «як робити» and other small ones drop in instead of growing. */
const SMALL = '.accordion--mini, .ex-check__more';

function iconOf(trigger: HTMLButtonElement): HTMLElement {
  let icon = trigger.querySelector<HTMLElement>('.accordion__icon');
  if (!icon) {
    icon = document.createElement('span');
    icon.className = 'accordion__icon';
    trigger.append(icon);
  }
  return icon;
}

function setIcon(trigger: HTMLButtonElement, expanded: boolean): void {
  iconOf(trigger).innerHTML = iconSvg(expanded ? 'remove' : 'add');
}

/** The glint: a faint gradient jumps from the title onto the body and runs down with it (opening only; closing is Material 3). */
function glint(trigger: HTMLElement, panel: HTMLElement): void {
  const host = panel.parentElement;
  if (!host) return;
  const top = trigger.offsetHeight;
  const bottom = Math.max(top, host.offsetHeight - 30);
  const light = document.createElement('span');
  light.className = 'fx-glint';
  light.setAttribute('aria-hidden', 'true');
  host.classList.add('fx-glint-host');
  host.append(light);
  const run = play(light, [{ transform: 'translateY(0)', opacity: 0.9 }, { transform: `translateY(${top}px)`, opacity: 1, offset: 0.12 }, { transform: `translateY(${bottom}px)`, opacity: 0 }], SPATIAL.default);
  whenDone(run, () => {
    light.remove();
    if (!host.querySelector('.fx-glint')) host.classList.remove('fx-glint-host');
  });
}

/**
 * A body at its full height and folded away. Folded, it also takes back the
 * gap its parent keeps before it and its own padding: otherwise those few
 * pixels stay while it folds and vanish in one frame when it hides.
 */
export function foldFrames(panel: HTMLElement): { readonly full: Keyframe; readonly folded: Keyframe } {
  const own = getComputedStyle(panel);
  const parent = panel.parentElement ? getComputedStyle(panel.parentElement) : null;
  const gapped = parent !== null && /flex|grid/.test(parent.display) && panel.previousElementSibling !== null;
  const gap = gapped ? parseFloat(parent.rowGap) || 0 : 0;
  return {
    full: {
      height: `${panel.offsetHeight || panel.scrollHeight}px`, minHeight: own.minHeight,
      marginTop: '0px', paddingTop: own.paddingTop, paddingBottom: own.paddingBottom,
    },
    folded: { height: '0px', minHeight: '0px', marginTop: `${-gap}px`, paddingTop: '0px', paddingBottom: '0px' },
  };
}

function open(trigger: HTMLButtonElement, panel: HTMLElement): void {
  if (trigger.matches(SMALL)) {
    play(panel, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], SPATIAL.default);
    return;
  }
  panel.style.overflow = 'hidden';
  const { full, folded } = foldFrames(panel);
  const grow = play(panel, [folded, full], SPATIAL.default);
  whenDone(grow, () => panel.style.removeProperty('overflow'));
  stagger(panel);
  glint(trigger, panel);
}

/** Room left above a title brought back on screen. */
const TITLE_GAP = 8;

/**
 * The lowest point the page keeps for now, in page pixels from its top. A fold
 * near the end of the page needs it: without it the page would end above
 * where the title has to stand.
 */
let floor = 0;
/** Bodies folding now: until they are done, the page's own length is not its final one. */
let folding = 0;

/** The page's own bottom, without the kept room. */
const contentBottom = () => document.body.offsetHeight;

/** The room shrinks with every scroll up and goes once the content reaches as far. */
function melt(): void {
  const root = document.documentElement;
  floor = Math.min(floor, scrollY + innerHeight);
  if (folding === 0 && floor <= contentBottom()) {
    removeEventListener('scroll', melt);
    root.style.removeProperty('min-height');
    return;
  }
  root.style.minHeight = `${floor}px`;
}

/**
 * Keeps the page at least `bottom` long. The room under the content melts as
 * the page is scrolled up, so nothing on screen ever moves for it.
 */
function keepFloor(bottom: number): void {
  floor = Math.max(bottom, document.documentElement.style.minHeight ? floor : 0);
  addEventListener('scroll', melt, { passive: true });
  melt();
}

/**
 * Where the page stands when the body has folded. The title is the anchor: on
 * screen, it stays where it is; above the screen, it comes to the top. Read
 * with the body gone for a moment, so the page's new length is known.
 */
function landing(trigger: HTMLElement, panel: HTMLElement): number {
  // laid out first: a closed title can show a line under it, and the browser
  // keeps what is on screen in place for it by scrolling
  const top = trigger.getBoundingClientRect().top;
  const from = scrollY;
  const to = top >= 0 ? from : Math.max(0, from + top - TITLE_GAP);
  panel.hidden = true;
  const short = to > 0 && to + innerHeight > contentBottom();
  panel.hidden = false;
  if (short) keepFloor(to + innerHeight);
  // the page was shorter for a moment, and the browser may have pulled it up
  if (scrollY !== from) globalThis.scrollTo?.({ top: from, behavior: 'instant' });
  return to;
}

/**
 * Brings the page from where it is to `to` in step with the fold: each frame
 * goes as far as the body has folded, so the title comes down while what is
 * under it comes up, in one move. Returns what stops it.
 */
function ride(panel: HTMLElement, to: number): () => void {
  const from = scrollY;
  const full = panel.getBoundingClientRect().height;
  if (from === to || full === 0) return () => {};
  let frame = 0;
  const step = () => {
    // home drawn anew mid-fold: this body is gone, and the page is the reader's again
    if (!panel.isConnected) return;
    const folded = Math.min(1, Math.max(0, 1 - panel.getBoundingClientRect().height / full));
    globalThis.scrollTo?.({ top: from + (to - from) * folded, behavior: 'instant' });
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/**
 * Closing: the body folds up under its title (the fold time, Material 3
 * spatial curve); what is in it is cut by the body's edge, nothing fades over
 * the new layout. The title holds the page (see `landing`).
 */
function close(trigger: HTMLButtonElement, panel: HTMLElement, appeared: readonly HTMLElement[] = []): void {
  const root = document.documentElement;
  folding += 1;
  const to = landing(trigger, panel);
  panel.style.overflow = 'hidden';
  const { full, folded } = foldFrames(panel);
  const fold = play(panel, [full, folded], { ...FOLD, fill: 'forwards' });
  appeared.forEach(growIn);
  const stop = fold ? ride(panel, to) : () => {};
  whenDone(fold, () => {
    stop();
    folding -= 1;
    panel.style.removeProperty('overflow');
    // tapped again while folding: it stays open
    if (trigger.getAttribute('aria-expanded') !== 'true') {
      fold?.cancel();
      panel.hidden = true;
      if (panel.isConnected && scrollY !== to) globalThis.scrollTo?.({ top: to, behavior: 'instant' });
    }
    if (root.style.minHeight) melt();
  });
}

/** What stands between a title and its body, outside the title. */
function between(trigger: HTMLElement, panel: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  let at = panel.previousElementSibling;
  for (; at instanceof HTMLElement && !at.contains(trigger); at = at.previousElementSibling) found.push(at);
  return found;
}

const drawn = (el: HTMLElement) => el.getClientRects().length > 0;

function toggle(root: HTMLElement, trigger: HTMLButtonElement): boolean {
  const id = trigger.getAttribute('aria-controls');
  const panel = root.querySelector<HTMLElement>(`#${id}`);
  if (!panel) throw new Error(`accordion: panel #${id} is missing`);
  const expanded = trigger.getAttribute('aria-expanded') !== 'true';
  // a closed section shows a line under its title: it grows in with the fold
  const before = expanded ? [] : between(trigger, panel).filter(drawn);
  trigger.setAttribute('aria-expanded', String(expanded));
  panel.getAnimations?.().forEach((run) => run.cancel());
  if (expanded) {
    panel.hidden = false;
    open(trigger, panel);
  } else {
    close(trigger, panel, between(trigger, panel).filter((el) => drawn(el) && !before.includes(el)));
  }
  setIcon(trigger, expanded);
  // + turns into − through ASCII frames, like the checkbox
  glyphs(iconOf(trigger), expanded ? ['*', '=', '-'] : ['=', '*', '+']);
  return expanded;
}

/**
 * An accordion drawn closed folds before the eyes, as if just closed (a
 * warm-up level done, MICROINTERACTIONS.md). `scrolled` is where the page was
 * before it was drawn: drawn closed, a short page may have been pulled up.
 * Without motion it closes at once, by the same rules for the title.
 */
export function foldShut(trigger: HTMLButtonElement, scrolled = scrollY): void {
  const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
  if (!panel || !panel.hidden || trigger.getAttribute('aria-expanded') === 'true') return;
  panel.hidden = false;
  if (scrollY !== scrolled) globalThis.scrollTo?.({ top: scrolled, behavior: 'instant' });
  // what the closed accordion shows under it («зняти позначку з рівня») grows in
  // as the body folds, so the rows below move once, smoothly, not down and then up
  const siblings = [...(panel.parentElement?.children ?? [])];
  const after = siblings.slice(siblings.indexOf(panel) + 1).filter((el): el is HTMLElement => el instanceof HTMLElement);
  close(trigger, panel, after);
}

/** Something a closed accordion shows grows in, in the fold time, cut by its own edge. */
function growIn(el: HTMLElement): void {
  const { full, folded } = foldFrames(el);
  const grow = play(el, [folded, full], FOLD);
  if (!grow) return;
  el.style.overflow = 'hidden';
  whenDone(grow, () => el.style.removeProperty('overflow'));
}

export type OnToggle = (trigger: HTMLButtonElement, expanded: boolean) => void;

/**
 * Accordions (Figma `accordion/trigger`): a button with aria-expanded and
 * aria-controls opens and closes its panel inside `root` and swaps + for −.
 * `onToggle` hears every change, e.g. to remember it.
 * The browser's scroll anchoring is off on them and their screen: it keeps
 * whatever it picked on screen in place, inside or under a folding body, and
 * so pulled the page against the fold. Switched off at the moment of a tap,
 * it still used the anchor it had picked before.
 */
export function wireAccordions(root: HTMLElement, onToggle: OnToggle = () => {}): void {
  for (const host of [root, root.closest<HTMLElement>('.screen')]) host?.style.setProperty('overflow-anchor', 'none');
  for (const trigger of root.querySelectorAll<HTMLButtonElement>(TRIGGER)) {
    setIcon(trigger, trigger.getAttribute('aria-expanded') === 'true');
  }
  root.addEventListener('click', (event) => {
    // every click target inside root is an element
    const trigger = (event.target as Element).closest<HTMLButtonElement>(TRIGGER);
    if (trigger && !trigger.disabled) onToggle(trigger, toggle(root, trigger));
  });
}
