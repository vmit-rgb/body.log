/*
 * A one-line field whose text is longer than the field scrolls it with a
 * sideways swipe of the finger, as in an ordinary field, also on phones whose
 * browser leaves such a field still. Up and down stays the page's
 * (`touch-action: pan-y` on the field); a mouse selects text as usual.
 */

/** Sideways this far, and more than up or down, before the text moves. */
const START_PX = 8;

export function wireSideScroll(root: HTMLElement, selector: string): void {
  root.addEventListener('pointerdown', (down) => {
    if (down.pointerType !== 'touch') return;
    const field = (down.target as Element).closest<HTMLInputElement>(selector);
    if (!field || field.scrollWidth <= field.clientWidth) return;
    const from = field.scrollLeft;
    let sliding = false;
    const move = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      const dx = event.clientX - down.clientX;
      if (!sliding && Math.abs(dx) > START_PX && Math.abs(dx) > Math.abs(event.clientY - down.clientY)) sliding = true;
      if (sliding) field.scrollLeft = from - dx;
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', end);
      root.removeEventListener('pointercancel', end);
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
  });
}
