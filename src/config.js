// Every tuning number lives here.
export const CONFIG = {
  pose: {
    modelUrl: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    wasmUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm',
    numPoses: 2,
    minVisibility: 0.5,        // shoulders and hips must beat this to count as a person
    presentGraceSec: 0.5,      // a slot stays "present" this long after the last good pose
    stickyDistance: 0.2,       // single pose this close to a known slot keeps that slot
  },
  camera: { width: 1280, height: 720, frameRate: 30 },
};
