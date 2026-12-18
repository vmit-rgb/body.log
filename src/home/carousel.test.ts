// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { chartSvg } from './carousel';

/** The `d` of each line drawn, split into its pieces (each starts with M). */
function pieces(points: readonly (number | null)[], weekly = false): string[][] {
  const x = points.map(() => '');
  const svg = chartSvg({ min: 0, max: 10, lines: [points], x, ends: false, weekly }, 300, 1);
  const d = /class="chart__line" d="([^"]*)"/.exec(svg)?.[1] ?? '';
  return d.split('M').filter(Boolean).map((piece) => piece.trim().split(/\s*L/));
}

describe('the chart line over days without an answer', () => {
  it('joins the points across one day without an answer', () => {
    expect(pieces([1, null, 3])).toHaveLength(1);
  });

  it('joins the points across two days in a row without an answer', () => {
    expect(pieces([1, null, null, 4])).toHaveLength(1);
  });

  it('breaks the line from three days in a row without an answer', () => {
    expect(pieces([1, null, null, null, 5])).toHaveLength(2);
  });

  it('keeps each point of the joined line', () => {
    expect(pieces([1, null, 3, 4]).flat()).toHaveLength(3);
  });

  it('breaks the line over a missing week on a weekly chart', () => {
    expect(pieces([1, null, 3], true)).toHaveLength(2);
  });

  it('draws no line before the first answer or after the last', () => {
    expect(pieces([null, null, null, 2, 3, null, null, null])).toHaveLength(1);
  });
});
