// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { DayKey } from '../domain/dates';
import { emptyDay, readDay, type Day } from '../domain/day';
import { readSettings } from '../domain/settings';
import { checkInBody, daytimeBody, morningBody, movementBody, noteBody, workoutBody, type SectionContext } from './sections';
import { homeSession } from './session';

/* What a section shows for unusual settings. Invented data only. */

const DATE = '2026-11-11' as DayKey;

function render(markup: string): HTMLElement {
  const box = document.createElement('div');
  box.innerHTML = markup;
  return box;
}

const ctx = (profile: Record<string, unknown>, day: Day = emptyDay(DATE)): SectionContext => ({
  settings: readSettings(profile), day, days: {}, session: homeSession(),
});
const texts = (box: HTMLElement, selector: string) => [...box.querySelectorAll(selector)].map((element) => element.textContent!.trim());

describe('names and hints that are missing', () => {
  it('a question without a name says «без назви», every kind', () => {
    const trackers = ['scale', 'yesno', 'number', 'note'].map((kind) => ({ id: kind, kind, ask: ['morning'] }));
    const box = render(checkInBody(ctx({ trackers }), 'morning'));
    expect(texts(box, '.tracker__name, .checkbox__label, .labeled__name, .tracker__note > .t-1st-semibold')).toEqual(['без назви', 'без назви', 'без назви', 'без назви']);
    expect(box.querySelectorAll('.muted')).toHaveLength(0);
  });

  it('an exercise without a name and a movement kind without a name', () => {
    const box = render(morningBody(ctx({ morningWarmup: { enabled: true, levels: [{ id: 'l', items: [{ exercise: 'x' }] }] }, exercises: [{ id: 'x' }] })));
    expect(texts(box, '.ex-check .checkbox__label')).toEqual(['вправа без назви']);
    expect(texts(box, '.accordion__title')).toEqual(['рівень 1']);
    expect(texts(render(movementBody(ctx({ movement: { enabled: true, kinds: [{ id: 'k' }] } }))), '.mv-kind > p')).toEqual(['без назви']);
  });

  it('a chip without a name, an exercise gone from the settings in a workout', () => {
    expect(texts(render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups: [{ id: 'g' }] } }))), '.chip')).toEqual(['без назви']);
    const day = readDay({ wo: { session: 's' } }, DATE);
    const box = render(workoutBody(ctx({ workout: { enabled: true, sessions: [{ id: 's', name: 'а', items: [{ exercise: 'gone' }] }] } }, day)));
    expect(texts(box, '.accordion--exercise .accordion__title')).toEqual(['вправа, якої вже немає']);
  });

  it('says where to add levels and workouts when there are none', () => {
    expect(render(morningBody(ctx({}))).textContent).toContain('рівнів ще немає. додай їх у налаштуваннях.');
    expect(render(workoutBody(ctx({}))).textContent).toContain('тренувань ще немає. додай їх у налаштуваннях.');
    expect(render(daytimeBody(ctx({}))).querySelector('.how-acc')).toBeNull();
  });
});

describe('a morning warm-up done later in the day', () => {
  const profile = {
    morningWarmup: { enabled: true, levels: [{ id: 'l', items: [{ exercise: 'x' }] }] },
    exercises: [{ id: 'x', name: 'шия' }],
    trackers: [{ id: 'dizzy', name: 'було запаморочення?', kind: 'yesno', ask: ['afterMorningWarmup'] }],
  };

  it('offers «сталось не зранку» under the levels, unticked, with the questions after it', () => {
    const box = render(morningBody(ctx(profile)));
    const late = box.querySelector<HTMLInputElement>('[data-input="late"]')!;
    expect(late.checked).toBe(false);
    expect(late.closest('label')!.textContent).toContain('сталось не зранку');
    expect(box.textContent).toContain('було запаморочення?');
  });

  it('once ticked, keeps the box ticked and doesn\'t ask the questions after the morning warm-up', () => {
    const box = render(morningBody(ctx(profile, readDay({ mw: { ticks: ['x'], late: true } }, DATE))));
    expect(box.querySelector<HTMLInputElement>('[data-input="late"]')!.checked).toBe(true);
    expect(box.textContent).not.toContain('було запаморочення?');
  });

  it('has no box while there are no levels', () => {
    expect(render(morningBody(ctx({}))).querySelector('[data-input="late"]')).toBeNull();
  });
});

describe('answers already given', () => {
  const trackers = [
    { id: 'ok', name: 'добре?', kind: 'yesno', ask: ['morning'] },
    { id: 'pulse', name: 'пульс', kind: 'number', units: [''], ask: ['morning'] },
    { id: 'p', name: 'тиск', kind: 'numbers', units: ['мм', 'мм'], ask: ['morning'] },
    { id: 'n', name: 'нотатка', kind: 'note', hint: 'коротко', ask: ['morning'] },
  ];
  const day = readDay({ t: { morning: { ok: 'yes', pulse: 61, p: [120, null], n: 'спокійно' } } }, DATE);
  const box = render(checkInBody(ctx({ trackers }, day), 'morning'));

  it('shows them in place', () => {
    expect(box.querySelector<HTMLInputElement>('[data-input="yesno"]')!.checked).toBe(true);
    expect([...box.querySelectorAll<HTMLInputElement>('.number__input')].map((input) => input.value)).toEqual(['61', '120', '']);
    expect(box.querySelector('textarea')!.textContent).toBe('спокійно');
    expect(texts(box, '.muted')).toEqual(['коротко']);
  });

  it('names a field without a unit by the question alone', () => {
    expect(box.querySelector('.number__input')!.getAttribute('aria-label')).toBe('пульс');
  });

  it('draws two numbers as one field [ ] / [ ] with one unit (input/base number-pair, VISUAL-AUDIT п. 17)', () => {
    const pairs = box.querySelectorAll<HTMLElement>('.number--pair');
    expect(pairs).toHaveLength(1);
    const pair = pairs[0]!;
    expect(pair.querySelectorAll('.number__input')).toHaveLength(2);
    expect(texts(pair, '.number__slash')).toEqual(['/']);
    expect(texts(pair, '.number__unit')).toEqual(['мм']);
    expect([...pair.querySelectorAll('.number__input')].map((input) => input.getAttribute('aria-label'))).toEqual(['тиск, перше число, мм', 'тиск, друге число, мм']);
  });

  it('names both units when the two numbers differ', () => {
    const mixed = [{ id: 'q', name: 'вага', kind: 'numbers', units: ['кг', 'г'], ask: ['morning'] }];
    expect(texts(render(checkInBody(ctx({ trackers: mixed }, day), 'morning')), '.number__unit')).toEqual(['кг / г']);
  });

  it('tells the line how many letters are typed, so it starts after them (input/base filled)', () => {
    const lengths = [...box.querySelectorAll<HTMLInputElement>('.number__input')].map((input) => input.style.getPropertyValue('--len'));
    expect(lengths).toEqual(['2', '3', '0']);
  });
});

describe('exercises, links and how-to', () => {
  const exercises = [
    { id: 'a', name: 'а', source: { type: 'link', url: 'https://example.com/a', by: 'user' } },
    { id: 'b', name: 'б' },
  ];

  it('a link given by the person has no *, and a how-to may be just the link', () => {
    const box = render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups: [{ id: 'g', name: 'для спини', items: [{ exercise: 'a' }, { exercise: 'b' }] }] }, exercises })));
    expect(box.querySelector('a')!.getAttribute('href')).toBe('https://example.com/a');
    expect(box.querySelector('.ai-mark')).toBeNull();
    expect(box.querySelector('.how')).toBeNull();
    expect(texts(box, '.zone__item p')).toEqual(['а', 'б']);
  });

  it('a workout: the plan reads «3 × 10 на кожну ногу», «30 с», or nothing', () => {
    const items = [
      { exercise: 'a', sets: 3, reps: '10 на кожну ногу' },
      { exercise: 'b', seconds: 30, fields: ['seconds'] },
      { exercise: 'b', fields: ['reps', 'seconds'], seconds: 20 },
    ];
    const day = readDay({ wo: { session: 's' } }, DATE);
    const box = render(workoutBody(ctx({ workout: { enabled: true, sessions: [{ id: 's', name: 'тренування на спину', items }] }, exercises }, day)));
    expect(texts(box, '.accordion--exercise .accordion__meta')).toEqual(['3 × 10 на кожну ногу', '30 с', '20']);
    expect(texts(box, '.wo-title')).toEqual(['тренування на спину']);
    expect(box.querySelector('.how-acc .accordion--paragraph')).toBeNull();
    expect(box.querySelectorAll('.wo-ex__sub p')).toHaveLength(0);
  });

  it('a workout removed from the settings keeps its records', () => {
    const box = render(workoutBody(ctx({}, readDay({ wo: { session: 'gone' } }, DATE))));
    expect(box.textContent).toContain('цього тренування вже немає в налаштуваннях. записи збережено.');
  });
});

describe('a warm-up exercise as checklist/exercise (VISUAL-AUDIT п. 12, 14, 15)', () => {
  const exercises = [
    { id: 'a', name: 'присідання', how: 'повільно' },
    { id: 't', name: 'планка', how: 'рівно' },
    { id: 'p', name: 'без опису' },
  ];
  const level = { id: 'l', duration: '5 хв', items: [{ exercise: 'a', reps: 10 }, { exercise: 't', seconds: 30 }, { exercise: 'p', reps: 5 }] };
  const box = render(morningBody(ctx({ morningWarmup: { enabled: true, levels: [level] }, exercises })));
  const item = (n: number) => box.querySelectorAll<HTMLElement>('.ex-check')[n]!;

  it('puts the count right after the name, small', () => {
    expect(texts(item(0), '.ex-check__name')).toEqual(['присідання 10 разів']);
    expect(item(0).querySelector('.ex-check__name .ex-check__reps')!.className).toBe('ex-check__reps t-3rd-semibold');
  });

  it('opens «як робити» with + at the right of the row, not with a row of its own', () => {
    const more = item(0).querySelector<HTMLButtonElement>('.ex-check__head > .ex-check__more')!;
    expect(more.getAttribute('aria-label')).toBe('як робити: присідання');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(box.querySelector(`#${more.getAttribute('aria-controls')}`)!.textContent).toContain('повільно');
    expect(box.querySelector('.ex-check .how-acc')).toBeNull();
  });

  it('has no + when there is nothing to open', () => {
    expect(item(2).querySelector('.ex-check__more')).toBeNull();
  });

  it('keeps a timed exercise open with its stopwatch, «ще раз» under it and no number for one round', () => {
    const more = item(1).querySelector<HTMLButtonElement>('.ex-check__more')!;
    expect(more.getAttribute('aria-expanded')).toBe('true');
    const details = box.querySelector<HTMLElement>(`#${more.getAttribute('aria-controls')}`)!;
    expect(details.querySelector('.sw')).not.toBeNull();
    expect(texts(details, '.set-row__n')).toEqual(['']);
    expect(details.querySelector('.sw-block > .btn--tertiary')!.textContent).toBe('ще раз');
  });

  it('puts «позначити весь рівень» first in the open level, under its time line', () => {
    const body = box.querySelector('.acc-body--group')!;
    expect(body.firstElementChild!.textContent).toBe('позначити весь рівень');
  });
});

describe('the pulse timer (wave 6, Olesia, MY-FIXES)', () => {
  const trackers = [{ id: 'pulse', name: 'пульс', kind: 'number', units: ['уд/хв'], ask: ['morning'], timer: { enabled: true, seconds: 30 } }];
  const box = render(checkInBody(ctx({ trackers }), 'morning'));

  it('puts the name, the field and «уд/хв» on one row as other numbers, and the timer (as the stopwatch) on the next', () => {
    const labeled = box.querySelector('.pulse > .labeled')!;
    expect(labeled.querySelector('.labeled__name')!.textContent).toBe('пульс');
    expect(labeled.querySelector('.number__input')!.getAttribute('aria-label')).toBe('пульс, уд/хв');
    expect(labeled.querySelector('.number__unit')!.textContent).toBe('уд/хв');
    const row = box.querySelector('.pulse > .pulse__row')!;
    expect(row.querySelector('input')).toBeNull();
    expect(row.querySelector('.sw .sw__btn')!.getAttribute('aria-label')).toBe('запустити таймер, 30 с');
    expect(row.querySelector('.sw .sw__time')!.textContent).toBe('0:30');
  });
});

describe('a picked workout as activity/section workout-active (VISUAL-AUDIT п. 19)', () => {
  const exercises = [{ id: 'a', name: 'тяга' }];
  const workout = { enabled: true, hint: 'відпочинок 60 с між підходами', sessions: [{ id: 's', name: 'тренування А', items: [{ exercise: 'a', sets: 2, reps: '10', fields: ['weight', 'reps'] }] }] };
  const earlier = '2026-11-09' as DayKey;
  const days = { [earlier]: readDay({ wo: { session: 's', ex: { a: [{ w: 5, r: 10, s: null }] } } }, earlier) };
  const box = render(workoutBody({ ...ctx({ workout, exercises }, readDay({ wo: { session: 's' } }, DATE)), days }));

  it('names the workout in header 5 and the rules in 1st text regular', () => {
    expect(box.querySelector('.wo-title')!.className).toBe('t-h5 wo-title');
    expect(box.querySelector('.wo-rules')!.className).toBe('wo-rules t-1st-regular');
    expect(box.querySelector('.wo-rules')!.textContent).toBe('відпочинок 60 с між підходами');
  });

  it('draws units in «минулого разу» small and muted', () => {
    expect(box.querySelector('.wo-ex__sub p')!.innerHTML).toBe('<b>минулого разу:</b> 5 <span class="unit">кг</span> × 10');
  });
});

describe('numbers and × on rows (killing mutants)', () => {
  it('numbers several rounds of a timed exercise', () => {
    const level = { id: 'l', items: [{ exercise: 't', seconds: 30 }] };
    const day = readDay({ mw: { times: { t: [20, 0] } } }, DATE);
    const box = render(morningBody(ctx({ morningWarmup: { enabled: true, levels: [level] }, exercises: [{ id: 't', name: 'планка' }] }, day)));
    expect(texts(box, '.set-row__n')).toEqual(['1', '2']);
    expect(texts(box, '[data-sw-time]')).toEqual(['00.20.00', '00.00.00']);
    // a stored 0 is a time too, not an empty round
    expect([...box.querySelectorAll<HTMLElement>('.sw')].map((sw) => sw.dataset.state)).toEqual(['saved', 'saved']);
  });

  it('gives × from the second set and the second lap, never to the first', () => {
    const workout = { enabled: true, sessions: [{ id: 's', items: [{ exercise: 'a', sets: 2, fields: ['reps'] }] }] };
    const wo = render(workoutBody(ctx({ workout, exercises: [{ id: 'a', name: 'тяга' }] }, readDay({ wo: { session: 's' } }, DATE))));
    expect([...wo.querySelectorAll('.set-row')].map((row) => row.querySelector('.rm') ? '×' : '-')).toEqual(['-', '×']);
    const movement = { enabled: true, kinds: [{ id: 'k', name: 'ходьба', fields: ['km'] }] };
    const mv = render(movementBody(ctx({ movement }, readDay({ mv: { k: { km: 1, min: null, steps: null, more: [{ km: 2, min: null, steps: null }] } } }, DATE))));
    expect([...mv.querySelectorAll('.set-row')].map((row) => row.querySelector('.rm') ? '×' : '-')).toEqual(['-', '×']);
  });

  it('names a pulse question without a name', () => {
    const trackers = [{ id: 'p', kind: 'number', units: ['уд/хв'], ask: ['morning'], timer: { enabled: true, seconds: 30 } }];
    expect(texts(render(checkInBody(ctx({ trackers }), 'morning')), '.pulse .labeled__name')).toEqual(['без назви']);
  });
});

describe('text fields with the resize grip (п. 18)', () => {
  it('gives the note and a note question the grip', () => {
    const trackers = [{ id: 'n', name: 'нотатка', kind: 'note', ask: ['morning'] }];
    expect(render(checkInBody(ctx({ trackers }), 'morning')).querySelector('.field-wrap > textarea.field + .field-grip')).not.toBeNull();
    expect(render(noteBody(ctx({}))).querySelector('.field-wrap > textarea.note-field + .field-grip')).not.toBeNull();
    // «зберігається, поки пишеш» right after the field, marked for its glyph run (ui/notes.ts)
    expect(render(noteBody(ctx({}))).querySelector('.field-wrap + [data-saving]')!.textContent).toBe('зберігається, поки пишеш');
  });
});

describe('daytime warm-up: stopwatch and timer (FIXES-1.3 item 2)', () => {
  const exercises = [{ id: 'a', name: 'планка' }, { id: 'b', name: 'вис' }, { id: 'c', name: 'нахили' }, { id: 'd', name: 'стійка' }];
  const groups = [
    { id: 'g1', name: 'для спини', items: [{ exercise: 'a', seconds: 30 }, { exercise: 'c', reps: 10 }, { exercise: 'b', seconds: 20, timer: true }] },
    { id: 'g2', name: 'для ніг', items: [{ exercise: 'a', seconds: 30 }, { exercise: 'd', seconds: 40, timer: true }] },
  ];

  it('sits between the chips and «як робити», stopwatch, a line of dashes, timer', () => {
    const box = render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups }, exercises })));
    const order = [...box.children].map((element) => element.className);
    expect(order.indexOf('chips')).toBe(order.indexOf('sub') - 1);
    expect(order.indexOf('sub') + 1).toBe(order.findIndex((name) => name.startsWith('how-acc')));
    const sub = box.querySelector('.sub')!;
    expect(sub.querySelector('.accordion__title')!.textContent!.trim()).toBe('секундомір і таймер');
    expect(texts(sub as HTMLElement, '.dw-timers > .t-1st-semibold')).toEqual(['секундомір', 'таймер']);
    expect(sub.querySelector('.dw-timers + .dw-rule + .dw-timers')).not.toBeNull();
    expect(sub.querySelector('.dw-rule')!.textContent).toMatch(/^-+$/);
    // one row per exercise, even in two groups; no row for an exercise without seconds
    expect(texts(sub as HTMLElement, '.dw-timer > p')).toEqual(['планка | 30 с', 'вис | 20 с', 'стійка | 40 с']);
    expect(sub.querySelectorAll('.sw--timer')).toHaveLength(2);
    expect(sub.querySelector('[data-sw="dw|b|0"]')!.getAttribute('aria-label')).toBe('запустити таймер, 1');
  });

  it('one kind only: its name is the title, no dashes; no seconds at all, no subsection', () => {
    const only = [{ id: 'g', name: 'для спини', items: [{ exercise: 'b', seconds: 20, timer: true }] }];
    const box = render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups: only }, exercises })));
    expect(box.querySelector('.sub .accordion__title')!.textContent!.trim()).toBe('таймер');
    expect(box.querySelector('.dw-rule')).toBeNull();
    expect(box.querySelector('.dw-timers > .t-1st-semibold')).toBeNull();
    const plain = [{ id: 'g', name: 'для спини', items: [{ exercise: 'c', reps: 10 }] }];
    expect(render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups: plain }, exercises }))).querySelector('.dw-timer')).toBeNull();
  });

  it('times saved in the day show as rounds, × on each, «ще раз» under them (item 16, as the morning warm-up)', () => {
    const day = readDay({ dt: { times: { a: [12, 40] } } }, DATE);
    const box = render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups }, exercises }, day)));
    const plank = box.querySelector('.dw-timer')!;
    expect(texts(plank as HTMLElement, '.set-row__n')).toEqual(['1', '2']);
    expect(plank.querySelector('[data-sw="dw|a|0"]')!.getAttribute('aria-label')).toBe('збережено. натисни, щоб перезаписати, 1');
    expect(plank.querySelector('[data-sw-time$="dw|a|1"]')!.textContent).toBe('00.40.00');
    expect(plank.querySelector('[data-rm="dw|a|1"]')!.getAttribute('aria-label')).toBe('видалити таймер 2');
    const more = plank.querySelector('[data-act="more-dw"]')!;
    expect([more.textContent, more.getAttribute('data-ex')]).toEqual(['ще раз', 'a']);
    // the morning «ще раз» tip stays in the morning warm-up
    expect(box.querySelector('.tip')).toBeNull();
  });

  it('a row opened with «ще раз» and never run: two rows, the timer starts from its seconds', () => {
    const day = readDay({ dt: { times: {}, rows: { b: 2 } } }, DATE);
    const box = render(daytimeBody(ctx({ daytimeWarmup: { enabled: true, groups }, exercises }, day)));
    expect(box.querySelectorAll('[data-sw^="dw|b|"]')).toHaveLength(2);
    expect(box.querySelector('[data-sw-time$="dw|b|1"]')!.textContent).toBe('00.20.00');
  });
});
