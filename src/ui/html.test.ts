import { describe, expect, it } from 'vitest';
import { esc, pipes, SEP } from './html';
import manifest from '../../public/manifest.webmanifest?raw';
import components from '../../components.html?raw';
import index from '../../index.html?raw';

describe('pages outside the app code part lines with «|», never «·» (FIXES-1.3 item 14, the tail)', () => {
  it('the manifest description (seen when installing), the components page and index.html', () => {
    expect(JSON.parse(manifest).description).toContain('телефоні. | a movement');
    expect(components).toContain('<title>компоненти | body.log</title>');
    for (const page of [manifest, components, index]) expect(page).not.toContain('·');
  });
});

describe('pipes (FIXES-1.3 item 14: «|» instead of «·», in the accent)', () => {
  it('marks every « | » that parts a line, also after a no-break space', () => {
    expect(pipes(esc(['3 км', '40 хв'].join(SEP)))).toBe('3 км <span class="sep" aria-hidden="true">|</span> 40 хв');
    expect(pipes('б 40 | ж')).toBe('б 40 <span class="sep" aria-hidden="true">|</span> ж');
  });

  it('leaves a «|» inside a word alone', () => {
    expect(pipes('a|b')).toBe('a|b');
  });
});
