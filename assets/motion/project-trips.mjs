// Register before the page styles load so a cold navigation can animate too.
(() => {
'use strict';
// Die Seite erfährt hier, wann ein ankommender Seitenwechsel beendet ist.
let settleArrival;
window.__tripArrival = new Promise(resolve => { settleArrival = resolve; });
if (!('onpagereveal' in window)) settleArrival({ hold: 0 });
if ('adoptedStyleSheets' in document && 'CSSViewTransitionRule' in window) {
  const navigationStyle = new CSSStyleSheet();
  navigationStyle.replaceSync('@view-transition { navigation: auto; }');
  document.adoptedStyleSheets.push(navigationStyle);
}

const tripPath = value => new URL(value || location.href,location.href).pathname.replace(/\/(projekte\/[^/.]+)\/?$/, '/$1.html');
const cases = [
  { path: '/projekte/ausschreibungsautomation.html', hash: '#projekt-ausschreibungen', attribute: 'data-tender-trip' },
  { path: '/projekte/bewerbungs-workflow.html', hash: '#projekt-jobklar', attribute: 'data-radar-trip' },
  { path: '/projekte/automatisierung-wirtschaftlichkeit.html', hash: '#projekt-wirtschaftlichkeit', attribute: 'data-price-trip' },
  { path: '/projekte/wissensarbeit-ki.html', hash: '#projekt-wissensbetrieb', attribute: 'data-memory-trip' },
  { path: '/projekte/sprachlernwerkzeug.html', hash: '#projekt-sprachtrainer', attribute: 'data-coach-trip' }
];

// Pass the measured position through the outgoing snapshot itself. On return,
// read the live drawing after the browser restores the chapter's scroll position.
function aimAtRadar(transition, phase, entering) {
  const root = document.documentElement;
  function aim(x, y) {
    if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) return;
    root.style.setProperty('--radar-x', x + 'px');
    root.style.setProperty('--radar-y', y + 'px');
  }
  function measureHit() {
    const hit = document.querySelector('.apply-hit')?.getBoundingClientRect();
    if (hit) aim(hit.left + hit.width / 2, hit.top + hit.height / 2);
  }
  if (phase === 'pageswap') {
    if (entering) measureHit();
    return;
  }
  transition.ready.then(() => {
    if (entering) {
      const marker = getComputedStyle(root, '::view-transition-group(job-radar)');
      if (marker.transform === 'none') return;
      const position = new DOMMatrixReadOnly(marker.transform);
      aim(position.e, position.f);
    } else {
      // While the detail page is still covering the radar, account for font
      // loading, native history restoration and the chapter's scroll animation.
      const start = performance.now();
      const chapter = document.querySelector('#projekt-jobklar');
      let checked = false;
      function followTarget() {
        if (!root.hasAttribute('data-radar-trip')) return;
        const elapsed = performance.now() - start;
        if (!checked && elapsed >= 160) {
          checked = true;
          const link = chapter?.querySelector('.project-deep-link')?.getBoundingClientRect();
          if (link && (link.top < 0 || link.bottom > innerHeight)) centerDrawing(chapter);
        }
        measureHit();
        if (elapsed < 290) requestAnimationFrame(followTarget);
      }
      followTarget();
    }
  }, () => {});
}

// SVG groups have no CSS layout box for a cross-document view transition.
// Anchor each snapshot to the SVG grid so it follows scroll restoration and scaling.
function capturePrices() {
  const scene = document.querySelector('.price-grid-frame');
  if (!scene) return;
  const grid = scene.getBoundingClientRect();
  if (!grid.width || !grid.height) return;
  const snapshots = [...scene.querySelectorAll('.price-carry')].map((cell, i) => {
    const rect = cell.querySelector('rect').getBoundingClientRect();
    const target = document.createElement('span');
    target.className = 'price-token';
    target.textContent = cell.textContent.trim();
    target.setAttribute('aria-hidden', 'true');
    Object.assign(target.style, {
      left: 100 * (rect.left - grid.left) / grid.width + '%',
      top: 100 * (rect.top - grid.top) / grid.height + '%',
      width: 100 * rect.width / grid.width + '%',
      height: 100 * rect.height / grid.height + '%',
      fontSize: Math.min(16, scene.clientWidth / 40) + 'px',
      viewTransitionName: 'price-' + i,
      viewTransitionClass: 'price ' + (i ? 'last' : 'first')
    });
    scene.append(target);
    cell.style.visibility = 'hidden';
    return [cell, target];
  });
  return () => {
    for (const [cell, target] of snapshots) {
      cell.style.removeProperty('visibility');
      target.remove();
    }
  };
}

// The browser needs HTML boxes for the three independently moving parts of
// the drawing. Keep their positions relative to the scene during scroll restoration.
function captureMemory() {
  const scene = document.querySelector('.lanes-scene');
  if (!scene) return;
  const grid = scene.getBoundingClientRect();
  if (!grid.width || !grid.height) return;
  const parts = [
    ['.lanes-page', 'memory-window'],
    ['.lanes-write-a', 'memory-a'],
    ['.lanes-write-b', 'memory-b']
  ];
  const progress = Number(getComputedStyle(scene).getPropertyValue('--workshop-progress'));
  const labels = ['Workshop', progress >= .30 ? '10 Uhr' : '9 Uhr', progress >= .955 ? 'Raum 3' : 'Raum offen'];
  const boxes = parts.map(([selector]) => scene.querySelector(selector).getBoundingClientRect());
  const layers = parts.map(([, name], i) => {
    const box = boxes[i];
    const layer = document.createElement('span');
    layer.className = 'memory-snapshot ' + name;
    layer.textContent = labels[i];
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, {
      left: (box.left - grid.left) / grid.width * 100 + '%',
      top: (box.top - grid.top) / grid.height * 100 + '%',
      width: box.width / grid.width * 100 + '%',
      height: box.height / grid.height * 100 + '%'
    });
    scene.append(layer);
    return layer;
  });
  return () => layers.forEach(layer => layer.remove());
}

// Lift a copy of the SVG card into its own box for the cross-document flip.
// The SVG keeps its original gradients and type. Relative positioning lets the
// card follow the drawing while the browser restores the scroll position.
function captureCoachCard() {
  const scene = document.querySelector('.voice-scene');
  if (!scene) return;
  const card = scene.querySelector('.voice-card');
  const grid = scene.getBoundingClientRect();
  if (!card || !grid.width || !grid.height) return;
  const frame = card.querySelector('rect');
  const box = frame.getBoundingClientRect();
  const art = frame.getBBox();
  const layer = document.createElement('span');
  layer.className = 'coach-snapshot';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    left: (box.left - grid.left) / grid.width * 100 + '%',
    top: (box.top - grid.top) / grid.height * 100 + '%',
    width: box.width / grid.width * 100 + '%',
    height: box.height / grid.height * 100 + '%'
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', [art.x, art.y, art.width, art.height].join(' '));
  svg.setAttribute('class', 'scene-art');
  for (const child of card.children) svg.append(child.cloneNode(true));
  layer.append(svg);
  scene.append(layer);
  card.style.visibility = 'hidden';
  return () => {
    card.style.removeProperty('visibility');
    layer.remove();
  };
}

// Bausteine, die auf die Detailseite fliegen, sollen im Bild landen: die Zielgrafik vor dem Wechsel ganz in den sichtbaren Bereich holen.
function bringIntoView(selector) {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  if (!box || !box.height) return;
  const room = 24;
  const overflow = box.bottom - (innerHeight - room);
  if (overflow <= 0) return;
  const shift = Math.min(overflow, Math.max(box.top - room, 0));
  if (shift > 0) scrollBy({ top: shift, behavior: 'instant' });
}

function centerDrawing(chapter) {
  chapter?.querySelector('.project-illustration')?.scrollIntoView({ block: 'center', behavior: 'instant' });
}

function prepareTrip(event, activation) {
  const transition = event.viewTransition;
  if (!transition || !activation?.from?.url || !activation?.entry?.url) return;
  const from = tripPath(activation.from.url);
  const to = tripPath(activation.entry.url);
  const isHome = path => path.endsWith('/index.html') || path.endsWith('/');
  const entering = isHome(from);
  if (!entering && !isHome(to)) return;
  const project = cases.find(item => (entering ? to : from).endsWith(item.path));
  if (!project) return;
  if (!entering
      && activation.navigationType !== 'traverse' && new URL(activation.entry.url).hash !== project.hash) return;
  const root = document.documentElement;
  let releaseSnapshots;
  if (!entering && event.type === 'pagereveal') centerDrawing(document.querySelector(project.hash));
  const reset = () => {
    releaseSnapshots?.();
    root.removeAttribute('data-project-trip');
    root.removeAttribute(project.attribute);
    root.style.removeProperty('--radar-x');
    root.style.removeProperty('--radar-y');
  };
  transition.ready.catch(reset);
  if (root.dataset.motion === 'reduced'
      || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    transition.skipTransition();
    return;
  }
  root.setAttribute('data-project-trip', '');
  root.setAttribute(project.attribute, entering ? 'in' : 'out');
  if (project.attribute === 'data-price-trip') {
    if (entering && event.type === 'pagereveal') bringIntoView('.price-grid-frame');
    releaseSnapshots = capturePrices();
  }
  if (project.attribute === 'data-memory-trip') {
    if (entering && event.type === 'pagereveal') bringIntoView('.lanes-scene');
    releaseSnapshots = captureMemory();
  }
  if (project.attribute === 'data-coach-trip') {
    if (entering && event.type === 'pagereveal') bringIntoView('.voice-scene');
    releaseSnapshots = captureCoachCard();
  }
  if (project.attribute === 'data-radar-trip') {
    aimAtRadar(transition, event.type, entering);
  }
  transition.finished.then(reset, reset);
  return entering ? 'in' : 'out';
}
addEventListener('pageswap', event => prepareTrip(event, event.activation));
addEventListener('pagereveal', event => {
  const direction = prepareTrip(event, window.navigation?.activation);
  const transition = event.viewTransition;
  if (!transition) { settleArrival({ hold: 0 }); return; }
  // Die angekommene Grafik bleibt kurz im fertigen Zustand, bevor ihr Beispiel startet.
  const done = () => settleArrival({ hold: direction === 'in' ? 800 : 0 });
  transition.finished.then(done, done);
});
})();
