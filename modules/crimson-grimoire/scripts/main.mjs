import '../../crimson-hub/scripts/controls.mjs';

const ID = 'crimson-grimoire';
const { ApplicationV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ''));
const DEFAULT_INDEX = `modules/${ID}/vault-index.json`;
// The index is read from a settable path so a table can keep its vault anywhere in the
// data folder. Defaults to the index that ships with this module.
const indexUrl = () => { try { return game.settings.get(ID, 'vaultIndex')?.trim() || DEFAULT_INDEX; } catch { return DEFAULT_INDEX; } };
const OUTBOX = 'obsidian-outbox';
const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\.md$/i, '');
const HISTORY_LIMIT = 50;

let INDEX = null;
let LOOKUP = new Map();

export async function loadIndex(force = false) {
  if (INDEX && !force) return INDEX;
  const response = await fetch(indexUrl(), { cache: 'no-cache' });
  if (!response.ok) throw new Error('No vault index yet. Crimson Grimoire needs a note index; point the Vault index file setting at one, or run tools/vault-sync.mjs, then press REFRESH.');
  const data = await response.json();
  if (!Array.isArray(data.notes)) data.notes = [];
  LOOKUP = new Map();
  for (const note of data.notes) {
    if (note.title) LOOKUP.set(norm(note.title), note);
    if (note.path) LOOKUP.set(norm(note.path), note);
  }
  IMAGES = new Map();
  for (const [name, url] of Object.entries(data.images ?? {})) {
    IMAGES.set(name, url);
    IMAGES.set(name.toLowerCase(), url);
  }
  INDEX = data;
  return INDEX;
}

export function findNote(target) {
  const key = norm(String(target ?? '').split('#')[0]);
  if (!key) return null;
  return LOOKUP.get(key) ?? LOOKUP.get(norm(key.split('/').pop())) ?? null;
}

export function searchNotes(index, query = '', folder = '') {
  const needle = String(query ?? '').trim().toLowerCase();
  const haystack = (note) => `${note.title} ${note.folder} ${(note.tags ?? []).join(' ')} ${note.body ?? ''}`.toLowerCase();
  return (index?.notes ?? []).filter((note) => {
    if (folder && note.folder !== folder) return false;
    return !needle || haystack(note).includes(needle);
  });
}

/* ---------------------------------------------------------------- markdown */

const unesc = (value) => String(value ?? '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&amp;/g, '&');

let IMAGES = new Map();

function imageUrl(name) {
  const key = String(name ?? '').trim();
  return IMAGES.get(key) ?? IMAGES.get(key.toLowerCase()) ?? null;
}

function sizeStyle(arg) {
  const match = /^(\d{2,4})(?:x\d{1,4})?$/.exec(String(arg ?? '').replace(/\s+/g, ''));
  return match ? ` style="width:${Number(match[1])}px"` : '';
}

function inline(text) {
  const stash = [];
  const hold = (html) => `\u0000${stash.push(html) - 1}\u0000`;
  let out = esc(text);
  out = out.replace(/!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, file, arg) => {
    const name = unesc(file).trim();
    const url = imageUrl(name);
    if (!url) return hold(`<span class="co-embed">${esc(name)}${arg ? ` · ${esc(unesc(arg))}` : ''}</span>`);
    return hold(`<img class="co-img" src="${esc(url)}" alt="${esc(name)}"${sizeStyle(unesc(arg ?? ''))}>`);
  });
  out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
    const clean = unesc(target.split('#')[0]).trim();
    const shown = unesc(label ?? target).trim();
    const hit = findNote(clean);
    return hold(`<a class="co-wl${hit ? '' : ' is-missing'}" data-note="${esc(clean)}" title="${hit ? esc(hit.path) : 'not in the vault'}">${esc(shown)}</a>`);
  });
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return out.replace(/\u0000(\d+)\u0000/g, (_, index) => stash[Number(index)] ?? '');
}

const cells = (row) => row.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
const isTableRow = (line) => /^\s*\|/.test(line) && line.includes('|');
const isSeparator = (line) => /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line) && line.includes('-');
const isHeading = (line) => /^#{1,6}\s+/.test(line);
const isBullet = (line) => /^([-*+])\s+/.test(line.trim());
const isNumbered = (line) => /^\d+[.)]\s+/.test(line.trim());
const isRule = (line) => /^(-{3,}|\*{3,})$/.test(line.trim());
const isFence = (line) => /^```/.test(line.trim());

export function mdToHtml(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) { i++; continue; }

    if (isFence(trimmed)) {
      const code = [];
      i++;
      while (i < lines.length && !isFence(lines[i])) { code.push(lines[i]); i++; }
      i++;
      html.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }

    if (isRule(trimmed)) { html.push('<hr>'); i++; continue; }

    if (isTableRow(line) && isSeparator(lines[i + 1] ?? '')) {
      const head = cells(line);
      i += 2;
      const body = [];
      while (i < lines.length && isTableRow(lines[i])) { body.push(cells(lines[i])); i++; }
      html.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>` +
        `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quote.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote>${quote.map((q) => inline(q)).join('<br>')}</blockquote>`);
      continue;
    }

    if (isBullet(trimmed)) {
      const items = [];
      while (i < lines.length && isBullet(lines[i])) { items.push(lines[i].trim().replace(/^([-*+])\s+/, '')); i++; }
      html.push(`<ul>${items.map((it) => `<li>${inline(it)}</li>`).join('')}</ul>`);
      continue;
    }

    if (isNumbered(trimmed)) {
      const items = [];
      while (i < lines.length && isNumbered(lines[i])) { items.push(lines[i].trim().replace(/^\d+[.)]\s+/, '')); i++; }
      html.push(`<ol>${items.map((it) => `<li>${inline(it)}</li>`).join('')}</ol>`);
      continue;
    }

    const para = [];
    while (i < lines.length) {
      const next = lines[i];
      if (!next.trim() || isHeading(next) || isTableRow(next) || isFence(next) || isRule(next) ||
        isBullet(next) || isNumbered(next) || next.trim().startsWith('>')) break;
      para.push(next.trim());
      i++;
    }
    if (para.length) html.push(`<p>${para.map((p) => inline(p)).join('<br>')}</p>`);
  }
  return html.join('\n');
}

/* ------------------------------------------------------------------ vault */

export function obsidianUri(vault, note) {
  const file = String(note?.path ?? note?.title ?? '').replace(/\.md$/i, '');
  return `obsidian://open?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(file)}`;
}

const plain = (html) => String(html ?? '')
  .replace(/<\/p>/gi, '\n\n')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&amp;/g, '&')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const titleCase = (value) => String(value ?? '').replace(/^\w/, (c) => c.toUpperCase());

export function actorMarkdown(actor) {
  const folder = actor.type === 'npc' ? 'NPCs' : 'Character Info';
  const cr = actor.system?.details?.cr;
  const kind = actor.system?.details?.type?.value;
  const lines = ['---', 'tags:', `  - ${folder}`, `folder: ${folder}`, '---', '', `# ${actor.name}`, ''];
  lines.push(`**${titleCase(actor.type)}**${cr !== undefined && cr !== null && cr !== '' ? ` · CR ${cr}` : ''}`, '');
  if (kind) lines.push(`Type: ${kind}`, '');
  lines.push(plain(actor.system?.details?.biography?.value ?? '') || '_No biography yet._', '');
  return lines.join('\n');
}

export function journalMarkdown(journal) {
  const pages = journal.pages?.contents ?? journal.pages ?? [];
  const body = pages.length
    ? Array.from(pages).map((page) => `## ${page.name}\n\n${plain(page.text?.content ?? page.text?.markdown ?? '') || '_Empty._'}`).join('\n\n')
    : '_Empty._';
  return ['---', 'tags:', '  - Utilities', 'folder: Utilities', '---', '', `# ${journal.name}`, '', body, ''].join('\n');
}

export async function noteToJournal(note, html) {
  const content = html ?? mdToHtml(note.body ?? '');
  const pages = [{ name: note.title, type: 'text', text: { content, format: 1 } }];
  const existing = game.journal?.contents?.find?.((entry) => entry.getFlag?.(ID, 'path') === note.path);
  if (existing) {
    await existing.update({ name: note.title, pages });
    return existing;
  }
  return JournalEntry.create({ name: note.title, pages, flags: { [ID]: { path: note.path } } });
}

export async function saveToVault(filename, text, folder = 'Utilities') {
  const picker = foundry.applications.apps.FilePicker.implementation;
  const target = INDEX?.root ? `${INDEX.root}/${slug(folder) || 'Utilities'}` : OUTBOX;
  await picker.createDirectory('data', target).catch(() => {});
  const file = new File([text], filename, { type: 'text/markdown' });
  await picker.upload('data', target, file, {}, { notify: false });
  return `${target}/${filename}`;
}

export const slug = (name) => String(name ?? 'note').trim()
  .replace(/[\\/:*?"<>|]+/g, '-')
  .replace(/\s+/g, ' ')
  .slice(0, 80) || 'note';

/* ------------------------------------------------------------------- graph */

export const FOLDER_COLORS = {
  Worlds: '#63d67f',
  Species: '#6aa8ff',
  Factions: '#c07dff',
  NPCs: '#ff6b7a',
  Realms: '#48d6c8',
  Classes: '#ffc857',
  Utilities: '#9aa4b2',
  'Character Info': '#ff8fd0',
  '': '#d0d0d0',
};

function folderColor(folder) {
  const key = String(folder ?? '');
  if (FOLDER_COLORS[key]) return FOLDER_COLORS[key];
  return FOLDER_COLORS[key.split('/')[0]] ?? '#b48cff';
}

export function buildGraph(index) {
  const notes = index?.notes ?? [];
  const byKey = new Map();
  for (const note of notes) {
    byKey.set(norm(note.title), note);
    byKey.set(norm(note.path), note);
    byKey.set(norm(String(note.path ?? '').replace(/\.md$/i, '')), note);
  }
  const nodes = notes.map((note) => ({
    id: note.path || note.title,
    title: note.title,
    path: note.path,
    folder: note.folder ?? '',
    degree: 0,
  }));
  const byPath = new Map(nodes.map((node) => [node.path, node]));
  const seen = new Set();
  const links = [];
  for (const note of notes) {
    const from = byPath.get(note.path);
    if (!from) continue;
    for (const target of note.links ?? []) {
      const hit = byKey.get(norm(target)) ?? byKey.get(norm(String(target).split('/').pop()));
      if (!hit || !hit.path || hit.path === note.path) continue;
      const to = byPath.get(hit.path);
      if (!to) continue;
      const key = [from.id, to.id].sort().join('->');
      if (seen.has(key)) continue;
      seen.add(key);
      links.push({ source: from.id, target: to.id });
      from.degree += 1;
      to.degree += 1;
    }
  }
  return { nodes, links, byId: new Map(nodes.map((node) => [node.id, node])) };
}

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function layoutGraph(graph, { width = 800, height = 600, iterations = 340, seed = 7 } = {}) {
  const nodes = graph?.nodes ?? [];
  const count = nodes.length;
  const positions = new Map();
  if (!count) return positions;
  const next = random(seed);
  const span = Math.sqrt((width * height) / count);
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const radius = Math.min(width, height) * 0.36;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    xs[i] = width / 2 + Math.cos(angle) * radius + (next() - 0.5) * 10;
    ys[i] = height / 2 + Math.sin(angle) * radius + (next() - 0.5) * 10;
  }
  const slot = new Map(nodes.map((node, i) => [node.id, i]));
  const edges = (graph.links ?? [])
    .map((link) => [slot.get(link.source), slot.get(link.target)])
    .filter(([a, b]) => a !== undefined && b !== undefined && a !== b);

  let heat = Math.min(width, height) / 8;
  const pushX = new Float64Array(count);
  const pushY = new Float64Array(count);
  for (let step = 0; step < iterations; step++) {
    pushX.fill(0);
    pushY.fill(0);
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        let dx = xs[i] - xs[j];
        let dy = ys[i] - ys[j];
        let distance = Math.hypot(dx, dy);
        if (distance < 0.01) {
          dx = (next() - 0.5) * 0.2;
          dy = (next() - 0.5) * 0.2;
          distance = 0.1;
        }
        const force = (span * span * 2.4) / distance;
        const fx = (dx / distance) * force;
        const fy = (dy / distance) * force;
        pushX[i] += fx;
        pushY[i] += fy;
        pushX[j] -= fx;
        pushY[j] -= fy;
      }
    }
    for (const [a, b] of edges) {
      const dx = xs[a] - xs[b];
      const dy = ys[a] - ys[b];
      const distance = Math.max(Math.hypot(dx, dy), 0.01);
      const force = (distance * distance * 0.32) / span;
      const fx = (dx / distance) * force;
      const fy = (dy / distance) * force;
      pushX[a] -= fx;
      pushY[a] -= fy;
      pushX[b] += fx;
      pushY[b] += fy;
    }
    for (let i = 0; i < count; i++) {
      const length = Math.max(Math.hypot(pushX[i], pushY[i]), 0.01);
      const limit = Math.min(length, heat) / length;
      xs[i] += pushX[i] * limit + (width / 2 - xs[i]) * 0.004;
      ys[i] += pushY[i] * limit + (height / 2 - ys[i]) * 0.004;
    }
    heat *= 0.985;
  }

  // Push overlapping nodes apart so the map stays readable instead of clumping.
  const gap = Math.max(12, Math.min(width, height) / 34);
  for (let pass = 0; pass < 10; pass++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = xs[j] - xs[i];
        const dy = ys[j] - ys[i];
        const distance = Math.hypot(dx, dy) || 0.01;
        if (distance >= gap) continue;
        const push = ((gap - distance) / distance) * 0.5;
        xs[i] -= dx * push;
        ys[i] -= dy * push;
        xs[j] += dx * push;
        ys[j] += dy * push;
      }
    }
  }

  // Fit to the body of the map, not to the handful of notes flung far out, so a
  // few orphans cannot squeeze everything else into the middle.
  const sortedX = Array.from(xs).sort((a, b) => a - b);
  const sortedY = Array.from(ys).sort((a, b) => a - b);
  const cut = Math.floor(count * 0.03);
  const lowX = sortedX[Math.min(cut, count - 1)];
  const highX = sortedX[Math.max(count - 1 - cut, 0)];
  const lowY = sortedY[Math.min(cut, count - 1)];
  const highY = sortedY[Math.max(count - 1 - cut, 0)];
  const pad = 34;
  const spanX = Math.max(highX - lowX, 1);
  const spanY = Math.max(highY - lowY, 1);
  const fit = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const offsetX = (width - spanX * fit) / 2 - lowX * fit;
  const offsetY = (height - spanY * fit) / 2 - lowY * fit;
  for (let i = 0; i < count; i++) {
    positions.set(nodes[i].id, {
      x: Math.min(width - 12, Math.max(12, xs[i] * fit + offsetX)),
      y: Math.min(height - 12, Math.max(12, ys[i] * fit + offsetY)),
    });
  }
  return positions;
}

export function nearestNode(graph, positions, point, maxDistance = 14) {
  let best = null;
  let bestDistance = maxDistance;
  for (const node of graph?.nodes ?? []) {
    const at = positions?.get(node.id);
    if (!at) continue;
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance <= bestDistance) {
      best = node;
      bestDistance = distance;
    }
  }
  return best;
}

/* ------------------------------------------------------------------- panel */

class VaultPanel extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'crimson-grimoire-vault',
    classes: ['co-app'],
    window: { title: 'Crimson Grimoire', resizable: true },
    position: { width: 920, height: 740 },
  };

  constructor(options = {}) {
    super(options);
    this.query = '';
    this.folder = '';
    this.note = null;
    this.draft = null;
    this.status = '';
    this.view = 'note';
    this.graph = null;
    this.graphSize = -1;
    this.positions = null;
    this.hover = null;
    this.drag = null;
    this.panning = null;
    this.moved = false;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.width = 760;
    this.height = 520;
    this.history = [];
  }

  get canGoBack() {
    return this.history.length > 0 && !this.draft;
  }

  // Remember where we were before moving, so BACK retraces link hops, list
  // picks and map jumps instead of dropping the reader at a dead end.
  #remember() {
    const entry = { note: this.note?.title ?? '', view: this.view === 'graph' ? 'graph' : 'note' };
    const last = this.history[this.history.length - 1];
    if (last && last.note === entry.note && last.view === entry.view) return;
    this.history.push(entry);
    if (this.history.length > HISTORY_LIMIT) this.history.shift();
  }

  #goBack() {
    if (!this.canGoBack) return;
    const entry = this.history.pop();
    this.view = entry.view === 'graph' ? 'graph' : 'note';
    this.note = entry.note ? findNote(entry.note) : null;
    this.status = this.note
      ? `Back to ${this.note.title}.`
      : this.view === 'graph' ? 'Back to the map.' : 'Back to the index.';
    this.#repaint();
  }

  _renderHTML() {
    const el = document.createElement('div');
    el.className = 'co';
    el.innerHTML = this.#inner();
    return el;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    this.#wire();
    if (this.view === 'graph') this.#paintGraph();
  }

  #host() {
    return this.element?.querySelector('.co');
  }

  #wire() {
    const host = this.#host();
    if (!host || host.dataset.wired) return;
    host.dataset.wired = '1';
    host.addEventListener('input', (event) => {
      if (!event.target?.matches?.('[data-search]')) return;
      this.query = event.target.value;
      this.#paintList();
    });
    host.addEventListener('change', (event) => {
      if (!event.target?.matches?.('[data-folder]')) return;
      this.folder = event.target.value;
      this.#paintList();
    });
    host.addEventListener('click', (event) => {
      const el = event.target?.closest?.('[data-note], [data-act]');
      if (!el) return;
      event.preventDefault();
      if (el.dataset.note) return this.#select(el.dataset.note);
      void this.#act(el.dataset.act);
    });
    host.addEventListener('dragover', (event) => {
      event.preventDefault();
      host.classList.add('is-over');
    });
    host.addEventListener('dragleave', () => host.classList.remove('is-over'));
    host.addEventListener('drop', (event) => {
      event.preventDefault();
      host.classList.remove('is-over');
      this.#drop(event);
    });
  }

  #select(target) {
    const note = findNote(target);
    if (!note) {
      this.status = `No note called ${target}.`;
      this.#paintRead();
      return;
    }
    if (this.view === 'note' && this.note?.path === note.path) return;
    this.#remember();
    this.note = note;
    this.draft = null;
    this.status = '';
    this.view = 'note';
    this.#repaint();
  }

  #drop(event) {
    let data = null;
    try {
      data = JSON.parse(event?.dataTransfer?.getData?.('text/plain') ?? 'null');
    } catch (error) {
      console.warn(ID, error);
    }
    if (!data?.uuid) {
      ui.notifications.warn('Drop an actor or a journal entry to export it.');
      return;
    }
    const doc = fromUuidSync(data.uuid);
    if (doc?.documentName === 'Actor') {
      this.draft = { label: doc.name, filename: `${slug(doc.name)}.md`, folder: doc.type === 'npc' ? 'NPCs' : 'Character Info', text: actorMarkdown(doc) };
    } else if (doc?.documentName === 'JournalEntry') {
      this.draft = { label: doc.name, filename: `${slug(doc.name)}.md`, folder: 'Utilities', text: journalMarkdown(doc) };
    } else {
      ui.notifications.warn('Only actors and journal entries can be exported.');
      return;
    }
    this.note = null;
    this.status = `${this.draft.label} is ready to write. Save it, then run the sync tool.`;
    this.#paintRead();
  }

  async #act(act) {
    try {
      if (act === 'view-note' || act === 'view-graph') {
        const view = act === 'view-graph' ? 'graph' : 'note';
        if (view !== this.view) this.#remember();
        this.view = view;
        this.#repaint();
        return;
      }
      if (act === 'back') {
        this.#goBack();
        return;
      }
      if (act === 'relayout') {
        this.positions = null;
        this.zoom = 1;
        this.panX = 0;
        this.panY = 0;
        this.hover = null;
        this.#paintGraph();
        return;
      }
      if (act === 'refresh') {
        await loadIndex(true);
        this.status = `Reloaded ${INDEX.notes.length} notes.`;
        this.#repaint();
        return;
      }
      if (act === 'open' && this.note) {
        window.open(obsidianUri(INDEX?.vault ?? '', this.note), '_blank');
        return;
      }
      if (act === 'journal' && this.note) {
        const entry = await noteToJournal(this.note);
        this.status = `Journal ready: ${entry.name}.`;
        ui.notifications.info(`${this.note.title} is in the journal sidebar.`);
        this.#repaint();
        return;
      }
      if (act === 'save' && this.draft) {
        const path = await saveToVault(this.draft.filename, this.draft.text, this.draft.folder);
        this.status = INDEX?.root ? `Written into the vault at ${path}.` : `Written to ${path}. Run tools/vault-sync.mjs to file it in the vault.`;
        ui.notifications.info(INDEX?.root ? `${this.draft.filename} is in the vault.` : `${this.draft.filename} is waiting in the outbox.`);
        this.#repaint();
        return;
      }
      if (act === 'discard') {
        this.draft = null;
        this.status = 'Discarded.';
        this.#paintRead();
      }
    } catch (error) {
      console.error(ID, error);
      ui.notifications.error(error.message);
    }
  }

  #paintList() {
    const el = this.element?.querySelector('.co-list');
    if (el) el.innerHTML = this.#list();
  }

  #paintRead() {
    this.#syncBack();
    if (this.view === 'graph') {
      this.#paintGraph();
      return;
    }
    const el = this.element?.querySelector('.co-read');
    if (el) el.innerHTML = this.#read();
  }

  #syncBack() {
    const button = this.element?.querySelector('[data-act="back"]');
    if (button) button.disabled = !this.canGoBack;
  }

  #repaint() {
    const host = this.#host();
    if (!host) return;
    host.innerHTML = this.#inner();
    if (this.view === 'graph') this.#paintGraph();
  }

  #inner() {
    const total = INDEX?.notes?.length ?? 0;
    const stamp = INDEX?.builtAt ? new Date(INDEX.builtAt).toLocaleString() : 'never';
    const folders = INDEX?.folders ?? [];
    return `<header class="co-head">
      <div>
        <p class="co-sub">CRIMSON CORE <span class="co-slash">//</span> VAULT LINK</p>
        <h1 class="co-title">OBSIDIAN</h1>
      </div>
      <div class="co-meta">
        <span>${total} notes</span>
        <span>indexed ${esc(stamp)}</span>
      </div>
    </header>
    <div class="co-bar">
      <input type="search" class="co-search" data-search="1" placeholder="Search titles, tags and text" value="${esc(this.query)}">
      <select class="co-filter" data-folder="1">
        <option value="">All folders</option>
        ${folders.map((f) => `<option value="${esc(f)}"${f === this.folder ? ' selected' : ''}>${esc(f || 'vault root')}</option>`).join('')}
      </select>
      <button type="button" class="co-btn co-btn--back" data-act="back" title="Back to the previous note" aria-label="Back"${this.canGoBack ? '' : ' disabled'}><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> BACK</button>
      <button type="button" class="co-btn${this.view === 'note' ? ' is-on' : ''}" data-act="view-note">NOTES</button>
      <button type="button" class="co-btn${this.view === 'graph' ? ' is-on' : ''}" data-act="view-graph">GRAPH</button>
      <button type="button" class="co-btn" data-act="refresh">REFRESH</button>
    </div>
    <div class="co-body">
      <nav class="co-list">${this.#list()}</nav>
      <article class="co-read">${this.#read()}</article>
    </div>
    <footer class="co-foot">
      <span class="co-status">${esc(this.status)}</span>
      <span class="co-hint">Drag an actor or journal here to export it</span>
    </footer>`;
  }

  #list() {
    const notes = searchNotes(INDEX, this.query, this.folder).slice(0, 250);
    if (!notes.length) return '<p class="co-empty">Nothing matches that.</p>';
    return notes.map((note) => {
      const on = this.note?.path === note.path;
      return `<div class="co-item${on ? ' is-on' : ''}" role="button" data-note="${esc(note.title)}">
        <span class="co-item-title">${esc(note.title)}</span>
        <span class="co-item-folder">${esc(note.folder || 'vault root')}</span>
      </div>`;
    }).join('');
  }

  #read() {
    if (this.view === 'graph') return this.#graphMarkup();
    if (this.draft) {
      return `<div class="co-draft">
        <header><h2>${esc(this.draft.label)}</h2><p class="co-dim">${esc(this.draft.filename)}</p></header>
        <pre class="co-preview">${esc(this.draft.text)}</pre>
        <div class="co-actions">
          <button type="button" class="co-btn co-btn--hot" data-act="save">SAVE TO VAULT</button>
          <button type="button" class="co-btn" data-act="discard">DISCARD</button>
        </div>
      </div>`;
    }
    if (!this.note) {
      return `<div class="co-blank">
        <p class="co-dim">Pick a note on the left, or drag an actor or journal onto this window to write it back out as markdown.</p>
      </div>`;
    }
    const note = this.note;
    return `<div class="co-note">
      <header>
        <h2>${esc(note.title)}</h2>
        <p class="co-dim">${esc(note.folder || 'vault root')}${(note.links ?? []).length ? ` · ${note.links.length} links` : ''}</p>
        <p class="co-tags">${(note.tags ?? []).map((t) => `<span class="co-tag">${esc(t)}</span>`).join('')}</p>
      </header>
      <div class="co-article">${mdToHtml(note.body ?? '') || '<p class="co-dim">This note is empty.</p>'}</div>
      <div class="co-actions">
        <button type="button" class="co-btn" data-act="open">OPEN IN OBSIDIAN</button>
        <button type="button" class="co-btn co-btn--hot" data-act="journal">MAKE JOURNAL</button>
      </div>
    </div>`;
  }

  #ensureGraph() {
    const size = INDEX?.notes?.length ?? 0;
    if (!this.graph || this.graphSize !== size) {
      this.graph = buildGraph(INDEX);
      this.graphSize = this.graph.nodes.length;
      this.positions = null;
    }
    return this.graph;
  }

  #graphMarkup() {
    const graph = this.#ensureGraph();
    return `<div class="co-graph">
      <canvas class="co-canvas"></canvas>
      <div class="co-graph-bar">
        <span>${graph.nodes.length} notes · ${graph.links.length} links</span>
        <span class="co-dim">click a node to open it · drag to move · wheel to zoom</span>
        <button type="button" class="co-btn" data-act="relayout">RE-LAYOUT</button>
      </div>
    </div>`;
  }

  #paintGraph() {
    this.#ensureGraph();
    const el = this.element?.querySelector('.co-read');
    if (!el) return;
    el.innerHTML = this.#graphMarkup();
    this.#wireGraph();
    this.#draw();
  }

  #wireGraph() {
    const canvas = this.element?.querySelector('.co-canvas');
    if (!canvas) return;
    const box = canvas.getBoundingClientRect?.() ?? null;
    this.width = Math.max(Math.round(box?.width || 760), 320);
    this.height = Math.max(Math.round(box?.height || 520), 260);
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    canvas.width = Math.round(this.width * dpr);
    canvas.height = Math.round(this.height * dpr);
    if (canvas.style) {
      canvas.style.width = `${this.width}px`;
      canvas.style.height = `${this.height}px`;
    }
    if (!this.positions) this.positions = layoutGraph(this.graph, { width: this.width, height: this.height });
    canvas.addEventListener('mousemove', (event) => this.#hoverGraph(event));
    canvas.addEventListener('mouseleave', () => { this.hover = null; this.#draw(); });
    canvas.addEventListener('mousedown', (event) => this.#pressGraph(event));
    canvas.addEventListener('mouseup', () => { this.drag = null; this.panning = null; });
    canvas.addEventListener('click', (event) => {
      if (this.moved) { this.moved = false; return; }
      const node = this.#nodeAt(event);
      if (node) this.#select(node.title);
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault?.();
      const factor = (event.deltaY ?? 0) < 0 ? 1.15 : 1 / 1.15;
      const next = Math.min(3, Math.max(0.4, this.zoom * factor));
      const ratio = next / this.zoom;
      this.panX = (event.offsetX ?? 0) - ((event.offsetX ?? 0) - this.panX) * ratio;
      this.panY = (event.offsetY ?? 0) - ((event.offsetY ?? 0) - this.panY) * ratio;
      this.zoom = next;
      this.#draw();
    }, { passive: false });
  }

  #local(event) {
    return {
      x: ((event.offsetX ?? 0) - this.panX) / this.zoom,
      y: ((event.offsetY ?? 0) - this.panY) / this.zoom,
    };
  }

  #nodeAt(event) {
    return nearestNode(this.graph, this.positions, this.#local(event), 12 / this.zoom + 4);
  }

  #pressGraph(event) {
    this.moved = false;
    const node = this.#nodeAt(event);
    if (node) {
      this.drag = { id: node.id };
      this.hover = node.id;
      return;
    }
    this.panning = {
      atX: (event.offsetX ?? 0) - this.panX,
      atY: (event.offsetY ?? 0) - this.panY,
    };
  }

  #hoverGraph(event) {
    if (this.drag) {
      this.moved = true;
      const point = this.#local(event);
      this.positions.set(this.drag.id, { x: point.x, y: point.y });
      this.#draw();
      return;
    }
    if (this.panning) {
      this.moved = true;
      this.panX = (event.offsetX ?? 0) - this.panning.atX;
      this.panY = (event.offsetY ?? 0) - this.panning.atY;
      this.#draw();
      return;
    }
    const id = this.#nodeAt(event)?.id ?? null;
    if (id !== this.hover) {
      this.hover = id;
      this.#draw();
    }
  }

  #draw() {
    const canvas = this.element?.querySelector?.('.co-canvas');
    const ctx = canvas?.getContext?.('2d');
    if (!ctx || !this.graph) return;
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoom, this.zoom);
    ctx.lineWidth = 1 / this.zoom;
    ctx.strokeStyle = 'rgba(200, 50, 74, 0.34)';
    for (const link of this.graph.links) {
      const a = this.positions?.get(link.source);
      const b = this.positions?.get(link.target);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    const hubs = new Set([...this.graph.nodes].sort((a, b) => b.degree - a.degree).slice(0, 12).map((node) => node.id));
    const showHubs = this.zoom >= 1.2;
    for (const node of this.graph.nodes) {
      const at = this.positions?.get(node.id);
      if (!at) continue;
      const radius = 2.8 + Math.sqrt(node.degree) * 1.35;
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = folderColor(node.folder);
      ctx.fill();
      if (this.hover === node.id) {
        ctx.lineWidth = 2 / this.zoom;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      if (this.hover === node.id || (showHubs && hubs.has(node.id))) {
        ctx.fillStyle = this.hover === node.id ? '#ffffff' : '#cdbcd6';
        ctx.font = `${Math.round((this.hover === node.id ? 12 : 11) / this.zoom)}px "Roboto Condensed", sans-serif`;
        ctx.fillText(node.title, at.x + radius + 5 / this.zoom, at.y + 4 / this.zoom);
      }
    }
    ctx.restore();
  }
}

let panel = null;

export async function open() {
  try {
    await loadIndex();
  } catch (error) {
    ui.notifications.error(error.message);
    return null;
  }
  panel ??= new VaultPanel();
  panel.render(true);
  return panel;
}

Hooks.once('ready', () => {
  const api = { open, loadIndex, searchNotes, mdToHtml, noteToJournal, saveToVault, actorMarkdown, journalMarkdown, obsidianUri };
  game.crimsonGrimoire = api;
  const module = game.modules.get(ID);
  if (module) module.api = api;
});

Hooks.once('init', () => {
  game.settings.register(ID, 'vaultIndex', {
    name: 'Vault index file',
    hint: "Path to the vault index inside your Foundry data folder, for example modules/crimson-grimoire/vault-index.json. Build it with tools/vault-sync.mjs after pointing that tool at your vault. The Obsidian note-taking program can author the vault this module reads, but nothing here requires it: if you do not use Obsidian, disable this module and the rest of the family is unaffected.",
    scope: 'world',
    config: true,
    type: String,
    default: DEFAULT_INDEX
  });
});
