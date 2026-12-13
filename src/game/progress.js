// Personal bests in localStorage. Family level and unlocks come later.
const key = (k) => `jinglejog.best.${k}`;
export function getBest(k) { try { return Number(localStorage.getItem(key(k))) || 0; } catch { return 0; } }
// Returns true when the score is a new best.
export function submitScore(k, score) {
  const prev = getBest(k);
  if (score > prev) { try { localStorage.setItem(key(k), String(score)); } catch { /* private mode */ } return true; }
  return false;
}
