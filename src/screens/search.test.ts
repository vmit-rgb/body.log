// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { fitAboveKeyboard } from './search';

/* М1 (Olesia, 2026-11-29): «щоб у панелі влазило хоча б два результати», «список зараз зовсім не гортається». */

class FakeView extends EventTarget {
  offsetTop = 0;
  height = innerHeight;
  move(height: number, offsetTop = 0): void {
    this.height = height;
    this.offsetTop = offsetTop;
    this.dispatchEvent(new Event('resize'));
  }
}

const view = () => new FakeView() as unknown as VisualViewport & FakeView;

function panel(): HTMLElement {
  document.body.insertAdjacentHTML('beforeend', '<div class="search"></div>');
  return document.body.lastElementChild as HTMLElement;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the search panel and the phone keyboard', () => {
  it('without the keyboard leaves the place to the CSS (over the bar)', () => {
    const el = panel();
    fitAboveKeyboard(el, view());
    expect(el.style.bottom).toBe('');
    expect(el.style.maxHeight).toBe('');
  });

  it('with the keyboard up sits right above it and is no taller than what is seen', () => {
    const el = panel();
    const v = view();
    fitAboveKeyboard(el, v);
    v.move(innerHeight - 300);
    expect(el.style.bottom).toBe('300px');
    expect(el.style.maxHeight).toBe(`${innerHeight - 300 - 16}px`);
    v.move(innerHeight);
    expect(el.style.bottom).toBe('');
    expect(el.style.maxHeight).toBe('');
  });

  it('follows a page the phone scrolled up under the keyboard (iPhone)', () => {
    const el = panel();
    const v = view();
    fitAboveKeyboard(el, v);
    v.move(innerHeight - 300, 100);
    expect(el.style.bottom).toBe('200px');
  });

  it('stops following once the panel is gone', () => {
    const el = panel();
    const v = view();
    fitAboveKeyboard(el, v);
    el.remove();
    v.move(innerHeight - 300);
    expect(el.style.bottom).toBe('');
  });
});
