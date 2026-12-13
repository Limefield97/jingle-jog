# Jingle Jog

An original holiday endless-runner played with your whole body through a laptop webcam. Up to 2 players, side by side. See `docs/PLAN.md`.

## Run

```
npm start
```

Open http://localhost:5173 in Chrome and allow the camera. Needs Node 20+. Press `D` to toggle the debug overlay.

## Test

```
npm test
```

## Keyboard test mode

`http://localhost:5173/?kb=1` runs without a camera. P1: A/D/W/S. P2: arrows. Space = hands up.

## Status

- Phase 1: camera, 2-person pose tracking, player slots, debug overlay. Done.
- Phase 2: calibration (3 s), lane, jump, duck, hands-up, flap, keyboard fallback, zone lines in debug overlay. Done. In the app: raise both hands (or Space) to calibrate; C recalibrates; R records landmarks to a JSON fixture.
- Phase 3: one-player runner. Three.js world, 12 track patterns, presents, reindeer / logs / garlands, 5 s warm-up, one hit ends the run, results with personal best. Placeholder art; hooks in `docs/ART-HOOKS.md`.
- Phase 4: two players side by side, co-op (team sack goal, Team Gift, Snow Angel rescue) and versus (winner by score, awards), kid helper toggle, hover-to-select menus. Done.


Play online: https://limefield97.github.io/jingle-jog/
- Phase 5: real avatars, props, theme and synthesized sound from `assets/`, avatar and color pick, pastel UI.
- Phase 6: power-ups (cocoa shield, magnet, double jingle) and the sleigh ride (flap your arms to climb, catch stars). Phase 7 (extra tracks, unlocks) waits until the family has played it.

