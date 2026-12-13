// Every tuning number lives here.
export const CONFIG = {
  pose: {
    modelUrl: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    wasmUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm',
    numPoses: 2,
    minVisibility: 0.35,        // shoulders and hips must beat this to count as a person
    presentGraceSec: 0.5,      // a slot stays "present" this long after the last good pose
    stickyDistance: 0.2,       // single pose this close to a known slot keeps that slot
  },
  smoothing: { minCutoff: 3.5, beta: 40, dCutoff: 1.5 },   // One Euro filter
  calibration: { durationSec: 3, minSamples: 20 },
  gestures: {
    // All distances are in the player's own units: shoulder widths (x) or torso lengths (y).
    laneEnter: 0.45, laneExit: 0.2,       // shoulder widths from neutral hip x
    jumpRise: 0.06, jumpShoulderRise: 0.03, jumpVelocityRise: 0.04, jumpWindowSec: 0.3,
    jumpMaxLateral: 0.6, jumpCooldownSec: 0.4,
    duckHip: 0.10, duckShoulder: 0.12, duckMinSec: 0.4,
    handsUpHoldSec: 0.8,
    flapUp: 0.15, flapDown: 0.0, flapMaxSec: 0.8,   // wrists vs shoulders, in torso lengths
    minLandmarkVisibility: 0.4,
  },
  game: {
    laneWidth: 2.4,
    startSpeed: 8, maxSpeed: 15, rampDistance: 700,   // m/s, m/s, meters to reach ~max
    warmupSec: 5,                                      // invincible and obstacle-free
    spawnAhead: 75, cleanupBehind: 10, firstChunkDist: 14, chunkGap: 12,
    jumpSec: 0.7, jumpHeight: 1.5, laneSnapPerSec: 14,
    hitRule: 'end',                                    // 'end' | 'stumble' | 'hearts'
    stumbleSec: 1.5, stumbleSlow: 0.6, hearts: 3,
    assist: { speedMul: 0.8 },
    scoring: { present: 1, golden: 10, pointsPerMeter: 0.1 },
    assistHitScale: 0.7, assistPickupScale: 1.4,        // kid assist: smaller obstacle hitbox, bigger pickup reach
    obstacles: { reindeer: { depth: 1.4 }, log: { depth: 1.0 }, garland: { depth: 0.8 } },
  },
  power: {
    sec: 8, shieldSec: 14, magnetRange: 9,
    firstDist: 140, gapMin: 140, gapRand: 110,
    weights: { shield: 0.35, magnet: 0.25, double: 0.25, sleigh: 0.15 },
    sleighSec: 8, sleighGravity: 6, flapImpulse: 5, maxAlt: 4.2, minAlt: 0.4, landSpeed: 2.5,
    starEvery: 6, starPoints: 5,
  },
  coop: {
    goalPerPlayer: 60, sackBonus: 50,
    firstGiftSec: 12, giftEvery: 20, giftLeadSec: 4.5, giftValue: 10, giftWindow: 1.0,
    angelEvery: 20, reviveInvincibleSec: 2.5,
  },
  hover: { holdSec: 1.5 },
  camera: { width: 1920, height: 1080, aspectRatio: 16 / 9, frameRate: 30 },
};
