import type { JsonObject } from '../domain/diary';
import { keepFood } from '../food/food-profile';
import { changesNothing, describeChanges, type Changes, type PreviewNames } from '../paste/preview';
import { readPaste, type Refusal } from '../paste/read';
import { PROMPT } from '../prompt/prompt';
import { notCopied } from '../ui/dialog';
import type { ToastMessage } from '../ui/toast';
import { t } from '../i18n/lang';

/*
 * «переглянути зміни» on the first screen and in «налаштування через ШІ»:
 * the pasted text is read (paste/read.ts), then the person sees a refusal
 * with «скопіювати для ШІ», or what the app couldn't read with two ways
 * on, or the preview with «зберегти копію й застосувати» / «застосувати
 * без копії» / «скасувати». Nothing is kept before one of the first two.
 */

export type PasteView =
  | { readonly kind: 'none' }
  | { readonly kind: 'refused'; readonly refusal: Refusal }
  /** Keys the app doesn't know: they are named and never kept. */
  | { readonly kind: 'unknown'; readonly lines: readonly string[] }
  | { readonly kind: 'preview'; readonly changes: Changes; readonly nothing: boolean };

/** `save-copy`: the diary goes to a file first, then the settings are kept; `save` keeps them without the file. */
export type PasteAct = 'copy' | 'continue' | 'save' | 'save-copy' | 'cancel';

/**
 * The paste didn't go through as it was: the field is emptied, so the next
 * answer from the AI goes in without selecting and deleting the old one
 * (Olesia, 2026-11-18). The flow keeps what «скопіювати для ШІ» and
 * «продовжити без цього» need, so nothing is lost.
 */
export const pasteFailed = (view: PasteView): boolean => view.kind === 'refused' || view.kind === 'unknown';

export interface PasteDeps {
  /** The settings on screen now, to compare with; null on the first screen. */
  current(): JsonObject | null;
  readonly names: PreviewNames;
  copyText(text: string): Promise<boolean>;
  say(message: ToastMessage): void;
  /** Draws `view` where the result lives. */
  show(): void;
  /** «зберегти»: keeps the settings; the records are not touched. */
  save(profile: JsonObject): void;
  /**
   * «зберегти копію»: the whole diary to a file; false when the phone refused it
   * (and said so). None on the first screen: there is nothing to keep yet.
   */
  saveCopy?(): boolean;
}

const COPIED: ToastMessage = { message: t('скопійовано — встав у чат зі своїм ШІ'), showIcon: true };
/** «відновити з копії» refuses a copy whose settings are russian (D-05). Serious: no emoticon. Нитка's draft. */
export const RUSSIAN_COPY: ToastMessage = { message: t('копію не відновлено: налаштування в ній російською мовою.'), error: true };

/** «скопіювати промпт»: the bundled prompt file goes to the clipboard; the toast names its version. */
export async function copyPrompt(copyText: (text: string) => Promise<boolean>, say: (message: ToastMessage) => void): Promise<boolean> {
  const copied = await copyText(PROMPT.text);
  say(copied ? { message: `${t('промпт')} ${PROMPT.version} ${t('скопійовано')}`, showIcon: true } : notCopied(t('промпт'), PROMPT.text));
  return copied;
}

export class PasteFlow {
  view: PasteView = { kind: 'none' };
  private forAi: string | null = null;
  private pending: JsonObject | null = null;

  constructor(private readonly deps: PasteDeps) {}

  /** Forgets the result without drawing (the text in the field changed, or the screen went). */
  reset(): void {
    this.view = { kind: 'none' };
    this.forAi = null;
    this.pending = null;
  }

  apply(text: string): void {
    this.reset();
    const read = readPaste(text);
    this.forAi = read.forAi;
    if (read.kind === 'refused') this.view = { kind: 'refused', refusal: read };
    else {
      // «доступність» and the accent colour change only when the paste carries them (PROFILE-FORMAT.md)
      const now = this.deps.current();
      // «їжа»: the AI only switches it; «мої страви» and the guide stay as they were (Olesia, 2026-11-23)
      this.pending = keepFood(now, {
        ...(now?.theme === undefined ? {} : { theme: now.theme }),
        ...(now?.accessibility === undefined ? {} : { accessibility: now.accessibility }),
        // the order of sections and cards (FIXES-1.3 items 12, 13) is the app's, not the AI's
        ...(now?.layout === undefined ? {} : { layout: now.layout }),
        ...read.profile,
      });
      if (read.unknown.length) this.view = { kind: 'unknown', lines: read.unknown };
      else this.preview();
    }
    this.deps.show();
  }

  private preview(): void {
    const changes = describeChanges(this.deps.current(), this.pending!, this.deps.names);
    this.view = { kind: 'preview', changes, nothing: changesNothing(changes) };
  }

  act(act: PasteAct): void {
    if (act === 'copy') return void this.copy();
    // a copy that did not save stops here: the preview stays, «застосувати без копії» is still there
    if (act === 'save-copy' && this.pending && this.deps.saveCopy && !this.deps.saveCopy()) return;
    if ((act === 'save' || act === 'save-copy') && this.pending) {
      const profile = this.pending;
      this.reset();
      return this.deps.save(profile);
    }
    if (act === 'continue' && this.pending) this.preview();
    else this.reset();
    this.deps.show();
  }

  private async copy(): Promise<void> {
    if (this.forAi === null) return;
    const text = this.forAi;
    this.deps.say((await this.deps.copyText(text)) ? COPIED : notCopied(t('текст для ШІ'), text));
  }
}
