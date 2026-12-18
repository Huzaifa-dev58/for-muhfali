#!/usr/bin/env node
/**
 * build-manifest.mjs — scans media/ and writes media/manifest.json
 * The website reads this manifest at runtime (no build step for the site itself).
 *
 * Drop files in, run:  node scripts/build-manifest.mjs
 * Optional sidecar captions: photo-01.jpg -> photo-01.txt (one line caption)
 * Optional sidecar meta for voice: note-01.mp3 -> note-01.txt (line 1: title, line 2: date/label)
 */
import { readdirSync, statSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const MEDIA = join(ROOT, 'media');

const IMG = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'];
const AUDIO = ['.mp3', '.m4a', '.ogg', '.wav', '.webm', '.aac'];
const TEXT = ['.txt', '.md'];

function listFiles(dir, exts) {
  const full = join(MEDIA, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full)
    .filter((f) => !f.startsWith('.') && !f.endsWith('.txt') && exts.includes(extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => join(full, f))
    .filter((p) => statSync(p).isFile());
}

function sidecar(filePath) {
  const txt = filePath.replace(/\.[^.]+$/, '.txt');
  if (!existsSync(txt)) return null;
  return readFileSync(txt, 'utf8').trim();
}

function rel(p) { return p.replace(/\\/g, '/').replace(MEDIA.replace(/\\/g, '/') + '/', 'media/'); }

function firstTextFile(dir) {
  const files = listFiles(dir, TEXT);
  return files.length ? rel(files[0]) : null;
}

const photos = listFiles('photos', IMG).map((p) => ({
  src: rel(p),
  caption: sidecar(p) || '',
}));

const voices = listFiles('voice', AUDIO).map((p) => {
  const meta = sidecar(p);
  const lines = meta ? meta.split('\n').map((s) => s.trim()).filter(Boolean) : [];
  return {
    src: rel(p),
    title: lines[0] || basename(p).replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
    label: lines[1] || '',
  };
});

const satellites = listFiles('satellite', IMG).map((p) => {
  const meta = sidecar(p);
  const lines = meta ? meta.split('\n').map((s) => s.trim()).filter(Boolean) : [];
  return {
    src: rel(p),
    title: lines[0] || '',
    note: lines[1] || '',
  };
});

const songs = listFiles('songs', AUDIO).map((p) => {
  const meta = sidecar(p);
  const lines = meta ? meta.split('\n').map((s) => s.trim()).filter(Boolean) : [];
  return {
    src: rel(p),
    title: lines[0] || basename(p).replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
  };
});

const manifest = {
  generatedAt: new Date().toISOString(),
  photos,
  voices,
  satellites,
  songs,
  letter: firstTextFile('letter'),
  novel: firstTextFile('novel'),
  finalMessage: firstTextFile('final'),
};

const out = join(MEDIA, 'manifest.json');
writeFileSync(out, JSON.stringify(manifest, null, 2) + '\n');
console.log(`manifest written: ${out}`);
console.log(JSON.stringify({ photos: photos.length, voices: voices.length, satellites: satellites.length, songs: songs.length, letter: !!manifest.letter, novel: !!manifest.novel, finalMessage: !!manifest.finalMessage }));
