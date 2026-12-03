// The text scrolls 60vh while the card moves from 75vh to the viewport centre.
const START = 0.75;
const FINISH = 0.5;
const SCROLL_DISTANCE = 0.6;
const COUNTER_TRAVEL = SCROLL_DISTANCE - (START - FINISH);

export function computeSceneProgress(top, height, viewport) {
  if (!(height > 0 && viewport > 0)) return 1;
  return Math.min(1, Math.max(0, (START * viewport - top - height / 2) / (SCROLL_DISTANCE * viewport)));
}

const NOOP = Object.freeze({ disconnect() {} });

// Measure only on layout changes. Keep the original typography whenever the entire copy fits.
function fitChapterCopies(scenes, viewport, paired, travel) {
  const topInset = Math.min(112, viewport * 0.13);
  const bottomInset = Math.max(24, Math.min(56, viewport * 0.05));
  const available = viewport - topInset - bottomInset;
  const copies = scenes.map(scene => scene.copy);
  for (const copy of copies) {
    delete copy.dataset.copyFit;
    // Keep the existing lead while measuring so the page cannot collapse beneath a reader at the end.
    if (!paired) copy.style.removeProperty('--scene-copy-lead');
  }
  if (!paired) return;
  for (const density of ['spacing', 'comfortable', 'compact']) {
    const overflowing = copies.filter(copy => copy.offsetHeight > available);
    for (const copy of overflowing) copy.dataset.copyFit = density;
  }
  const heights = copies.map(copy => copy.offsetHeight);
  for (const [index, copy] of copies.entries()) {
    const room = viewport - heights[index];
    // Balance the copy between the two insets, keeping the detail link in view when space is tight.
    const top = Math.max(bottomInset, Math.min(room - bottomInset, (room + topInset - bottomInset) / 2));
    copy.style.setProperty('--scene-copy-lead', (travel + 2 * top - room) + 'px');
  }
}

export function initScenes({ documentBody, windowObject, reduced }) {
  const drawings = [...(documentBody?.querySelectorAll?.('[data-chapter-scene]') ?? [])];
  if (!drawings.length || !windowObject?.requestAnimationFrame) return NOOP;
  const scenes = drawings.map(drawing => ({
    drawing,
    track: drawing.parentElement,
    copy: drawing.closest('.project-chapter').querySelector('.project-chapter-copy'),
    height: 0
  }));
  let viewport = 0;
  let frame = 0;
  let needsLayout = true;

  function render() {
    frame = 0;
    if (needsLayout) {
      needsLayout = false;
      viewport = windowObject.innerHeight;
      if (viewport <= 0) return;
      const travel = COUNTER_TRAVEL * viewport;
      fitChapterCopies(scenes, viewport, windowObject.matchMedia('(width > 64rem)').matches, travel);
      const sizes = scenes.map(({ drawing }) => drawing.offsetHeight);
      for (const [index, scene] of scenes.entries()) {
        const height = sizes[index];
        const clearance = Math.max(viewport * 0.08, Math.min(64, viewport * 0.15));
        const scale = height > 0 ? Math.min(1, (viewport - 2 * clearance) / height) : 1;
        scene.height = height * scale;
        scene.drawing.style.scale = String(scale);
        scene.track.style.blockSize = (scene.height + travel) + 'px';
      }
    }
    // Measure the stationary layout boxes, independently of the cards' visual displacement.
    const positions = scenes.map(({ track }) => track.getBoundingClientRect().top);
    for (const [index, { drawing, height }] of scenes.entries()) {
      const progress = computeSceneProgress(positions[index], height, viewport);
      const offset = (reduced ? 1 : progress) * COUNTER_TRAVEL * viewport;
      drawing.style.translate = '0 ' + offset.toFixed(2) + 'px';
      if (!reduced) drawing.style.setProperty('--scene', progress.toFixed(4));
    }
  }

  function schedule() {
    if (!frame) frame = windowObject.requestAnimationFrame(render);
  }
  function resize() {
    needsLayout = true;
    schedule();
  }
  render();
  const observer = windowObject.ResizeObserver && new windowObject.ResizeObserver(resize);
  observer?.observe(documentBody);
  for (const { drawing, copy } of scenes) {
    observer?.observe(drawing);
    observer?.observe(copy);
  }
  if (!reduced) windowObject.addEventListener('scroll', schedule, { passive: true });
  windowObject.addEventListener('resize', resize);
  return {
    disconnect() {
      observer?.disconnect();
      windowObject.removeEventListener('scroll', schedule);
      windowObject.removeEventListener('resize', resize);
      if (frame) windowObject.cancelAnimationFrame(frame);
      for (const { track, drawing, copy } of scenes) {
        delete copy.dataset.copyFit;
        copy.style.removeProperty('--scene-copy-lead');
        track.style.removeProperty('block-size');
        drawing.style.removeProperty('scale');
        drawing.style.removeProperty('translate');
        drawing.style.removeProperty('--scene');
      }
    }
  };
}
