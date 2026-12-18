// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fieldAboveKeyboard, keepTypingInSight, ROOM, typingField } from './keyboard';

/** A visible part of the page that the test can shrink, as the keyboard does. */
function fakeView(height: number, offsetTop = 0) {
  const view = new EventTarget() as EventTarget & { height: number; offsetTop: number };
  view.height = height;
  view.offsetTop = offsetTop;
  return view;
}

/** Where an element is on screen: its top, 48 px tall unless said. */
const at = (element: Element, top: number, height = 48) => {
  element.getBoundingClientRect = () => ({ top, bottom: top + height, height } as DOMRect);
};

let scrolled: ScrollToOptions[];
const moves = () => scrolled.map((options) => options.top);

beforeEach(() => {
  document.body.innerHTML = '';
  scrolled = [];
  window.scrollBy = ((options: ScrollToOptions) => scrolled.push(options)) as typeof window.scrollBy;
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    run(0);
    return 0;
  });
  vi.stubGlobal('innerHeight', 800);
});

afterEach(() => vi.unstubAllGlobals());

describe('the field being typed in', () => {
  it('is a text field or a text area, never a checkbox or a field in the search bar', () => {
    document.body.innerHTML = `
      <input id="text" /><textarea id="note"></textarea><input id="box" type="checkbox" />
      <div data-own-place><input id="search" type="search" /></div>`;
    const focus = (id: string) => {
      document.getElementById(id)!.focus();
      return typingField()?.id ?? null;
    };
    expect([focus('text'), focus('note'), focus('box'), focus('search')]).toEqual(['text', 'note', null, null]);
  });
});

describe('bringing the field above the keyboard', () => {
  it('scrolls the page just enough that a field under the keyboard sits right above it', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, 500);
    fieldAboveKeyboard(field, fakeView(400, 30) as unknown as VisualViewport);
    // seen: 30…430; the field's bottom (548) goes to 430 − ROOM
    expect(moves()).toEqual([548 - 430 + ROOM]);
  });

  it('glides there with the motion of the app, and jumps when motion is off', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, 500);
    fieldAboveKeyboard(field, fakeView(400) as unknown as VisualViewport);
    expect(scrolled[0]!.behavior).toBe('smooth');
    document.documentElement.setAttribute('data-no-motion', '');
    fieldAboveKeyboard(field, fakeView(400) as unknown as VisualViewport);
    expect(scrolled[1]!.behavior).toBe('auto');
    document.documentElement.removeAttribute('data-no-motion');
  });

  it('leaves a field already in sight where it is, never pulling it to the top', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, 200);
    fieldAboveKeyboard(field, fakeView(400) as unknown as VisualViewport);
    expect(scrolled).toEqual([]);
  });

  it('brings a field above what is seen down into sight', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, -100);
    fieldAboveKeyboard(field, fakeView(400) as unknown as VisualViewport);
    expect(moves()).toEqual([-100 - ROOM]);
  });

  it('scrolls the sheet the field is in, not the page', () => {
    document.body.innerHTML = '<div id="sheet" style="overflow-y: auto"><input id="f" /></div>';
    const sheet = document.getElementById('sheet')!;
    Object.defineProperty(sheet, 'scrollHeight', { value: 2000 });
    Object.defineProperty(sheet, 'clientHeight', { value: 600 });
    const by = vi.fn();
    sheet.scrollBy = by as typeof sheet.scrollBy;
    at(sheet, 100, 600);
    at(document.getElementById('f')!, 450);
    fieldAboveKeyboard(document.getElementById('f')!, fakeView(420) as unknown as VisualViewport);
    // the sheet goes under the keyboard too: what is seen of it ends at 420
    expect(by).toHaveBeenCalledWith({ top: 498 - 420 + ROOM, behavior: 'smooth' });
    expect(scrolled).toEqual([]);
  });

  it('leaves a field in a fixed layer that doesn\'t scroll where it is', () => {
    document.body.innerHTML = '<div style="position: fixed"><input id="f" /></div>';
    at(document.getElementById('f')!, 450);
    fieldAboveKeyboard(document.getElementById('f')!, fakeView(400) as unknown as VisualViewport);
    expect(scrolled).toEqual([]);
  });
});

describe('while the keyboard is up', () => {
  it('moves a hidden field up when the keyboard comes, and not when only a browser bar changes the height', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, 500);
    const view = fakeView(800);
    const stop = keepTypingInSight(view as unknown as VisualViewport);
    field.focus();
    view.height = 740;
    view.dispatchEvent(new Event('resize'));
    expect(scrolled).toEqual([]);
    view.height = 420;
    view.dispatchEvent(new Event('resize'));
    expect(moves()).toEqual([548 - 420 + ROOM]);
    stop();
  });

  it('moves the next field up too when the focus goes to it with the keyboard still up', () => {
    document.body.innerHTML = '<input id="a" /><input id="b" />';
    const view = fakeView(420);
    const stop = keepTypingInSight(view as unknown as VisualViewport);
    at(document.getElementById('b')!, 400);
    document.getElementById('b')!.focus();
    expect(moves()).toEqual([448 - 420 + ROOM]);
    stop();
  });
});
