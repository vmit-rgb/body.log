import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/home.css';
import './styles/sections.css';
import './styles/calendar.css';
import './styles/menu.css';
import './styles/history.css';
import './styles/settings.css';
import './styles/food.css';
import './styles/glass.css';
import './styles/install-demo.css';
import './styles/help.css';
import './styles/motion.css';
// last: a text style class (t-*) wins over any earlier font rule of the same weight (VISUAL-AUDIT Н2)
import './styles/typography.css';
import { startApp } from './app/app';
import { detectPlatform, isInstalled } from './app/start';
import { dayKeyOf } from './domain/dates';
import { backupMemory, browserChoice, diaryStore, healthMemory, sectionMemory, storageFor, thanksMemory, themeMemory, tipMemory, welcomeMemory } from './storage/store';
import { THANKS_DELAY_MS, thanksDue, thanksToast } from './app/thanks';
import { APP_VERSION } from './version';
import { isInAppBrowser } from './app/in-app';
import { useInstallOffer, watchInstallOffer } from './pwa/install-offer';
import { DEFAULT_APPEARANCE, lookOf, startAppearance, type Appearance } from './ui/appearance';
import { trackNumberFill } from './ui/number-fill';
import { watchForUpdates } from './pwa/updates';
import { mountAnnouncer } from './ui/announce';
import { mountToast } from './ui/toast';
import { wireTapMotion } from './ui/taps';
import { wireNotes } from './ui/notes';
import { keepTypingInSight } from './ui/keyboard';
import { leaveLoading } from './ui/boot';
import { wireBarFit } from './ui/bar-fit';
import { startFlight } from './ui/flight';
import { within } from './ui/patience';
import { copyWith, saveFile, screenHistory, shareWith } from './ui/device';
import type { PdfFonts } from './pdf/pdf';
import { keepLangWith, lang, LANG_KEY, t, type Lang } from './i18n/lang';

import { scenesFrom } from './help/scene-phone';
import type { SceneName } from './demo/names';

// Wiring only: everything with a decision in it lives in the modules above.
function startOnThisPhone(): void {
  const root = document.documentElement;
  const installed = isInstalled((query) => matchMedia(query), navigator as { standalone?: boolean });
  const storage = storageFor(installed, { local: localStorage, session: sessionStorage });
  // the language: fixed for the page (i18n/lang.ts); `?lang=` from a link is kept, so the installed app opens in it too
  root.lang = lang();
  const saveLang = (next: Lang) => {
    try {
      storage.setItem(LANG_KEY, next);
    } catch {
      // storage refused: the switch still works through the link below
    }
  };
  if (new URLSearchParams(location.search).has('lang')) saveLang(lang());
  keepLangWith((next) => {
    saveLang(next);
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    location.replace(url);
  });
  const themes = themeMemory(storage);
  let look: Omit<Appearance, 'theme'> = DEFAULT_APPEARANCE;
  const appearance = (): Appearance => ({ ...look, theme: themes.chosen() ?? 'system' });
  const applyAppearance = startAppearance(root, matchMedia('(prefers-color-scheme: light)'), appearance());
  trackNumberFill(root);
  // «Політ символів», the ASCII background; it follows the theme, the accent and both «вимкнути … анімації»
  const flight = document.querySelector<HTMLCanvasElement>('canvas.flight');
  if (flight) startFlight({ root, canvas: flight, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)') });

  // B-02: the one live region is in the page from the start, before there is anything to say
  mountAnnouncer();
  const toast = mountToast(document.body);
  // A1 / A2b (FIXES-1.0.1.md): the browser's install offer for the «встановити» button; after the install the tab says where the app is
  if (!installed) {
    useInstallOffer(watchInstallOffer(window, () => toast.show({ message: t('встановлено :) відкрий body.log з головного екрана'), showIcon: true, stay: true })));
  }
  wireTapMotion(document);
  wireNotes(document);
  keepTypingInSight();
  const host = document.querySelector<HTMLElement>('#app')!;
  // C-01: the bottom bar rebuilds itself when the date doesn't fit, and what sits above it follows
  wireBarFit(root, host);
  const platform = detectPlatform(navigator);
  startApp({
    host,
    store: diaryStore(storage, () => new Date()),
    browser: browserChoice(storage),
    platform,
    // beta 1.1.1: «Здоровʼя» only on an iPhone (HEALTH-IMPORT.md, decision 3); iOS shows its own «вставити» first
    health: platform === 'iphone' ? {
      ...healthMemory(storage),
      read: () => (navigator.clipboard?.readText ? navigator.clipboard.readText().catch(() => null) : Promise.resolve(null)),
    } : undefined,
    installed,
    inApp: isInAppBrowser(navigator.userAgent),
    welcome: welcomeMemory(storage),
    pageUrl: () => location.href,
    toast,
    today: () => dayKeyOf(new Date()),
    sections: sectionMemory(storage, () => dayKeyOf(new Date())),
    tips: tipMemory(storage),
    onDiary: (diary) => {
      look = lookOf(diary.profile);
      applyAppearance(appearance());
      // ask the browser not to clear the diary when space runs low (a tab keeps nothing anyway)
      if (installed) void navigator.storage?.persist?.();
    },
    whenHidden: (save) => {
      addEventListener('pagehide', save);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') save();
      });
    },
    whenShown: (check) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      // a page restored from the back-forward cache gets no visibilitychange
      addEventListener('pageshow', check);
    },
    theme: {
      shown: () => (root.dataset.theme === 'light' ? 'light' : 'dark'),
      choose(theme) {
        themes.choose(theme);
        applyAppearance(appearance());
      },
    },
    look(profile) {
      look = lookOf(profile);
      applyAppearance(appearance());
    },
    motionReduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    backups: backupMemory(storage),
    saveFile: (name, content) => saveFile(document, name, content),
    // a separate file, loaded with the first PDF (and kept offline with the rest)
    // D-10: a font that never arrives becomes «не вдалося зібрати PDF» after 7 s, not an endless spinner
    pdfFonts: () => within(import('./pdf/noto-sans-mono-pdf.json').then((font) => font.default as PdfFonts)),
    share: (data) => shareWith(navigator, data),
    copyText: (text) => copyWith(navigator.clipboard, text),
    now: () => new Date(),
    history: screenHistory(history, window),
  });
  leaveLoading(document, host, performance.now());

  // the thanks from Olesia, once, from 1.3.0 on (FIXES-1.3 item 18); after the start's own toasts, never over another one
  const thanks = thanksMemory(storage);
  // `?thanks` shows it at any version, for Olesia to look at before the release; only in development, never in the built app
  const previewThanks = import.meta.env.DEV && new URLSearchParams(location.search).has('thanks');
  if (previewThanks || thanksDue(APP_VERSION, thanks.seen())) {
    setTimeout(() => toast.whenFree(() => toast.show(thanksToast(() => thanks.mark()))), THANKS_DELAY_MS);
  }

  // offline copy and «є нова версія :)»; only in the built app, never in development
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void watchForUpdates(navigator.serviceWorker, import.meta.env.BASE_URL, {
      offer: (apply) => toast.show({ message: t('є нова версія :)'), action: { label: t('оновити'), run: apply } }),
      reload: () => location.reload(),
      onReturn: (check) => document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      }),
    }).catch(() => {
      // no offline copy (e.g. a private window): the app still works online
    });
  }
}

// a frame of the help pages starts from this same file, and plays its scene instead of opening the person's diary
const scene = (window.frameElement as HTMLElement | null)?.dataset.scene;
if (scene) {
  void import('./demo/run').then(({ runScene }) => runScene(scene as SceneName));
} else {
  scenesFrom(import.meta.url);
  startOnThisPhone();
}
