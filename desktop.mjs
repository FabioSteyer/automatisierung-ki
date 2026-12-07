const desktop = matchMedia('(min-width: 1025px)');

// Each step describes the visible drawing at a stable scroll position.
const keys = {
  tender: [
    [0, 'Preisdatei → Leistungsverzeichnis', 'Positionen warten auf Preise.'],
    [.22, 'Preise werden zugeordnet', '01 · 4,00 €   /   02 · 6,00 €'],
    [.60, 'Zwei Sonderfälle offen', 'Positionen 03 und 06 brauchen Prüfung.'],
    [.885, '03 und 06 geprüft', '04 · 5,00 €   /   05 · 3,00 €'],
    [.97, '03 und 06 geprüft · Freigegeben', 'Preise: 4,00 · 6,00 · 5,00 · 3,00 €']
  ],
  application: [
    [0, 'Stellenradar', 'Offene Stellen erscheinen im Suchfeld.'],
    [.36, 'Passende Stelle gefunden', 'Der markierte Treffer wird geprüft.'],
    [.62, 'Anschreiben und Lebenslauf', 'Die Unterlagen passen zur ausgewählten Stelle.'],
    [.90, 'Senden oder verwerfen', 'Die Entscheidung trifft die Person.']
  ],
  decision: [
    [0, 'Alte Dokumente → Skript', 'Rechnungen und Angebote in verschiedenen Formaten.'],
    [.16, 'Textdatei direkt lesen', 'Vorhandenen Text auslesen.'],
    [.39, 'Scan per Texterkennung lesen', 'Beide Wege führen zum Preisvergleich.'],
    [.88, 'Preisvergleich', '100 · 200 · 50   /   100 · 250 · 50']
  ],
  knowledge: [
    [0, 'KI A und KI B', 'Beide arbeiten am gemeinsamen Wissen.'],
    [.35, 'Stopp für KI B', 'Die zweite Änderung wartet.'],
    [.55, 'KI B liest den neuen Stand', 'Erst danach schreibt sie weiter.'],
    [.91, 'Nichts überschrieben', 'Beide Änderungen sind erhalten.']
  ],
  language: [
    [0, 'Sprache → Transkript', 'Ein gesprochener Satz wird zu Text.'],
    [.39, 'Yesterday I goed home.', 'Die Verbform braucht eine Korrektur.'],
    [.63, 'Yesterday I went home.', '„goed“ wird zu „went“.'],
    [.91, 'Neue Lernkarte: go → went', 'Die Korrektur bleibt als Übung erhalten.']
  ]
};

function addSceneKey(drawing) {
  const steps = keys[drawing.dataset.chapterScene];
  if (!steps) return;
  const key = document.createElement('div');
  key.className = 'scene-key';
  const title = document.createElement('strong');
  const description = document.createElement('span');
  key.append(title, description);
  drawing.querySelector('.process-caption').after(key);
  const radar = drawing.dataset.chapterScene === 'application';
  if (radar) {
    // Pause offscreen without losing the angle when scrolling back down to the radar.
    new IntersectionObserver(entries => {
      drawing.toggleAttribute('data-radar-visible', entries.at(-1).isIntersecting);
    }).observe(drawing);
  }
  let current;
  function update() {
    if (!desktop.matches) return;
    const scale = Number.parseFloat(drawing.style.scale) || 1;
    const zoom = (1 / scale).toFixed(3);
    if (key.style.getPropertyValue('--key-zoom') !== zoom) key.style.setProperty('--key-zoom', zoom);
    const scene = drawing.style.getPropertyValue('--scene');
    const progress = Number(scene || 1);
    if (radar) drawing.toggleAttribute('data-scan-started', Number(scene) > 0);
    const step = steps.findLast(([at]) => progress >= at);
    if (current !== step) {
      title.textContent = step[1];
      description.textContent = step[2];
      current = step;
    }
  }
  function sizeLabels() {
    for (const label of drawing.querySelectorAll('svg text')) {
      if (label.dataset.fullLabel) label.textContent = label.dataset.fullLabel;
      if (!desktop.matches) continue;
      const matrix = label.getScreenCTM();
      if (!matrix) continue;
      const factor = Math.hypot(matrix.a, matrix.b);
      label.removeAttribute('data-expanded-label');
      if (!factor || parseFloat(getComputedStyle(label).fontSize) * factor >= 13) {
        label.removeAttribute('data-keyed-small');
        continue;
      }
      // Available width in the original 640-unit artwork, excluding padding.
      // Keep short values on the drawing. Long explanations move into the readable key.
      let room = 0;
      if (label.closest('.tender-value,.tender-special')) room = 66;
      else if (label.matches('.art-num')) room = 29;
      else if (label.closest('.docs-cell')) room = 39;
      else if (label.matches('.art-label')) room = 156;
      else if (label.closest('.apply-choice')) room = 76;
      else if (label.closest('.lanes-stopmark')) room = 58;
      else if (label.matches('.voice-old') || label.closest('.voice-right')) room = 66;
      else if (label.closest('.voice-card')) room = 170;
      label.style.setProperty('--label-size', (14 / factor).toFixed(2) + 'px');
      label.setAttribute('data-expanded-label', '');
      if (label.getComputedTextLength() > room && label.closest('.tender-value,.tender-special')) {
        const full = label.textContent;
        label.dataset.fullLabel = full;
        label.textContent = full === 'geprüft' ? '✓' : full === 'offen' ? '?' : full.replace(' €', '');
        label.setAttribute('aria-label', full);
      }
      const fits = room > 0 && label.getComputedTextLength() <= room;
      label.toggleAttribute('data-expanded-label', fits);
      label.toggleAttribute('data-keyed-small', !fits);
    }
  }
  new MutationObserver(update).observe(drawing, {attributes:true, attributeFilter:['style']});
  const refresh = () => { update(); requestAnimationFrame(sizeLabels); };
  new ResizeObserver(refresh).observe(drawing);
  desktop.addEventListener('change', refresh);
  document.fonts.ready.then(refresh);
  refresh();
}
document.querySelectorAll('[data-chapter-scene]').forEach(addSceneKey);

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
        if (!checked && elapsed >= 240) {
          checked = true;
          const link = chapter?.querySelector('.project-deep-link')?.getBoundingClientRect();
          if (link && (link.top < 0 || link.bottom > innerHeight)) centerDrawing(chapter);
        }
        measureHit();
        if (elapsed < 430) requestAnimationFrame(followTarget);
      }
      followTarget();
    }
  }, () => {});
}

// SVG groups have no CSS layout box for a cross-document view transition.
// Anchor each snapshot to the SVG grid so it follows scroll restoration and scaling.
function capturePrices() {
  const home = document.querySelector('#projekt-wirtschaftlichkeit');
  const scene = home?.querySelector('.docs-scene');
  const cells = document.querySelectorAll(home ? '.docs-cell' : '.price-sheet td span');
  const snapshots = [];
  const grid = scene?.getBoundingClientRect();
  for (const [i, cell] of cells.entries()) {
    let target = cell;
    if (home) {
      // Account for letterboxing when short windows limit the SVG height.
      const rect = cell.querySelector('rect').getBoundingClientRect();
      target = document.createElement('span');
      target.className = 'price-token';
      target.textContent = cell.textContent;
      target.setAttribute('aria-hidden', 'true');
      Object.assign(target.style, {
        left: 100 * (rect.left - grid.left) / grid.width + '%',
        top: 100 * (rect.top - grid.top) / grid.height + '%',
        width: 100 * rect.width / grid.width + '%',
        height: 100 * rect.height / grid.height + '%',
        fontSize: Math.min(16, scene.clientWidth / 40) + 'px'
      });
      scene.append(target);
      cell.style.visibility = 'hidden';
    }
    target.style.viewTransitionName = 'price-' + i;
    target.style.viewTransitionClass = 'price ' + ['first', 'middle', 'last'][i % 3];
    snapshots.push([cell, target]);
  }
  return () => {
    for (const [cell, target] of snapshots) {
      if (home) {
        cell.style.removeProperty('visibility');
        target.remove();
      } else {
        target.style.removeProperty('view-transition-name');
        target.style.removeProperty('view-transition-class');
      }
    }
  };
}

// The browser needs HTML boxes for the three independently moving parts of
// the drawing. Keep their positions relative to the scene during scroll restoration.
function captureMemory() {
  const scene = document.querySelector('.lanes-scene');
  if (!scene) {
    // At the bottom return link, the full example is several screens away.
    const source = [...document.querySelectorAll('.memory-page, .memory-mini')].find(el => {
      const box = el.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    });
    if (!source) return;
    source.setAttribute('data-memory-source', '');
    return () => source.removeAttribute('data-memory-source');
  }
  const grid = scene.getBoundingClientRect();
  if (!grid.width || !grid.height) return;
  const parts = [
    ['.lanes-page', 'memory-window'],
    ['.lanes-write-a', 'memory-a'],
    ['.lanes-write-b', 'memory-b']
  ];
  const boxes = parts.map(([selector]) => scene.querySelector(selector).getBoundingClientRect());
  const layers = parts.map(([, name], i) => {
    const box = boxes[i];
    const layer = document.createElement('span');
    layer.className = 'memory-snapshot ' + name;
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
  if (!scene) {
    const source = [...document.querySelectorAll('.coach-card, .coach-mini')].find(el => {
      const box = el.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    });
    if (!source) return;
    source.setAttribute('data-coach-source', '');
    return () => source.removeAttribute('data-coach-source');
  }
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

function prepareTrip(event, activation) {
  const transition = event.viewTransition;
  if (!transition || !activation?.from?.url || !activation?.entry?.url) return;
  const from = new URL(activation.from.url).pathname;
  const to = new URL(activation.entry.url).pathname;
  const isHome = path => path.endsWith('/index.html') || path.endsWith('/');
  const entering = isHome(from);
  if (!entering && !isHome(to)) return;
  const project = cases.find(item => (entering ? to : from).endsWith(item.path));
  if (!project) return;
  if (['data-price-trip', 'data-memory-trip', 'data-coach-trip'].includes(project.attribute) && !entering
      && activation.navigationType !== 'traverse' && new URL(activation.entry.url).hash !== project.hash) return;
  const root = document.documentElement;
  let releaseSnapshots;
  const reset = () => {
    releaseSnapshots?.();
    root.removeAttribute(project.attribute);
    root.style.removeProperty('--radar-x');
    root.style.removeProperty('--radar-y');
  };
  transition.ready.catch(reset);
  if (!desktop.matches || root.dataset.motion === 'reduced'
      || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    transition.skipTransition();
    return;
  }
  root.setAttribute(project.attribute, entering ? 'in' : 'out');
  if (project.attribute === 'data-price-trip') {
    releaseSnapshots = capturePrices();
  }
  if (project.attribute === 'data-memory-trip') {
    releaseSnapshots = captureMemory();
  }
  if (project.attribute === 'data-coach-trip') {
    releaseSnapshots = captureCoachCard();
  }
  if (project.attribute === 'data-radar-trip') {
    aimAtRadar(transition, event.type, entering);
  }
  transition.finished.then(reset, reset);
}
addEventListener('pageswap', event => prepareTrip(event, event.activation));
addEventListener('pagereveal', event => prepareTrip(event, window.navigation?.activation));

function centerDrawing(chapter) {
  const drawing = chapter?.querySelector('[data-chapter-scene]');
  if (!drawing) return;
  const track = drawing.parentElement.getBoundingClientRect();
  const end = scrollY + track.top + drawing.getBoundingClientRect().height / 2 - innerHeight * .15;
  scrollTo({top:end, behavior:'instant'});
}

// Explicit returns also restore keyboard focus to the project link.
const returnCase = cases.find(item => location.hash === item.hash && document.referrer.endsWith(item.path));
if (desktop.matches && returnCase) {
  addEventListener('pageshow', async () => {
    await document.fonts.ready;
    requestAnimationFrame(() => {
      const chapter = document.querySelector(returnCase.hash);
      if (document.activeElement !== document.body && document.activeElement !== chapter) return;
      centerDrawing(chapter);
      const link = chapter?.querySelector('.project-deep-link');
      link?.focus({preventScroll:true});
      // The native fragment jump may run after pageshow when motion is reduced.
      // Only correct it if the focused return link ended up outside the viewport.
      if (link && ['data-price-trip', 'data-memory-trip', 'data-coach-trip'].includes(returnCase.attribute)) {
        setTimeout(() => {
          if (document.activeElement !== link) return;
          const bounds = link.getBoundingClientRect();
          if (bounds.top < 0 || bounds.bottom > innerHeight) {
            centerDrawing(chapter);
            const bottom = link.getBoundingClientRect().bottom;
            if (bottom > innerHeight - 20) scrollBy({top: bottom - innerHeight + 36, behavior:'instant'});
          }
        }, 220);
      }
    });
  }, {once:true});
}
