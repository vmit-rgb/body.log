import { announce } from './announce';
import { emoticonsHtml, withoutEmoticons } from './emoticons';
import { esc } from './html';
import { iconSvg } from './icons';
import { EASE, glyphs, moving, MS, play, typeIn, whenDone } from './motion';
import { t } from '../i18n/lang';

export interface ToastMessage {
  /** An emoticon inside it («збережено :)») is shown in the accent colour and not heard (E-17). */
  readonly message: string;
  /** ✓ only when a process has a result: збережено, видалено, скасовано… */
  readonly showIcon?: boolean;
  /** One text button, e.g. «скасувати» (deleting always offers it) or «оновити». */
  readonly action?: ToastAction;
  /** Something did not work: stays until ×, so it is not missed (the 4 s are for success and neutral messages). */
  readonly error?: boolean;
  /** Speaks about the screen it came on: goes when another screen comes (A-02). */
  readonly local?: boolean;
  /**
   * Stays until ×, though it is a success: «встановлено :)» asks the person
   * to do something next (Olesia, 2026-11-22, the one exception to the 4 s; FIXES-1.0.1.md, A2).
   */
  readonly stay?: boolean;
  /** An error that goes after the 4 s anyway: a hint about what can't be done, nothing lost (Olesia, 2026-11-23). */
  readonly brief?: boolean;
  /** Words before the message, bold and in the error colour: «не збережено:» (Olesia, 2026-11-23). */
  readonly lead?: string;
  /** A third-order link inside the text, after the message (the thanks: «залишити відгук», FIXES-1.3 item 18). */
  readonly link?: ToastLink;
  /** A paragraph after the link. A line break in `message` starts a paragraph too. */
  readonly after?: string;
  /** Taller than the others and read as a letter: the thanks from Olesia (FIXES-1.3 item 18). */
  readonly letter?: boolean;
  /** The person is done with it: closed it (×, a swipe, the 4 s) or followed its link. Not when another toast replaces it. */
  readonly onDone?: () => void;
}

export interface ToastLink {
  readonly label: string;
  readonly href: string;
}

export interface ToastAction {
  readonly label: string;
  /** What to show next; nothing closes the toast. */
  readonly run: () => ToastMessage | void;
  /** «скасувати»: the toast goes with the next change, when it is no longer true (F-01). */
  readonly undo?: boolean;
}

export interface Toast {
  show(message: ToastMessage): void;
  /** Something was changed: a toast with «скасувати» for an earlier change goes (F-01). */
  changed(): void;
  /** Another screen came: a toast about the screen before goes (A-02), and so does «скасувати» (wave 7a). */
  screenChanged(): void;
  /** «вимкнути зникання повідомлень»: every toast stays until ×. */
  keep(on: boolean): void;
  /** Runs once no toast is shown: at once, or after the current one goes (the thanks never covers another toast). */
  whenFree(run: () => void): void;
}

/** How long a success or neutral toast stays (Olesia, 2026-11-14). */
export const TOAST_MS = 4000;
/** The letters typed in become plain text again after this long. */
const SETTLE_MS = 600;

const UNDONE: ToastMessage = { message: t('скасовано'), showIcon: true };

/** «скасувати»: runs the undo, then says «скасовано». */
export function undo(run: () => void): ToastAction {
  return { label: t('скасувати'), undo: true, run: () => { run(); return UNDONE; } };
}

/** What a screen reader hears: the message whole, then the button's name. */
function spoken(next: ToastMessage): string {
  const message = withoutEmoticons(next.lead ? `${next.lead} ${next.message}` : next.message).replace(/\s*\n\s*/g, ' ');
  const after = next.after ? ` ${withoutEmoticons(next.after)}` : '';
  const link = next.link ? `. ${next.link.label}.` : '';
  return next.action ? `${message}. ${next.action.label}` : `${message}${link}${after}`;
}

/** A toast in paragraphs: a line break in the message, a link or a paragraph after it. */
const inParagraphs = (next: ToastMessage) => next.message.includes('\n') || next.link !== undefined || next.after !== undefined;

/** A gap after a toast goes, before a waiting one comes: the hiding takes 240 ms. */
const FREE_GAP_MS = 400;

/** A focus that comes this soon after a finger or the mouse went down on the toast is the tap's own. */
const TAP_FOCUS_MS = 1000;

/** What a finger left on the toast while it was carried sideways. */
function unCarry(box: HTMLElement): void {
  box.style.removeProperty('transform');
  box.style.removeProperty('opacity');
}

/**
 * The toast comes out from under the bar (360 ms) and hides faster (240 ms);
 * swiped away, it flies off to that side (240 ms). A new message stops the hiding.
 */
function slideUnderBar(box: HTMLElement): { rise(): void; hide(): void; flyOff(dx: number): void } {
  let leaving = false;
  function leave(keyframes: Keyframe[]): void {
    leaving = true;
    const run = play(box, keyframes, { duration: MS.s, easing: EASE.in, fill: 'forwards' });
    whenDone(run, () => {
      if (!leaving) return;
      leaving = false;
      box.hidden = true;
      unCarry(box);
      run?.cancel();
    });
  }
  return {
    rise() {
      const coming = box.hidden || leaving;
      box.getAnimations?.().forEach((run) => run.cancel());
      unCarry(box);
      leaving = false;
      box.hidden = false;
      if (coming) play(box, [{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: MS.m, easing: EASE.out });
    },
    hide() {
      leave([{ transform: 'none', opacity: 1 }, { transform: 'translateY(100%)', opacity: 0 }]);
    },
    flyOff(dx) {
      leave([{ transform: `translateX(${dx}px)`, opacity: box.style.opacity || 1 }, { transform: `translateX(${dx < 0 ? -100 : 100}%)`, opacity: 0 }]);
    },
  };
}

/** Movement before a press counts as a swipe and not a tap. */
const SWIPE_SLOP = 10;
/** How far the toast must be carried sideways to go: a third of its width. */
const SWIPE_SHARE = 1 / 3;

/**
 * A toast is swiped away left or right (Olesia, 2026-11-29, FIXES-1.3 item 10):
 * it follows the finger and fades; let go past a third of its width, it goes;
 * short of that, it comes back. Up and down stay the page's scroll. × stays,
 * so a swipe is never the only way. Without motion it doesn't follow the
 * finger, it just goes.
 */
function wireSwipe(box: HTMLElement, gone: (dx: number) => void): void {
  let start: { x: number; y: number; id: number } | null = null;
  let dx = 0;
  let carrying = false;
  /** The click that ends a swipe is not a tap on the button under the finger. */
  let swallowClick = false;

  box.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    dx = 0;
    carrying = false;
    swallowClick = false;
  });
  box.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!carrying) {
      if (Math.abs(x) < SWIPE_SLOP && Math.abs(y) < SWIPE_SLOP) return;
      // up or down: the page scrolls, not the toast
      if (Math.abs(y) >= Math.abs(x)) {
        start = null;
        return;
      }
      carrying = true;
      box.setPointerCapture?.(event.pointerId);
    }
    dx = x;
    if (!moving()) return;
    const width = box.offsetWidth || innerWidth;
    box.style.transform = `translateX(${dx}px)`;
    box.style.opacity = String(1 - 0.6 * Math.min(1, Math.abs(dx) / width));
  });
  const end = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.id) return;
    start = null;
    if (!carrying) return;
    carrying = false;
    swallowClick = true;
    const width = box.offsetWidth || innerWidth;
    if (event.type === 'pointerup' && Math.abs(dx) >= width * SWIPE_SHARE) {
      gone(dx);
      return;
    }
    play(box, [{ transform: `translateX(${dx}px)`, opacity: box.style.opacity || 1 }, { transform: 'none', opacity: 1 }], { duration: MS.s, easing: EASE.out });
    unCarry(box);
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  box.addEventListener('click', (event) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
}

/**
 * The single toast of the app; a new message replaces the current one.
 * How long it stays (ACCESSIBILITY.md rule 7, Olesia 2026-11-14):
 * - success and neutral messages: 4 s, shown by the bar on top that melts;
 * - with «скасувати»: until ×, the next change or another screen (wave 7a, even with «вимкнути зникання повідомлень»);
 * - with another button («оновити»), an error or «встановлено :)» (`stay`): until ×;
 * - never while the focus, a finger or the pointer is on it (B-09); when the
 *   focus leaves, it goes;
 * - with «вимкнути зникання повідомлень»: always until ×.
 * A screen reader hears it from the announcer, whole (B-09).
 */
export function mountToast(host: HTMLElement): Toast {
  host.insertAdjacentHTML('beforeend', `
    <div class="toast" role="region" aria-label="${t('повідомлення')}" hidden>
      <span class="toast__life" hidden></span>
      <div class="toast__inner">
        <span class="toast__check" hidden>${iconSvg('check')}</span>
        <p class="toast__message t-2nd-regular"></p>
        <button type="button" class="ctl btn btn--tertiary toast__action" hidden></button>
        <button type="button" class="ctl icon-btn icon-btn--secondary toast__close" aria-label="${t('закрити')}">${iconSvg('close')}</button>
      </div>
    </div>`);
  const box = host.querySelector<HTMLElement>('.toast:last-child')!;
  const check = box.querySelector<HTMLElement>('.toast__check')!;
  const text = box.querySelector<HTMLElement>('.toast__message')!;
  const button = box.querySelector<HTMLButtonElement>('.toast__action')!;
  const closeButton = box.querySelector<HTMLButtonElement>('.toast__close')!;
  const { rise, hide, flyOff } = slideUnderBar(box);
  let life = box.querySelector<HTMLElement>('.toast__life')!;
  let current: ToastMessage | null = null;
  let keepAll = false;
  /** What is left of the 4 s, and when the count went on. */
  let left = 0;
  let since = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settling: ReturnType<typeof setTimeout> | undefined;
  const held = { focus: false, pointer: false };
  /** What waits for no toast to be shown (`whenFree`). */
  const waiting: (() => void)[] = [];
  let freeing: ReturnType<typeof setTimeout> | undefined;

  const timed = (message: ToastMessage) => !keepAll && !message.action && (!message.error || message.brief === true) && !message.stay;

  function write(next: ToastMessage): void {
    // innerHTML on the toast's own element, never a global document: the settle timer can fire after a test file's page is gone (it broke two deploys)
    const lead = next.lead ? `<strong class="toast__lead">${esc(next.lead)}</strong> ` : '';
    if (!inParagraphs(next)) {
      text.innerHTML = `${lead}${emoticonsHtml(next.message)}`;
      return;
    }
    // paragraphs are spans (a <p> can't hold a <p>); typeIn fades each one whole
    const para = (html: string) => `<span class="toast__para">${html}</span>`;
    const lines = next.message.split('\n').map((line, i) => para(`${i === 0 ? lead : ''}${emoticonsHtml(line)}`));
    if (next.link) lines.push(para(`<a class="ctl btn btn--tertiary toast__link" href="${esc(next.link.href)}" target="_blank" rel="noopener noreferrer">${esc(next.link.label)}</a>`));
    if (next.after) lines.push(para(emoticonsHtml(next.after)));
    text.innerHTML = lines.join('');
  }

  /** The person followed the link: done with the toast, which stays until × anyway. */
  text.addEventListener('click', (event) => {
    if (!(event.target as Element | null)?.closest?.('.toast__link')) return;
    finish(current);
  });

  /** `onDone` once per message. */
  const finished = new WeakSet<ToastMessage>();
  function finish(message: ToastMessage | null): void {
    if (!message?.onDone || finished.has(message)) return;
    finished.add(message);
    message.onDone();
  }

  /** No toast is shown now: what waits comes after the gap, if nothing came meanwhile. */
  function free(): void {
    clearTimeout(freeing);
    if (waiting.length === 0) return;
    freeing = setTimeout(() => {
      if (current !== null) return;
      waiting.shift()?.();
    }, FREE_GAP_MS);
  }

  /** Counts what is left of the 4 s, unless something holds the toast. */
  function count(): void {
    clearTimeout(timer);
    timer = undefined;
    const waits = current !== null && timed(current);
    box.classList.toggle('toast--held', waits && (held.focus || held.pointer));
    if (!waits || held.focus || held.pointer) return;
    since = Date.now();
    timer = setTimeout(close, left);
  }

  function pause(): void {
    if (timer !== undefined) left = Math.max(0, left - (Date.now() - since));
    count();
  }

  /** The bar that melts: drawn anew, so it starts from full. */
  function startLife(shown: boolean): void {
    const fresh = life.cloneNode() as HTMLElement;
    fresh.hidden = !shown;
    life.replaceWith(fresh);
    life = fresh;
    left = TOAST_MS;
    count();
  }

  /** Closes without running the action: ×, the 4 s, a swipe. */
  function close(leave: () => void = hide): void {
    finish(current);
    current = null;
    clearTimeout(timer);
    timer = undefined;
    // a hidden toast is left without «pointerleave» or «focusout»
    held.focus = false;
    held.pointer = false;
    leave();
    free();
  }

  function show(next: ToastMessage): void {
    current = next;
    write(next);
    check.hidden = !next.showIcon;
    // a keyboard's focus stays in the toast when its button goes (after «скасувати»)
    if (!next.action && held.focus && document.activeElement === button) closeButton.focus({ preventScroll: true });
    button.textContent = next.action?.label ?? '';
    button.hidden = !next.action;
    // «скасувати» is red, «оновити» and the rest stay in the accent (Olesia, 2026-11-19)
    const cancels = next.action?.label === t('скасувати');
    button.classList.toggle('btn--destructive', cancels);
    button.classList.toggle('btn--tertiary', !cancels);
    box.classList.toggle('toast--letter', next.letter === true);
    rise();
    typeIn(text);
    clearTimeout(settling);
    settling = setTimeout(() => {
      if (current === next && text.querySelector('.fx-ch')) write(next);
    }, SETTLE_MS);
    if (next.showIcon) glyphs(check, ['.', '\\', 'v']);
    announce(spoken(next));
    startLife(timed(next));
  }

  button.addEventListener('click', () => {
    const action = current?.action;
    // what the action itself changes is not «the next change»
    current = null;
    const after = action?.run();
    if (after) show(after);
    else close();
  });
  closeButton.addEventListener('click', () => close());
  // swiped away, even «скасувати» closes without undoing (Olesia, 2026-11-29)
  wireSwipe(box, (dx) => close(() => flyOff(dx)));

  // a tap on a button focuses it too; only a focus brought another way (keyboard, switch) holds the toast
  let tappedAt = -TAP_FOCUS_MS;
  box.addEventListener('pointerdown', () => {
    tappedAt = Date.now();
  });
  box.addEventListener('focusin', () => {
    if (Date.now() - tappedAt < TAP_FOCUS_MS) return;
    held.focus = true;
    pause();
  });
  box.addEventListener('focusout', (event) => {
    if (!held.focus || box.contains(event.relatedTarget as Node | null)) return;
    held.focus = false;
    // «висить, поки фокус не піде» (Olesia, 2026-11-15): no extra time after it
    if (current && timed(current)) close();
    else count();
  });
  box.addEventListener('pointerenter', () => {
    held.pointer = true;
    pause();
  });
  for (const gone of ['pointerleave', 'pointercancel']) {
    box.addEventListener(gone, () => {
      held.pointer = false;
      count();
    });
  }

  return {
    show,
    changed() {
      const stale = current;
      if (!stale?.action?.undo) return;
      // a change that brings its own toast replaces this one in place, without it hiding first
      queueMicrotask(() => {
        if (current === stale) close();
      });
    },
    screenChanged() {
      // wave 7a (Olesia, 2026-11-18): «скасувати» can't be used from another screen
      if (current?.local || current?.action?.undo) close();
    },
    keep(on) {
      if (keepAll === on) return;
      keepAll = on;
      if (current) startLife(timed(current));
    },
    whenFree(run) {
      waiting.push(run);
      if (current === null) free();
    },
  };
}
