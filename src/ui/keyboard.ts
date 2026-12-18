import { moving } from './motion';

/*
 * With the phone's keyboard up, the text field being typed in stays in sight:
 * one the keyboard hides glides up just above it; one already seen stays where
 * it is. Taking every field to the top of the screen made it jump a long way.
 */

/** Fields that bring up the keyboard. */
const TYPED = [
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"])',
  'textarea',
].join(', ');
/** Fields whose panel already sits right above the keyboard (the search bar) keep their place. */
const OWN_PLACE = '[data-own-place]';
/** Room between the field and the keyboard (or the top of what is seen). */
export const ROOM = 8;
/** The visible part shrank by more than this: the keyboard is up, not a browser bar. */
const KEYBOARD_PX = 120;

/** The field being typed in, if any. */
export function typingField(doc: Document = document): HTMLElement | null {
  const focused = doc.activeElement;
  return focused instanceof HTMLElement && focused.matches(TYPED) && !focused.closest(OWN_PLACE) ? focused : null;
}

/**
 * What scrolls the field: the nearest parent that scrolls its own content (a sheet),
 * the page, or nothing when the field sits in a fixed layer that doesn't scroll.
 */
function scroller(element: HTMLElement): HTMLElement | 'page' | null {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    const { overflowY, position } = getComputedStyle(box);
    if ((overflowY === 'auto' || overflowY === 'scroll') && box.scrollHeight > box.clientHeight) return box;
    if (position === 'fixed') return null;
  }
  return 'page';
}

/** How far to scroll so `field` is inside `top`…`bottom`; 0 when it already is. */
function shiftInto(field: DOMRect, top: number, bottom: number): number {
  if (field.bottom > bottom - ROOM) return Math.min(field.bottom - (bottom - ROOM), field.top - (top + ROOM));
  if (field.top < top + ROOM) return field.top - (top + ROOM);
  return 0;
}

/** Scrolls the least that brings the field into what is seen, right above the keyboard when it was under it. */
export function fieldAboveKeyboard(field: HTMLElement, view: VisualViewport | null = window.visualViewport): void {
  const box = scroller(field);
  if (!box) return;
  const seenTop = view?.offsetTop ?? 0;
  const seenBottom = view ? view.offsetTop + view.height : innerHeight;
  const area = box === 'page' ? null : box.getBoundingClientRect();
  const top = area ? Math.max(area.top, seenTop) : seenTop;
  const bottom = area ? Math.min(area.bottom, seenBottom) : seenBottom;
  const shift = shiftInto(field.getBoundingClientRect(), top, bottom);
  if (shift === 0) return;
  const options: ScrollToOptions = { top: shift, behavior: moving() ? 'smooth' : 'auto' };
  if (box === 'page') window.scrollBy(options);
  else box.scrollBy(options);
}

/** Keeps the field being typed in seen while the keyboard is up. Returns the way to stop. */
export function keepTypingInSight(view: VisualViewport | null = window.visualViewport): () => void {
  if (!view) return () => {};
  const keyboardUp = () => window.innerHeight - view.height > KEYBOARD_PX;
  // after the layout settles: sheets resize to the visible part on the same event
  const lift = () => requestAnimationFrame(() => {
    const field = typingField();
    if (field && keyboardUp()) fieldAboveKeyboard(field, view);
  });
  view.addEventListener('resize', lift);
  document.addEventListener('focusin', lift);
  return () => {
    view.removeEventListener('resize', lift);
    document.removeEventListener('focusin', lift);
  };
}
