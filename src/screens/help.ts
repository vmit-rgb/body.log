import { detectPlatform, type Phone } from '../app/start';
import { plural } from '../domain/numbers';
import { ANSWERS, type Answer, type AnswerGroup } from '../help/answers';
import { NEWS, type Change, type Version } from '../help/news';
import { phoneMarkup, wireScenes } from '../help/scene-phone';
import { lang, t } from '../i18n/lang';
import { wireAccordions } from '../ui/accordion';
import { emoticonsHtml } from '../ui/emoticons';
import { esc, wholeArrows } from '../ui/html';
import { mountInstallDemo, type DemoPlayer } from '../ui/install-demo';
import { moving } from '../ui/motion';
import { pagesBarMarkup, wirePagesBar } from './bar';
import { FOOTER, part, platformToggles, wireInstallSteps } from './parts';

/*
 * The two pages from the menu's help links, both with the bar of the history
 * (≡ 🔍 ✕). Their texts are in help/answers.ts and help/news.ts, the scenes in
 * the phones are demo/scenes.ts.
 */

export interface HelpActions {
  /** ≡: back to the menu. */
  menu(): void;
  search(): void;
  /** ✕: home. */
  close(): void;
}

/** A line of the help: emoticons and the name as everywhere, **the words that carry it** in bold. */
const rich = (text: string) =>
  wholeArrows(emoticonsHtml(text)).replace(/\*\*(.+?)\*\*/g, '<strong class="help-key">$1</strong>');

const steps = (rows?: readonly string[]) =>
  (rows ? `<ol class="help-steps t-2nd-regular">${rows.map((row) => `<li><span>${rich(row)}</span></li>`).join('')}</ol>` : '');

const list = (rows?: readonly string[]) =>
  (rows ? `<ul class="news__changes help-list t-2nd-regular">${rows.map((row) => `<li>${rich(row)}</li>`).join('')}</ul>` : '');

/** A row that opens: `body` is markup. */
const folded = (id: string, title: string, body: string) => `
  <div class="faq__item">
    <h3 class="faq__question">
      <button type="button" class="ctl accordion accordion--paragraph" aria-expanded="false" aria-controls="${id}">
        <span class="accordion__title">${esc(title)}</span>
      </button>
    </h3>
    <div class="help-panel" id="${id}" hidden>${body}</div>
  </div>`;

/* ---- «як користуватись» ---- */

/** The app's own install steps, switch and animation, as in the «як?» of the tab note. */
const installHow = () => `
  ${platformToggles()}
  <ol class="steps t-2nd-regular" data-steps></ol>
  <div data-install-demo></div>
  <p class="t-3rd-regular muted" data-steps-note></p>`;

function answerBody({ lead, scene, install, steps: inOrder, more }: Answer): string {
  return `
    <div class="help-answer${install ? ' install-how' : ''}"${install ? ' data-help-install' : ''}>
      <p class="t-1st-semibold">${rich(lead)}</p>
      ${scene ? phoneMarkup(scene) : ''}
      ${install ? installHow() : ''}
      ${steps(inOrder)}
      ${list(more)}
    </div>`;
}

const answerGroup = ({ title, items }: AnswerGroup, group: number) => `
  <section class="screen__section faq" aria-labelledby="faq-group-${group}">
    <h2 id="faq-group-${group}" class="t-h5">${esc(title)}</h2>
    ${items.map((answer, i) => folded(`faq-${group}-${i}`, answer.question, answerBody(answer))).join('')}
  </section>`;

/** The install animation is drawn once its answer is on screen, and plays only there. */
function wireInstall(root: ParentNode): void {
  const panel = part<HTMLElement>(root, '[data-help-install]');
  let which: Phone = detectPlatform(navigator) === 'iphone' ? 'iphone' : 'android';
  wireInstallSteps(panel, which);
  const place = part<HTMLElement>(panel, '[data-install-demo]');
  if (!moving() || typeof IntersectionObserver !== 'function') {
    place.remove();
    return;
  }
  let player: DemoPlayer | null = null;
  const draw = () => {
    player?.show(false);
    player = mountInstallDemo(place, which, { lang: lang(), icon: `${import.meta.env.BASE_URL}icons/icon-192.png` });
  };
  for (const toggle of panel.querySelectorAll<HTMLElement>('[data-platform]')) {
    toggle.addEventListener('click', () => {
      which = toggle.dataset.platform === 'iphone' ? 'iphone' : 'android';
      draw();
    });
  }
  new IntersectionObserver(([entry]) => {
    if (!player && entry!.isIntersecting) draw();
    else player?.show(entry!.isIntersecting);
  }).observe(panel);
}

/* ---- «що нового» ---- */

const SMALL_CHANGES = ['дрібна зміна', 'дрібні зміни', 'дрібних змін'] as const;

const change = ({ title, text, where, scene }: Change) => `
  <article class="help-change">
    <h3 class="t-1st-bold">${esc(title)}</h3>
    <p class="t-2nd-regular">${rich(text)}</p>
    ${scene ? phoneMarkup(scene) : ''}
    <p class="t-3rd-regular muted">${rich(where)}</p>
  </article>`;

function openVersion({ version, large, changes }: Version, i: number): string {
  const small = t('ще {what}', { what: `${changes.length} ${plural(changes.length, SMALL_CHANGES)}` });
  const smallOnes = changes.length ? `<div class="faq">${folded(`news-small-${i}`, small, list(changes))}</div>` : '';
  const body = large ? `${large.map(change).join('')}${smallOnes}` : list(changes);
  return `
    <article class="news__entry help-version">
      <h2 class="t-2nd-bold">${esc(version)}</h2>
      ${body}
    </article>`;
}

const pastVersion = ({ version, about, changes }: Version, i: number) =>
  folded(`news-${i}`, about ?? version, `<p class="t-3rd-regular muted">${esc(version)}</p>${list(changes)}`);

function newsBody(): string {
  // open: down to the last version with large changes
  const last = NEWS.findIndex((version) => version.large);
  return `
    <section class="screen__section news" aria-label="${esc(t('оновлення'))}">
      ${NEWS.slice(0, last + 1).map(openVersion).join('')}
      <div class="faq help-past">
        <h2 class="t-h5">${esc(t('раніше'))}</h2>
        ${NEWS.slice(last + 1).map(pastVersion).join('')}
      </div>
    </section>`;
}

/* ---- the pages ---- */

function page(title: string, description: string, body: string): string {
  return `
    <div class="screen page">
      <section class="screen__section" aria-labelledby="page-title">
        <h1 id="page-title" class="t-h3">${esc(title)}</h1>
        <p class="t-2nd-regular muted">${esc(description)}</p>
      </section>
      ${body}
      ${FOOTER}
    </div>
    ${pagesBarMarkup()}`;
}

function show(host: HTMLElement, markup: string, actions: HelpActions): void {
  host.innerHTML = markup;
  wirePagesBar(host, actions);
  for (const group of host.querySelectorAll<HTMLElement>('.faq')) wireAccordions(group);
  wireScenes(host);
}

export function showWhatsNew(host: HTMLElement, actions: HelpActions): void {
  show(host, page(t('що нового'), t('усі оновлення, найновіші зверху.'), newsBody()), actions);
}

export function showHowToUse(host: HTMLElement, actions: HelpActions): void {
  const body = ANSWERS.map(answerGroup).join('');
  show(host, page(t('як користуватись'), t('коротко про те, що де лежить.'), body), actions);
  wireInstall(host);
}
