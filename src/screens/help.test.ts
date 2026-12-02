// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { showWhatsNew } from './help';
import { emptyMonth } from './history';
import type { DayKey } from '../domain/dates';
import type { MonthKey } from '../domain/stats';

describe('«що нового»', () => {
  it('has beta 1.3.1 on top, then 1.3.0, 1.2.4, 1.2.3, 1.2.2, 1.2.1, 1.1.1, 1.0.1 and 1.0; the 0.x entries were deleted (copy fix A9, Olesia, 2026-11-21)', () => {
    const host = document.createElement('div');
    showWhatsNew(host, { menu: () => {}, search: () => {}, close: () => {} });
    const text = host.textContent!;
    const entries = [...host.querySelectorAll('.news__entry')];
    expect(entries).toHaveLength(9);
    expect(entries[0]!.querySelector('h2')!.textContent).toContain('бета 1.3.1 | 01.12.2026');
    expect(entries[0]!.querySelectorAll('.news__changes li')).toHaveLength(2);
    expect(entries[1]!.querySelector('h2')!.textContent).toContain('бета 1.3.0 | 29.11.2026');
    expect(entries[1]!.querySelectorAll('.news__changes li')).toHaveLength(8);
    expect(entries[1]!.textContent).toContain('кругла кнопка під календарем відкриває фільтри');
    expect(entries[1]!.textContent).toContain('у PDF тепер є їжа');
    expect(entries[2]!.querySelector('h2')!.textContent).toContain('бета 1.2.4 | 23.11.2026');
    expect(entries[2]!.textContent).toContain('одразу копіює запит');
    expect(entries[3]!.querySelector('h2')!.textContent).toContain('бета 1.2.3 | 23.11.2026');
    expect(entries[3]!.textContent).toContain('цілими полями');
    expect(entries[4]!.querySelector('h2')!.textContent).toContain('бета 1.2.2 | 23.11.2026');
    expect(entries[4]!.textContent).toContain('таймер у вправах тренування й ранкової розминки');
    expect(entries[4]!.textContent).toContain('додати вправу');
    expect(entries[5]!.querySelector('h2')!.textContent).toContain('бета 1.2.1 | 23.11.2026');
    expect(entries[5]!.textContent).toContain('їжа: що й коли їси');
    expect(entries[6]!.querySelector('h2')!.textContent).toContain('бета 1.1.1 | 22.11.2026');
    expect(entries[6]!.textContent).toContain('кроки й км зі «Здоровʼя»');
    expect(entries[7]!.querySelector('h2')!.textContent).toContain('бета 1.0.1 | 22.11.2026');
    expect(entries[7]!.querySelectorAll('.news__changes li')).toHaveLength(3);
    expect(entries[7]!.textContent).toContain('кнопка «встановити» на андроїді.');
    expect(entries[8]!.querySelector('h2')!.textContent).toContain('бета 1.0 | 21.11.2026');
    expect(text).not.toContain('бета 0.9');
    expect(text).toContain('але це все ще бета: щось може зламатися.');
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
