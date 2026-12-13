// Camera startup with friendly error classes. The video element is mirrored by CSS.
import { CONFIG } from '../config.js';

export class CameraError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

export function classifyError(err) {
  const n = err && err.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'denied';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'missing';
  if (n === 'NotReadableError' || n === 'AbortError') return 'busy';
  return 'unknown';
}

export async function startCamera(video, deviceId) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new CameraError('insecure', 'Camera needs http://localhost or https.');
  }
  const { width, height, frameRate, aspectRatio } = CONFIG.camera;
  const constraints = {
    audio: false,
    video: { width: { ideal: width }, height: { ideal: height }, aspectRatio: { ideal: aspectRatio }, frameRate: { ideal: frameRate }, ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }) },
  };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (e) {
    throw new CameraError(classifyError(e), e.message);
  }
  // Widest view: if the camera has an optical or digital zoom control, set it to the minimum.
  try {
    const track = stream.getVideoTracks()[0];
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.zoom && typeof caps.zoom.min === 'number') await track.applyConstraints({ advanced: [{ zoom: caps.zoom.min }] });
  } catch { /* camera has no zoom control */ }
  video.srcObject = stream;
  await video.play();
  return stream;
}

export function stopCamera(video) {
  const st = video.srcObject;
  if (st) st.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export async function listCameras() {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === 'videoinput');
}
