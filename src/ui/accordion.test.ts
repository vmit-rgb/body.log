// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { foldShut, wireAccordions } from './accordion';
import { fakeAnimate } from './test-animate';
import { EFFECTS, SPATIAL } from './motion';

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

  it('closes by Material 3: rows fade together (fast effects), the body folds (default spatial), and only then it hides', () => {
    trigger().click();
    fake.finishAll();
    fake.played.length = 0;
    trigger().click();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(panel().hidden).toBe(false);
    expect(rows().map((row) => fake.on(row)[0]!.options)).toEqual(rows().map(() => expect.objectContaining({ ...EFFECTS.fast })));
    expect(rows().map((row) => fake.on(row)[0]!.options.delay ?? 0)).toEqual([0, 0, 0]);
    const fold = fake.on(panel())[0]!;
    // padding and the gap before the body fold with it, so nothing is left to snap shut when it hides
    expect(fold.keyframes.at(-1)).toMatchObject({ height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px' });
    expect(fold.options).toEqual(expect.objectContaining({ ...SPATIAL.default }));
    expect(fold.options.delay ?? 0).toBe(0);
    fold.finish();
    expect(panel().hidden).toBe(true);
  });

  it('rides the page up to a title above the screen when it closes, and leaves a title on screen alone', () => {
    const scroll = vi.fn();
    vi.stubGlobal('scrollTo', scroll);
    trigger().click();
    fake.finishAll();
    const at = (top: number) => vi.spyOn(trigger(), 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
    at(40);
    trigger().click();
    expect(scroll).not.toHaveBeenCalled();
    fake.finishAll();
    trigger().click();
    fake.finishAll();
    at(-500);
    trigger().click();
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    vi.unstubAllGlobals();
  });

  it('closing with its title above the screen, keeps what is under it in place instead of riding up', () => {
    const below = document.createElement('p');
    below.textContent = 'наступна секція';
    root.append(below);
    const ride = vi.fn();
    const by = vi.fn();
    vi.stubGlobal('scrollTo', ride);
    vi.stubGlobal('scrollBy', by);
    trigger().click();
    fake.finishAll();
    let titleTop = -500;
    vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(() => ({ top: titleTop }) as DOMRect);
    let belowTop = 400;
    vi.spyOn(below, 'getBoundingClientRect').mockImplementation(() => ({ top: belowTop }) as DOMRect);
    vi.spyOn(below, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    trigger().click();
    expect(document.documentElement.style.overflowAnchor).toBe('none');
    // the body folds by 120 px: the page follows, so the next section stays where it was
    belowTop = 280;
    vi.advanceTimersByTime(20);
    expect(by).toHaveBeenLastCalledWith(0, -120);
    // folded, the title has come down into sight on its own
    titleTop = 260;
    fake.finishAll();
    expect(ride).not.toHaveBeenCalled();
    expect(document.documentElement.style.overflowAnchor).toBe('');
    vi.unstubAllGlobals();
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
    expect(below.options).toEqual(expect.objectContaining({ ...SPATIAL.default }));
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
