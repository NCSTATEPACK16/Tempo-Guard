// Build check: sw.js at the root and no CDN URLs or import maps in the built HTML.
import { existsSync, readFileSync } from 'node:fs';
const html = readFileSync('dist/index.html', 'utf8');
const problems = [];
if (!existsSync('dist/sw.js')) problems.push('dist/sw.js missing');
if (!existsSync('dist/manifest.webmanifest')) problems.push('dist/manifest.webmanifest missing');
if (/importmap/i.test(html)) problems.push('importmap found in dist/index.html');
if (/https?:\/\/(cdn|unpkg|esm\.sh|cdn\.jsdelivr|fonts\.googleapis)/i.test(html)) problems.push('CDN URL found in dist/index.html');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('duel build check ok');
