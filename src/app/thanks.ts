import type { ToastMessage } from '../ui/toast';
import { FEEDBACK_FORM } from '../screens/menu';
import { t } from '../i18n/lang';

/*
 * The thanks from Olesia (FIXES-1.3 item 18, 2026-11-29): a taller toast,
 * three paragraphs, «залишити відгук» as a third-order link inside the text.
 * Everyone on 1.3.0 or later sees it once ever (an update and a new install
 * alike), it stays until ×, and it waits until no other toast is shown.
 * It comes only from 1.3.0 on: merged before the release, it stays silent
 * while the version is 1.2.x (Olesia: «після релізу 1.3.0, не одразу»).
 */

/** The first version that says thanks. */
export const THANKS_FROM = '1.3.0';
/** After the start, so the toasts of the start («встановлено :)», «є нова версія :)») come first. */
export const THANKS_DELAY_MS = 1500;

/** «1.3.0» against «1.2.4», number by number; a missing part counts as 0. */
export function atLeast(version: string, from: string): boolean {
  const parts = (text: string) => text.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const have = parts(version);
  const need = parts(from);
  for (let i = 0; i < Math.max(have.length, need.length); i += 1) {
    const a = have[i] ?? 0;
    const b = need[i] ?? 0;
    if (a !== b) return a > b;
  }
  return true;
}

/** Whether this start should say thanks. */
export function thanksDue(version: string, seen: boolean): boolean {
  return !seen && atLeast(version, THANKS_FROM);
}

/** The toast; `done` runs once the person closed it or followed the link. */
export function thanksToast(done: () => void): ToastMessage {
  return {
    message: [
      t('хей, це повідомлення від авторки проєкту. дякую, що користуєшся нашим з Ниткою / AI застосунком, мені дуже радісно й приємно <3'),
      t('буду дуже рада твоєму відгуку :з'),
    ].join('\n'),
    link: { label: t('залишити відгук'), href: FEEDBACK_FORM },
    after: t('також ця кнопка завжди є в меню!'),
    letter: true,
    stay: true,
    onDone: done,
  };
}
