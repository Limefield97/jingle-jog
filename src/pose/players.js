// Assigns detected poses to two player slots (LEFT = P1, RIGHT = P2) and keeps identity stable.
// Pure logic: no DOM. Landmarks are unmirrored camera coords; we mirror x here so
// "left" matches what the player sees on screen.
import { CONFIG } from '../config.js';

export const SLOTS = ['left', 'right'];
const L_SH = 11, R_SH = 12, L_HIP = 23, R_HIP = 24;
const DEFAULT_X = { left: 0.25, right: 0.75 };

export function hipMid(lm) {
  return { x: 1 - (lm[L_HIP].x + lm[R_HIP].x) / 2, y: (lm[L_HIP].y + lm[R_HIP].y) / 2 };
}

export function isGoodPose(lm, minVis = CONFIG.pose.minVisibility) {
  if (!lm || lm.length < 25) return false;
  return [L_SH, R_SH, L_HIP, R_HIP].every((i) => (lm[i].visibility ?? 1) >= minVis);
}

export function createPlayers(cfg = CONFIG.pose) {
  const slots = {
    left: { id: 'P1', last: null, lastSeen: -Infinity, landmarks: null },
    right: { id: 'P2', last: null, lastSeen: -Infinity, landmarks: null },
  };
  const anchor = (_unused, name) => (slots[name].last ? slots[name].last.x : DEFAULT_X[name]);
  const present = (name, t) => t - slots[name].lastSeen <= cfg.presentGraceSec;

  function update(poses, tSec) {
    const good = poses.filter((lm) => isGoodPose(lm, cfg.minVisibility))
      .map((lm) => ({ lm, hip: hipMid(lm) }));
    const assigned = {};

    if (good.length >= 2) {
      const [a, b] = good.sort((p, q) => p.hip.x - q.hip.x).slice(0, 2);
      // Two options: (a left, b right) or swapped. Pick the lower total distance to slot anchors.
      const straight = Math.abs(a.hip.x - anchor(null, 'left')) + Math.abs(b.hip.x - anchor(null, 'right'));
      const swapped = Math.abs(b.hip.x - anchor(null, 'left')) + Math.abs(a.hip.x - anchor(null, 'right'));
      // Poses are sorted by x, so a is always left of b. Only swap when both sit in the same half and history says so.
      const sameHalf = (a.hip.x < 0.5) === (b.hip.x < 0.5);
      if (sameHalf && swapped < straight) { assigned.left = b; assigned.right = a; }
      else { assigned.left = a; assigned.right = b; }
    } else if (good.length === 1) {
      const p = good[0];
      let slot = p.hip.x < 0.5 ? 'left' : 'right';
      // Sticky: if exactly one slot is live and the pose is close to where it was, keep it.
      for (const name of SLOTS) {
        const s = slots[name];
        if (present(name, tSec) && s.last && Math.abs(s.last.x - p.hip.x) < cfg.stickyDistance) { slot = name; break; }
      }
      assigned[slot] = p;
    }

    for (const name of SLOTS) {
      const p = assigned[name];
      if (p) { slots[name].last = p.hip; slots[name].lastSeen = tSec; slots[name].landmarks = p.lm; }
    }
    return SLOTS.map((name) => ({
      slot: name,
      id: slots[name].id,
      present: present(name, tSec),
      live: !!assigned[name],       // true if seen this exact frame
      hip: slots[name].last,
      landmarks: slots[name].landmarks,
    }));
  }

  return { update };
}
