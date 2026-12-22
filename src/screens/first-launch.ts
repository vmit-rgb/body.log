import type { PasteAct } from '../app/paste-flow';
import { pasteActOf, pasteResultBox, showPasteResult } from './paste-result';
import { FOOTER, LANGUAGE_SWITCH, part, tabNote, wireLanguageSwitch, wireRestore } from './parts';
import { wireTabNote } from './install-how';
import { emoticonsHtml } from '../ui/emoticons';
import { withGrip } from '../ui/grip';
import { t } from '../i18n/lang';

export interface FirstLaunchActions {
  copyPrompt(): void;
  applySettings(text: string): void;
  /** A button of the result under the field: copy for the AI, go on, save, cancel. */
  pasteAct(act: PasteAct): void;
  /** The text in the field changed: the result shown no longer speaks about it. */
  pasteEdited(): void;
  restore(file: File): void;
  startWithoutAi(): void;
}

/* screen/first-launch (390:9149). Texts: Figma, Нитка's draft (COPY.md). */

const WARNINGS: readonly (readonly [marker: string, kind: string, label: string, text: string])[] = [
  ['[i]', 'info', t('до відома'), t('розмова з ШІ займає час. можна вийти й повернутися — застосунок відкриється одразу на полі для вставки.')],
  ['[!]', 'warn', t('важливо'), t('це розмова з ШІ про твоє здоровʼя. у налаштуваннях свого ШІ можна вимкнути навчання на твоїх розмовах.')],
  ['[!]', 'warn', t('важливо'), `${t('вправи від ШІ — не програма від фахівця. краще, коли вправи даєш ти: програму від фізіотерапевта чи лікаря передай своєму ШІ')} <3`],
  ['[*]', 'ai', t('посилання від ШІ'), t('посилання на вправи дає ШІ, і ніхто їх не перевіряв. вони позначені *.')],
  ['[i]', 'info', t('до відома'), t('застосунок нікуди не відправляє твої дані.')],
];

const consoleRows = WARNINGS.map(([marker, kind, label, text]) => `
  <li class="console__row">
    <span class="console__marker console__marker--${kind}" aria-label="${label}">${marker}</span>
    <span class="t-2nd-regular">${emoticonsHtml(text)}</span>
  </li>`).join('');

/* wave 7a (Olesia, 2026-11-18): no «маю андроїд / маю айфон» here, the field shows at once;
   pasting is the same on both phones. The install screen keeps its switch. */
const PASTE_HOW = t('у чаті з ШІ скопіюй його відповідь з налаштуваннями. тут натисни в полі -> «вставити».');

const MARKUP = `
  <div class="screen screen--framed">
    ${LANGUAGE_SWITCH}
    <section class="screen__section" aria-labelledby="intro-title">
      <h1 id="intro-title" class="t-h3">${emoticonsHtml(t('привіт! почнімо з налаштувань :)'))}</h1>
      <ol class="steps t-1st-regular">
        <li>${t('скопіюй промпт і встав у чат зі своїм ШІ.')}</li>
        <li>${t('відповідай на його питання — він складе налаштування.')}</li>
        <li>${t('скопіюй його відповідь і встав нижче.')}</li>
      </ol>
      <button type="button" class="ctl btn btn--primary btn--wide" data-copy-prompt>${t('скопіювати промпт')}</button>
    </section>

    <section class="screen__section" aria-labelledby="warnings-title">
      <h2 id="warnings-title" class="t-h4">${t('перед початком')}</h2>
      <div class="console">
        <p class="console__command t-2nd-bold" aria-hidden="true">$ cat before-you-start.txt</p>
        <ul class="console__rows">${consoleRows}</ul>
      </div>
    </section>

    <section class="screen__section" aria-labelledby="paste-title">
      <h2 id="paste-title" class="t-h4">${t('встав відповідь ШІ')}</h2>
      <div class="paste" data-paste>
        <p class="t-1st-regular" data-paste-how>${PASTE_HOW}</p>
        ${withGrip(`<textarea class="field paste__field" rows="3" aria-label="${t('відповідь ШІ')}" placeholder="${t('встав сюди відповідь ШІ')}" data-paste-field></textarea>`)}
        <button type="button" class="ctl btn btn--secondary btn--wide" data-apply disabled>${t('переглянути')}</button>
        <p class="t-3rd-regular muted">${t('кнопка стане активною, щойно вставиш текст.')}</p>
        ${pasteResultBox({ kind: 'none' })}
      </div>
    </section>

    <section class="screen__section screen__section--tight" aria-labelledby="other-title">
      <h2 id="other-title" class="t-2nd-bold muted">${t('або')}</h2>
      <div class="option">
        <button type="button" class="ctl btn btn--tertiary" data-restore>${t('відновити з копії')}</button>
        <p class="t-3rd-regular muted">${t('якщо переїжджаєш на новий телефон.')}</p>
        <input type="file" accept=".json,application/json,text/plain" hidden data-restore-file />
      </div>
      <div class="option">
        <button type="button" class="ctl btn btn--tertiary" data-start-without-ai>${t('почати без ШІ')}</button>
        <p class="t-3rd-regular muted">${t('з прикладами замість твоїх вправ. усе можна змінити в налаштуваннях.')}</p>
      </div>
    </section>
    ${FOOTER}
  </div>`;

function wirePaste(host: HTMLElement, actions: FirstLaunchActions): void {
  const paste = part<HTMLElement>(host, '[data-paste]');
  const field = part<HTMLTextAreaElement>(host, '[data-paste-field]');
  const apply = part<HTMLButtonElement>(host, '[data-apply]');

  field.addEventListener('input', () => {
    apply.disabled = field.value.trim() === '';
    actions.pasteEdited();
    showPasteResult(host, { kind: 'none' });
  });
  apply.addEventListener('click', () => actions.applySettings(field.value));
  paste.addEventListener('click', (event) => {
    const act = pasteActOf(event.target as Element);
    if (act) actions.pasteAct(act);
  });
}

/** Empties the paste field after a failed «застосувати»; «застосувати» goes off with it. */
export function clearPasteField(host: ParentNode): void {
  const field = host.querySelector<HTMLTextAreaElement>('[data-paste-field]');
  if (field) field.value = '';
  const apply = host.querySelector<HTMLButtonElement>('[data-apply]');
  if (apply) apply.disabled = true;
}

function wireOtherWays(host: HTMLElement, actions: FirstLaunchActions): void {
  wireRestore(host, actions.restore);
  part(host, '[data-start-without-ai]').addEventListener('click', () => actions.startWithoutAi());
}

/** `inTab`: the app runs in a browser tab, so the screen says that records won't stay (A-04). */
export function showFirstLaunch(host: HTMLElement, actions: FirstLaunchActions, inTab = false): void {
  host.innerHTML = MARKUP;
  wireLanguageSwitch(host);
  if (inTab) {
    part(host, '.lang').insertAdjacentHTML('afterend', tabNote());
    wireTabNote(host);
  }
  part(host, '[data-copy-prompt]').addEventListener('click', () => actions.copyPrompt());
  wirePaste(host, actions);
  wireOtherWays(host, actions);
}
