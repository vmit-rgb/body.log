// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { wireSideScroll } from './side-scroll';

let field: HTMLInputElement;

const pointer = (type: string, x: number, y = 0, pointerType = 'touch') =>
  field.dispatchEvent(Object.assign(
    new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }),
    { pointerId: 1, pointerType },
  ));

beforeEach(() => {
  document.body.innerHTML = '<div id="root"><input class="name" value="мигдаль у молочному шоколаді з карамеллю" /></div>';
  field = document.querySelector('input')!;
  // jsdom lays nothing out: a field 200 px wide holding 600 px of text
  Object.defineProperty(field, 'clientWidth', { configurable: true, value: 200 });
  Object.defineProperty(field, 'scrollWidth', { configurable: true, value: 600 });
  wireSideScroll(document.querySelector<HTMLElement>('#root')!, '.name');
});

describe('a one-line field swiped sideways', () => {
  it('scrolls its text with the finger', () => {
    pointer('pointerdown', 300);
    pointer('pointermove', 280);
    pointer('pointermove', 180);
    expect(field.scrollLeft).toBe(120);
    pointer('pointerup', 180);
    pointer('pointermove', 100);
    expect(field.scrollLeft).toBe(120);
  });

  it('leaves an up-and-down swipe to the page', () => {
    pointer('pointerdown', 300, 0);
    pointer('pointermove', 290, 60);
    expect(field.scrollLeft).toBe(0);
  });

  it('leaves a mouse alone: it selects text there', () => {
    pointer('pointerdown', 300, 0, 'mouse');
    pointer('pointermove', 180, 0, 'mouse');
    expect(field.scrollLeft).toBe(0);
  });
});
