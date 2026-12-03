// Every dish has a photo, and every photo says who took it and under which
// free licence. (Whether a photo really shows a vegetarian dish has to be
// checked by eye; a test cannot see that.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MENU } from '../server/seed.js';

const folder = new URL('../web/public/food/', import.meta.url);
const credits = JSON.parse(readFileSync(new URL('../web/src/photo-credits.json', import.meta.url), 'utf8'));
const dishPhotos = MENU.map(([, , , , photo]) => photo).sort();

test('every dish has its own photo file, and there are no spare ones', () => {
  const files = readdirSync(folder).map((f) => f.replace(/\.jpg$/, '')).sort();
  assert.deepEqual(files, dishPhotos);
  for (const photo of dishPhotos) {
    const bytes = readFileSync(new URL(`${photo}.jpg`, folder));
    assert.ok(bytes[0] === 0xff && bytes[1] === 0xd8, `${photo} is a JPEG`);
    assert.ok(bytes.length < 200_000, `${photo} is small enough for a phone`);
  }
});

test('every photo has one credit with a name, a free licence and a matching source', () => {
  const site = { 'Unsplash License': 'https://unsplash.com/photos/', 'Pexels License': 'https://www.pexels.com/photo/', CC0: 'https://commons.wikimedia.org/wiki/File:' };
  assert.deepEqual(credits.map((c) => c.slug).sort(), dishPhotos);
  for (const c of credits) {
    assert.ok(c.author?.trim(), `${c.slug} names its photographer`);
    assert.ok(site[c.licence], `${c.slug} has a known free licence`);
    assert.ok(c.source.startsWith(site[c.licence]), `${c.slug} links to the right site`);
  }
});
