import { esc } from './html';

/**
 * A bubble over the content: under its row it hangs from a zero-height
 * anchor, so it moves nothing. `above`: inside the slider's head, over
 * «зберегти», pointing down at it. `text` is the app's own, already safe.
 */
export function tip(id: string, text: string, above = false): string {
  const bubble = `<div class="tip${above ? ' tip--above' : ''}" role="note" data-tip-id="${esc(id)}"><p class="t-3rd-regular tip__text">${text}</p></div>`;
  return above ? bubble : `<div class="tip-anchor">${bubble}</div>`;
}
