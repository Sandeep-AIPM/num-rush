// Writes the relic and perk tables of the README from config.js, so they never drift.     node scripts/make-readme-tables.mjs [--check]
//   The tables sit between <!-- relics:start --> ... <!-- relics:end --> and <!-- perks:start --> ... <!-- perks:end --> in README.md. --check changes nothing and exits 1 if the README is out of date.
//   Icons are the game's own SVG files (assets/relics, assets/perks); every relic needs a tooltip and an icon file, every perk a tip, or this fails.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const README = path.join(ROOT, 'README.md');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8') + '\n;globalThis.__C = typeof CONFIG !== "undefined" ? CONFIG : window.CONFIG;', ctx);
const C = ctx.__C;

const cell = (s) => String(s).replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();
const img = (file, alt) => { if (!fs.existsSync(path.join(ROOT, file))) throw new Error('missing icon file ' + file); return `<img src="${file}" width="36" height="36" alt="${cell(alt)}">`; };
const TIER_ORDER = ['common', 'rare', 'boss'];
const TIER_NAME = C.relics.TIER_TEXT;

// ---- relics: common, rare, then boss relics (the ones offered after a boss)
const relics = [...C.relics.RELICS].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
const relicRows = relics.map((r) => {
  if (typeof r.tooltip !== 'function') throw new Error('relic without a tooltip: ' + r.id);
  const file = C.relics.RELIC_ICONS[r.icon];
  if (!file) throw new Error('relic without an icon file: ' + r.id);
  return `| ${img(file, r.name)} | **${cell(r.name)}** | ${cell(TIER_NAME[r.tier])} | ${cell(r.tooltip(r, {}))} |`;
});
const relicTable = ['| | Relic | Rarity | What it does |', '|---|---|---|---|', ...relicRows].join('\n');

// ---- perks: bought with shards, five levels each; the text is the first level's effect
const perks = C.meta.PERKS;
const perkRows = perks.map((p) => {
  if (typeof p.tip !== 'function') throw new Error('perk without a tip: ' + p.id);
  const file = C.meta.PERK_ICONS[p.id];
  if (!file) throw new Error('perk without an icon file: ' + p.id);
  return `| ${img(file, p.name)} | **${cell(p.name)}** | ${C.meta.PERK_MAX_LEVEL} | ${cell(p.tip(p.values[0]))} |`;
});
const perkTable = ['| | Perk | Levels | What it does (level 1) |', '|---|---|---|---|', ...perkRows].join('\n');

const block = (name, body) => `<!-- ${name}:start -->\n${body}\n<!-- ${name}:end -->`;
const replaceBlock = (text, name, body) => {
  const a = text.indexOf(`<!-- ${name}:start -->`), b = text.indexOf(`<!-- ${name}:end -->`);
  if (a < 0 || b < a) throw new Error(`README.md has no <!-- ${name}:start --> ... <!-- ${name}:end --> block`);
  return text.slice(0, a) + block(name, body) + text.slice(b + `<!-- ${name}:end -->`.length);
};

const crlf = /\r\n/.test(fs.readFileSync(README, 'utf8'));
let text = fs.readFileSync(README, 'utf8').replace(/\r\n/g, '\n');
const before = text;
text = replaceBlock(text, 'relics', relicTable);
text = replaceBlock(text, 'perks', perkTable);
// the counts in the headings stay true
text = text.replace(/<!-- counts:relics -->\d+/, `<!-- counts:relics -->${relics.length}`).replace(/<!-- counts:perks -->\d+/, `<!-- counts:perks -->${perks.length}`);
const counts = `${relics.length} relics (${TIER_ORDER.map((t) => relics.filter((r) => r.tier === t).length + ' ' + TIER_NAME[t].toLowerCase()).join(', ')}) and ${perks.length} perks`;
if (process.argv.includes('--check')) {
  if (text !== before) { console.error('README.md tables are out of date: run node scripts/make-readme-tables.mjs'); process.exit(1); }
  console.log('README tables are up to date: ' + counts);
} else {
  fs.writeFileSync(README, crlf ? text.replace(/\n/g, '\r\n') : text);
  console.log('README tables written: ' + counts);
}
