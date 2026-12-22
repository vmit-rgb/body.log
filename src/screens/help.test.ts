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
      'бета 1.4.6 | 22.12.2026', 'бета 1.4.5 | 18.12.2026', 'бета 1.4.4 | 18.12.2026', 'бета 1.4.2 | 11.12.2026',
    ]);
    expect(entries[0]!.querySelectorAll('.help-change')).toHaveLength(0);
    expect(entries[0]!.querySelectorAll('li')).toHaveLength(3);
    expect(entries[1]!.querySelectorAll('li')).toHaveLength(1);
    expect(entries[2]!.querySelectorAll('li')).toHaveLength(4);
    expect(entries[3]!.querySelectorAll('.help-change')).toHaveLength(1);
    expect(entries[3]!.querySelector('.help-change h3')!.textContent).toBe('що таке одна порція');
    expect(entries[3]!.querySelector('.accordion__title')!.textContent).toBe('ще 5 дрібних змін');
  });

  it('folds every older version under what it was about', () => {
    const past = [...open().querySelectorAll('.help-past .faq__item')];
    expect(past).toHaveLength(11);
    expect(past.every((item) => item.querySelector<HTMLElement>('.help-panel')!.hidden)).toBe(true);
    expect(past[0]!.querySelector('.accordion__title')!.textContent).toBe('питання не щодня');
    expect(past[0]!.textContent).toContain('бета 1.4.0 | 02.12.2026');
    expect(past[1]!.querySelector('.accordion__title')!.textContent).toBe('довідка з анімаціями');
    expect(past[4]!.querySelector('.accordion__title')!.textContent).toBe('вставка їжі від ШІ');
    expect(past[10]!.textContent).toContain('але це все ще бета: щось може зламатися.');
  });

  it('makes the words that carry a line bold, and leaves no ** behind', () => {
    const host = open();
    expect(host.querySelector('.help-key')!.textContent).toBe('порція страви від ШІ');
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
    expect(panels).toHaveLength(37);
    for (const panel of panels) expect(panel.querySelector('.help-answer > p:first-child')!.textContent).not.toBe('');
    expect(host.textContent).not.toContain('**');
  });

  it('keeps the «->» of a path whole, in the install steps too', () => {
    const host = open();
    const arrows = [...host.querySelectorAll('.arrow')];
    expect(arrows.every((arrow) => arrow.textContent === '->')).toBe(true);
    expect(arrows).toHaveLength(host.textContent!.split('->').length - 1);
  });

  it('says «далі» to a screen reader in place of each «->»', () => {
    const arrows = [...open().querySelectorAll('.arrow')];
    expect(arrows.length).toBeGreaterThan(0);
    for (const arrow of arrows) {
      expect(arrow.getAttribute('aria-hidden')).toBe('true');
      expect(arrow.nextElementSibling!.className).toBe('visually-hidden');
      expect(arrow.nextElementSibling!.textContent).toBe('далі');
    }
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
