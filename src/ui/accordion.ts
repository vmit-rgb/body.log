import { iconSvg } from './icons';
import { EFFECTS, glyphs, moving, play, SPATIAL, stagger, whenDone } from './motion';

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
 * The title stays where it is while the body folds under it; when it is above
 * the screen (closed from the bottom, a level done after a long list), the
 * page rides up to it with the fold. Without motion: a jump, no ride.
 */
function keepTitleInSight(trigger: HTMLElement): void {
  const top = trigger.getBoundingClientRect().top;
  if (top >= 0) return;
  globalThis.scrollTo?.({ top: Math.max(0, scrollY + top - TITLE_GAP), behavior: moving() ? 'smooth' : 'auto' });
}

/** What is under a body on the page, and where it is on screen now. */
interface Below { readonly el: HTMLElement; readonly top: number }

/** The first shown element after `panel` and outside it: what moves when the body folds. */
function belowOf(panel: HTMLElement): Below | null {
  for (let at: Element | null = panel; at && at !== document.body; at = at.parentElement) {
    for (let next = at.nextElementSibling; next; next = next.nextElementSibling) {
      if (next instanceof HTMLElement && next.getClientRects().length) return { el: next, top: next.getBoundingClientRect().top };
    }
  }
  return null;
}

/**
 * A body folding while its title is above the screen (closed from its bottom,
 * a level done after a long list): what is under it stays where the eyes are,
 * frame by frame, and the title comes down into sight. Riding the page up to
 * the title at the same time moved everything up with the fold and back down
 * with the ride, and the browser's own scroll anchoring pulled it again
 * mid-way. Returns what to call when the fold is over.
 */
function holdBelow({ el, top }: Below): () => void {
  const root = document.documentElement;
  root.style.overflowAnchor = 'none';
  const hold = () => {
    const moved = el.getBoundingClientRect().top - top;
    if (Math.abs(moved) >= 0.5) globalThis.scrollBy?.(0, moved);
  };
  let frame = 0;
  const tick = () => {
    hold();
    frame = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(frame);
    hold();
    root.style.removeProperty('overflow-anchor');
  };
}

/**
 * Closing, by Material 3 (Olesia, 2026-11-29): the rows fade out together
 * (fast effects), the body folds up under its title at once
 * (default spatial); the panel hides only at the end. `below` is measured
 * before the title changed: a closed title can show a line under it.
 */
function close(trigger: HTMLButtonElement, panel: HTMLElement, below = belowOf(panel)): void {
  const release = trigger.getBoundingClientRect().top < 0 && below ? holdBelow(below) : null;
  if (!release) keepTitleInSight(trigger);
  const rows = [...panel.children].slice(0, 12);
  const leaving = rows.map((row) => play(row, [{ opacity: 1 }, { opacity: 0 }], { ...EFFECTS.fast, fill: 'forwards' }));
  panel.style.overflow = 'hidden';
  const { full, folded } = foldFrames(panel);
  const fold = trigger.matches(SMALL)
    ? play(panel, [{ opacity: 1 }, { opacity: 0 }], { ...EFFECTS.fast, fill: 'forwards' })
    : play(panel, [full, folded], { ...SPATIAL.default, fill: 'forwards' });
  whenDone(fold, () => {
    panel.style.removeProperty('overflow');
    leaving.forEach((run) => run?.cancel());
    // tapped again while folding: it stays open
    if (trigger.getAttribute('aria-expanded') === 'true') return release?.();
    fold?.cancel();
    panel.hidden = true;
    if (!release) return;
    release();
    // a short body over a long way: the title may still be above the screen
    keepTitleInSight(trigger);
  });
}

function toggle(root: HTMLElement, trigger: HTMLButtonElement): boolean {
  const id = trigger.getAttribute('aria-controls');
  const panel = root.querySelector<HTMLElement>(`#${id}`);
  if (!panel) throw new Error(`accordion: panel #${id} is missing`);
  const expanded = trigger.getAttribute('aria-expanded') !== 'true';
  const below = expanded ? null : belowOf(panel);
  trigger.setAttribute('aria-expanded', String(expanded));
  panel.getAnimations?.().forEach((run) => run.cancel());
  if (expanded) {
    panel.hidden = false;
    open(trigger, panel);
  } else {
    close(trigger, panel, below);
  }
  setIcon(trigger, expanded);
  // + turns into − through ASCII frames, like the checkbox
  glyphs(iconOf(trigger), expanded ? ['*', '=', '-'] : ['=', '*', '+']);
  return expanded;
}

/**
 * An accordion drawn closed folds before the eyes, as if just closed (a
 * warm-up level done, MICROINTERACTIONS.md). Nothing to see without motion.
 */
export function foldShut(trigger: HTMLButtonElement): void {
  const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
  if (!panel || !panel.hidden || trigger.getAttribute('aria-expanded') === 'true' || !moving()) return;
  panel.hidden = false;
  close(trigger, panel);
  // what the closed accordion shows under it («зняти позначку з рівня») grows in
  // as the body folds, so the rows below move once, smoothly, not down and then up
  for (let next = panel.nextElementSibling; next instanceof HTMLElement; next = next.nextElementSibling) {
    const below = next;
    const { full, folded } = foldFrames(below);
    const grow = play(below, [folded, full], SPATIAL.default);
    below.style.overflow = 'hidden';
    whenDone(grow, () => below.style.removeProperty('overflow'));
  }
}

export type OnToggle = (trigger: HTMLButtonElement, expanded: boolean) => void;

/**
 * Accordions (Figma `accordion/trigger`): a button with aria-expanded and
 * aria-controls opens and closes its panel inside `root` and swaps + for −.
 * `onToggle` hears every change, e.g. to remember it.
 */
export function wireAccordions(root: HTMLElement, onToggle: OnToggle = () => {}): void {
  for (const trigger of root.querySelectorAll<HTMLButtonElement>(TRIGGER)) {
    setIcon(trigger, trigger.getAttribute('aria-expanded') === 'true');
  }
  root.addEventListener('click', (event) => {
    // every click target inside root is an element
    const trigger = (event.target as Element).closest<HTMLButtonElement>(TRIGGER);
    if (trigger && !trigger.disabled) onToggle(trigger, toggle(root, trigger));
  });
}
