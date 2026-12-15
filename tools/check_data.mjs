// data.js integrity check. Run from repo root: node tools/check_data.mjs
import { ZONES, BOOTH, OPS } from '../data.js';
import { existsSync } from 'node:fs';

const bad = [];
const ids = new Set();
const inBooth = ([x, y, z], pad = 0.3) =>
  Math.abs(x) <= BOOTH.w / 2 + pad && y >= 0 && y <= BOOTH.h && Math.abs(z) <= BOOTH.d / 2 + pad;

for (const z of ZONES) {
  if (ids.has(z.id)) bad.push(`duplicate id ${z.id}`);
  ids.add(z.id);
  for (const k of ['title', 'spec']) if (!z[k]) bad.push(`zone ${z.id}: missing ${k}`);
  for (const p of z.photos) if (!existsSync(`assets/${p}`)) bad.push(`zone ${z.id}: missing assets/${p}`);
  if (!inBooth(z.anchor)) bad.push(`zone ${z.id}: anchor outside booth ${z.anchor}`);
  if (!inBooth(z.cam.target)) bad.push(`zone ${z.id}: camera target outside booth`);
  for (const [name, url] of z.buy) if (!name || (url && !url.startsWith('https://'))) bad.push(`zone ${z.id}: bad buy link`);
}
if (ZONES.length !== 10) bad.push(`expected 10 zones, got ${ZONES.length}`);
if (!OPS.issues?.length) bad.push('OPS.issues empty');

if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('ok', ZONES.length, 'zones');
