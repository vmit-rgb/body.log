// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { showHowToUse, showWhatsNew } from './help';
import { emptyMonth } from './history';
import type { DayKey } from '../domain/dates';
import type { MonthKey } from '../domain/stats';

describe('«що нового»', () => {
  const open = () => {
    const host = document.createElement('div');
    showWhatsNew(host, { menu: () => {}, search: () => {}, close: () => {} });
    return host;
  };

  it('shows the versions whole down to the last one with large changes, newest on top', () => {
    const entries = [...open().querySelectorAll('.news__entry')];
    expect(entries.map((entry) => entry.querySelector('h2')!.textContent)).toEqual([
      'бета 1.3.2 | 01.12.2026', 'бета 1.3.1 | 01.12.2026', 'бета 1.3.0 | 29.11.2026',
    ]);
    expect(entries[0]!.querySelectorAll('.help-list li')).toHaveLength(5);
    expect(entries[2]!.querySelectorAll('.help-change')).toHaveLength(5);
    expect(entries[2]!.querySelector('.accordion__title')!.textContent).toBe('ще 9 дрібних змін');
    expect(entries[2]!.textContent).toContain('у PDF тепер є їжа');
  });

  it('folds every older version under what it was about', () => {
    const past = [...open().querySelectorAll('.help-past .faq__item')];
    expect(past).toHaveLength(7);
    expect(past.every((item) => item.querySelector<HTMLElement>('.help-panel')!.hidden)).toBe(true);
    expect(past[0]!.querySelector('.accordion__title')!.textContent).toBe('вставка їжі від ШІ');
    expect(past[0]!.textContent).toContain('бета 1.2.4 | 23.11.2026');
    expect(past[6]!.textContent).toContain('але це все ще бета: щось може зламатися.');
  });

  it('makes the words that carry a line bold, and leaves no ** behind', () => {
    const host = open();
    expect(host.querySelector('.help-key')!.textContent).toBe('«як користуватись» з анімаціями');
    expect(host.textContent).not.toContain('**');
  });
});

describe('«як користуватись»', () => {
  const open = () => {
    const host = document.createElement('div');
    showHowToUse(host, { menu: () => {}, search: () => {}, close: () => {} });
    return host;
  };

  it('has an answer to every question: the main thing first, no ** left', () => {
    const host = open();
    const panels = [...host.querySelectorAll('.help-panel')];
    expect(panels).toHaveLength(36);
    for (const panel of panels) expect(panel.querySelector('.help-answer > p:first-child')!.textContent).not.toBe('');
    expect(host.textContent).not.toContain('**');
  });

  it('keeps the «->» of a path whole, in the install steps too', () => {
    const host = open();
    const arrows = [...host.querySelectorAll('.arrow')];
    expect(arrows.every((arrow) => arrow.textContent === '->')).toBe(true);
    expect(arrows).toHaveLength(host.textContent!.split('->').length - 1);
  });

  it('shows the install steps in the first answer', () => {
    const first = open().querySelector('.help-panel')!;
    expect(first.querySelectorAll('[data-steps] li').length).toBeGreaterThan(2);
    expect(first.querySelectorAll('[data-platform]')).toHaveLength(2);
  });

  it('says where «зберегти» of the slider is: over it', () => {
    expect(open().textContent).toContain('натисни «зберегти» праворуч над ним');
  });
});

describe('a month without entries (copy fix A5)', () => {
  it('this month has days ahead, a past one is just a month, named as on the cards', () => {
    const empty = (month: string) => emptyMonth(month as MonthKey, '2026-11-21' as DayKey);
    expect(empty('2026-11')).toBe('цього місяця записів ще немає. зате попереду купа днів :3');
    expect(empty('2026-10')).toBe('за жовтень записів немає. пропущений місяць — просто місяць :)');
    expect(empty('2025-12')).toBe('за грудень 2025 записів немає. пропущений місяць — просто місяць :)');
  });
});
