// Everything the build thread needs from assets/, in one import.
//
//   import { ART, createAudio, LANE_W } from '../assets/manifest.js';
//   const a = ART.createAvatar('elf', { colorIndex: 1, hat: 'santa', scarf: 'candy' });
//
// All art is built from Three.js primitives at runtime and all sound is synthesized, so there are
// no image or audio files to load. Needs the `three` import map entry already in index.html.
// Coordinates: runner faces -Z, X sideways, Y up, one lane is LANE_W wide, feet at y=0.
import * as avatars from './art/avatars.js';
import * as props from './art/props.js';
import * as themes from './art/themes.js';
export { createAudio, SFX_NAMES } from './audio/index.js';
export { LANE_W } from './art/props.js';
export { AVATAR_BOX } from './art/avatars.js';

export const ART = {
  createAvatar: avatars.createAvatar,
  createProp: props.createProp,
  createSleigh: props.createSleigh,
  createTheme: themes.createTheme,
  createConfetti: props.createConfetti,
  createSnowPuff: props.createSnowPuff,
  createSparkle: props.createSparkle,
  createPresentBurst: props.createPresentBurst,
};

/** Characters for the avatar pick screen: id, display name, 4 colors as CSS hex. */
export const AVATAR_LIST = Object.entries(avatars.AVATARS).map(([id, a]) => ({
  id, name: a.name, defaultHat: a.defaultHat,
  colors: a.colors.map((c) => '#' + c.toString(16).padStart(6, '0')),
}));

/** Hats and scarves in unlock order suggestion: earlier entries unlock first. */
export const HAT_LIST = ['none', 'beanie', 'santa', 'antlers', 'elfcap', 'tophat', 'crown'].map((id) => ({ id, name: avatars.HATS[id].name }));
export const SCARF_LIST = ['none', 'red', 'green', 'blue', 'candy', 'gold', 'rainbow'].map((id) => ({ id, name: avatars.SCARVES[id].name }));

/** Prop catalogue so spawners can pick by kind. `kind` tells the game how to dodge it. */
export const PROP_INFO = {
  present: { kind: 'collect', note: 'opts { variant: 0-5 } or { golden: true } (worth 10)' },
  star: { kind: 'star', note: 'sleigh mode, worth 5' },
  powerMagnet: { kind: 'power', power: 'magnet' }, powerCocoa: { kind: 'power', power: 'shield' },
  powerJingle: { kind: 'power', power: 'double' }, powerSleigh: { kind: 'power', power: 'sleigh' },
  powerAngel: { kind: 'power', power: 'angel' }, powerSnowball: { kind: 'power', power: 'snowball' },
  reindeer: { kind: 'lane', easy: true }, snowdrift: { kind: 'jump', easy: true }, log: { kind: 'jump', easy: true },
  toytrain: { kind: 'jump' }, garland: { kind: 'duck', easy: true }, candyarch: { kind: 'duck' }, lowbranch: { kind: 'duck' },
  sledsnowman: { kind: 'slide', note: 'game slides it across lanes; object wobbles itself' },
  snowbank: { kind: 'fx', note: 'place under a crashed runner' },
};

export const THEME_LIST = themes.THEME_INFO;
