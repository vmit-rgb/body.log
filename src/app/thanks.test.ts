// @vitest-environment jsdom
import packageJson from '../../package.json?raw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { atLeast, THANKS_FROM, thanksDue, thanksToast } from './thanks';
import { APP_VERSION } from '../version';
import { thanksMemory, type KeyValue } from '../storage/store';
import { FEEDBACK_FORM } from '../screens/menu';
import { mountAnnouncer } from '../ui/announce';
import { mountToast, type Toast } from '../ui/toast';
import { useLang } from '../i18n/lang';

/** FIXES-1.3 item 18: the thanks from Olesia, once, from 1.3.0 on. */

function memoryStorage(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('when the thanks comes', () => {
  it('the version in the code is the one in package.json, so a release changes both', () => {
    const pkg = JSON.parse(packageJson) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('compares versions number by number', () => {
    expect(atLeast('1.3.0', '1.3.0')).toBe(true);
    expect(atLeast('1.3.1', '1.3.0')).toBe(true);
    expect(atLeast('1.10.0', '1.3.0')).toBe(true);
    expect(atLeast('2.0', '1.3.0')).toBe(true);
    expect(atLeast('1.2.4', '1.3.0')).toBe(false);
    expect(atLeast('1.2.9', '1.3.0')).toBe(false);
  });

  it('never before 1.3.0: merged early, it stays silent until the release (Olesia)', () => {
    expect(THANKS_FROM).toBe('1.3.0');
    expect(thanksDue('1.2.4', false)).toBe(false);
    if (!atLeast(APP_VERSION, THANKS_FROM)) expect(thanksDue(APP_VERSION, false)).toBe(false);
  });

  it('from 1.3.0, once ever: an update and a new install alike', () => {
    const storage = memoryStorage();
    const thanks = thanksMemory(storage);
    expect(thanksDue('1.3.0', thanks.seen())).toBe(true);
    thanks.mark();
    expect(thanksDue('1.3.0', thanks.seen())).toBe(false);
    expect(thanksDue('1.4.0', thanks.seen())).toBe(false);
    expect(storage.data.get('phys-activity-tracking-app/thanks-seen')).toBe('yes');
  });

  it('a phone that refuses to store just says thanks once more', () => {
    const thanks = thanksMemory({ getItem: () => null, setItem: () => { throw new Error('full'); }, removeItem: () => {} });
    expect(() => thanks.mark()).not.toThrow();
  });
});

describe('the thanks toast', () => {
  let host: HTMLElement;
  let toast: Toast;
  const box = () => host.querySelector<HTMLElement>('.toast')!;
  const text = () => host.querySelector<HTMLElement>('.toast__message')!;
  const link = () => host.querySelector<HTMLAnchorElement>('.toast__link')!;
  const close = () => host.querySelector<HTMLButtonElement>('.toast__close')!;

  beforeEach(() => {
    vi.useFakeTimers();
    mountAnnouncer();
    host = document.createElement('div');
    toast = mountToast(host);
  });
  afterEach(() => {
    vi.useRealTimers();
    useLang('uk');
  });

  it('three paragraphs, «залишити відгук» a third-order link between the second and the third', () => {
    toast.show(thanksToast(() => {}));
    vi.advanceTimersByTime(1000);
    const paras = [...text().querySelectorAll('.toast__para')];
    expect(paras.map((para) => para.textContent)).toEqual([
      'хей, це повідомлення від авторки проєкту. дякую, що користуєшся нашим з Ниткою / AI застосунком, мені дуже радісно й приємно <3',
      'буду дуже рада твоєму відгуку :з',
      'залишити відгук',
      'також ця кнопка завжди є в меню!',
    ]);
    expect(paras[2]!.querySelector('a')).toBe(link());
    expect(link().classList.contains('btn--tertiary')).toBe(true);
    expect(link().getAttribute('href')).toBe(FEEDBACK_FORM);
    expect(link().target).toBe('_blank');
    expect(host.querySelector<HTMLElement>('.toast__action')!.hidden).toBe(true);
  });

  it('taller than the others, and the other toasts stay as they were', () => {
    toast.show(thanksToast(() => {}));
    expect(box().classList.contains('toast--letter')).toBe(true);
    toast.show({ message: 'збережено :)' });
    expect(box().classList.contains('toast--letter')).toBe(false);
    expect(text().querySelector('.toast__para')).toBeNull();
  });

  it('«:з» and «<3» are emoticons, in the accent', () => {
    toast.show(thanksToast(() => {}));
    vi.advanceTimersByTime(1000);
    expect([...text().querySelectorAll('.emoticon')].map((one) => one.textContent)).toEqual(['<3', ':з']);
  });

  it('stays until ×, then counts as seen', () => {
    const done = vi.fn();
    toast.show(thanksToast(done));
    vi.advanceTimersByTime(60_000);
    expect(box().hidden).toBe(false);
    expect(done).not.toHaveBeenCalled();
    close().click();
    expect(done).toHaveBeenCalledOnce();
  });

  it('following the link counts as seen; the toast stays until ×', () => {
    const done = vi.fn();
    toast.show(thanksToast(done));
    link().addEventListener('click', (event) => event.preventDefault());
    link().click();
    expect(done).toHaveBeenCalledOnce();
    expect(box().hidden).toBe(false);
    close().click();
    expect(done).toHaveBeenCalledOnce();
  });

  it('replaced by another toast before ×, it is not seen: it comes again next time', () => {
    const done = vi.fn();
    toast.show(thanksToast(done));
    toast.show({ message: 'збережено :)' });
    close().click();
    expect(done).not.toHaveBeenCalled();
  });

  it('never over another toast: it waits until that one goes', () => {
    const run = vi.fn();
    toast.show({ message: 'є нова версія :)', action: { label: 'оновити', run: () => {} } });
    toast.whenFree(run);
    vi.advanceTimersByTime(60_000);
    expect(run).not.toHaveBeenCalled();
    close().click();
    vi.advanceTimersByTime(1000);
    expect(run).toHaveBeenCalledOnce();
  });

  it('comes at once when no toast is shown, and waits for a short one to go', () => {
    const first = vi.fn();
    toast.whenFree(first);
    vi.advanceTimersByTime(1000);
    expect(first).toHaveBeenCalledOnce();

    const second = vi.fn();
    toast.show({ message: 'збережено :)' });
    toast.whenFree(second);
    vi.advanceTimersByTime(1000);
    expect(second).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(second).toHaveBeenCalledOnce();
  });

  it('in English: «I» capital (Olesia, 2026-11-29)', () => {
    useLang('en');
    const message = thanksToast(() => {});
    expect(message.message).toBe("hey, this is a message from the project's author. thank you for using the app that Nytka / AI and I made, it makes me really happy <3\nI'd love to hear what you think :з");
    expect(message.link?.label).toBe('leave feedback');
    expect(message.after).toBe('this button is always in the menu too!');
  });
});
