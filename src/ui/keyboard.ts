/*
 * With the phone's keyboard up, the text field being typed in moves to the top
 * of what is still visible, with room for its label above it, instead of
 * hiding low, right over the keyboard.
 */

/** Fields that bring up the keyboard. */
const TYPED = [
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"])',
  'textarea',
].join(', ');
/** Fields whose panel already sits right above the keyboard (the search bar) keep their place. */
const OWN_PLACE = '[data-own-place]';
/** Room above the field, so its label stays in sight. */
export const ROOM_ABOVE = 40;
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

/** Scrolls so the field's top is `ROOM_ABOVE` under the top of what is seen. */
export function fieldToTop(field: HTMLElement, view: VisualViewport | null = window.visualViewport): void {
  const box = scroller(field);
  const top = field.getBoundingClientRect().top;
  if (box === 'page') window.scrollBy({ top: top - (view?.offsetTop ?? 0) - ROOM_ABOVE });
  else if (box) box.scrollTop += top - box.getBoundingClientRect().top - ROOM_ABOVE;
}

/** Keeps the field being typed in at the top while the keyboard is up. Returns the way to stop. */
export function keepTypingOnTop(view: VisualViewport | null = window.visualViewport): () => void {
  if (!view) return () => {};
  const keyboardUp = () => window.innerHeight - view.height > KEYBOARD_PX;
  // after the layout settles: sheets resize to the visible part on the same event
  const lift = () => requestAnimationFrame(() => {
    const field = typingField();
    if (field && keyboardUp()) fieldToTop(field, view);
  });
  view.addEventListener('resize', lift);
  document.addEventListener('focusin', lift);
  return () => {
    view.removeEventListener('resize', lift);
    document.removeEventListener('focusin', lift);
  };
}
