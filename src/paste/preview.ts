import type { Accent } from '../domain/accents';
import type { JsonObject } from '../domain/diary';
import { plural } from '../domain/numbers';
import { goalKinds } from '../domain/progress';
import {
  ACCESSIBILITY_KEYS, ACTIVITY_KINDS, MOMENTS, readSettings,
  type AccessibilityKey, type ActivityKind, type Moment, type Settings, type Source, type Tracker,
} from '../domain/settings';
import { t } from '../i18n/lang';

/*
 * «ось що зміниться»: what a paste adds, changes and removes, by the names
 * the person knows. Entries are matched by id, so a renamed exercise is
 * «змінено», not removed and added. A changed entry names each field that
 * changed, was → now; a long text («як робити», a hint) is not shown, only
 * whether it was added, removed or changed. Entries of one list with the
 * same one change, and long runs of added or removed ones, become one line
 * with the names behind «показати всі N»: nothing is cut off. The first
 * settings on a phone have nothing to compare with: they get a summary.
 */

/** One changed field: `was` is null when only the verb is shown («прибрано»). */
export interface FieldChange {
  readonly field: string;
  readonly was: string | null;
  readonly now: string;
}

/** One line: the term (before the colon, in the accent), what follows it, and a group's names. */
export interface Line {
  readonly term: string;
  readonly text: string;
  readonly fields: readonly FieldChange[];
  readonly names: readonly string[];
}

export interface Changes {
  /** The first settings on this phone: `added` is a summary, the other two are empty. */
  readonly first: boolean;
  readonly added: readonly Line[];
  readonly changed: readonly Line[];
  readonly removed: readonly Line[];
}

/** Names the screens already use (screens/settings.ts), handed in so this module stays free of screens. */
export interface PreviewNames {
  readonly accents: Readonly<Record<Accent, string>>;
  readonly accessibility: Readonly<Record<AccessibilityKey, string>>;
}

/** More added or removed entries of one list than this become one line with «показати всі». */
export const RUN_LINES = 3;

const KIND_NAMES: Record<ActivityKind, string> = {
  morningWarmup: t('ранкова розминка'), daytimeWarmup: t('денна розминка'), workout: t('тренування'), movement: t('рух'),
};

const MOMENT_NAMES: Record<Moment, string> = {
  morning: t('зранку'),
  afterMorningWarmup: t('після ранкової розминки'),
  beforeDaytimeWarmup: t('до денної розминки'),
  afterDaytimeWarmup: t('після денної розминки'),
  beforeWorkout: t('до тренування'),
  afterWorkout: t('після тренування'),
  beforeMovement: t('до руху'),
  afterMovement: t('після руху'),
  evening: t('ввечері'),
};

const FIELD_NAMES = { km: t('км'), minutes: t('хвилини'), steps: t('кроки') } as const;

const EXERCISES = ['вправа', 'вправи', 'вправ'] as const;

const line = (term: string, text = '', fields: readonly FieldChange[] = [], names: readonly string[] = []): Line =>
  ({ term, text, fields, names });

/** «ранкова розминка: показується» → the term and the rest; a line without a colon is all term. */
function split(whole: string): Line {
  const at = whole.indexOf(': ');
  return at < 0 ? line(whole) : line(whole.slice(0, at), whole.slice(at + 2));
}

/** The line as one plain text, for tests and for a screen reader's summary. */
export function lineText(entry: Line): string {
  const fields = entry.fields.map((f) => `${f.field}: ${f.was === null ? '' : `${f.was} → `}${f.now}`);
  const rest = [entry.text, ...fields].filter(Boolean).join('; ');
  return rest ? `${entry.term}: ${rest}` : entry.term;
}

/** How many entries the lines stand for: a group counts each of its names. */
export const countOf = (lines: readonly Line[]) => lines.reduce((n, entry) => n + Math.max(1, entry.names.length), 0);

const count = (n: number, forms: readonly [string, string, string]) => `${n} ${plural(n, forms)}`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/* ---- what one entry is, and which of its fields the preview names ---- */

interface Entry { readonly id: string; readonly name: string }

/** A field: its name, how it reads, and whether it is a long text shown only as «додано / прибрано / змінено». */
interface Field<E> {
  readonly name: string;
  readonly show: (entry: E) => string;
  readonly long?: boolean;
  /** What is compared when two entries read the same: their exercises, say. */
  readonly raw?: (entry: E) => unknown;
}

interface ListSpec<E extends Entry> {
  /** «вправа», for one entry: «вправа «присідання»». */
  readonly what: string;
  /** The counted word, [1, 2–4, 5+]. */
  readonly forms: readonly [string, string, string];
  /** «вправ у каталозі», for the order and the first summary. */
  readonly many: string;
  readonly read: (settings: Settings) => readonly E[];
  readonly ordered: boolean;
  readonly fields: readonly Field<E>[];
  /** What an added entry is, after its name. */
  readonly about: (entry: E) => string;
}

const nameField: Field<Entry> = { name: t('назва'), show: (entry) => entry.name || entry.id };
const sourceText = (source: Source) => (source.type === 'link' ? source.url.replace(/^https?:\/\//i, '') : t('немає'));
const itemsText = (items: readonly unknown[]) => count(items.length, EXERCISES);
const itemsField = <E extends { readonly items: readonly unknown[] }>(): Field<E> =>
  ({ name: t('вправи'), show: (entry) => itemsText(entry.items), raw: (entry) => entry.items });

function trackerKind(tracker: Tracker): string {
  switch (tracker.kind) {
    // a word joiner after the dash: «0–10» never breaks in two
    case 'scale': return `${t('шкала')} ${tracker.min}–\u2060${tracker.max}`;
    case 'yesno': return t('так / ні');
    case 'number': return tracker.unit ? `${t('число')}, ${tracker.unit}` : t('число');
    case 'numbers': return [t('два числа'), ...tracker.units.filter(Boolean)].join(', ');
    case 'note': return t('текст');
  }
}

const moments = (tracker: Tracker) => MOMENTS.filter((moment) => tracker.ask.includes(moment)).map((m) => MOMENT_NAMES[m]).join(', ');
const howOften = (tracker: Tracker) => (tracker.everyDays ? t('раз на {n} днів', { n: tracker.everyDays }) : t('щодня'));
const pulseTimer = (tracker: Tracker) => (tracker.kind === 'number' && tracker.timer !== null ? `${tracker.timer} ${t('с')}` : t('немає'));

/** Each list's spec, typed by its own entries; read through `Entry` from here on. */
const spec = <E extends Entry>(list: ListSpec<E>) => list as unknown as ListSpec<Entry>;

const LISTS: readonly ListSpec<Entry>[] = [
  spec<Settings['exercises'][number]>({
    what: t('вправа'), forms: EXERCISES, many: t('вправ у каталозі'), read: (s) => s.exercises, ordered: false,
    fields: [nameField, { name: t('як робити'), show: (e) => e.how, long: true }, { name: t('посилання'), show: (e) => sourceText(e.source) }],
    about: () => '',
  }),
  spec<Tracker>({
    what: t('питання'), forms: ['питання', 'питання', 'питань'], many: t('питань про самопочуття'),
    read: (s) => s.trackers, ordered: true,
    fields: [
      nameField,
      { name: t('тип'), show: trackerKind },
      { name: t('коли питати'), show: moments },
      { name: t('як часто'), show: howOften },
      { name: t('таймер'), show: pulseTimer },
      { name: t('підказка'), show: (e) => e.hint, long: true },
    ],
    about: (e) => [trackerKind(e), moments(e)].filter(Boolean).join(', '),
  }),
  spec<Settings['morningWarmup']['levels'][number]>({
    what: t('рівень ранкової розминки'), forms: ['рівень', 'рівні', 'рівнів'], many: t('рівнів ранкової розминки'),
    read: (s) => s.morningWarmup.levels, ordered: true,
    fields: [nameField, { name: t('тривалість'), show: (e) => e.duration }, itemsField()],
    about: (e) => [e.duration, itemsText(e.items)].filter(Boolean).join(', '),
  }),
  spec<Settings['daytimeWarmup']['groups'][number]>({
    what: t('зона денної розминки'), forms: ['зона', 'зони', 'зон'], many: t('зон денної розминки'),
    read: (s) => s.daytimeWarmup.groups, ordered: true,
    fields: [nameField, itemsField()],
    about: (e) => itemsText(e.items),
  }),
  spec<Settings['workout']['sessions'][number]>({
    what: t('тренування'), forms: ['тренування', 'тренування', 'тренувань'], many: t('тренувань'),
    read: (s) => s.workout.sessions, ordered: true,
    fields: [nameField, { name: t('як робити'), show: (e) => e.how, long: true }, itemsField()],
    about: (e) => itemsText(e.items),
  }),
  spec<Settings['movement']['kinds'][number]>({
    what: t('рух'), forms: ['вид руху', 'види руху', 'видів руху'], many: t('видів руху'),
    read: (s) => s.movement.kinds, ordered: true,
    fields: [
      nameField,
      { name: t('що записувати'), show: (e) => e.fields.map((f) => FIELD_NAMES[f]).join(', ') },
      { name: t('посилання'), show: (e) => sourceText(e.source) },
    ],
    about: (e) => e.fields.map((f) => FIELD_NAMES[f]).join(', '),
  }),
];

const title = (list: ListSpec<Entry>, entry: Entry) => `${list.what} «${entry.name || entry.id}»`;

/** «прибрано» / «додано» / «змінено» for a long text. */
function verb(was: string, now: string): string {
  if (!now.trim()) return t('прибрано');
  return was.trim() ? t('змінено') : t('додано');
}

function fieldChanges(list: ListSpec<Entry>, old: Entry, entry: Entry): FieldChange[] {
  const found: FieldChange[] = [];
  for (const field of list.fields) {
    const was = field.show(old);
    const now = field.show(entry);
    if (field.long) {
      if (was !== now) found.push({ field: field.name, was: null, now: verb(was, now) });
    } else if (was !== now) {
      found.push({ field: field.name, was, now });
    } else if (field.raw && !same(field.raw(old), field.raw(entry))) {
      found.push({ field: field.name, was: null, now: t('змінено') });
    }
  }
  return found;
}

/** A group's line: «8 вправ: прибрано «як робити»». */
function groupText(field: FieldChange): string {
  return field.was === null ? `${field.now} «${field.field}»` : `${field.field}: ${field.was} → ${field.now}`;
}

/** Changed entries of one list: the same single change on two or more becomes one line. */
function changedLines(list: ListSpec<Entry>, found: readonly { entry: Entry; fields: FieldChange[] }[]): Line[] {
  const groups = new Map<string, Entry[]>();
  for (const { entry, fields } of found) {
    if (fields.length !== 1) continue;
    const key = JSON.stringify(fields[0]);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const lines: Line[] = [];
  const grouped = new Set<string>();
  for (const [key, entries] of groups) {
    if (entries.length < 2) continue;
    const field = JSON.parse(key) as FieldChange;
    lines.push(line(count(entries.length, list.forms), groupText(field), [], entries.map((e) => e.name || e.id)));
    for (const entry of entries) grouped.add(entry.id);
  }
  for (const { entry, fields } of found) {
    if (grouped.has(entry.id)) continue;
    lines.push(fields.length ? line(title(list, entry), '', fields) : line(title(list, entry), t('змінено')));
  }
  return lines;
}

/** Added or removed entries of one list: a long run becomes one line with every name behind it. */
function runLines(list: ListSpec<Entry>, entries: readonly Entry[], about: (entry: Entry) => string): Line[] {
  if (entries.length <= RUN_LINES) return entries.map((entry) => line(title(list, entry), about(entry)));
  const names = entries.map((entry) => [entry.name || entry.id, about(entry)].filter(Boolean).join(': '));
  return [line(count(entries.length, list.forms), '', [], names)];
}

/* ---- the lines outside the lists ---- */

/** With two or more sections in the goal, the line says how a day counts. */
const goalMode = (settings: Settings) => (goalKinds(settings).length > 1 ? (settings.goal.any ? t(', будь-яка активність') : t(', усе обране')) : '');
const goalLine = (settings: Settings) => `${t('тижнева ціль: днів на тиждень —')} ${settings.goal.days}${goalMode(settings)}`;
const activityLine = (settings: Settings, kind: ActivityKind) =>
  `${KIND_NAMES[kind]}: ${settings[kind].enabled ? `${t('показується, ціль днів на тиждень —')} ${settings[kind].weeklyTarget}` : t('вимкнено')}`;

function accessibilityLine(settings: Settings, names: PreviewNames): string {
  const on = ACCESSIBILITY_KEYS.filter((key) => settings.accessibility[key]).map((key) => names.accessibility[key]);
  return `${t('доступність:')} ${on.length ? on.join(', ') : t('стандартно')}`;
}

/** «їжа: білки, жири, вуглеводи» or what it records instead. */
function foodLine(settings: Settings): string {
  const { food } = settings;
  const what = !food.enabled ? t('вимкнено') : food.macros ? t('білки, жири, вуглеводи') : food.names ? t('назви страв і час') : t('лише час');
  return `${t('їжа')}: ${what}`;
}

const foodSwitches = (settings: Settings) => [settings.food.enabled, settings.food.macros, settings.food.names].join();

function summary(after: Settings, names: PreviewNames): Line[] {
  const lines = ACTIVITY_KINDS.filter((kind) => after[kind].enabled).map((kind) => activityLine(after, kind));
  if (after.food.enabled) lines.push(foodLine(after));
  for (const list of LISTS) {
    if (list.read(after).length) lines.push(`${list.many}: ${list.read(after).length}`);
  }
  lines.push(after.goal.enabled ? goalLine(after) : t('без тижневої цілі'));
  lines.push(`${t('акцентний колір:')} ${names.accents[after.accent]}`);
  if (ACCESSIBILITY_KEYS.some((key) => after.accessibility[key])) lines.push(accessibilityLine(after, names));
  return lines.map(split);
}

/** The order of the entries both lists have. */
const sharedOrder = (list: readonly Entry[], other: readonly Entry[]) =>
  list.map((entry) => entry.id).filter((id) => other.some((entry) => entry.id === id)).join('\n');

export function describeChanges(beforeProfile: JsonObject | null, afterProfile: JsonObject, names: PreviewNames): Changes {
  const after = readSettings(afterProfile);
  if (!beforeProfile) return { first: true, added: summary(after, names), changed: [], removed: [] };
  const before = readSettings(beforeProfile);
  const added: Line[] = [];
  const changed: Line[] = [];
  const removed: Line[] = [];

  if (before.goal.enabled !== after.goal.enabled) (after.goal.enabled ? added : removed).push(after.goal.enabled ? split(goalLine(after)) : line(t('тижнева ціль')));
  else if (after.goal.enabled && !same(before.goal, after.goal)) changed.push(split(goalLine(after)));
  if (!same(before.encouragement, after.encouragement)) changed.push(line(t('підбадьорливі фрази'), t('змінено')));
  if (before.accent !== after.accent) changed.push(split(`${t('акцентний колір:')} ${names.accents[after.accent]}`));
  if (!same(before.accessibility, after.accessibility)) changed.push(split(accessibilityLine(after, names)));
  for (const kind of ACTIVITY_KINDS) {
    if (before[kind].enabled !== after[kind].enabled || before[kind].weeklyTarget !== after[kind].weeklyTarget) changed.push(split(activityLine(after, kind)));
    else if (before[kind].hint !== after[kind].hint) {
      changed.push(line(KIND_NAMES[kind], '', [{ field: t('підказка'), was: null, now: verb(before[kind].hint, after[kind].hint) }]));
    }
  }

  if (foodSwitches(before) !== foodSwitches(after)) changed.push(split(foodLine(after)));

  for (const list of LISTS) {
    const was = list.read(before);
    const now = list.read(after);
    const fresh: Entry[] = [];
    const edits: { entry: Entry; fields: FieldChange[] }[] = [];
    for (const entry of now) {
      const old = was.find((other) => other.id === entry.id);
      if (!old) fresh.push(entry);
      else if (!same(old, entry)) edits.push({ entry, fields: fieldChanges(list, old, entry) });
    }
    added.push(...runLines(list, fresh, list.about));
    changed.push(...changedLines(list, edits));
    removed.push(...runLines(list, was.filter((entry) => !now.some((other) => other.id === entry.id)), () => ''));
    if (list.ordered && sharedOrder(was, now) !== sharedOrder(now, was)) changed.push(line(t('порядок'), list.many));
  }
  return { first: false, added, changed, removed };
}

/** Whether the paste would change anything at all. */
export const changesNothing = (changes: Changes) =>
  !changes.first && !changes.added.length && !changes.changed.length && !changes.removed.length;
