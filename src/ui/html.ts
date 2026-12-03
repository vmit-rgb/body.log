import { t } from '../i18n/lang';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text from the settings or the log, safe inside HTML text and quoted attributes. */
export function esc(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ENTITIES[char]!);
}

/**
 * Marked text in which the «->» of a path never breaks between its two signs.
 * A screen reader hears «далі» in its place, not the signs.
 */
export function wholeArrows(html: string): string {
  const arrow = '<span class="arrow" aria-hidden="true">-&gt;</span>';
  return html.replaceAll('-&gt;', `${arrow}<span class="visually-hidden">${esc(t('далі'))}</span>`);
}

/*
 * The separator between the parts of a line is «|», never «·» (Olesia, 2026-11-29,
 * FIXES-1.3 item 14: «всюди-всюди»). In markup it is in the accent; screen readers skip it,
 * the spaces around it already part the words.
 */
export const SEP = ' | ';
export const SEP_HTML = '<span class="sep" aria-hidden="true">|</span>';

/** Escaped text with its « | » separators in the accent. For text content only, never inside an attribute. */
export function pipes(escaped: string): string {
  return escaped.replace(/([  ])\|(?= )/g, `$1${SEP_HTML}`);
}
