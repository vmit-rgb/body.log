// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { foldShut, wireAccordions } from './accordion';
import { fakeAnimate } from './test-animate';
import { FOLD, SPATIAL } from './motion';

describe('accordion', () => {
  let root: HTMLElement;
  const trigger = () => root.querySelector<HTMLButtonElement>('#t')!;
  const panel = () => root.querySelector<HTMLElement>('#p')!;

  beforeEach(() => {
    root = document.createElement('div');
    root.innerHTML = `
      <button id="t" type="button" class="accordion" aria-expanded="false" aria-controls="p">
        <span class="accordion__title">вправи</span>
      </button>
      <div id="p" hidden>зміст</div>`;
    wireAccordions(root);
  });

  it('shows + while closed', () => {
    expect(trigger().querySelector('.accordion__icon')!.innerHTML).toContain('M14.1191');
  });

  it('opens the panel on tap and shows −', () => {
    trigger().click();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(panel().hidden).toBe(false);
    expect(trigger().querySelector('.accordion__icon')!.innerHTML).not.toContain('M14.1191');
  });

  it('closes it again on the second tap', () => {
    trigger().click();
    trigger().click();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(panel().hidden).toBe(true);
  });

  it('tells who listens about every change', () => {
    const heard: [string, boolean][] = [];
    const other = document.createElement('div');
    other.innerHTML = root.innerHTML;
    wireAccordions(other, (button, expanded) => heard.push([button.id, expanded]));
    other.querySelector<HTMLButtonElement>('#t')!.click();
    other.querySelector<HTMLButtonElement>('#t')!.click();
    expect(heard).toEqual([['t', true], ['t', false]]);
  });

  it('ignores taps outside the triggers', () => {
    panel().click();
    expect(panel().hidden).toBe(true);
  });

  it('does nothing for a disabled trigger', () => {
    trigger().disabled = true;
    trigger().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(panel().hidden).toBe(true);
  });

  it('turns the browser\'s scroll anchoring off on its container and screen, before any tap', () => {
    const screen = document.createElement('div');
    screen.className = 'screen';
    screen.append(root);
    wireAccordions(root);
    expect(root.style.overflowAnchor).toBe('none');
    expect(screen.style.overflowAnchor).toBe('none');
  });

  it('says which panel is missing instead of failing silently', () => {
    const errors: string[] = [];
    const listen = (event: ErrorEvent) => {
      errors.push(event.message);
      event.preventDefault();
    };
    window.addEventListener('error', listen);
    panel().remove();
    trigger().click();
    window.removeEventListener('error', listen);
    expect(errors).toEqual(['accordion: panel #p is missing']);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('accordion in motion (MICROINTERACTIONS.md)', () => {
  let fake: ReturnType<typeof fakeAnimate>;
  let root: HTMLElement;
  const trigger = () => root.querySelector<HTMLButtonElement>('.accordion')!;
  const panel = () => root.querySelector<HTMLElement>('#p')!;
  const icon = () => trigger().querySelector<HTMLElement>('.accordion__icon')!;
  const rows = () => [...panel().children];

  function mount(kind: string): void {
    root.innerHTML = `
      <section><button type="button" class="ctl accordion ${kind}" aria-expanded="false" aria-controls="p">вправи</button>
      <div id="p" hidden><p>1</p><p>2</p><p>3</p></div></section>`;
    wireAccordions(root);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    fake = fakeAnimate();
    root = document.createElement('div');
    document.body.append(root);
    mount('accordion--section');
  });
  afterEach(() => {
    // a fold left running would keep the page's scroll anchoring off for the next test
    fake.finishAll();
    fake.restore();
    root.remove();
    vi.useRealTimers();
  });

  it('opens: the body grows on the default spatial spring and the rows come one by one, 40 ms apart', () => {
    trigger().click();
    expect(panel().hidden).toBe(false);
    const grow = fake.on(panel())[0]!;
    expect(grow.options.duration).toBe(SPATIAL.default.duration);
    expect(grow.keyframes[0]).toMatchObject({ height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px' });
    expect(rows().map((row) => fake.on(row)[0]!.options.delay)).toEqual([0, 40, 80]);
  });

  it('runs the glint from the title down the body while it opens', () => {
    trigger().click();
    const glint = root.querySelector('.fx-glint')!;
    expect(fake.on(glint)[0]!.options.duration).toBe(SPATIAL.default.duration);
    fake.finishAll();
    expect(root.querySelector('.fx-glint')).toBeNull();
  });

  it('turns + into − through ASCII frames, not by rotating', () => {
    trigger().click();
    const frames = [icon().dataset.g];
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(80);
      frames.push(icon().dataset.g);
    }
    expect(frames).toEqual(['*', '=', '-', undefined]);
  });

  it('closes: the body folds in the fold time, cut by its own edge with nothing fading, and only then it hides', () => {
    trigger().click();
    fake.finishAll();
    fake.played.length = 0;
    trigger().click();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(panel().hidden).toBe(false);
    expect(panel().style.overflow).toBe('hidden');
    expect(rows().flatMap((row) => fake.on(row))).toEqual([]);
    const fold = fake.on(panel())[0]!;
    // padding and the gap before the body fold with it, so nothing is left to snap shut when it hides
    expect(fold.keyframes.at(-1)).toMatchObject({ height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px' });
    expect(fold.options).toEqual(expect.objectContaining({ ...FOLD }));
    expect(FOLD.duration).toBe(360);
    expect(fold.options.delay ?? 0).toBe(0);
    fold.finish();
    expect(panel().hidden).toBe(true);
    expect(panel().style.overflow).toBe('');
  });

  it('folds «як робити» the same way, inside its edge, instead of fading it over the rows below', () => {
    root.remove();
    root = document.body.appendChild(document.createElement('div'));
    mount('accordion--mini');
    trigger().click();
    fake.finishAll();
    fake.played.length = 0;
    trigger().click();
    const [fold] = fake.on(panel());
    expect(fold!.keyframes.at(-1)).toMatchObject({ height: '0px' });
    expect(fold!.keyframes.some((frame) => 'opacity' in frame)).toBe(false);
  });

  describe('the title holds the page', () => {
    /** The page in jsdom: where it is scrolled, how long it is, how tall the body is. */
    let y: number;
    let pageLength: number;
    let titleTop: number;
    let bodyHeight: number;
    const scrolls: number[] = [];
    const realScrollY = Object.getOwnPropertyDescriptor(globalThis, 'scrollY')!;

    beforeEach(() => {
      y = 1000;
      pageLength = 3000;
      scrolls.length = 0;
      vi.stubGlobal('innerHeight', 800);
      Object.defineProperty(globalThis, 'scrollY', { configurable: true, get: () => y });
      vi.stubGlobal('scrollTo', ({ top }: ScrollToOptions) => {
        y = top!;
        scrolls.push(top!);
      });
      vi.spyOn(document.body, 'offsetHeight', 'get').mockImplementation(() => (panel().hidden ? pageLength - 600 : pageLength));
      trigger().click();
      fake.finishAll();
      fake.played.length = 0;
      bodyHeight = 600;
      vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(() => ({ top: titleTop }) as DOMRect);
      vi.spyOn(panel(), 'getBoundingClientRect').mockImplementation(() => ({ height: bodyHeight }) as DOMRect);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      Object.defineProperty(globalThis, 'scrollY', realScrollY);
      document.documentElement.removeAttribute('style');
      dispatchEvent(new Event('scroll'));
    });

    /** Folds the body in `steps` frames, as the browser would draw them. */
    function foldInFrames(steps: number): void {
      for (let i = 1; i <= steps; i++) {
        bodyHeight = 600 * (1 - i / steps);
        vi.advanceTimersByTime(16);
      }
      fake.finishAll();
    }

    it('stays where it is when the title is on screen: the page does not move at all', () => {
      titleTop = 120;
      trigger().click();
      foldInFrames(8);
      expect(scrolls).toEqual([]);
      expect(y).toBe(1000);
    });

    it('brings a title above the screen to its top in one ride, in step with the fold, never back', () => {
      titleTop = -500;
      trigger().click();
      foldInFrames(8);
      // 8 px under the top: 1000 - 500 - 8
      expect(y).toBe(492);
      const steps = [1000, ...scrolls].slice(1).map((at, i, all) => at - (i ? all[i - 1]! : 1000));
      // one way only: a jump back (the page thrown up, then pulled down) fails here
      expect(steps.every((step) => step <= 0)).toBe(true);
      // each frame goes as far as the body has folded: no step bigger than one frame of the fold
      expect(Math.min(...steps)).toBeGreaterThanOrEqual(-(1000 - 492) / 8 - 0.5);
    });

    it('keeps room under a page too short for the title to reach the top, and the room melts as the page goes up', () => {
      pageLength = 1700;
      titleTop = -500;
      trigger().click();
      // without the room the page would end at 1100 and stop at 300, not 492
      expect(document.documentElement.style.minHeight).toBe('1292px');
      foldInFrames(8);
      expect(y).toBe(492);
      y = 400;
      dispatchEvent(new Event('scroll'));
      expect(document.documentElement.style.minHeight).toBe('1200px');
      y = 200;
      dispatchEvent(new Event('scroll'));
      expect(document.documentElement.style.minHeight).toBe('');
    });

    it('without motion folds at once, by the same rule', () => {
      document.documentElement.setAttribute('data-no-motion', '');
      titleTop = -500;
      trigger().click();
      document.documentElement.removeAttribute('data-no-motion');
      expect(panel().hidden).toBe(true);
      expect(scrolls).toEqual([492]);
    });
  });

  it('takes back the gap its flex parent keeps before the body as it folds', () => {
    root.innerHTML = `
      <div style="display: flex; flex-direction: column; row-gap: 8px">
        <button type="button" class="ctl accordion accordion--group" aria-expanded="true" aria-controls="p">рівень</button>
        <div id="p"><p>1</p></div>
      </div>`;
    wireAccordions(root);
    trigger().click();
    expect(fake.on(panel())[0]!.keyframes.at(-1)).toMatchObject({ marginTop: '-8px' });
  });

  it('grows what a level drawn closed shows under it while the body folds, in the same time', () => {
    root.innerHTML = `
      <div class="sub">
        <button type="button" class="ctl accordion accordion--group" aria-expanded="false" aria-controls="p">рівень</button>
        <div id="p" hidden><p>1</p></div>
        <button type="button" class="ctl btn btn--tertiary">зняти позначку з рівня</button>
      </div>`;
    foldShut(trigger());
    const below = fake.on(root.querySelector('.btn--tertiary')!)[0]!;
    expect(below.keyframes[0]).toMatchObject({ height: '0px', minHeight: '0px' });
    expect(below.options).toEqual(expect.objectContaining({ ...FOLD }));
  });

  it('a level drawn closed after the page was pulled up puts the page back first, then folds by the title', () => {
    root.innerHTML = `
      <div class="sub">
        <button type="button" class="ctl accordion accordion--group" aria-expanded="false" aria-controls="p">рівень</button>
        <div id="p" hidden><p>1</p></div>
      </div>`;
    const scrolls: number[] = [];
    vi.stubGlobal('scrollTo', ({ top }: ScrollToOptions) => scrolls.push(top!));
    foldShut(trigger(), 700);
    expect(scrolls[0]).toBe(700);
    vi.unstubAllGlobals();
  });

  it('stays open when tapped again while it folds', () => {
    trigger().click();
    trigger().click();
    trigger().click();
    fake.finishAll();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(panel().hidden).toBe(false);
  });

  it('drops «як робити» in from 6 px above with a fade instead of growing', () => {
    mount('accordion--mini');
    trigger().click();
    const [drop] = fake.on(panel());
    expect(drop!.keyframes[0]).toEqual({ opacity: 0, transform: 'translateY(-6px)' });
    expect(drop!.options.duration).toBe(SPATIAL.default.duration);
  });
});
