# Crimson Obsidian

A bridge between Foundry and the **Neon Odyssey** Obsidian vault. Read the vault at the table, follow its links, turn any note into a journal, and write actors back into the vault as markdown.

> **The vault is required.** Crimson Obsidian does not create or include an Obsidian vault; it reads and writes an existing one. Set the vault path in `vault.json` and build the index with `tools/vault-sync.mjs` before using the panel.

Open it from the **Crimson Core** toolbar, or run:

```js
game.crimsonObsidian.open();
```

## Requirements

- An existing Obsidian vault (a folder containing a `.obsidian` directory), such as the Neon Odyssey vault below. The vault is **not** bundled with this module.
- A `vault.json` that points at that vault, so indexing and **SAVE TO VAULT** can find it.
- Crimson Core (`crimson-hub`) installed and enabled; it supplies the toolbar entry point.

If the vault or `vault.json` is missing, indexing and write-back fail; the reader can still show the snapshot in `vault-index.json`.

## Where the vault lives

```text
C:\Users\PC-01\AppData\Local\FoundryVTT\Data\obsidian\Neon Odyssey
```

It sits inside Foundry's Data folder, which is what makes the direct parts possible: Foundry can serve the vault's own images, and the module can write new notes straight into it. Obsidian opens it the same way — *Open folder as vault* → that path.

## What it does

- **Search the vault.** Titles, tags and full note text, filtered by folder. 140 notes across Character Info, Classes, Factions, NPCs, Realms, Species, Utilities and Worlds.
- **Read notes properly.** Headings, bold and italic, lists, tables, quotes and code are rendered, and embedded images load from the vault itself at their intended size. `[[Wikilinks]]` are clickable and jump to the note they point at; links leading outside the vault are dimmed instead of breaking.
- **Open in Obsidian.** Every note has a button that hands it to Obsidian through an `obsidian://` link, so you can edit it where it lives.
- **Graph view.** The **GRAPH** tab draws the vault as a force-directed map, coloured by folder and sized by how connected each note is. Hover a node for its name, click to open it, drag to move, wheel to zoom; hub labels appear once you zoom in past 1.2×.
- **Make journal.** Turns the open note into a rendered journal entry, and updates that same entry rather than duplicating it if you press it again.
- **Send content back out.** Drag an actor or journal entry onto the window and it builds markdown with frontmatter (`tags`, `folder`) and shows you the text before anything is written. **SAVE TO VAULT** writes it directly into `NPCs`, `Character Info` or `Utilities` in the vault.

The panel is GM-only, since campaign notes are not player material.

## Refreshing the index

The panel reads `vault-index.json`, a snapshot of note text, links and image paths. After editing notes in Obsidian, rebuild it and press **REFRESH**:

```bash
node tools/vault-sync.mjs              # reindex the vault
node tools/vault-sync.mjs --export-only # file any legacy outbox notes
```

On Windows, double-click `sync.bat` instead.

Because the vault is inside Data, the tool no longer copies images: it records their real path (`obsidian/Neon Odyssey/Images/...`) and Foundry serves them. Nothing is written into the module except the index.

If the vault is ever moved back outside Foundry's Data folder, the tool falls back to its old behaviour automatically — images copied into `modules/crimson-obsidian/images` and exports going to `Data/obsidian-outbox` for the tool to file.

## Safety

- The sync tool **never overwrites** a note that already exists with different text; it writes `Name (Foundry).md` beside it and reports the conflict.
- The module writes nothing on its own — only the buttons you press. Dragging a token onto the window only builds a preview.

## Configuration

`vault.json` beside the module:

```json
{
  "vaultName": "Neon Odyssey",
  "vaultPath": "C:/Users/PC-01/AppData/Local/FoundryVTT/Data/obsidian/Neon Odyssey",
  "foundryData": "C:/Users/PC-01/AppData/Local/FoundryVTT/Data"
}
```

`vaultName` must match the vault's name in Obsidian for `obsidian://` links to resolve, so keep the folder name as `Neon Odyssey`. `vault.json` is only the pointer: the vault itself is required and is not shipped in this repository.

## Limits

- The panel reads a **snapshot**: notes edited in Obsidian appear after a sync and **REFRESH**. It does not watch the vault live.
- Markdown support covers the styles this vault uses; Dataview, callouts and transclusions show as plain text.
- The graph only draws links that exist in notes, so orphan notes are isolated dots and `![[image]]` embeds are not edges.

## Files

| Path | Purpose |
| --- | --- |
| `scripts/main.mjs` | Index loading, search, markdown rendering, graph, journal bridge, export, panel |
| `tools/vault-sync.mjs` | Reindexes the vault, resolves images, files legacy outbox notes |
| `vault-index.json` | Generated snapshot the panel reads |
| `vault.json` | Local paths for the tool |
| `styles/obsidian.css` | Window styling |
| `sync.bat` | Double-click wrapper for the tool |
