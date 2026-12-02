// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sceneDiary, sceneStorage } from '../demo/diary';
import { SCENES } from '../demo/names';
import { parseDiary } from '../domain/diary';
import { useLang } from '../i18n/lang';
import { ANSWERS } from './answers';
import { NEWS } from './news';
import { phoneMarkup, scenesFrom, wireScenes } from './scene-phone';

/** Every observer, to say what is on screen. */
const observers: { callback: IntersectionObserverCallback; target?: Element }[] = [];

class FakeObserver {
  private readonly own: (typeof observers)[number];
  constructor(callback: IntersectionObserverCallback) {
    this.own = { callback };
    observers.push(this.own);
  }
  observe(target: Element) {
    this.own.target = target;
  }
  disconnect() {
    delete this.own.target;
  }
}

function onScreen(yes: boolean): void {
  for (const { callback, target } of observers) {
    if (!target) continue;
    const entry = { target, isIntersecting: yes, intersectionRatio: yes ? 1 : 0 } as unknown as IntersectionObserverEntry;
    callback([entry], {} as IntersectionObserver);
  }
}

describe('a phone that plays a scene', () => {
  let box: HTMLElement;
  const frames = () => [...box.querySelectorAll('iframe')];
  const stage = () => box.querySelector<HTMLElement>('.stage')!;
  const says = (scene: string) => {
    const source = frames().at(-1)!.contentWindow;
    dispatchEvent(new MessageEvent('message', { data: { scene }, source }));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    observers.length = 0;
    scenesFrom('https://example.org/assets/app-1.js');
    document.body.innerHTML = phoneMarkup('check');
    box = document.querySelector<HTMLElement>('.help-scene')!;
    wireScenes(document);
  });
  afterEach(() => {
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('has no frame until it is near the screen, and none once it is gone', () => {
    expect(frames()).toHaveLength(0);
    onScreen(true);
    expect(frames()).toHaveLength(1);
    onScreen(false);
    expect(frames()).toHaveLength(0);
  });

  it('gives the frame no address: the service worker must not answer it with the person’s app', () => {
    onScreen(true);
    const [frame] = frames();
    expect(frame!.getAttribute('src')).toBeNull();
    expect(frame!.srcdoc).toContain('src="https://example.org/assets/app-1.js"');
    expect(frame!.dataset.scene).toBe('check');
  });

  it('plays again after the end, the new round over the last picture of the old one', () => {
    onScreen(true);
    says('ready');
    says('ended');
    vi.advanceTimersByTime(300);
    expect(frames()).toHaveLength(2);
    says('ready');
    vi.advanceTimersByTime(240);
    expect(frames()).toHaveLength(1);
  });

  it('a tap on the phone holds it, and another lets it go on', () => {
    onScreen(true);
    says('ready');
    const post = vi.spyOn(frames()[0]!.contentWindow!, 'postMessage');
    stage().click();
    expect(stage().getAttribute('aria-pressed')).toBe('true');
    expect(post).toHaveBeenLastCalledWith({ hold: true }, expect.anything());
    stage().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(stage().getAttribute('aria-pressed')).toBe('false');
    expect(post).toHaveBeenLastCalledWith({ hold: false }, expect.anything());
  });

  it('a held one keeps its place off screen and starts no new round', () => {
    onScreen(true);
    says('ready');
    stage().click();
    says('ended');
    vi.advanceTimersByTime(5000);
    onScreen(false);
    expect(frames()).toHaveLength(1);
  });

  it('goes away when its scene can’t play, and the text stays', () => {
    onScreen(true);
    says('failed');
    expect(box.isConnected).toBe(false);
  });

  it('keeps the last picture when a later round does not load', () => {
    onScreen(true);
    says('ready');
    says('ended');
    vi.advanceTimersByTime(300 + 12_000);
    expect(box.isConnected).toBe(true);
    expect(frames()).toHaveLength(1);
  });
});

describe('the scenes', () => {
  afterEach(() => useLang('uk'));

  it('are all shown somewhere in the help', () => {
    const used = [
      ...ANSWERS.flatMap((group) => group.items.map((answer) => answer.scene)),
      ...NEWS.flatMap((version) => (version.large ?? []).map((change) => change.scene)),
    ];
    expect(SCENES.filter((scene) => !used.includes(scene))).toEqual([]);
  });

  it('play on a diary that reads, in both languages', () => {
    expect(parseDiary(sceneDiary(false))).not.toBeNull();
    useLang('en');
    const english = sceneDiary(true);
    expect(parseDiary(english)).not.toBeNull();
    expect(english).not.toMatch(/[а-яіїєґ]/i);
  });

  it('keep their things in memory, away from the phone’s storage', () => {
    localStorage.clear();
    const storage = sceneStorage();
    storage.setItem('diary', 'scene');
    expect(storage.getItem('diary')).toBe('scene');
    expect(localStorage).toHaveLength(0);
  });
});
