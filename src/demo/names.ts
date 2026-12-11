/** Every scene of «як користуватись» and «що нового» (scenes.ts plays them). */
export const SCENES = [
  'check', 'watch', 'day', 'workout', 'health', 'food', 'slider', 'period', 'edit', 'ai', 'access',
  'filter', 'order', 'export', 'daytime', 'every', 'portion',
] as const;
export type SceneName = (typeof SCENES)[number];

/** To the scene: stand still or go on. */
export interface HoldMessage { readonly hold: boolean }
/** From the scene: it is in its place and about to play; it has ended; it could not be shown. */
export interface SceneMessage { readonly scene: 'ready' | 'ended' | 'failed' }
