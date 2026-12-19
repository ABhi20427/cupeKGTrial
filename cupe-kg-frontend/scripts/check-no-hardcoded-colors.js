#!/usr/bin/env node
/**
 * Design-system guard. Fails (exit 1) when component styles bypass the tokens:
 *  - hex / rgb() / hsl() colours in CSS (tokens.css is the only place for them)
 *  - linear-gradient (allowed only in SiteCover.css, for the cover pattern)
 *  - backdrop-filter
 *  - var(--x) where --x is defined nowhere
 *  - emoji used as icons in JSX
 *
 * Usage: node scripts/check-no-hardcoded-colors.js
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');
const TOKENS = path.join(SRC, 'styles', 'tokens.css');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});

const files = walk(SRC);
const cssFiles = files.filter(f => f.endsWith('.css'));
const jsxFiles = files.filter(f => /\.(jsx?|tsx?)$/.test(f));

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));

const defined = new Set();
for (const f of cssFiles) {
  for (const m of stripComments(fs.readFileSync(f, 'utf8')).matchAll(/(--[a-z0-9-]+)\s*:/gi)) defined.add(m[1]);
}
// Variables set at runtime from JS (style.setProperty / inline styles)
for (const f of jsxFiles) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"](--[a-z0-9-]+)['"]/gi)) defined.add(m[1]);
}

const problems = [];
const report = (file, lineNo, msg, text) =>
  problems.push(`${path.relative(path.join(SRC, '..'), file)}:${lineNo}  ${msg}  | ${text.trim().slice(0, 90)}`);

for (const file of cssFiles) {
  if (file === TOKENS) continue;
  const lines = stripComments(fs.readFileSync(file, 'utf8')).split('\n');
  const isSiteCover = path.basename(file) === 'SiteCover.css';
  lines.forEach((line, i) => {
    const n = i + 1;
    if (/#[0-9a-f]{3,8}\b/i.test(line) && /:/.test(line)) report(file, n, 'hex colour', line);
    if (/\b(rgba?|hsla?)\s*\(/i.test(line)) report(file, n, 'rgb/hsl colour', line);
    if (/linear-gradient/i.test(line) && !isSiteCover) report(file, n, 'gradient', line);
    if (/backdrop-filter/i.test(line)) report(file, n, 'backdrop-filter', line);
    for (const m of line.matchAll(/var\((--[a-z0-9-]+)/gi)) {
      if (!defined.has(m[1])) report(file, n, `undefined ${m[1]}`, line);
    }
  });
}

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}\u{274C}]/u;
for (const file of jsxFiles) {
  fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (EMOJI.test(line) && !/^\s*(\/\/|\*)/.test(line)) report(file, i + 1, 'emoji', line);
  });
}

if (problems.length) {
  console.log(`${problems.length} design-token problem(s):\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log(`design tokens OK (${cssFiles.length} stylesheets, ${jsxFiles.length} scripts checked)`);
