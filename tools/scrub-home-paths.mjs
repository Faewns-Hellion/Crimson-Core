import { basename, join } from 'node:path';
import { homedir } from 'node:os';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

/**
 * Rewrite the author's home folder out of a module before it is published.
 *
 * Crimson Obsidian and Crimson Grimoire point at an Obsidian vault that lives
 * under the author's own account, and their READMEs document the same path. The
 * installed copies in Foundry keep the real path so local tooling still works;
 * anything that leaves this machine is scrubbed on the way out.
 *
 * `C:/Users/PC-01/...` becomes `C:/Users/<you>/...`, keeping the folder shape so
 * readers can see where the vault is meant to live.
 */
const HOME_USER = basename(homedir());
const HOME_FORMS = [
  `Users\\${HOME_USER}`,
  `Users/${HOME_USER}`,
  homedir(),
  homedir().replaceAll('\\', '/'),
].filter((form) => form && form.length > 2);

const HOME_SUBSTITUTIONS = HOME_FORMS.map((form) => [
  form,
  `${form.slice(0, form.lastIndexOf(HOME_USER))}<you>`,
]);

const TEXT_EXTENSIONS = ['.json', '.md', '.mjs', '.js', '.css', '.hbs', '.bat', '.txt', '.html'];

/** Scrub every text file under `dir`. Returns the paths that changed, relative to `dir`. */
export function scrubHomePaths(dir) {
  const changed = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const lower = entry.name.toLowerCase();
      if (!TEXT_EXTENSIONS.some((extension) => lower.endsWith(extension))) continue;

      const text = readFileSync(full, 'utf8');
      let next = text;
      for (const [form, replacement] of HOME_SUBSTITUTIONS) {
        next = next.split(form).join(replacement);
      }
      if (next === text) continue;

      writeFileSync(full, next);
      changed.push(full.slice(dir.length + 1));
    }
  };
  walk(dir);
  return changed;
}
