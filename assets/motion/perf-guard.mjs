export const QUALITY_LEVELS = Object.freeze(['full', 'lite', 'static']);

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// A window closes after `windowSize` frames or, on a slow device, after `windowMs` of frame time,
// so the slower the device, the sooner it is relieved.
export function createPerfGuard({ windowSize = 90, downshiftMs = 40, windowMs = 2000, minSamples = 8 } = {}) {
  let index = 0;
  let samples = [];
  let elapsed = 0;
  return {
    get level() { return QUALITY_LEVELS[index]; },
    sample(frameMs) {
      if (!Number.isFinite(frameMs) || frameMs < 0 || index === QUALITY_LEVELS.length - 1) return QUALITY_LEVELS[index];
      samples.push(frameMs);
      elapsed += frameMs;
      if (samples.length >= windowSize || (elapsed >= windowMs && samples.length >= minSamples)) {
        if (median(samples) > downshiftMs) index += 1;
        samples = [];
        elapsed = 0;
      }
      return QUALITY_LEVELS[index];
    }
  };
}
