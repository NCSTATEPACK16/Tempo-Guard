// AC-BUILD-1: sw.js at root, no CDN importmap URLs in dist/index.html.
import { existsSync, readFileSync } from 'node:fs';
const html = readFileSync('dist/index.html', 'utf8');
const problems = [];
if (!existsSync('dist/sw.js')) problems.push('dist/sw.js missing');
if (/importmap/i.test(html)) problems.push('importmap found in dist/index.html');
if (/https?:\/\/(cdn|unpkg|esm\.sh|cdn\.jsdelivr)/i.test(html)) problems.push('CDN URL found in dist/index.html');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('AC-BUILD-1 ok');
