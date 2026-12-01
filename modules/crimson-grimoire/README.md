# Crimson Grimoire

The fantasy-side note vault. Same workflow as Crimson Obsidian, in the Crimson table's
styling: search the vault, follow links, turn a note into a journal entry, and send an actor
back out as markdown.

## Vault path

Module settings has **Vault index file**, defaulting to
`modules/crimson-grimoire/vault-index.json`. Point it at any index inside your Foundry data
folder. Build the index with `tools/vault-sync.mjs`.

## Do I need Obsidian?

No. The Obsidian program can author the vault this module reads, which is the intended
workflow, but the module only reads a JSON index. If you do not use Obsidian, disable this
module - nothing else in the family depends on it, and the setting is there so a table that
does use Obsidian can keep its vault wherever it likes.

Requires Crimson Core (`crimson-hub`).
