import { formatShort, type DayKey } from './dates';
import { writeDays, type Diary, type JsonObject } from './diary';
import { chosenDays, choiceLines, EVERYTHING, type ExportChoice } from './export-choice';
import { dayBlocks, sessionName, type DayBlock } from './journal';
import { formatNumber } from './numbers';
import { dayPdf, gap, pdfLine, type PdfBlock } from './pdf-records';
import { readSettings, type ActivityKind, type Exercise, type Settings, type WarmupItem, type WorkoutEntry, type WorkoutItem } from './settings';
import { t } from '../i18n/lang';

/*
 * «копія й експорт» → «експорт» (COPY.md, Menu; «бета 0.81» `exportAI`,
 * `exportJSON`, `logLines`, `exerciseLines`). Two tabs: «записи» (the log)
 * and «вправи» (what the person does), each as text, JSON or PDF (`exportPDF`).
 */

export type ExportTab = 'records' | 'exercises';

/** «09.11.2026» */
const dotted = (key: DayKey) => key.split('-').reverse().join('.');

/* ---- the records, as text for an AI ---- */

function blockLine(block: DayBlock): string {
  if (block.kind === 'text') return `${block.title}: ${block.text.replace(/\s*\n\s*/g, ' / ')}`;
  if (block.kind === 'values') {
    return `${block.title}: ${block.rows.map((row) => [row.label, row.value, row.unit].filter(Boolean).join(' ')).join(', ')}`;
  }
  return `${block.title}: ${block.groups.map((group) =>
    `${group.title} (${group.items.map((item) => (item.times ? `${item.name} ${item.times}` : item.name)).join(', ')})`).join('; ')}`;
}

/** The chosen days, newest first: the date, then one line per block; `days` keeps the names of deleted exercises. */
function recordDays(days: Diary['days'], settings: Settings, choice: ExportChoice, today: DayKey): string[][] {
  return chosenDays(days, settings, choice, today).map((day) => [formatShort(day.date), ...dayBlocks(day, days, settings).map(blockLine)]);
}

/** Days with records, newest first, each as its date and one line per block; with a choice, only what was chosen. */
export function recordsText(days: Diary['days'], settings: Settings, today: DayKey, choice: ExportChoice = EVERYTHING): string {
  const head = [
    `${t('Мій щоденник руху й самопочуття (експорт з body.log,')} ${dotted(today)}${t('). Це записи, а не діагнози: не інтерпретуй значення як медичні.')}`,
    ...choiceLines(choice, settings, today),
  ].join('\n');
  const blocks = recordDays(days, settings, choice, today).map(([date, ...lines]) => [date, ...lines.map((line) => `  ${line}`)].join('\n'));
  return [head, ...blocks].join('\n\n');
}

/* ---- the exercises, as text ---- */

/** «3 × 10, 5 кг», «30 с»; empty when nothing is set. */
function prescription(item: WarmupItem | WorkoutItem): string {
  const amount = item.seconds !== null ? `${formatNumber(item.seconds)} ${t('с')}` : item.reps;
  if (!amount) return '';
  const workout = 'weight' in item ? item : null;
  const sets = workout?.sets ? `${workout.sets} × ` : '';
  const weight = workout?.weight != null ? `, ${formatNumber(workout.weight)} ${t('кг')}` : '';
  return ` — ${sets}${amount}${weight}`;
}

function exerciseNotes(exercise: Exercise, indent: string): string[] {
  const how = exercise.how ? [`${indent}  ${exercise.how.replace(/\n+/g, ' ')}`] : [];
  const { source } = exercise;
  if (source.type !== 'link') return how;
  return [...how, `${indent}  ${t('посилання')}${source.by === 'ai' ? t(' (від ШІ, перевір)') : ''}: ${source.url}`];
}

function exerciseLine(settings: Settings, item: WarmupItem | WorkoutItem, indent: string): string[] {
  const exercise = settings.exercises.find((x) => x.id === item.exercise);
  const first = `${indent}• ${exercise?.name || t('вправа')}${prescription(item)}`;
  return exercise ? [first, ...exerciseNotes(exercise, indent)] : [first];
}

const titled = (title: string, hint: string) => (hint ? `${title} — ${hint}` : title);
const oneLine = (text: string) => text.replace(/\n+/g, ' ');

function morningText(settings: Settings): string[] {
  return [t('ранкова розминка'), ...settings.morningWarmup.levels.flatMap((level, i) => [
    `  ${level.name || `${t('рівень')} ${i + 1}`}${level.duration ? ` | ${level.duration}` : ''}`,
    ...level.items.flatMap((item) => exerciseLine(settings, item, '    ')),
  ])];
}

function daytimeText(settings: Settings): string[] {
  const { hint, groups } = settings.daytimeWarmup;
  return [titled(t('денна розминка'), hint), ...groups.flatMap((group) => [
    `  ${group.name || t('без назви')}`, ...group.items.flatMap((item) => exerciseLine(settings, item, '    ')),
  ])];
}

function workoutText(settings: Settings): string[] {
  const entry = (item: WorkoutEntry) => ('set' in item
    ? [t('    група вправ:'), ...item.set.flatMap((x) => exerciseLine(settings, x, '      '))]
    : exerciseLine(settings, item, '    '));
  return [titled(t('тренування'), settings.workout.hint), ...settings.workout.sessions.flatMap((session) => [
    `  ${sessionName(session.name)}`,
    ...(session.how ? [`    ${oneLine(session.how)}`] : []),
    ...session.items.flatMap(entry),
  ])];
}

function movementText(settings: Settings): string[] {
  return [titled(t('рух'), settings.movement.hint), ...settings.movement.kinds.map((kind) =>
    `  • ${kind.name || t('без назви')}${kind.source.type === 'link' ? ` — ${kind.source.url}` : ''}`)];
}

const SECTION_TEXTS: readonly [ActivityKind, (settings: Settings) => string[]][] = [
  ['morningWarmup', morningText], ['daytimeWarmup', daytimeText], ['workout', workoutText], ['movement', movementText],
];

/** Each section that is on, as indented lines. */
const exerciseSections = (settings: Settings) =>
  SECTION_TEXTS.filter(([kind]) => settings[kind].enabled).map(([, text]) => text(settings));

export function exercisesText(settings: Settings, today: DayKey): string {
  const sections = exerciseSections(settings).map((lines) => lines.join('\n'));
  return [`${t('Мої вправи (з body.log,')} ${dotted(today)}):`, ...sections].join('\n\n');
}

/* ---- PDF: the same texts, laid out as «бета 0.81» `exportPDF` did ---- */

export type { PdfBlock, PdfLine, PdfTable } from './pdf-records';

export interface PdfDocument {
  readonly name: string;
  readonly lines: readonly PdfBlock[];
}

/** The chosen days, newest first, each under its date (Olesia, 2026-11-19). */
function recordLines(days: Diary['days'], settings: Settings, choice: ExportChoice, today: DayKey): PdfBlock[] {
  return chosenDays(days, settings, choice, today).flatMap((day) => dayPdf(day, formatShort(day.date), days, settings));
}

/** Depth from the leading spaces: sections large, their first level (levels, sessions) bold, items («•») plain. */
function exerciseLines(settings: Settings): PdfBlock[] {
  return exerciseSections(settings).flatMap((lines, i) => [...(i ? [gap(6)] : []), ...lines.map((line) => {
    const text = line.trim();
    const depth = line.length - line.trimStart().length;
    return pdfLine(text, depth ? 9.5 : 13, depth <= 2 && !text.startsWith('•'), depth * 3);
  })]);
}

/**
 * The PDF's file name and lines; `footer` names the app at the bottom (Olesia, 2026-11-10).
 * The records carry the period and the filter chosen under the title (FIXES-1.3 item 19).
 */
export function pdfDocument(tab: ExportTab, days: Diary['days'], settings: Settings, today: DayKey, footer: string, choice: ExportChoice = EVERYTHING): PdfDocument {
  const records = tab === 'records';
  return {
    name: `${records ? 'body-log-zapysy' : 'body-log-vpravy'}-${today}.pdf`,
    lines: [
      pdfLine(records ? t('щоденник руху й самопочуття') : t('мої вправи'), 16, true),
      pdfLine(`${t('експорт')} ${formatShort(today)}${records ? t(' | це щоденник, а не медичний документ') : ''}`, 9),
      ...(records ? choiceLines(choice, settings, today).map((line) => pdfLine(line, 9)) : []),
      gap(6),
      ...(records ? recordLines(days, settings, choice, today) : exerciseLines(settings)),
      gap(8),
      pdfLine(footer, 8),
    ],
  };
}

/* ---- JSON files, as «бета 0.81» saves them ---- */

export interface ExportFile {
  readonly name: string;
  readonly text: string;
}

const pick = (profile: JsonObject, keys: readonly string[]) => Object.fromEntries(keys.map((key) => [key, profile[key]]));

/** With a choice, the records file holds only the chosen days and, in them, only what was chosen. */
export function exportFile(tab: ExportTab, diary: Diary, today: DayKey, now: Date, choice: ExportChoice = EVERYTHING): ExportFile {
  const { profile } = diary;
  if (tab === 'records') {
    const exercises = Array.isArray(profile.exercises) ? profile.exercises as JsonObject[] : [];
    const chosen = chosenDays(diary.days, readSettings(profile), choice, today);
    return {
      name: `body-log-zapysy-${today}.json`,
      text: JSON.stringify({
        format: 'phys-activity-log',
        version: 2,
        exported: now.toISOString(),
        trackers: profile.trackers,
        exercises: exercises.map((exercise) => ({ id: exercise.id, name: exercise.name })),
        // oldest first, as the file always was
        days: writeDays(Object.fromEntries(chosen.reverse().map((day) => [day.date, day]))),
      }, null, 1),
    };
  }
  return {
    name: `body-log-vpravy-${today}.json`,
    text: JSON.stringify({
      format: 'phys-activity-exercises',
      version: 1,
      ...pick(profile, ['morningWarmup', 'daytimeWarmup', 'workout', 'movement', 'exercises']),
    }, null, 1),
  };
}
