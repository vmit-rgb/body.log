import { startApp } from '../app/app';
import type { BrowserSteps } from '../app/back-steps';
import { dayKeyOf } from '../domain/dates';
import { parseDiary } from '../domain/diary';
import {
  backupMemory, browserChoice, DIARY_KEY, diaryStore, healthMemory, type KeyValue,
} from '../storage/store';
import { mountAnnouncer } from '../ui/announce';
import { DEFAULT_APPEARANCE, lookOf, startAppearance } from '../ui/appearance';
import { wireBarFit } from '../ui/bar-fit';
import { wireNotes } from '../ui/notes';
import { trackNumberFill } from '../ui/number-fill';
import { wireTapMotion } from '../ui/taps';
import { mountToast } from '../ui/toast';
import { installClock } from './clock';
import { HEALTH_TEXT, SCENE_START, sceneDiary, sceneStorage } from './diary';
import { hide, mountFinger, rest, scrollerOf, sleep } from './finger';
import type { HoldMessage, SceneMessage, SceneName } from './names';
import { scenesOn, type Scene } from './scenes';

/*
 * A scene of the help pages: the real app in a frame of its own, with an
 * invented diary and a finger that presses its controls. Its storage,
 * history and clipboard live in memory, so a scene never touches the
 * person's records, the phone's «назад» or what they copied.
 */

/** How much faster the way to the scene's start runs. */
const PREPARE_SPEED = 10;

/** Back steps of the frame alone: the page's own history gets no entries. */
function sceneHistory(): BrowserSteps {
  let place = 0;
  let arrived: (place: number) => void = () => {};
  return {
    at: () => place,
    push: (next) => {
      place = next;
    },
    go: (delta) => setTimeout(() => {
      place = Math.max(0, place + delta);
      arrived(place);
    }, 0),
    listen: (listener) => {
      arrived = listener;
    },
  };
}

/** Focus and «scroll to» inside the frame would move the page around it. */
function keepToTheFrame(): void {
  HTMLElement.prototype.focus = () => {};
  Element.prototype.scrollIntoView = function (this: Element, how) {
    const box = scrollerOf(this);
    const edge = box?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
    const r = this.getBoundingClientRect();
    const below = Math.max(0, r.bottom - edge.bottom);
    const nearest = typeof how === 'object' && how.block === 'nearest';
    const by = r.top < edge.top || !nearest ? r.top - edge.top : below;
    (box ?? window).scrollBy(0, by);
  };
  // the links of the app lead out of it
  addEventListener('click', (event) => {
    if ((event.target as Element).closest('a[href]')) event.preventDefault();
  }, true);
}

/** A scene makes no sound and no vibration, and never shows the header, whose picture costs the most to draw. */
function quiet(): void {
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => true });
  Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
  HTMLCanvasElement.prototype.getContext = () => null;
}

function startSceneApp(name: SceneName, scene: Scene, storage: KeyValue, copied: (text: string) => void): void {
  const root = document.documentElement;
  const host = document.querySelector<HTMLElement>('#app')!;
  const look = startAppearance(root, matchMedia('(prefers-color-scheme: light)'), { ...DEFAULT_APPEARANCE, theme: 'dark' });
  const wear = (profile: Parameters<typeof lookOf>[0]) => look({ ...lookOf(profile), theme: 'dark' });
  const iphone = name === 'health';
  trackNumberFill(root);
  mountAnnouncer();
  wireTapMotion(document);
  wireNotes(document);
  wireBarFit(root, host);
  const open = new Set(scene.open ? [scene.open] : []);
  startApp({
    host,
    store: diaryStore(storage, () => new Date()),
    browser: browserChoice(storage),
    platform: iphone ? 'iphone' : 'android',
    health: iphone ? { ...healthMemory(storage), read: () => Promise.resolve(HEALTH_TEXT) } : undefined,
    installed: true,
    toast: mountToast(document.body),
    today: () => dayKeyOf(new Date()),
    sections: {
      open: (id) => open.has(id),
      remember: (id, on) => void (on ? open.add(id) : open.delete(id)),
    },
    onDiary: (diary) => wear(diary.profile),
    whenHidden: () => {},
    theme: { shown: () => 'dark', choose: () => {} },
    look: wear,
    motionReduced: () => false,
    backups: backupMemory(storage),
    saveFile: () => {},
    pdfFonts: () => Promise.reject(new Error('a scene makes no file')),
    share: () => Promise.resolve('cancelled' as const),
    copyText: (text) => {
      copied(text);
      return Promise.resolve(true);
    },
    now: () => new Date(),
    history: sceneHistory(),
  });
}

/** Says where the scene is to the page around it. */
function tell(message: SceneMessage): void {
  parent.postMessage(message, self.origin);
}

export async function runScene(name: SceneName): Promise<void> {
  const root = document.documentElement;
  const clock = installClock(window, SCENE_START);
  clock.speed(PREPARE_SPEED);
  addEventListener('message', (event: MessageEvent<HoldMessage>) => {
    if (event.source === parent && typeof event.data?.hold === 'boolean') clock.hold(event.data.hold);
  });
  keepToTheFrame();
  quiet();

  let copied = '';
  const scene = scenesOn({ copied: () => copied })[name];
  const storage = sceneStorage();
  storage.setItem(DIARY_KEY, sceneDiary(name === 'food'));
  if (!parseDiary(storage.getItem(DIARY_KEY)!)) throw new Error('scene: the diary does not read');
  const ready = () => {
    clock.speed(1);
    root.classList.add('scene-ready');
    tell({ scene: 'ready' });
  };
  try {
    startSceneApp(name, scene, storage, (text) => {
      copied = text;
    });
    mountFinger();
    await document.fonts?.ready;
    await scene.prepare();
    await sleep(240);
    const still = root.hasAttribute('data-scene-still');
    // without motion only the end is shown: nobody sees the way to it
    if (!still) ready();
    await rest(600);
    await scene.play();
    await hide();
    if (still) ready();
    tell({ scene: 'ended' });
  } catch (error) {
    console.error(error);
    tell({ scene: 'failed' });
  }
}
