import type { PasteAct, PasteView } from '../app/paste-flow';
import { countOf, type Changes, type FieldChange, type Line } from '../paste/preview';
import { emoticonsHtml } from '../ui/emoticons';
import { esc } from '../ui/html';
import { t } from '../i18n/lang';

/*
 * What «переглянути зміни» answers, under the paste field on the first screen
 * and in «налаштування через ШІ»: a refusal, what the app couldn't read, or
 * the preview. The preview says first that the records stay; then added,
 * changed and removed, each with its count, an empty one too; one main
 * button keeps a copy of the diary and then the settings.
 */

type Order = 'primary' | 'secondary' | 'tertiary';

const button = (order: Order, act: PasteAct, label: string, extra = '') =>
  `<button type="button" class="ctl btn btn--${order} btn--wide${extra}" data-paste-act="${act}">${label}</button>`;

const list = (lines: readonly string[]) =>
  (lines.length ? `<ul class="paste-result__lines t-2nd-regular">${lines.map((line) => `<li>${emoticonsHtml(line)}</li>`).join('')}</ul>` : '');

/* Texts here and from the settings (a phrase in «додано») may carry an emoticon: in the accent. */
const title = (text: string) => `<p class="t-1st-bold" tabindex="-1" data-paste-title>${emoticonsHtml(text)}</p>`;
const hint = (text: string) => (text ? `<p class="t-3rd-regular muted">${emoticonsHtml(text)}</p>` : '');

/** «назва: <muted>нахил таза лежачи</muted> → нахил таза», one per row. */
function fieldMarkup(field: FieldChange): string {
  const was = field.was === null ? '' : `<span class="muted">${emoticonsHtml(field.was)}</span> → `;
  return `<span class="paste-result__field">${esc(field.field)}: ${was}${emoticonsHtml(field.now)}</span>`;
}

/** A group's names, behind «показати всі N»; native, so it opens by keyboard and to a screen reader as well. */
function namesMarkup(names: readonly string[]): string {
  if (!names.length) return '';
  return `<details class="paste-result__more">
      <summary class="t-2nd-regular paste-result__toggle">
        <span class="paste-result__show">${t('показати всі {n}', { n: names.length })}</span>
        <span class="paste-result__hide">${t('сховати')}</span>
      </summary>
      <ul class="paste-result__lines t-2nd-regular">${names.map((name) => `<li>${emoticonsHtml(name)}</li>`).join('')}</ul>
    </details>`;
}

/** The term in the accent, then what follows it; a changed entry's fields under it. */
function lineMarkup(line: Line): string {
  const colon = line.text || line.fields.length ? ':' : '';
  const text = line.text ? ` ${emoticonsHtml(line.text)}` : '';
  return `<li>
      <span class="paste-result__term">${emoticonsHtml(line.term)}${colon}</span>${text}
      ${line.fields.map(fieldMarkup).join('')}
      ${namesMarkup(line.names)}
    </li>`;
}

const lines = (entries: readonly Line[]) =>
  `<ul class="paste-result__lines t-2nd-regular">${entries.map(lineMarkup).join('')}</ul>`;

/** «видалено · 0» and «нічого не видалено»: an empty part is shown too, so nothing is left to guess. */
function part(name: string, empty: string, entries: readonly Line[]): string {
  const body = entries.length ? lines(entries) : `<p class="t-2nd-regular muted">${empty}</p>`;
  return `<div class="paste-result__group">
      <p class="t-2nd-bold">${name} · ${countOf(entries)}</p>
      ${body}
    </div>`;
}

/** The first settings on a phone: what there will be, and «застосувати»; no copy, there is nothing to keep yet. */
function firstMarkup(changes: Changes): string {
  return `${title(t('ось що буде в налаштуваннях'))}${lines(changes.added)}
    ${button('primary', 'save', t('застосувати'))}
    ${button('secondary', 'cancel', t('скасувати'), ' btn--cancel')}`;
}

function changesMarkup(changes: Changes): string {
  return `${title(t('записи лишаються як були'))}
    <p class="t-2nd-regular muted">${t('міняються лише налаштування. мої страви й порядок секцій теж лишаються.')}</p>
    <p class="t-1st-bold">${t('ось що зміниться')}</p>
    ${part(t('додано'), t('нічого не додано'), changes.added)}
    ${part(t('змінено'), t('нічого не змінено'), changes.changed)}
    ${part(t('видалено'), t('нічого не видалено'), changes.removed)}
    <div class="paste-result__acts">
      ${button('primary', 'save-copy', t('зберегти копію й застосувати'))}
      <p class="t-2nd-regular muted">${t('спершу збережеться файл з усім щоденником, як «зберегти копію» в меню.')}</p>
      ${button('tertiary', 'save', t('застосувати без копії'))}
      ${button('secondary', 'cancel', t('скасувати'), ' btn--cancel')}
    </div>`;
}

function previewMarkup(view: PasteView & { kind: 'preview' }): string {
  if (view.nothing) {
    return `${title(t('нічого не зміниться'))}${hint(t('ці налаштування такі самі, як зараз.'))}${button('secondary', 'cancel', t('закрити'))}`;
  }
  return view.changes.first ? firstMarkup(view.changes) : changesMarkup(view.changes);
}

/** The inside of `[data-paste-result]`; empty when there is nothing to say. */
export function pasteResultMarkup(view: PasteView): string {
  if (view.kind === 'none') return '';
  if (view.kind === 'preview') return previewMarkup(view);
  if (view.kind === 'unknown') {
    return `${title(t('ось що застосунок не прочитав'))}${list(view.lines)}
      ${hint(t('таких полів у налаштуваннях немає, тож вони не збережуться. попроси свій ШІ виправити — або продовж без них.'))}
      ${button('primary', 'copy', t('скопіювати для ШІ, щоб виправити'))}${button('secondary', 'continue', t('продовжити без цього'))}`;
  }
  const { refusal } = view;
  return `${title(refusal.title)}${list(refusal.lines)}${hint(refusal.hint)}
    ${refusal.forAi === null ? '' : button('primary', 'copy', t('скопіювати для ШІ'))}`;
}

/** The box the result lives in; `role="status"` so a screen reader hears a new result. */
export const pasteResultBox = (view: PasteView) =>
  `<div class="paste-result" role="status" data-paste-result${view.kind === 'none' ? ' hidden' : ''}>${pasteResultMarkup(view)}</div>`;

/** Puts a new result into the box that is on the page and moves the focus to its first line. */
export function showPasteResult(host: ParentNode, view: PasteView): void {
  const box = host.querySelector<HTMLElement>('[data-paste-result]');
  if (!box) return;
  box.innerHTML = pasteResultMarkup(view);
  box.hidden = view.kind === 'none';
  box.querySelector<HTMLElement>('[data-paste-title]')?.focus();
}

/** The act of a tapped button of the result, if it is one. */
export function pasteActOf(target: Element): PasteAct | null {
  return (target.closest<HTMLElement>('button[data-paste-act]')?.dataset.pasteAct as PasteAct | undefined) ?? null;
}
