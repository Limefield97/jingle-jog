# Jingle Jog: build plan (working title)

An original holiday endless-runner for a family, played in Chrome on a laptop on a stand, controlled by whole-body motion through the webcam. Players: girl (8), boy (6), parents. Up to 2 players at once.

Written by Opus for a Sonnet coding thread. Build in the phases below, in order. Each phase ends playable and is committed and pushed before the next starts.

## 0. Ground rules

- **Original only.** No names, characters, art, sounds, layouts or UI copied from any existing runner game. All art is built in code (Three.js primitives, canvas textures). All sound is synthesized with the Web Audio API. No downloaded sprite packs.
- **Kid-first.** A 6-year-old must be able to play with zero reading. Every instruction is shown with an icon or a demo animation, plus a short spoken-style caption.
- **New repo.** Lives in its own private repo (`Limefield97/jingle-jog` unless Josh names it otherwise), not roast-room.
- **No build step.** Plain ES modules, served as static files. Dependencies come from a pinned CDN via an import map in `index.html`:
  - `three` (pin the current release, e.g. `three@0.17x`)
  - `@mediapipe/tasks-vision` (pin the current release)
- **Serving.** `npm start` runs a ~30-line Node static server (`server.mjs`, no deps) on `http://localhost:5173`. The camera needs localhost or HTTPS, so never open the file directly. Node 20+.
- **Target.** Chrome, laptop webcam, 60 fps render, pose at 30 fps. Must hold up on a mid-range laptop with integrated graphics: low-poly, fog, no shadows beyond one cheap blob shadow per object, pixel ratio capped at 1.5.

## 1. File layout

```
index.html            import map, canvas, overlay root
server.mjs            static server
src/
  main.js             boot, state machine (screens), main loop
  config.js           every tuning number in one place (speeds, thresholds, timings, scores)
  pose/
    camera.js         getUserMedia, device picker, mirrored video element
    tracker.js        PoseLandmarker wrapper, numPoses: 2, runningMode VIDEO
    players.js        assigns poses to player slots left/right, keeps identity stable
    gestures.js       per-player calibration + lane/jump/duck/hands-up/flap detection
    debug.js          overlay: skeletons, zones, thresholds, live values (toggle with D)
  game/
    world.js          Three.js scene, camera, lights, fog, track tiles, theme swap
    track.js          lane geometry, segment spawner, pattern library
    runner.js         per-player avatar state (lane, y, ducking, stumble, power-ups)
    entities.js       presents, obstacles, power-up pickups, sleigh tokens, stars
    collisions.js     lane + height AABB checks
    powers.js         magnet, shield, double, sleigh
    modes.js          co-op and versus rules and scoring
    progress.js       family level, unlocks, localStorage
  art/
    avatars.js        6 characters built from primitives, color + outfit slots
    props.js          presents, reindeer, gates, snowmen, logs, etc.
    themes.js         3 track themes
  ui/
    screens.js        title, player join, avatar pick, calibrate, countdown, HUD, results, unlocks
    hud.js
    hover-select.js   "hover your hand over a button for 1.5s" selection
  audio/
    sfx.js            synthesized jingles, pickup, bump, whoosh, level-up
    music.js          simple looping original tune, sequenced in code
```

## 2. Pose and controls (the make-or-break part)

### Tracking
- MediaPipe `PoseLandmarker`, lite model, `runningMode: "VIDEO"`, `numPoses: 2`, GPU delegate with CPU fallback. Call `detectForVideo` once per video frame (use `requestVideoFrameCallback`), decoupled from the render loop.
- Mirror the video so moving right moves your runner right.
- Smooth every landmark with a One Euro filter (simple implementation in `gestures.js`).

### Player slots
- Two slots: LEFT and RIGHT half of the camera frame. A pose belongs to the slot its hip midpoint is in. If both poses are in one half, keep last-known assignment by nearest hip position.
- A slot is "present" if a pose with good visibility on shoulders and hips has been seen in the last 0.5 s. If a player leaves frame mid-run, their runner auto-jogs in the middle lane and is invincible until they return (show "Come back!" bubble over their runner).

### Calibration (3 seconds, before every round)
- Each player stands in their half, arms down. Show their silhouette outline and a ring that fills.
- Record per player: neutral hip x, neutral hip y, shoulder width (scale), torso length (shoulder-mid to hip-mid). All later thresholds are multiples of these, so it works for a 6-year-old and a parent alike and at any distance.

### Gestures (all thresholds in `config.js`, units = player's own torso length or shoulder width)
- **Lanes (step):** hip-mid x relative to neutral x, divided by shoulder width. Left lane below -0.9, right lane above +0.9, middle between -0.5 and +0.5 (hysteresis gap). Lane is a *position*, not a flick: stand left, you stay left. This is the easiest control for young kids.
  - Each player has only their own half of the frame, so the step distance must fit inside it. Show three faint floor zones per player in the camera preview so kids can see where to stand.
- **Jump:** hip-mid y rises above neutral by > 0.18 torso lengths with upward velocity, within 250 ms. Triggers one jump (cooldown 400 ms). Airtime is fixed by the game (~0.7 s), not by real jump height, so small kids get the same jump as adults.
- **Duck:** hip-mid y drops below neutral by > 0.25 torso lengths, or shoulder-mid drops by > 0.3. Duck lasts while held, minimum 0.4 s.
- **Both hands up:** both wrists above the nose for 0.8 s. Used to start, confirm, and pause.
- **Flap (sleigh only):** both wrists move from above shoulders to below shoulders. Each flap gives lift.
- **Hover select (menus):** the hand that is higher drives a glowing mitten cursor. Holding it over a button for 1.5 s selects (ring fills). No mouse required anywhere, but mouse/keyboard also works for parents.
- **Keyboard fallback** (for testing without camera): P1 A/D/W/S, P2 arrows, Space = hands-up.

### Debug overlay (key D)
Small mirrored camera view with skeletons, both players' zone lines, neutral lines, current lane, and live values. Essential for tuning on the real stand.

## 3. Game design

### Screens
Title (snowy scene, big "Raise both hands to play") → Join (1 or 2 players by standing in a half, auto-detected; hands up to continue) → Avatar pick (hover select; each player picks their own) → Mode (co-op default, versus) → Theme (unlocked tracks) → Calibrate → 3-2-1 → Run (until crash) → Results → Unlock reveal if any → back to Avatar pick with one hands-up to "Again!".

Aim: from title to running in under 30 seconds. The "Again!" loop must be one gesture.

### View
One Three.js scene, camera behind and above. With 2 players, show two 3-lane tracks side by side (left player left track, right player right track), sharing one world and one horizon. With 1 player, one centered track. No split-screen cameras.

### Track and spawning
- Endless. Speed ramps with distance from easy to brisk, then caps (config: start, max, curve). Runs should last ~45 s to 3 min for kids; tune so a 6-year-old's first runs last at least 30 s. A "kid assist" toggle per player lowers their speed 20% and widens their timing windows; it is set on the avatar screen by holding a hand over a snowflake icon.
- Spawner places **patterns**, not random items: hand-authored chunks (e.g. "present row in middle lane", "reindeer left + right, gap middle", "low garland, duck", "log, jump", "present arc over a log"). 20+ patterns tagged easy/medium/hard. Difficulty mix shifts with time.
- Always leave at least one safe move per pattern. Telegraph every obstacle at least 1.2 s ahead at start speed.

### Things on the track
- **Presents** (collect): small wrapped boxes, 1 point. Golden present: 10.
- **Obstacles:**
  - Reindeer standing in a lane: change lanes.
  - Snowdrift / log / toy-train track: jump.
  - Hanging garland / candy-cane arch / low tree branch: duck.
  - Sledding snowman sliding across lanes (medium+): change lane or jump.
- **Power-ups** (one at a time per player, 8 s each, ring timer on HUD):
  - Magnet mitten: pulls presents from all 3 lanes.
  - Cocoa shield: next hit is free.
  - Double jingle: presents worth 2x.
  - Sleigh token: see below.

### Getting hit (Josh's pick: one hit ends the run)
Hitting an obstacle ends that player's run: a funny tumble into a snowbank, presents burst out, "Oof!" sound. Score = presents + distance bonus. Cocoa shield is the only protection, so it should spawn often enough to matter (tune ~1 per 25 s).
- Two players: a crashed player's runner sits in the snowbank and cheers; the other keeps going. The round ends when both have crashed.
- The first 5 s of a run are invincible and obstacle-free (warm-up).
- Show "New best!" for the avatar's personal best on results.
- Keep the hit rule isolated in `modes.js` with a config switch (`hitRule: "end" | "stumble" | "hearts"`) in case the family wants a softer mode for the 6-year-old later.

### Sleigh ride (bonus)
Grabbing a sleigh token: the runner hops into a sleigh pulled by a flying reindeer team and lifts off for 8 s. Track obstacles vanish below. Stars float in arcs at three heights. Flap arms to climb, stop flapping to glide down. Stars: 5 points. Ends with a gentle landing and 1 s invincibility. Should feel like the jackpot moment: music key change, sparkle trail.

### Modes
- **Co-op (default):** one team present count and a team goal shown as a big progress bar ("Fill Santa's sack: 150"). Goal scales with player count and kid-assist and rises as the family levels up. Filling it before both crash = "Sack full!" bonus + confetti; play continues for extra. Co-op rescue: if one player has crashed, the other can grab a glowing Snow Angel pickup (rare, co-op only) to bring their partner back in. Special co-op moment: a **Team Gift** present that only counts if both players are in the same lane-position (both left, both middle or both right) when it passes. Shows a dotted link between runners.
- **Versus:** separate counts, side-by-side bars, winner = highest score (not last standing, so a careful parent doesn't win just by surviving). Winner crown on results. Kid-assist applies here too so parents vs kids is fair. Results always praise both ("Most presents", "Best dodger", "Highest jump streak") so nobody leaves with nothing.

### Avatars
Six original characters, built from primitives with a simple run cycle, jump, duck and stumble animation: elf kid, snowman, penguin, gingerbread kid, polar bear, yeti. Each has 4 color options plus a hat slot and a scarf slot. Make them chunky and readable at small size. Each has a cheer pose for results.

### Progression (saved in localStorage)
- All presents from every round add to one **family level** (XP curve in config, first level-ups fast: ~1 round each early on).
- Unlocks by level: hats and scarves first, then the three themes (North Pole village, Candy Cane Forest, Northern Lights Night), then a 4th power-up variant (e.g. Snowball Blaster that clears one obstacle ahead), then sleigh color options.
- Unlock reveal screen: a present opens to show the item, with a big sound. One reveal at a time.
- Also store per-avatar personal bests.
- Settings: reset progress (hold both hands up for 3 s + parent keyboard confirm).

### Audio
Synthesized only: jingle-style pickup chime, bump thud, whoosh for lane change, jump boing, sleigh bells loop during sleigh, short original looping melody. Master volume + mute key M.

### HUD
Big and readable from 2-3 m: distance, team bar (co-op) or two bars (versus), each player's present count over their track, power-up ring. Tiny mirrored camera preview in a corner showing each player's zone so kids can see where they are standing.

## 4. Phases (commit and push after each; each must run)

1. **Skeleton + camera + tracking.** Repo, server, import map, camera permission flow with friendly error screens (no camera, denied, in use), PoseLandmarker with 2 poses, player slot assignment, debug overlay. Done when: two people in frame show two stable skeletons labelled P1/P2 at ~30 fps.
2. **Calibration + gestures.** One Euro filter, calibration screen, lane/jump/duck/hands-up/flap, keyboard fallback. Debug overlay shows detected gestures. Done when: lane, jump, duck and hands-up register reliably for an adult and (to be tested by Josh) a kid, with no false jumps when stepping lanes.
3. **One-player runner.** Three.js world, one track, placeholder box avatar, presents, the 3 obstacle types, collisions, crash-ends-run with 5 s warm-up, distance + score, results. Pattern spawner with ~10 patterns. Done when: a full round is playable by body motion.
4. **Two players + modes.** Side-by-side tracks, co-op team goal + Team Gift, versus scoring, results screens, kid-assist. Done when: two people can play a co-op (incl. one crashing first) and a versus round end to end.
5. **Art + avatars + audio.** Six avatars with animations and color/hat/scarf slots, avatar pick screen with hover select, props, North Pole theme, all sfx and music. Done when: no placeholder art remains.
6. **Powers + sleigh.** Magnet, shield, double, sleigh with flap controls and star field. Done when: all four work in both modes.
7. **Progression + polish.** Family level, unlocks, unlock reveals, the other two themes, the bonus power-up, settings, pattern library to 20+, difficulty tuning, performance pass (hold 60 fps on integrated graphics), title-to-run under 30 s.

## 5. Testing

- `npm test`: Node built-in test runner on pure logic only (gesture detector fed recorded landmark sequences, slot assignment, collisions, scoring, progression). Record a few real landmark sequences to `test/fixtures/*.json` via a "record" button in the debug overlay.
- Manual check after each phase: run it, take a Playwright screenshot of each screen using keyboard fallback, and fix console errors.
- Josh does the real-body test on the stand after phases 2, 4 and 7. Tuning numbers live in `config.js` so changes are one-line edits.

## 6. Risks

- **Two players in one laptop frame.** Each player gets only half the width, so lane steps are small. Mitigation: lane thresholds scale per player; show floor zones; if crowded, a "one big track, take turns" fallback mode is a config flag.
- **False jumps when kids bounce.** Mitigation: velocity + displacement gate, cooldown, recorded-fixture tests.
- **Kid vs adult scale.** Everything normalized by calibration.
- **Performance.** Pose on GPU delegate; render pixel ratio capped; low-poly.
