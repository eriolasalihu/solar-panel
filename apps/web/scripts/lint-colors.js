#!/usr/bin/env node
/*
 * lint:colors — UI code takes its colours from the design tokens only
 * (src/components/common/README.md). Fails when src/**\/*.{ts,tsx} contains:
 *
 *   palette     raw Tailwind palette classes   bg-slate-100, ring-blue-200/60
 *   hex         hex / rgb() colour literals     #2667FF, bg-[#0b1220], rgba(15,23,42,.04)
 *   mantine     raw Mantine colour names        color='red', submitColor='green', c: 'gray.6'
 *               (any `color`, `*Color`, `c`, `bg` prop/key; 'neutral' is a theme colour)
 *   tone        colour names used as tones      tone: 'green', iconTone='amber'
 *   deprecated  deprecated token classes        bg-bodyBg, text-error-text, bg-eng-ink
 *
 * Allowed: the 3D scene, chart colour constants, assets, the Mantine theme
 * (tuples) and config/colors.ts (chart hexes). Usage:
 *   node scripts/lint-colors.js            per-file counts + totals
 *   node scripts/lint-colors.js --verbose  every hit with its line
 *   node scripts/lint-colors.js src/pages  only that folder
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const targets = args.filter((a) => !a.startsWith('--'));

const ALLOW = [
  'src/components/solar3d/',
  'src/components/charts/',
  // The engineer's sketch library (docs/terreni-toke/sketches.js): illustrations.
  'src/features/terreni/sketches/',
  // The mock adapter's placeholder photo (demo data).
  'src/features/terreni/api/mock/',
  'src/assets/',
  'src/config/MantineTheme.ts',
  'src/config/colors.ts',
  'src/vite-env.d.ts',
];

const FAMILIES =
  'slate|gray|zinc|neutral|stone|blue|red|amber|emerald|green|violet|teal|orange|indigo|yellow|sky|cyan|rose|fuchsia|lime|purple|pink';
// Mantine colour names that are raw palettes. `neutral` is left out: the
// theme defines it as a semantic colour (color='neutral' is allowed).
const MANTINE_RAW = FAMILIES.split('|')
  .filter((name) => name !== 'neutral')
  .join('|');
const PROPS =
  'bg|text|ring|ring-offset|border(?:-[trblxy])?|divide|from|via|to|fill|stroke|outline|shadow|placeholder|decoration|caret|accent';
// `neutral` is also a token (bg-neutral-soft); a palette class has a number.
const RULES = {
  palette: new RegExp(
    `(?<![\\w-])(?:${PROPS})-(?:${FAMILIES})-\\d{2,3}(?:\\/\\d+)?(?![\\w-])`,
    'g',
  ),
  hex: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|rgba?\(\s*\d/g,
  mantine: new RegExp(
    `\\b(?:\\w*[cC]olor|c|bg)\\s*[=:]\\s*\\{?\\s*['"](?:${MANTINE_RAW}|grape)(?:\\.\\d)?['"]`,
    'g',
  ),
  // (a `type XTone = 'blue' | …` declaration is a wire format, not a tone use)
  tone: /(?<!\btype\s+)\b(?:\w*[tT]one|attention)\s*[=:]\s*\{?\s*['"](?:green|amber|red|blue|indigo|violet|gray)['"]/g,
  deprecated: new RegExp(
    [
      `(?<![\\w-])(?:${PROPS})-(?:bodyBg|light|borderDefault|borderFocus|borderActive)(?:\\/\\d+)?(?![\\w-])`,
      `(?<![\\w-])(?:${PROPS})-(?:error|muted|brand|eng)(?:-[\\w-]+)?(?:\\/\\d+)?(?![\\w-])`,
      `(?<![\\w-])(?:${PROPS})-(?:success|warning|info)(?:-(?:text|dot))?(?:\\/\\d+)?(?![\\w-])`,
      'var\\(--eng-',
    ].join('|'),
    'g',
  ),
};

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const roots = targets.length ? targets : ['src'];
const files = roots
  .flatMap((r) => (statSync(r).isDirectory() ? walk(r) : [r]))
  .map((f) => relative(ROOT, f).split(sep).join('/'))
  .filter((f) => /\.(tsx?|jsx?)$/.test(f))
  .filter((f) => !ALLOW.some((a) => f.startsWith(a)));

const byFile = new Map();
const byRule = Object.fromEntries(Object.keys(RULES).map((k) => [k, 0]));
const hits = [];

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  let inBlockComment = false;
  lines.forEach((raw, i) => {
    // Comments may mention colours freely.
    let line = raw;
    if (inBlockComment) {
      const end = line.indexOf('*/');
      if (end === -1) return;
      line = line.slice(end + 2);
      inBlockComment = false;
    }
    line = line.replace(/\/\*.*?\*\//g, '');
    const start = line.indexOf('/*');
    if (start !== -1) {
      inBlockComment = true;
      line = line.slice(0, start);
    }
    line = line.replace(/(^|\s)\/\/.*$/, '$1');
    for (const [rule, re] of Object.entries(RULES)) {
      for (const m of line.matchAll(re)) {
        byRule[rule]++;
        byFile.set(file, (byFile.get(file) ?? 0) + 1);
        hits.push(`${file}:${i + 1}  [${rule}]  ${m[0]}`);
      }
    }
  });
}

const total = hits.length;
const area = (f) => f.split('/').slice(0, 3).join('/');
const byArea = new Map();
for (const [f, n] of byFile)
  byArea.set(area(f), (byArea.get(area(f)) ?? 0) + n);

if (verbose) console.log(hits.join('\n') + '\n');
console.log('Per file:');
for (const [f, n] of [...byFile].sort((a, b) => b[1] - a[1]))
  console.log(`  ${String(n).padStart(4)}  ${f}`);
console.log('\nPer folder:');
for (const [a, n] of [...byArea].sort((x, y) => y[1] - x[1]))
  console.log(`  ${String(n).padStart(4)}  ${a}`);
console.log('\nPer rule:');
for (const [r, n] of Object.entries(byRule))
  console.log(`  ${String(n).padStart(4)}  ${r}`);
console.log(
  `\n${total} colour violation${total === 1 ? '' : 's'} in ${byFile.size} file${byFile.size === 1 ? '' : 's'}` +
    (total ? ' — use tokens (src/components/common/README.md).' : '.'),
);
process.exit(total ? 1 : 0);
