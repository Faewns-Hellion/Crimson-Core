# Crimson Modules — Changelog

Release notes for the Crimson module family. Each entry lists what changed, why, and the
version each affected module moved to.

---

## 2026-12-01 — Crimson Galaxy Armory joins the free tier

`crimson-galaxy-armory` 0.1.4 is a **Crimson Initiate** module now, mirrored into this
repository and published from it like the rest of the free tier. Its version is unchanged;
only the tier moved.

**Why.** The fantasy armory has been free since the first release: same sheet, same inventory
pages, same module toolbox. Keeping the Galaxy skin behind a paid tier meant a free fantasy
table got a character sheet while a free Galaxy table did not, for art rather than for
features. Both armory sheets are free from here on.

### Changed

- `tiers.json` — the public tier is nine modules: `crimson-hub`, `crimson-fantasy-armory`,
  `crimson-galaxy-armory`, `crimson-dragon-theme`, `crimson-galaxy-theme`, `crimson-drafts`,
  `crimson-icons`, `crimson-obsidian`, `crimson-grimoire`.
- Galaxy Table drops `crimson-galaxy-armory` and keeps eight modules. All-Access and Architect
  still list everything.
- `README.md` — tier table, the free-module table and the two-armory install note updated.

---

## 2026-12-01 — Vault readers and the Galaxy theme join the free tier

`crimson-obsidian`, `crimson-grimoire` and `crimson-galaxy-theme` are **Crimson Initiate**
modules now, mirrored into this repository and published from it like the rest of the free
tier. Their versions are unchanged; only the tier moved.

**Why.** Obsidian is free software and so is the ecosystem around it, so charging for a
vault reader meant charging for integration with a free program. `crimson-obsidian` searches
an existing vault and `crimson-grimoire` reads one at the table; both are free from here on.
`crimson-galaxy-theme` is the Galaxy counterpart to the free `crimson-dragon-theme`, so it
sits next to it at the same price, and it carries the same coverage: the full interface,
the character sheet and its inventory lists, devices and the casino tables.

### Changed

- `tiers.json` — the public tier is now eight modules: `crimson-hub`, `crimson-fantasy-armory`,
  `crimson-dragon-theme`, `crimson-galaxy-theme`, `crimson-drafts`, `crimson-icons`,
  `crimson-obsidian`, `crimson-grimoire`.
- Fantasy Table drops `crimson-grimoire`; Galaxy Table drops `crimson-obsidian` and
  `crimson-galaxy-theme`. Both tiers keep everything they had otherwise, and All-Access and
  Architect still include every module.
- `README.md` — tier table, module count and the free-module table updated; the free table
  now lists all eight modules with their current versions.
- `tools/sync-modules.mjs` — editor backups (`.bak`, `.bak-<date>`, `.orig`) are no longer
  copied into the repository.
- `tools/scrub-home-paths.mjs` — shared rewrite of the author's home folder to `<you>`, used
  by both sync and tier packaging. `tools/build-tier-packages.mjs` now stages each module in
  a temp folder and zips that, so the paid tier zips never carry the vault path either while
  the installed modules keep it for local tooling.

---

## 2026-12-01 — "Crimson Forge" is now "Crimson Crafting"

The module branded **Crimson Forge — Random Items** shared its name with two other
Forge-branded tools in the family, which made the Hub and the armory menus ambiguous.
It is now **Crimson Crafting**, which also describes what it actually does: random item
generation plus the Crimson Workshop crafting bench.

**Display name only.** The module id remains `crimson-random-items`. That is deliberate:
the id is what worlds store in settings, document flags, draft-recovery snapshots and the
Simraki curse integration, so keeping it means nothing has to be migrated. Internal
identifiers are likewise unchanged — the `ForgeApp` class, the `.crimson-forge` window
class that the Hub's theme CSS targets, `data-crimson-forge`, the request button's
`data-forge-request`, and the `forge.css` / `forge.hbs` filenames.

### Versions

| Module | Was | Now |
| --- | --- | --- |
| `crimson-random-items` | 0.4.0 | **0.4.1** |
| `crimson-hub` | 1.4.2 | **1.4.3** |
| `crimson-fantasy-armory` | 0.1.8 | **0.1.9** |
| `crimson-galaxy-armory` | 0.1.3 | **0.1.4** |
| `crimson-drafts` | 0.1.1 | **0.1.2** |
| `crimson-feats` | 0.6.2 | **0.6.3** |

### Changed

- **crimson-random-items 0.4.1**
  - `module.json` title is now `Crimson Crafting — Random Items`.
  - Generator window title, meal-workshop window title, Configure Settings menu entry,
    Items-directory button label, GM-notes journal name, the GM-only refusal message and
    the *Echoing Injury* chat flavour all read "Crimson Crafting".
  - Ionrift request setting hint now says "Crimson Crafting settings".
  - README retitled.
- **crimson-hub 1.4.3**
  - The Hub launcher entry for `crimson-random-items` is labelled "Crimson Crafting".
- **crimson-fantasy-armory 0.1.9**
  - Its tool list entry for `crimson-random-items` is labelled "Crimson Crafting".
- **crimson-galaxy-armory 0.1.4**
  - Same tool-list label change as the fantasy armory.
- **crimson-drafts 0.1.2**
  - The recovery adapter for `crimson-random-items` is labelled "Crimson Crafting", and its
    "enable the updated module before recovery" error names the new title.
- **crimson-feats 0.6.3**
  - The integrations list names `crimson-random-items` as "Crimson Crafting".
- **simraki-cursed-items** (local extension note only, no version bump — third-party module)
  - `LOCAL-EXTENSION.md` references updated to the new name.

### Notes

- No behaviour, data or settings changed. This release is rename-only, so players see no
  mechanical difference.
- Requires a client reload (F5) to show the new names in the Hub and in already-rendered
  module windows.
- Release packages rebuilt: 21 module zips across the fantasy-table, galaxy-table,
  all-access and architect tiers. `tier.json` manifests carry the new title.

---

## 2026-12-01 — standalone meals, pause plaque, cross-module references, distribution

| Module | Was | Now |
| --- | --- | --- |
| `crimson-random-items` | 0.4.1 | **0.5.0** |
| `crimson-dragon-theme` | 1.0.2 | **1.0.3** |
| `crimson-fantasy-quests` | 1.0.0 | **1.0.1** |

### Added — meals no longer need Ionrift Respite

- `scripts/meal-data.mjs` holds eight house recipes, each with a DC, a provision
  cost and buff data. No external import.
- `scripts/meals.mjs` owns the whole loop: provisions are spent first, a Cook's
  Utensils check (Wisdom, proficiency added when the cook has the tool) is rolled
  against the recipe DC and posted to chat, and success creates the meal as a
  consumable in the cook's pack. Failure ruins the meal and the provisions are gone.
- The cooked meal carries a `utility` activity so it has a Use button; a
  `dnd5e.postUseActivity` hook applies the buff and consumes the item. Buffs are
  Active Effects on verified dnd5e keys — `system.bonuses.abilities.check`,
  `system.bonuses.abilities.save`, `system.attributes.ac.bonus` — plus
  `actor.applyTempHP` for temporary hit points, lasting 1 to 8 hours.
- `templates/meals.hbs` and a new meal section in `styles/forge.css` replace the
  old Respite planner, which only listed another module's recipes.
- `scripts/respite.mjs` is now purely optional: it keeps the Forge shortcut inside
  Ionrift windows, exposes `api.requestGeneration`, and delegates `api.openMeals`
  to the standalone workshop. The old hard `throw` requiring Respite is gone.
- `api.cookingRecipes()` returns the catalogue so another module can read it.

### Fixed — packaging

- The zipper was shipping local `*.bak` backups into patron downloads (five in the
  dragon theme, one in crafting). `tools/zip-module.py` now skips `.bak`, `.orig`,
  `.tmp`, `.zip` and OS junk files.

### Fixed

- **crimson-dragon-theme 1.0.3** — the "Game Paused" plaque stayed on screen after
  unpausing. The base `body #pause` rule set `display: flex` unconditionally, so the
  plaque was always rendered and the `.paused` state had nothing left to hide. The base
  rule is now `display: none`, with `body #pause.paused` still `display: flex`.
- **crimson-fantasy-quests 1.0.1** — removed the reference to a third-party module from
  the *Scales on the Saltmarsh* quest: the `heliana` tag and the "use Heliana's Hunt to
  carve it" GM note. The note now describes harvesting in neutral terms and the tag
  reads `marsh`.
- **crimson-hub** — README no longer lists that third-party module among the tools.
  Documentation only, so no version bump.

### Distribution

- **`crimson-currency` is no longer packaged.** It was the only module in
  `tiers.private.json`, which is why all-access and architect shipped 21 zips against 20
  listed modules. The overlay is now empty and the release is 20 zips per paid tier.
  The module stays installed locally; only distribution stopped.

### Notes

- The Hub still carries a launcher entry for the Heliana module. It only renders when
  that module is installed and active, which is the intended optional-integration
  pattern rather than a content reference.

---

## How to add an entry

1. Bump `version` in each changed module's `module.json` (and the `Crimson-Core` copy, if
   it is a public/free module).
2. Add a dated section above, with a version table and a bullet per module.
3. Rebuild with
   `node tools/build-tier-packages.mjs --source "<Foundry Data>/modules"`
   from `Crimson-Core`.
