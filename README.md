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

## Status

- Phase 1: camera, 2-person pose tracking, player slots, debug overlay. Done.
- Phase 2: calibration (3 s), lane, jump, duck, hands-up, flap, keyboard fallback, zone lines in debug overlay. Done. In the app: raise both hands (or Space) to calibrate; C recalibrates; R records landmarks to a JSON fixture.
