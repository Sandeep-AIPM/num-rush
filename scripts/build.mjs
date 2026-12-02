// Copies the files the game needs into dist/ (plain static files, nothing to bundle):  npm run build
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const FILES = ['index.html', 'config.js', 'stage.js', 'audio.js', 'game.js', 'style.css', 'manifest.webmanifest', 'robots.txt'];
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
for (const d of ['assets', 'icons']) fs.cpSync(path.join(ROOT, d), path.join(DIST, d), { recursive: true });
console.log('dist/ ready: ' + fs.readdirSync(DIST).join(', '));
