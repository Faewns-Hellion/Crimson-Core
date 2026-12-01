#!/usr/bin/env node
// Indexes the Neon Odyssey vault for the Foundry module, copies the images the
// notes embed into the module so Foundry can serve them, then files anything the
// module wrote into the Foundry outbox back into the vault.
//
//   node tools/vault-sync.mjs              both directions
//   node tools/vault-sync.mjs --index-only just rebuild vault-index.json
//   node tools/vault-sync.mjs --export-only just file the outbox

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const args = new Set(process.argv.slice(2));

const die = (message) => { console.error(`vault-sync: ${message}`); process.exit(1); };
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

const config = readJson(path.join(root, 'vault.json'));
if (!config) die('vault.json is missing or broken.');
if (!config.vaultPath) die('vault.json needs a vaultPath.');
const vault = path.resolve(config.vaultPath);
if (!fs.existsSync(vault)) die(`vault not found at ${vault}`);
if (!fs.existsSync(path.join(vault, '.obsidian'))) die(`${vault} does not look like an Obsidian vault (no .obsidian folder).`);

// When the vault lives inside Foundry's Data folder, Foundry can serve the notes'
// images straight out of it, so nothing needs copying and nothing needs filing.
const dataRoot = path.resolve(config.foundryData ?? '');
const relativeToData = dataRoot ? path.relative(dataRoot, vault) : '..';
const insideData = Boolean(dataRoot) && !relativeToData.startsWith('..') && !path.isAbsolute(relativeToData);
const encodePath = (relative) => relative.split(/[\\/]+/).filter(Boolean).map(encodeURIComponent).join('/');
const rootUrl = insideData ? encodePath(relativeToData) : null;

const SKIP = new Set(['.obsidian', '.trash', '.git', 'node_modules', '.smart-env']);
const IMAGE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const strip = (value) => String(value ?? '').trim().replace(/^["']|["']$/g, '');

function frontmatter(text) {
  if (!text.startsWith('---')) return { data: {}, body: text };
  const end = text.indexOf('\n---', 3);
  if (end === -1) return { data: {}, body: text };
  const head = text.slice(3, end).trim();
  const body = text.slice(text.indexOf('\n', end + 1) + 1);
  const data = {};
  let key = null;
  for (const line of head.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && key) { (data[key] ??= []).push(strip(item[1])); continue; }
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!pair) continue;
    key = pair[1];
    const value = strip(pair[2]);
    if (!value) data[key] = [];
    else if (/^\[.*\]$/.test(value)) data[key] = value.slice(1, -1).split(',').map(strip).filter(Boolean);
    else data[key] = value;
  }
  return { data, body };
}

function links(body) {
  const found = new Set();
  const re = /\[\[([^\]\n]+?)\]\]/g;
  let match;
  while ((match = re.exec(body))) {
    const target = match[1].split('|')[0].split('#')[0].trim();
    if (target) found.add(target);
  }
  return [...found];
}

function embeds(body) {
  const found = new Map();
  const re = /!\[\[([^\]\n]+?)\]\]/g;
  let match;
  while ((match = re.exec(body))) {
    const [rawName, rawWidth] = match[1].split('|');
    const name = rawName.trim();
    if (!name || found.has(name)) continue;
    const width = Number(String(rawWidth ?? '').trim());
    found.set(name, { name, width: Number.isFinite(width) && width > 0 ? width : null });
  }
  return [...found.values()];
}

function collect(dir, rel = '', notes = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) { collect(full, relPath, notes); continue; }
    if (!entry.name.toLowerCase().endsWith('.md')) continue;
    const text = fs.readFileSync(full, 'utf8');
    const { data, body } = frontmatter(text);
    const tags = [...new Set([].concat(data.tags ?? []).map((t) => String(t).replace(/^#/, '')).filter(Boolean))];
    notes.push({
      title: entry.name.replace(/\.md$/i, ''),
      path: relPath,
      folder: rel,
      tags,
      links: links(body),
      images: embeds(body),
      updated: fs.statSync(full).mtime.toISOString(),
      body: body.slice(0, 20000),
    });
  }
  return notes;
}

function images(dir, found = new Map()) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { images(full, found); continue; }
    if (IMAGE.test(entry.name)) found.set(entry.name.toLowerCase(), full);
  }
  return found;
}

let indexReport = 'skipped';
if (!args.has('--export-only')) {
  const notes = collect(vault).sort((a, b) => a.title.localeCompare(b.title));
  const folders = [...new Set(notes.map((n) => n.folder))].sort();

  // Resolve every image a note embeds. Inside Data the vault path is served as-is;
  // outside it, fall back to mirroring the files into the module.
  const targetDir = path.join(root, 'images');
  if (!rootUrl) fs.mkdirSync(targetDir, { recursive: true });
  const available = images(vault);
  const copied = {};
  let missing = 0;
  for (const note of notes) {
    for (const embed of note.images ?? []) {
      const source = available.get(embed.name.toLowerCase());
      if (!source) { missing += 1; continue; }
      if (rootUrl) {
        copied[embed.name] = `${rootUrl}/${encodePath(path.relative(vault, source))}`;
        continue;
      }
      const target = path.join(targetDir, embed.name);
      let copy = true;
      try {
        copy = !fs.existsSync(target) || fs.statSync(target).size !== fs.statSync(source).size;
      } catch { copy = true; }
      if (copy) fs.copyFileSync(source, target);
      copied[embed.name] = `modules/crimson-obsidian/images/${encodeURIComponent(embed.name)}`;
    }
  }

  const index = {
    vault: config.vaultName ?? path.basename(vault),
    builtAt: new Date().toISOString(),
    count: notes.length,
    folders,
    root: rootUrl,
    images: copied,
    notes,
  };
  fs.writeFileSync(path.join(root, 'vault-index.json'), JSON.stringify(index));
  indexReport = `${notes.length} notes across ${folders.length} folders; ${Object.keys(copied).length} images`
    + (rootUrl ? ' served from the vault' : ' mirrored into the module')
    + (missing ? `, ${missing} embeds had no matching file` : '');
}

let exportReport = 'skipped';
if (!args.has('--index-only')) {
  const outbox = path.join(path.resolve(config.foundryData ?? ''), 'obsidian-outbox');
  let filed = 0;
  let unchanged = 0;
  const conflicts = [];
  if (config.foundryData && fs.existsSync(outbox)) {
    for (const name of fs.readdirSync(outbox)) {
      if (!name.toLowerCase().endsWith('.md')) continue;
      const text = fs.readFileSync(path.join(outbox, name), 'utf8');
      const { data } = frontmatter(text);
      const folder = typeof data.folder === 'string' && data.folder.trim() ? data.folder.trim() : 'Utilities';
      const destination = path.join(vault, folder);
      fs.mkdirSync(destination, { recursive: true });
      let target = path.join(destination, name);
      if (fs.existsSync(target)) {
        if (fs.readFileSync(target, 'utf8') === text) { unchanged++; continue; }
        // Never overwrite writing that is already in the vault.
        target = path.join(destination, name.replace(/\.md$/i, ' (Foundry).md'));
        conflicts.push(path.relative(vault, target).replace(/\\/g, '/'));
        if (fs.existsSync(target) && fs.readFileSync(target, 'utf8') === text) { unchanged++; continue; }
      }
      fs.writeFileSync(target, text);
      filed++;
    }
  }
  exportReport = `${filed} filed, ${unchanged} already in place`;
  if (conflicts.length) exportReport += `, ${conflicts.length} kept alongside existing notes: ${conflicts.join(', ')}`;
}

console.log(`vault-sync: ${indexReport}; ${exportReport}`);
