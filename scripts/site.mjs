// Copies only the files players need into dist/, so server and test code stay out of the website.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/clankerdome', { recursive: true });
for (const f of ['index.html', 'icon-192.png', 'icon-512.png', 'icon.svg', 'manifest.json', 'src', 'sw.js', 'version.json']) cpSync(f, `dist/clankerdome/${f}`, { recursive: true });
