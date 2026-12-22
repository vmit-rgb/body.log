// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyWith, saveFile, screenHistory, shareWith } from './device';

const DATA = { title: 'трекер', text: 'текст', url: 'https://example.com/' };

afterEach(() => vi.useRealTimers());

describe('saveFile', () => {
  it('downloads the text under its name and cleans up after itself', () => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => 'blob:copy');
    URL.revokeObjectURL = vi.fn();
    const clicked: HTMLAnchorElement[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    saveFile(document, 'body-log-kopiya-2026-11-20.json', '{}');
    expect(clicked[0]!.download).toBe('body-log-kopiya-2026-11-20.json');
    expect(clicked[0]!.href).toBe('blob:copy');
    expect(document.querySelector('a')).toBeNull();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:copy');
    click.mockRestore();
  });

  it('gives each file the type its name says', () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:file';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    saveFile(document, 'body-log-zapysy-2026-11-20.pdf', new Uint8Array([37, 80, 68, 70]));
    saveFile(document, 'body-log-zapysy-2026-11-20.json', '{}');
    expect(blobs.map((blob) => [blob.type, blob.size])).toEqual([['application/pdf', 4], ['application/json', 2]]);
    click.mockRestore();
  });
});

describe('shareWith', () => {
  it('opens the share sheet', async () => {
    const share = vi.fn(async () => {});
    expect(await shareWith({ share }, DATA)).toBe('shared');
    expect(share).toHaveBeenCalledWith(DATA);
  });

  it('takes a closed sheet as cancelled', async () => {
    expect(await shareWith({ share: () => Promise.reject(new DOMException('', 'AbortError')) }, DATA)).toBe('cancelled');
  });

  it('says unavailable without a sheet or when it fails', async () => {
    expect(await shareWith({}, DATA)).toBe('unavailable');
    expect(await shareWith({ share: () => Promise.reject(new DOMException('', 'NotAllowedError')) }, DATA)).toBe('unavailable');
  });
});

describe('copyWith', () => {
  it('copies, and says false when the phone refuses or has no clipboard', async () => {
    const writeText = vi.fn(async () => {});
    expect(await copyWith({ writeText }, 'x')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('x');
    expect(await copyWith({ writeText: () => Promise.reject(new Error('denied')) }, 'x')).toBe(false);
    expect(await copyWith(undefined, 'x')).toBe(false);
  });
});

describe('screenHistory', () => {
  it('marks each step with its place and reports the place the browser arrived at', () => {
    const history = { state: { step: 3 } as unknown, pushState: vi.fn(), go: vi.fn() };
    const target = new EventTarget();
    const arrived = vi.fn();
    const steps = screenHistory(history, target);
    expect(steps.at()).toBe(3);
    history.state = null;
    expect(steps.at()).toBe(0);
    steps.listen(arrived);
    steps.push(2);
    expect(history.pushState).toHaveBeenCalledWith({ step: 2 }, '');
    steps.go(-2);
    expect(history.go).toHaveBeenCalledWith(-2);
    target.dispatchEvent(Object.assign(new Event('popstate'), { state: { step: 1 } }));
    // an entry from before 0.9's steps, or someone else's
    target.dispatchEvent(Object.assign(new Event('popstate'), { state: { depth: 1 } }));
    expect(arrived.mock.calls).toEqual([[1], [0]]);
  });
});
