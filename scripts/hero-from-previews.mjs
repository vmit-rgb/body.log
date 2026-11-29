// Turns header-animations/v15/*.html into src/ui/hero/engine.js + src/ui/hero/scenes/*.js.
// The engine and motif code is identical in all 12 files except SEED (checked with diff);
// it is copied verbatim with a few named replacements, so a failed replacement throws.
//   node scripts/hero-from-previews.mjs <header-animations/v15 dir> <repo dir>
// (Олеся + Нитка / AI), 2026-11-29.
import { readFileSync, writeFileSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [src, repo] = process.argv.slice(2);
const files = readdirSync(src).filter((f) => /^\d\d-.*\.html$/.test(f)).sort();
if (files.length !== 12) throw new Error(`expected 12 scenes, got ${files.length}`);

const scriptOf = (html) => {
  const a = html.indexOf('<script>\n');
  const b = html.lastIndexOf('</script>');
  return html.slice(a + 9, b);
};

const ENGINE_END = '\n// ===== спільні мотиви серії';
const sceneStart = (js) => {
  const all = [...js.matchAll(/^\/\/ ===== [^\n]*:/gm)].filter((m) => !m[0].includes('спільні мотиви') && !m[0].includes('body.log'));
  return all[0].index;
};

const parts = files.map((f) => {
  const html = readFileSync(join(src, f), 'utf8').replace(/\r\n/g, '\n');
  const js = scriptOf(html);
  const s = sceneStart(js);
  const seed = Number(/const SEED=(\d+);/.exec(js)[1]);
  const voice = /\/\* VOICE: ([^\n]*)/.exec(html)[1].trim();
  return { f, seed, voice, engine: js.slice(0, s), scene: js.slice(s) };
});
const engine0 = parts[0].engine.replace(/const SEED=\d+;/, '');
for (const p of parts) if (p.engine.replace(/const SEED=\d+;/, '') !== engine0) throw new Error(`${p.f}: engine differs`);

let eng = engine0;
const swap = (from, to, all = false) => {
  if (!eng.includes(from)) throw new Error(`not found: ${from}`);
  eng = all ? eng.split(from).join(to) : eng.replace(from, () => to);
};
swap('{\n\n', '');
swap(`const FONT='ui-monospace,"SF Mono",Menlo,Consolas,"Roboto Mono",monospace';`, 'const FONT=font;');
swap(`const BGc=[12,12,20],BG='#0c0c14';`, 'const BGc=hexRgb(bg),BG=bg,BGI=BGc.join(\',\');');
swap(`const c=document.getElementById('c'),X=c.getContext('2d');`, "const X=canvas.getContext('2d');");
swap('const DPR=Math.min(window.devicePixelRatio||1,2);c.width=W*DPR;c.height=HH*DPR;', 'let DPR=1;');
swap("document.createElement('canvas')", 'makeCanvas()', true);
swap('`rgba(12,12,20,${a})`', '`rgba(${BGI},${a})`');
for (const a of ['0', '.55', '1']) swap(`'rgba(12,12,20,${a})'`, `\`rgba(\${BGI},${a})\``);
// the preview's own loop and debug hooks go; the app runs the frames (hero-scene.ts)
const loopFrom = eng.indexOf('// 30 кадрів/с');
const loopTo = eng.indexOf('\n', eng.indexOf('window.__sim(0,1);requestAnimationFrame(loop)}'));
if (loopFrom < 0 || loopTo < 0) throw new Error('loop block not found');
eng = eng.slice(0, loopFrom) + '// кадри веде застосунок (hero-scene.ts): 30 кадрів/с, reduced motion — один статичний кадр\nconst sim=(t0,t1)=>{first=true;for(let t=t0;t<=t1;t+=1/30)step(t,1/30)};' + eng.slice(loopTo);
if (/window\.|document\.|matchMedia|__sim|__ms/.test(eng)) throw new Error('browser globals left in the engine');

// names the engine gives the scenes (the preview's top-level names; mutable ones stay inside)
const NAMES = ['W', 'HH', 'CW', 'CH', 'COLS', 'ROWS', 'N', 'OX', 'FONT', 'BGc', 'BG', 'X', 'R', 'mix', 'cl', 'sm', 'rgba', 'PERM', 'hv', 'vn', 'fbm',
  'WIND', 'WAVE', 'DRIFT', 'FALL', 'HASH', 'TM', 'TV', 'TA', 'TR', 'TG', 'TB', 'TL', 'TC', 'SG', 'PG', 'SF', 'SR', 'SGr', 'SB', 'SA', 'cellAt', 'ccx', 'ccy',
  'put', 'line', 'band', 'thick', 'area', 'P8', 'bin', 'M', 'DICT', 'pick', 'PS', 'pDraw', 'pSet', 'FSC', 'fs', 'FS', 'FE', 'ROWF', 'lowMist', 'rawLayer',
  'disc', 'blob', 'grassF', 'leanAng', 'makeTree', 'drawTree', 'snowOnTree', 'crown', 'spruce', 'birch', 'moonC', 'makeStars', 'drawStars', 'ringsStep',
  'radial', 'makeSnow', 'bumpy'];
for (const n of NAMES) if (!new RegExp(`(const|let|function)\\s+${n}\\b|[,\\s]${n}=`).test(eng)) throw new Error(`engine has no ${n}`);

const indent = (s) => s.split('\n').map((l) => (l ? '  ' + l : l)).join('\n');
const engineJs = `/*
 * body.log · шапки головної, серія ASCII v15 · спільний рушій і мотиви (Олеся + Нитка / AI).
 *
 * Згенеровано з header-animations/v15/*.html у робочому просторі (2026-11-29): рушій і
 * спільні мотиви в усіх 12 файлах однакові, тож тут вони один раз, дослівно. Змінено
 * тільки те, що в прев'ю бралося зі сторінки: canvas, шрифт і тло приходять параметрами,
 * DPR ставить застосунок (масштаб кадру 430×460 під ширину шапки), офскрін-полотна
 * створює makeCanvas, а власний цикл прев'ю і його налагоджувальні хуки прибрано (кадри
 * веде src/ui/hero-scene.ts). Тло #0c0c14 прев'ю тут — параметр bg.
 *
 * Не правити вручну: поправити HTML у v15/ і перегенерувати
 * (node scripts/hero-from-previews.mjs <тека v15> .).
 */

/** '#rrggbb' → [r, g, b] */
function hexRgb(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex).trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [12, 12, 20];
}

/** The scene frame in design px: 430 × 460; it dissolves into the plate from FS to FE. */
export const FRAME_W = 430;
export const FRAME_H = 460;
export const CALM_FROM = 336;
export const CALM_TO = 446;

/**
 * One scene on \`canvas\`, drawn the way its preview draws it.
 * @param {{ canvas: HTMLCanvasElement, seed: number, scene: (api: Record<string, any>) => { raw: Function, cells: Function, parts: Function }, font: string, bg: string, makeCanvas?: () => HTMLCanvasElement }} o
 */
export function createEngine({ canvas, seed: seedIn, scene, font, bg, makeCanvas = () => document.createElement('canvas') }) {
  const SEED = seedIn;
${indent(eng.trimEnd())}

  const SCENE = scene({ ${NAMES.join(', ')} });
  return {
    /** one frame at time \`t\`, \`dt\` seconds after the last one */
    step,
    /** from scratch to \`t1\` at 30 fps, as the preview plays ahead */
    sim,
    /** canvas px per design px (the preview: devicePixelRatio) */
    setScale(k) { DPR = k; },
  };
}
`;

// a top-level (depth 0) word, not a property
const uses = (code, n) => new RegExp(`(^|[^.\\w$])${n.replace('$', '\\$')}(?![\\w$])`).test(code);

mkdirSync(join(repo, 'src/ui/hero/scenes'), { recursive: true });
for (const f of readdirSync(join(repo, 'src/ui/hero/scenes'))) rmSync(join(repo, 'src/ui/hero/scenes', f));
rmSync(join(repo, 'src/ui/hero/engine.ts'), { force: true });
writeFileSync(join(repo, 'src/ui/hero/engine.js'), engineJs);

for (const p of parts) {
  let body = p.scene.trimEnd();
  if (!body.endsWith('start();\n\n}')) throw new Error(`${p.f}: unexpected ending`);
  body = body.slice(0, -'start();\n\n}'.length).trimEnd();
  const used = NAMES.filter((n) => uses(body, n));
  const name = p.f.replace('.html', '.js');
  const js = `/*
 * body.log · шапка головної, серія ASCII v15: ${p.voice} (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/${p.f} (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = ${p.seed};

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { ${used.join(', ')} } = E;

${indent(body)}

  return SCENE;
}
`;
  writeFileSync(join(repo, 'src/ui/hero/scenes', name), js);
  console.log(name, 'seed', p.seed, 'uses', used.length);
}
console.log('engine.js', engineJs.length, 'chars');
