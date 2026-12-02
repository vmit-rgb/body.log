import type { HoldMessage, SceneMessage, SceneName } from '../demo/names';
import { esc } from '../ui/html';
import { moving } from '../ui/motion';
import { lang, t } from '../i18n/lang';

/*
 * The phone of the help pages: the same body as in the install animation,
 * and the real app playing in its glass (demo/run.ts). A scene plays over
 * and over while it is on screen; a tap on the phone holds it where it is
 * and lets it go on. Without motion it shows its end and stays.
 *
 * Every round is a new frame, laid over the last picture of the one before.
 * The frame is there only while the phone is on screen: an app in a frame
 * is the heaviest thing on these pages.
 */

/** The width the app has inside the phone. */
const APP_WIDTH = 360;
/** The last picture stands this long before the next round gets ready. */
const END_MS = 300;
const FADE_MS = 240;
/** A scene not ready by then won't be (its code did not load). */
const TOO_LONG_MS = 12_000;
/** A scene starts to get ready this far before it is seen. */
const AHEAD = '160px 0px';
/** It plays once this much of it is on screen. */
const SEEN = 0.35;

let entry = '';

/** main.ts says where its own module is: a scene's frame starts from the same one. */
export function scenesFrom(url: string): void {
  entry = url;
}

export function phoneMarkup(name: SceneName): string {
  const button = moving() ? ` role="button" tabindex="0" aria-pressed="false" aria-label="${esc(t('пауза анімації'))}"` : '';
  return `
    <div class="help-scene install-demo" data-scene="${name}">
      <div class="stage"${button}>
        <div class="phone" aria-hidden="true">
          <div class="screen">
            <div class="status"><span>9:41</span><i>▴ ▮</i></div>
            <div class="help-scene__glass"></div>
          </div>
        </div>
      </div>
    </div>`;
}

/**
 * The frame's page. It has no address of its own, so the service worker never
 * answers it with the app and the person's diary; the styles and the code are
 * those the page has already.
 */
function framePage(): string {
  const styles = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')]
    .map((link) => `<link rel="stylesheet" crossorigin href="${esc(link.href)}">`)
    .join('');
  const attributes = `lang="${lang()}" data-theme="dark" class="scene-frame"${moving() ? '' : ' data-scene-still'}`;
  return `<!doctype html><html ${attributes}><head><meta charset="utf-8">${styles}</head>
    <body><main id="app"></main><script type="module" crossorigin src="${esc(entry)}"></script></body></html>`;
}

class ScenePhone {
  private readonly glass: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly seen: IntersectionObserver;
  private readonly approach: IntersectionObserver;
  private frame: HTMLIFrameElement | null = null;
  private again: ReturnType<typeof setTimeout> | undefined;
  private tooLong: ReturnType<typeof setTimeout> | undefined;
  private near = false;
  private inView = false;
  private paused = false;
  /** The scene is in its place; on the way there nothing holds it. */
  private ready = false;
  private ended = false;

  constructor(private readonly box: HTMLElement) {
    this.glass = box.querySelector<HTMLElement>('.help-scene__glass')!;
    this.stage = box.querySelector<HTMLElement>('.stage')!;
    if (this.stage.hasAttribute('role')) this.wirePause();
    this.seen = new IntersectionObserver(([entry]) => {
      this.inView = entry!.intersectionRatio >= SEEN;
      this.settle();
    }, { threshold: [0, SEEN] });
    this.approach = new IntersectionObserver(([entry]) => this.come(entry!.isIntersecting), { rootMargin: AHEAD });
    this.seen.observe(this.glass);
    this.approach.observe(this.box);
    addEventListener('message', this.heard);
    document.addEventListener('visibilitychange', this.settle);
  }

  /** The page is gone: nothing of it stays behind. */
  private leave(): void {
    this.seen.disconnect();
    this.approach.disconnect();
    removeEventListener('message', this.heard);
    document.removeEventListener('visibilitychange', this.settle);
    this.clear();
  }

  private wirePause(): void {
    const toggle = () => {
      this.paused = !this.paused;
      this.stage.setAttribute('aria-pressed', String(this.paused));
      this.settle();
    };
    this.stage.addEventListener('click', toggle);
    this.stage.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      toggle();
    });
  }

  private come(near: boolean): void {
    if (!this.box.isConnected) return this.leave();
    if (near === this.near) return;
    this.near = near;
    // a paused one keeps its place; the others start over when they are back
    if (!near && !this.paused) this.clear();
    else if (near && !this.frame) this.round();
  }

  private clear(): void {
    clearTimeout(this.again);
    clearTimeout(this.tooLong);
    this.frame = null;
    this.ready = false;
    this.ended = false;
    this.glass.replaceChildren();
  }

  /** Holds or lets go both the frame and the wait between the rounds. */
  private readonly settle = (): void => {
    if (!this.box.isConnected) return this.leave();
    const held = this.paused || !this.inView || document.hidden;
    const message: HoldMessage = { hold: held };
    if (this.ready) this.frame?.contentWindow?.postMessage(message, location.origin);
    clearTimeout(this.again);
    if (held || !this.ended || !moving()) return;
    this.again = setTimeout(() => this.round(), END_MS);
  };

  private round(): void {
    this.ready = false;
    this.ended = false;
    const frame = document.createElement('iframe');
    frame.title = '';
    frame.tabIndex = -1;
    frame.inert = true;
    frame.setAttribute('aria-hidden', 'true');
    frame.dataset.scene = this.box.dataset.scene!;
    const scale = this.glass.clientWidth / APP_WIDTH;
    frame.style.transform = `scale(${scale})`;
    frame.style.height = `${this.glass.clientHeight / scale}px`;
    frame.srcdoc = framePage();
    this.frame = frame;
    this.glass.append(frame);
    this.tooLong = setTimeout(() => this.fail(), TOO_LONG_MS);
  }

  private readonly heard = (event: MessageEvent<SceneMessage>): void => {
    if (!this.box.isConnected) return this.leave();
    const { frame } = this;
    if (!frame || event.source !== frame.contentWindow) return;
    if (event.data.scene === 'failed') return this.fail();
    if (event.data.scene === 'ended') this.ended = true;
    if (event.data.scene === 'ready') {
      this.ready = true;
      clearTimeout(this.tooLong);
      frame.classList.add('help-scene__frame--on');
      setTimeout(() => this.dropOldFrames(frame), FADE_MS);
    }
    this.settle();
  };

  private dropOldFrames(current: HTMLIFrameElement): void {
    if (this.frame !== current) return;
    for (const old of [...this.glass.querySelectorAll('iframe')]) if (old !== current) old.remove();
  }

  /** The text says it all: a phone that can't play goes away; one that has played keeps its last picture. */
  private fail(): void {
    const played = this.glass.querySelector('.help-scene__frame--on');
    if (played) {
      this.frame?.remove();
      this.frame = null;
      this.ended = false;
      return;
    }
    this.leave();
    this.box.remove();
  }
}

/** Wires every phone drawn in `root` (`phoneMarkup`). */
export function wireScenes(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>('.help-scene')) {
    if (typeof IntersectionObserver === 'function') new ScenePhone(box);
    else box.remove();
  }
}
