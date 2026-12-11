// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fieldToTop, keepTypingOnTop, ROOM_ABOVE, typingField } from './keyboard';

/** A visible part of the page that the test can shrink, as the keyboard does. */
function fakeView(height: number, offsetTop = 0) {
  const view = new EventTarget() as EventTarget & { height: number; offsetTop: number };
  view.height = height;
  view.offsetTop = offsetTop;
  return view;
}

const at = (element: Element, top: number) => {
  element.getBoundingClientRect = () => ({ top } as DOMRect);
};

let scrolled: number[];

beforeEach(() => {
  document.body.innerHTML = '';
  scrolled = [];
  window.scrollBy = ((options: ScrollToOptions) => scrolled.push(options.top!)) as typeof window.scrollBy;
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

describe('moving the field to the top', () => {
  it('scrolls the page so the field sits under the top of what is seen, with room for its label', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, 500);
    fieldToTop(field, fakeView(400, 30) as unknown as VisualViewport);
    expect(scrolled).toEqual([500 - 30 - ROOM_ABOVE]);
  });

  it('scrolls the sheet the field is in, not the page', () => {
    document.body.innerHTML = '<div id="sheet" style="overflow-y: auto"><input id="f" /></div>';
    const sheet = document.getElementById('sheet')!;
    Object.defineProperty(sheet, 'scrollHeight', { value: 2000 });
    Object.defineProperty(sheet, 'clientHeight', { value: 400 });
    at(sheet, 100);
    at(document.getElementById('f')!, 450);
    fieldToTop(document.getElementById('f')!, null);
    expect(sheet.scrollTop).toBe(450 - 100 - ROOM_ABOVE);
    expect(scrolled).toEqual([]);
  });

  it('leaves a field in a fixed layer that doesn\'t scroll where it is', () => {
    document.body.innerHTML = '<div style="position: fixed"><input id="f" /></div>';
    at(document.getElementById('f')!, 450);
    fieldToTop(document.getElementById('f')!, null);
    expect(scrolled).toEqual([]);
  });
});

describe('while the keyboard is up', () => {
  it('moves the field up when the keyboard comes, and not when only a browser bar changes the height', () => {
    document.body.innerHTML = '<input id="f" />';
    const field = document.getElementById('f')!;
    at(field, 500);
    const view = fakeView(800);
    const stop = keepTypingOnTop(view as unknown as VisualViewport);
    field.focus();
    view.height = 740;
    view.dispatchEvent(new Event('resize'));
    expect(scrolled).toEqual([]);
    view.height = 420;
    view.dispatchEvent(new Event('resize'));
    expect(scrolled).toEqual([500 - ROOM_ABOVE]);
    stop();
  });

  it('moves the next field up too when the focus goes to it with the keyboard still up', () => {
    document.body.innerHTML = '<input id="a" /><input id="b" />';
    const view = fakeView(420);
    const stop = keepTypingOnTop(view as unknown as VisualViewport);
    at(document.getElementById('b')!, 300);
    document.getElementById('b')!.focus();
    expect(scrolled).toEqual([300 - ROOM_ABOVE]);
    stop();
  });
});
