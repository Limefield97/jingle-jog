// Thin wrapper around MediaPipe PoseLandmarker. Detection runs once per video frame.
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG } from '../config.js';

export async function createTracker() {
  const fileset = await FilesetResolver.forVisionTasks(CONFIG.pose.wasmUrl);
  const make = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: CONFIG.pose.modelUrl, delegate },
    runningMode: 'VIDEO',
    numPoses: CONFIG.pose.numPoses,
  });
  let landmarker, delegate = 'GPU';
  try { landmarker = await make('GPU'); } catch { delegate = 'CPU'; landmarker = await make('CPU'); }

  return {
    delegate,
    // Returns an array of poses, each an array of 33 {x,y,z,visibility} (x,y normalized, unmirrored).
    detect(video, timeMs) {
      const r = landmarker.detectForVideo(video, timeMs);
      return r.landmarks || [];
    },
  };
}

// Calls cb(nowMs) once per new camera frame.
export function onVideoFrames(video, cb) {
  let stopped = false;
  if ('requestVideoFrameCallback' in video) {
    const tick = (now) => { if (stopped) return; cb(now); video.requestVideoFrameCallback(tick); };
    video.requestVideoFrameCallback(tick);
  } else {
    let last = -1;
    const tick = () => {
      if (stopped) return;
      if (video.currentTime !== last) { last = video.currentTime; cb(performance.now()); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  return () => { stopped = true; };
}
