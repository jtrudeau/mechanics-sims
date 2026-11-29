import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');
const indexHtml = path.join(distDir, 'index.html');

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
