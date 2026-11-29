import { describe, expect, it } from 'vitest';
import { esc, pipes, SEP } from './html';

describe('pipes (FIXES-1.3 item 14: «|» instead of «·», in the accent)', () => {
  it('marks every « | » that parts a line, also after a no-break space', () => {
    expect(pipes(esc(['3 км', '40 хв'].join(SEP)))).toBe('3 км <span class="sep" aria-hidden="true">|</span> 40 хв');
    expect(pipes('б 40 | ж')).toBe('б 40 <span class="sep" aria-hidden="true">|</span> ж');
  });

  it('leaves a «|» inside a word alone', () => {
    expect(pipes('a|b')).toBe('a|b');
  });
});
