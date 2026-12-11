import { esc } from './html';
import { iconSvg } from './icons';
import { t } from '../i18n/lang';

/*
 * The search field of the notes (search/field): a magnifier inside on the
 * left, «очистити» on the right while there is text. Other searches take the
 * same look from here; the notes panel keeps its own wiring.
 */

export interface SearchFieldSpec {
  readonly label: string;
  readonly value: string;
  /** The input's own attributes: what reads it and where focus comes back. */
  readonly attrs: string;
}

export function searchFieldHtml(spec: SearchFieldSpec): string {
  const label = esc(spec.label);
  const clear = `class="ctl icon-btn icon-btn--secondary search__clear" aria-label="${t('очистити')}" data-search-clear`;
  return `<div class="search__field">
      ${iconSvg('search')}
      <input class="search__input" type="search" autocomplete="off" enterkeyhint="search"
        placeholder="${label}" aria-label="${label}" value="${esc(spec.value)}" ${spec.attrs} />
      <button type="button" ${clear}${spec.value === '' ? ' hidden' : ''}>${iconSvg('close')}</button>
    </div>`;
}

const inputOf = (from: Element) =>
  from.closest('.search__field')?.querySelector<HTMLInputElement>('.search__input') ?? null;

/** «очистити» empties the field and says so as typing would; it shows only while there is text. */
export function wireSearchFields(root: HTMLElement): void {
  root.addEventListener('click', (event) => {
    const clear = (event.target as Element).closest('[data-search-clear]');
    const input = clear && inputOf(clear);
    if (!input) return;
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
  root.addEventListener('input', (event) => {
    const input = event.target as Element;
    if (!input.classList.contains('search__input')) return;
    const clear = input.closest('.search__field')?.querySelector<HTMLElement>('[data-search-clear]');
    if (clear) clear.hidden = (input as HTMLInputElement).value === '';
  });
}
