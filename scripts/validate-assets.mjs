#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const manifestPath = path.join(root, 'assets', 'sounds', 'manifest.json');
const requiresPath = path.join(root, 'src', 'features', 'sounds', 'soundRequires.ts');

const REQUIRED_CATEGORIES = [
  'air-horns',
  'haircut',
  'doorbell',
  'animals',
  'cartoon',
  'spooky',
  'misc',
];

function fail(msg) {
  console.error(`Asset validation failed: ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(manifestPath)) fail('Missing assets/sounds/manifest.json');
if (!fs.existsSync(requiresPath)) fail('Missing src/features/sounds/soundRequires.ts');

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const requiresContent = fs.readFileSync(requiresPath, 'utf8');

if (!Array.isArray(manifest)) fail('Manifest must be an array');

const coreSounds = manifest.filter((item) => !item.isBonusPack);
if (coreSounds.length < 50) {
  fail(`Expected at least 50 core free sounds, found ${coreSounds.length}`);
}

const categoriesPresent = new Set(coreSounds.map((item) => item.category));
for (const cat of REQUIRED_CATEGORIES) {
  if (!categoriesPresent.has(cat)) {
    fail(`Missing required category in core sounds: ${cat}`);
  }
}

const seenIds = new Set();
const seenHashes = new Set();
let totalBytes = 0;

for (const item of manifest) {
  if (!item.id || typeof item.id !== 'string') fail('Sound missing valid id');
  if (seenIds.has(item.id)) fail(`Duplicate sound id: ${item.id}`);
  seenIds.add(item.id);

  if (!item.label || !item.category || !item.assetPath || !item.license || !item.attribution) {
    fail(`Sound ${item.id} is missing required metadata fields`);
  }

  if (typeof item.durationMs !== 'number' || item.durationMs < 300 || item.durationMs > 15000) {
    fail(`Sound ${item.id} has invalid durationMs: ${item.durationMs}`);
  }

  const fullPath = path.join(root, item.assetPath);
  if (!fs.existsSync(fullPath)) {
    fail(`Missing audio file for ${item.id}: ${item.assetPath}`);
  }

  const buf = fs.readFileSync(fullPath);
  if (buf.length < 512) {
    fail(`Audio file too small for ${item.id}: ${buf.length} bytes`);
  }
  totalBytes += buf.length;

  // Check MP3 ID3v2 ("ID3") or MPEG frame sync (0xFF 0xE0..0xFF)
  const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
  const isMpegSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  if (!isId3 && !isMpegSync) {
    fail(`Invalid MP3 header for ${item.id}`);
  }

  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  if (seenHashes.has(hash)) {
    fail(`Duplicate audio file hash detected for ${item.id}`);
  }
  seenHashes.add(hash);

  if (!requiresContent.includes(`'${item.id}': require(`)) {
    fail(`soundRequires.ts is missing static require for ${item.id}`);
  }
}

console.log(
  `Validated ${manifest.length} sounds (${coreSounds.length} core free, ${manifest.length - coreSounds.length} bonus) across ${categoriesPresent.size} categories. Total size: ${(totalBytes / 1024).toFixed(1)} KB.`
);
