# Jingle Jog art and audio (phase 5 assets)

All original, nothing downloaded: art is Three.js primitives merged at runtime, sound is Web Audio synthesis.
No gameplay code touched. Preview everything at `http://localhost:5173/assets/preview.html` after `npm start`
(`?view=avatars|colors|hats|props|track|track2|sleigh`).

One import for the game: `assets/manifest.js`.

```js
import { ART, AVATAR_LIST, HAT_LIST, SCARF_LIST, PROP_INFO, LANE_W, AVATAR_BOX, createAudio } from '../assets/manifest.js';
```

## Conventions
Feet at y=0, runner faces -Z, X sideways, Y up, one lane = `LANE_W` (2.4). Obstacles face +Z.
The game moves `object.position`; the art only animates its own body.

## Avatars
```js
const a = ART.createAvatar('elf', { colorIndex: 0, hat: 'santa', scarf: 'candy' });
scene.add(a.object);
a.setAnim('run');          // idle | run | jump | duck | crash | cheer
a.update(dt, speed / startSpeed);
a.setStyle({ colorIndex: 2, hat: 'crown' });   // rebuilds meshes, keeps the animation
a.setShield(true);         // cocoa shield bubble
a.getBox();                // { halfWidth, height } (height drops while ducking)
```
Ids: `elf snowman penguin gingerbread polarbear yeti` (see `AVATAR_LIST` for names, 4 CSS colors, default hat).
Hats: `none beanie santa antlers elfcap tophat crown`. Scarves: `none red green blue candy gold rainbow`.
`crash` is one-shot: flip, land sitting, dizzy stars. Put `createProp('snowbank')` under it.
`cheer` is the results pose. Rotate `a.object.rotation.y = Math.PI` to face the camera on pick/results screens.

## Props
```js
const p = ART.createProp('present', { variant: 0..5 });   // or { golden: true }
p.object.position.set(laneX, 0, z); p.update?.(dt);
p.kind; p.box;   // dodge type and { halfW, halfD, minY, maxY } relative to the prop origin
```
Names and kinds are in `PROP_INFO`. Duck obstacles have `minY` ~0.9, above ducking height (0.75) and below
standing height (1.5), so the existing height check works. Jump obstacles are at most 0.8 high.
`createSleigh()` returns `{ object, seat, update }` (seat is where the runner sits, 4 reindeer ahead).
Effects: `createConfetti / createSnowPuff / createSparkle / createPresentBurst` return `{ object, update(dt), done }`; remove when `done`.

## Theme
```js
const theme = ART.createTheme('northpole');
theme.apply(scene);                                   // sky, fog, lights
const tile = theme.createTile(i, { trackCenters: [0] });   // [-4.4, 4.4] for two players
tile.position.z = -i * theme.tileLength;              // 40 per tile; recycle behind the camera
theme.update(dt, speed, camera);
```
Candy Cane Forest and Northern Lights are not built (phase 7, ids in `THEME_LIST`).
Cost with 4 tiles: ~120k triangles, ~40 draw calls on one track. Tile geometry is merged, so use ~4 tiles ahead.

## Audio
```js
const audio = createAudio();      // create on first click / key / hands-up, then audio.resume()
audio.sfx.play('pickup', { combo });   // see SFX_NAMES; 'tick' takes { n: 3|2|1 }
audio.sfx.startBells(); audio.sfx.stopBells();   // sleigh loop
audio.music.start('menu');        // 'menu' | 'run' | 'sleigh' (key change up 3 semitones)
audio.music.setMode('run'); audio.music.setSpeed(speed / startSpeed);
audio.toggleMute();               // bind to M
```
Sound mapping: pickup/golden, jump, land, duck, lane, crash (+ optional oof), powerup, magnet, shield, shieldPop,
double, sleighStart, sleighLand, flap, star, tick/go (countdown), select/hover/back (menus), levelup, reveal,
cheer, newbest, teamGift, sackFull, comeBack, angel.
