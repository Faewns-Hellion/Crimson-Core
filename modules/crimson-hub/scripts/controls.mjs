// Shared navigation and sealed-index compatibility. Existing modules import
// this ESM once; artwork and icon generation stay with their own modules.
import './compendium-index.mjs';
import './spellbook-button.mjs';
export const HUB = 'crimson';
const DEFINITIONS = [
  {name:'galaxy',module:'neon-odyssey-generator',title:'Crimson Galaxy Forge',icon:'fa-solid fa-user-astronaut',method:'open',gm:true},
  {name:'fantasy',module:'crimson-fantasy-generator',title:'Crimson Fantasy Forge',icon:'fa-solid fa-scroll',method:'open',gm:true},
  {name:'board',module:'crimson-galaxy-quests',title:'Contract Network',icon:'fa-solid fa-satellite-dish',method:'openBoard'},
  {name:'fleet',module:'neon-odyssey-generator',title:'Crimson Fleet',icon:'fa-solid fa-satellite',method:'openFleet'},
  {name:'adaptations',module:'crimson-adaptations',title:'Crimson Adaptations',icon:'fa-solid fa-dna',method:'open'},
  {name:'galaxyAdaptations',module:'crimson-galaxy-adaptations',title:'Crimson Galaxy Adaptations',icon:'fa-solid fa-dna',method:'open'},
  {name:'obsidian',module:'crimson-obsidian',title:'Obsidian Vault',icon:'fa-solid fa-book-atlas',method:'open'},
  {name:'grimoire',module:'crimson-grimoire',title:'Crimson Grimoire',icon:'fa-solid fa-book-atlas',method:'open'},
  {name:'bag', module:'crimson-bag', title:'Crimson Bag', icon:'fa-solid fa-sack', method:'open'},
  {name:'galaxyBag', module:'crimson-galaxy-bag', title:'Crimson Galaxy Bag', icon:'fa-solid fa-sack', method:'open'},
  {name:'casino', module:'crimson-casino', title:'Crimson Casino', icon:'fa-solid fa-dice', method:'open'},
  {name:'forge', module:'crimson-random-items', title:'Crimson Crafting', icon:'fa-solid fa-dice-d20', method:'open', gm:true},
  {name:'fantasyTokens', module:'crimson-fantasy-tokens', title:'Crimson Fantasy Tokens', icon:'fa-solid fa-dragon', method:'open', gm:true},
  {name:'neonTokens', module:'crimson-neon-tokens', title:'Crimson Galaxy Tokens', icon:'fa-solid fa-user-astronaut', method:'open', gm:true},
  {name:'hunt', module:'crimson-heliana-hunt', title:"Heliana's Hunt", icon:'fa-solid fa-paw', method:'open'},
  {name:'quests', module:'crimson-fantasy-quests', title:'Crimson Quest Board', icon:'fa-solid fa-scroll', method:'open'},
  {name:'garrison', module:'crimson-garrison', title:'Crimson Garrison', icon:'fa-solid fa-shield-halved', method:'open', gm:true},
  {name:'rivals', module:'crimson-rivals', title:'Crimson Rivals', icon:'fa-solid fa-skull', method:'open'},
  {name:'mechanic',module:'crimson-mechanic',title:'Crimson Mechanic',icon:'fa-solid fa-rocket',method:'open',trusted:true},
  {name:'shipwright',module:'crimson-shipwright',title:'Crimson Shipwright',icon:'fa-solid fa-sailboat',method:'open'},
  {name:'feats', module:'crimson-feats', title:'Crimson Feats', icon:'fa-solid fa-fire', method:'open', gm:true},
  {name:'library', module:'crimson-feats', title:'Crimson Content Library', icon:'fa-solid fa-book-open', method:'library', gm:true},
  {name:'icons', module:'crimson-icons', title:'Crimson Icons', icon:'fa-solid fa-images', method:'open'},
  {name:'drafts', module:'crimson-drafts', title:'Crimson Draft Recovery', icon:'fa-solid fa-clock-rotate-left', method:'open'}
];
export function buildTools(game, invoke) {
  const entries = DEFINITIONS.filter(d => {
    if (d.world && game.world?.id !== d.world) return false;
    if (d.global ? typeof game[d.global]?.open !== 'function' : !game.modules.get(d.module)?.active) return false;
    if (d.gm && !game.user.isGM) return false;
    if (d.trusted && !(game.user.isGM || game.user.isTrusted)) return false;
    if (d.name !== 'drafts' || game.user.isGM) return true;
    const role = game.settings.get('crimson-drafts','minimumRole');
    return role === 'all' || (role === 'trusted' && Number(game.user.role) >= 2);
  });
  if (game.modules.get('crimson-dragon-theme')?.active && game.user.isGM) entries.push({
    name:'theme',title:'Crimson Interface Settings',icon:'fa-solid fa-palette',settings:true
  });
  return Object.fromEntries(entries.map((d,order) => [d.name, {
    name:d.name,title:d.title,icon:d.icon,order,visible:true,button:true,onChange:()=>invoke(d)
  }]));
}
export function mergeControls(controls, game, invoke) {
  for (const id of ['crimson-icons','crimson-drafts','crimson-bag','crimson-feats','crimson-random-items']) delete controls[id];
  const tools = buildTools(game,invoke);
  if (!Object.keys(tools).length) return;
  controls[HUB] = {name:HUB,title:'Crimson Core',icon:'fa-solid fa-dragon',order:95,visible:true,activeTool:'home',tools:{
    home:{name:'home',title:'Crimson Core',icon:'fa-solid fa-dragon',order:-1,visible:true,onChange:()=>{}},...tools
  }};
}
async function invoke(definition) {
  try {
    if (definition.settings) return game.settings.sheet.render(true);
    const api = definition.global ? game[definition.global] : game.modules.get(definition.module)?.api;
    if (typeof api?.[definition.method] !== 'function') throw new Error(`${definition.title} is still loading or unavailable.`);
    await api[definition.method]();
  } catch (error) {console.error('Crimson Tools',error);ui.notifications.error(error.message);}
}
function install() {
  if (game.crimsonCore || game.crimsonHub) return;
  const core = {refresh:()=>ui.controls?.render({force:true,reset:true})};
  game.crimsonCore = game.crimsonHub = core;
  const stylesheet='modules/crimson-hub/styles/core.css';
  if(!document.querySelector('link[data-crimson-core]')){
    const link=document.createElement('link');link.rel='stylesheet';link.dataset.crimsonCore='true';
    link.href=foundry.utils.getRoute(stylesheet);document.head.append(link);
  }
  const module=game.modules.get('crimson-hub');if(module)module.api=game.crimsonCore;
  // Run last, after Icons and Drafts register their original navigation hooks.
  setTimeout(()=>{
    Hooks.on('getSceneControlButtons',controls=>mergeControls(controls,game,invoke));
    for (const button of document.querySelectorAll('[data-crimson-forge], [data-crimson-feats]')) button.remove();
    game.crimsonHub.refresh();
  },0);
}
if (typeof Hooks !== 'undefined') {
  if (game.ready) install(); else Hooks.once('ready',install);
}
