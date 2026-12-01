// Crimson Galaxy — the Neon Odyssey interface skin as a module.
// The world achieved this by adding `theme-scifi` and `neon-odyssey` to <body> and
// loading neon-odyssey.css; this module does exactly that from its own folder, so any
// world can carry the look without the custom world files.
const ID = 'crimson-galaxy-theme';

Hooks.once('init', () => {
  game.settings.register(ID, 'enabled', {
    name: 'Galaxy interface theme',
    hint: 'Applies the Crimson Galaxies skin to the whole Foundry interface: Atkinson Hyperlegible text, deep-space panels and cyan accents. Turn this off if another theme should own the interface. Reload after changing.',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true
  });
});

Hooks.once('ready', () => {
  if (!game.settings.get(ID, 'enabled')) return;
  document.body.classList.remove('theme-fantasy');
  document.body.classList.add('theme-scifi', 'neon-odyssey');
});
