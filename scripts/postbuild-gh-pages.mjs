import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');
const assetsDir = path.join(distDir, 'assets');
const indexHtml = path.join(distDir, 'index.html');

// Verify bundled KaTeX lexer tokenRegex was not corrupted by bundler/minifier lone-surrogate serialization
// (e.g. Vite 8.0 / Oxc turning \uD800-\uDBFF into U+FFFD + "d800-dbff").
const jsChunks = readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
let checkedLexer = false;
for (const file of jsChunks) {
  const code = readFileSync(path.join(assetsDir, file), 'utf8');
  const idx = code.indexOf('this.tokenRegex=');
  if (idx === -1) continue;

  checkedLexer = true;
  const snippet = code.slice(idx, idx + 420);
  if (snippet.includes('\uFFFD') || /[^\w\\]d800-/.test(snippet)) {
    throw new Error(
      `KaTeX lexer tokenRegex corrupted in dist/assets/${file}: found U+FFFD or mangled surrogate range.`
    );
  }

  const endTick = snippet.indexOf(',`g`)');
  const endQuote = snippet.indexOf(',"g")');
  const end = endTick !== -1 ? endTick + 5 : endQuote !== -1 ? endQuote + 5 : -1;
  if (end === -1) {
    throw new Error(`Could not parse KaTeX tokenRegex literal in dist/assets/${file}.`);
  }
  const rxExpr = snippet.slice('this.tokenRegex='.length, end);
  const rx = new Function(`return (${rxExpr});`)();
  for (const [sample, expected] of [
    ['\\theta', '\\theta'],
    ['\\vec{F}', '\\vec'],
    ['\\cos\\theta', '\\cos'],
    ['\\Sigma F_x', '\\Sigma '],
    ['\\mu_s', '\\mu'],
  ]) {
    rx.lastIndex = 0;
    const match = rx.exec(sample);
    if (!match || match[0] !== expected) {
      throw new Error(
        `KaTeX lexer self-check failed in dist/assets/${file}: "${sample}" matched ${JSON.stringify(match?.[0])}, expected ${JSON.stringify(expected)}.`
      );
    }
  }
}
if (!checkedLexer) {
  throw new Error('Could not locate KaTeX Lexer tokenRegex in dist/assets/*.js for post-build verification.');
}

// Ensure GitHub Pages serves all asset filenames verbatim and handles unknown SPA paths.
writeFileSync(path.join(distDir, '.nojekyll'), '');
copyFileSync(indexHtml, path.join(distDir, '404.html'));

// Pre-populate index.html for every static route so deep links, refreshes, and embedded iframes return HTTP 200.
const simSource = readFileSync(path.join(rootDir, 'src/content/simulations.ts'), 'utf8');
const slugs = Array.from(simSource.matchAll(/slug:\s*'([^']+)'/g), (m) => m[1]);

const staticRoutes = [
  'for-teachers',
  'about',
  'problems',
  ...slugs.map((slug) => `simulations/${slug}`),
  ...slugs.map((slug) => `guides/${slug}`),
];

for (const route of staticRoutes) {
  const routeDir = path.join(distDir, route);
  mkdirSync(routeDir, { recursive: true });
  copyFileSync(indexHtml, path.join(routeDir, 'index.html'));
}

console.log(`Prepared GitHub Pages bundle with ${staticRoutes.length} pre-populated routes and 404 fallback.`);
