const desktop = matchMedia('(min-width: 1025px)');

// Each step describes the visible drawing at a stable scroll position.
const keys = {
  tender: [
    [0, 'Was kostet das Material, was die Arbeit?', 'Der Rohrverbinder hat einen Stückpreis. Der Abtransport hängt von der Baustelle ab.'],
    [.22, 'Rohrverbinder · 4,00 € pro Stück', 'Das Programm übernimmt den Preis aus der Datei des Großhändlers.'],
    [.60, 'Abtransport von Aushub · Kosten schätzen', 'Die KI nutzt die Kosten des Betriebs. Eine Fachkraft prüft die Schätzung.'],
    [.885, 'Kosten für die nächste Ausschreibung', 'Ergänzte Kosten stehen auch beim nächsten Angebot zur Verfügung.'],
    [.97, 'Fachlich geprüft', '4,00 € je Rohrverbinder. Die geprüften Kosten für den Abtransport helfen auch beim nächsten Angebot.']
  ],
  language: [
    [0, 'Sprache → Transkript', 'Ein gesprochener Satz wird zu Text.'],
    [.39, 'Yesterday I goed home.', 'Die Verbform braucht eine Korrektur.'],
    [.63, 'Yesterday I went home.', '„goed“ wird zu „went“.'],
    [.91, 'Neue Lernkarte: go → went', 'Die Korrektur bleibt als Übung erhalten.']
  ]
};

function initScrollExample(drawing) {
  const track = drawing.parentElement;
  const chapter = track.parentElement;
  const copy = chapter.querySelector('.project-chapter-copy');
  const controls = drawing.querySelector('[data-example-controls]');
  const buttons = [...controls.querySelectorAll('button')];
  const art = controls.parentElement;
  const stops = [.31, .68, 1];
  let frame = 0;
  let previous = -1;
  let start = 0, distance = 1;

  function show(progress) {
    art.style.setProperty('--example-position', progress.toFixed(5));
    const active = progress < .32 ? 0 : progress < .69 ? 1 : 2;
    if (active !== previous) {
      art.dataset.exampleStep = buttons[active].value;
      buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
      previous = active;
    }
  }
  function render() {
    frame = 0;
    if (chapter.hasAttribute('data-example-track')) show(Math.min(1, Math.max(0, (scrollY - start) / distance)));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function measure() {
    const active = desktop.matches && document.documentElement.dataset.motion === 'full'
      && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wasActive = chapter.hasAttribute('data-example-track');
    chapter.toggleAttribute('data-example-track', active);
    if (!active) {
      if (wasActive || previous < 0) show(1);
      return;
    }
    chapter.style.setProperty('--example-copy-height', copy.offsetHeight + 'px');
    // Both stops are measured from the actual sticky track, also after font or window changes.
    start = scrollY + track.getBoundingClientRect().top - parseFloat(getComputedStyle(drawing).top);
    distance = Math.max(1, track.offsetHeight - drawing.offsetHeight);
    render();
  }
  const resize = new ResizeObserver(measure);
  for (const element of [track, drawing, copy, document.body]) resize.observe(element);
  new MutationObserver(measure).observe(document.documentElement, {attributes:true, attributeFilter:['data-motion']});
  addEventListener('resize', measure);
  addEventListener('scroll', schedule, {passive:true});
  desktop.addEventListener('change', measure);
  document.fonts.ready.then(measure);

  // Jump directly to the measured start, keeping the copy as the keyboard focus target.
  const indexLink = document.querySelector(`.project-index a[href="#${copy.id}"]`);
  indexLink?.addEventListener('click', event => {
    if (!chapter.hasAttribute('data-example-track') || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== indexLink.hash) history.pushState(history.state, '', indexLink.hash);
    copy.focus({preventScroll:true});
    measure();
    scrollTo({top:start, behavior:'instant'});
  });
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    if (chapter.hasAttribute('data-example-track')) scrollTo({top:start + distance * stops[index], behavior:'smooth'});
    else show(stops[index]);
  }));
  controls.hidden = false;
  measure();
}

function addSceneKey(drawing) {
  const radar = drawing.dataset.chapterScene === 'application';
  if (drawing.querySelector('[data-example-controls]')) { initScrollExample(drawing); return; }
  const steps = keys[drawing.dataset.chapterScene];
  if (!steps && !radar) return;
  const key = radar ? drawing.querySelector('.application-example') : document.createElement('div');
  const title = document.createElement('strong');
  const description = document.createElement('span');
  if (!radar) {
    key.className = 'scene-key';
    key.append(title, description);
    drawing.querySelector('.process-caption').after(key);
  }
  if (radar) {
    // Pause offscreen without losing the angle when scrolling back down to the radar.
    new IntersectionObserver(entries => {
      drawing.toggleAttribute('data-radar-visible', entries.at(-1).isIntersecting);
    }).observe(drawing);
  }
  let current;
  function update() {
    if (!desktop.matches) return;
    const scene = drawing.style.getPropertyValue('--scene');
    const progress = Number(scene || 1);
    if (radar) {
      drawing.toggleAttribute('data-scan-started', Number(scene) > 0);
      if (scene) key.dataset.step = progress < .43 ? 'match' : progress < .78 ? 'review' : 'interview';
      else delete key.dataset.step;
      return;
    }
    const scale = Number.parseFloat(drawing.style.scale) || 1;
    const zoom = (1 / scale).toFixed(3);
    if (key.style.getPropertyValue('--key-zoom') !== zoom) key.style.setProperty('--key-zoom', zoom);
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
function exampleBottomInset() {
  return Math.min(64, Math.max(28, innerHeight * .075));
}

function initExampleLoop(drawing) {
  const copy = drawing.closest('article').querySelector('.project-chapter-copy');
  const art = drawing.querySelector('.workshop-example, .lesson-example');
  const controls = art.querySelector('[role="group"]');
  const buttons = [...controls.querySelectorAll('button[value]')];
  const playback = drawing.querySelector('[data-workshop-playback], [data-loop-playback]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lesson = drawing.hasAttribute('data-lesson-scene');
  const run = lesson ? 6500 : 7200, hold = 2200, fade = 300;
  const stops = [.31, .68, 1];
  let elapsed = 0, last = 0, frame = 0, step = -1;
  let visible = false, paused = false, entering = true, aligned = false;
  let motion;

  function paint(progress, ink = 1) {
    art.style.setProperty('--example-position', progress.toFixed(5));
    art.style.setProperty('--loop-ink', ink.toFixed(3));
    const active = progress < .32 ? 0 : progress < .69 ? 1 : 2;
    if (active === step) return;
    step = active;
    art.dataset.exampleStep = buttons[active].value;
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
  }

  function tick(now) {
    frame = 0;
    if (last) elapsed += now - last;
    last = now;
    const restart = run + hold + fade;
    if (elapsed >= restart + fade) {
      elapsed = 0;
      entering = false;
    }
    const progress = elapsed < restart ? Math.min(1, elapsed / run) : 0;
    const ink = Math.min(1, Math.abs(elapsed - restart) / fade);
    paint(progress, ink);
    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (motion && visible && !document.hidden && !paused) frame = requestAnimationFrame(tick);
  }

  function alignEntry() {
    if (!desktop.matches) return;
    if (!motion || !visible || document.hidden || paused) return;
    const box = copy.getBoundingClientRect();
    const remaining = box.bottom - (innerHeight - exampleBottomInset());
    const fits = remaining <= 1 && box.top >= 0;
    if (fits && !aligned) {
      elapsed = run;
      entering = false;
      paint(1);
    } else if (entering) {
      const fraction = Math.max(0, Math.min(1, 1 - remaining / Math.max(box.height, innerHeight * .55)));
      elapsed = Math.max(elapsed, run * fraction);
    }
    aligned = fits;
  }

  function updatePlayback() {
    if (lesson) {
      const label = paused ? 'Animation fortsetzen' : 'Animation pausieren';
      playback.setAttribute('aria-label', label);
      playback.title = label;
      playback.toggleAttribute('data-paused', paused);
    } else {
      playback.textContent = paused ? 'Abspielen' : 'Pause';
    }
  }

  function setMode() {
    const next = document.documentElement.dataset.motion === 'full' && !reduced.matches;
    if (next === motion) return;
    motion = next;
    paused = false;
    entering = true;
    aligned = false;
    elapsed = 0;
    playback.hidden = !motion;
    updatePlayback();
    paint(motion ? 0 : 1);
    alignEntry();
    syncPlayback();
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => {
    entering = false;
    elapsed = run * stops[index];
    paint(stops[index]);
    syncPlayback();
  }));
  playback.addEventListener('click', () => {
    paused = !paused;
    updatePlayback();
    syncPlayback();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .12;
    if (!visible && !paused && motion) {
      entering = true;
      aligned = false;
      elapsed = 0;
      paint(0);
    }
    alignEntry();
    syncPlayback();
  }, {threshold:[0,.12]}).observe(drawing);
  addEventListener('scroll', alignEntry, {passive:true});
  new ResizeObserver(alignEntry).observe(copy);
  addEventListener('resize', alignEntry);
  document.addEventListener('visibilitychange', () => { alignEntry(); syncPlayback(); });
  new MutationObserver(setMode).observe(document.documentElement, {attributes:true, attributeFilter:['data-motion']});
  reduced.addEventListener('change', setMode);
  desktop.addEventListener('change', setMode);
  controls.hidden = false;
  setMode();
}

document.querySelectorAll('[data-workshop-scene], [data-lesson-scene]').forEach(initExampleLoop);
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
  const scene = home?.querySelector('.price-grid-frame');
  const cells = document.querySelectorAll(home ? '.docs-cell' : '.price-sheet td span');
  const snapshots = [];
  // Capture the six amounts at their settled grid coordinates from any scroll position.
  if (scene) home.setAttribute('data-price-capture', '');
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
      // Only position 02 is shown on the homepage. The other four values fade in on the detail page.
      if (cell.classList.contains('price-context')) target.style.opacity = '0';
      scene.append(target);
      cell.style.visibility = 'hidden';
    }
    target.style.viewTransitionName = 'price-' + i;
    target.style.viewTransitionClass = 'price ' + ['first', 'middle', 'last'][i % 3];
    snapshots.push([cell, target]);
  }
  return () => {
    if (scene) home.removeAttribute('data-price-capture');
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
  if (chapter?.querySelector('[data-workshop-scene], [data-lesson-scene]')) {
    const copy = chapter.querySelector('.project-chapter-copy');
    scrollTo({top:scrollY + copy.getBoundingClientRect().bottom - innerHeight + exampleBottomInset(), behavior:'instant'});
    return;
  }
  const drawing = chapter?.querySelector('[data-chapter-scene]');
  if (!drawing) return;
  if (chapter.hasAttribute('data-example-track')) {
    const track = drawing.parentElement;
    const end = scrollY + track.getBoundingClientRect().bottom - drawing.offsetHeight - parseFloat(getComputedStyle(drawing).top);
    scrollTo({top: end, behavior:'instant'});
    return;
  }
  const track = drawing.parentElement.getBoundingClientRect();
  const end = scrollY + track.top + drawing.getBoundingClientRect().height / 2 - innerHeight * .15;
  scrollTo({top:end, behavior:'instant'});
}

// Explicit returns also restore keyboard focus to the project link.
const returnCase = cases.find(item => location.hash === item.hash && document.referrer.endsWith(item.path));
if (returnCase) {
  addEventListener('pageshow', async () => {
    await document.fonts.ready;
    requestAnimationFrame(() => {
      const chapter = document.querySelector(returnCase.hash);
      if (document.activeElement !== document.body && document.activeElement !== chapter) return;
      if (!desktop.matches) {
        const link = chapter?.querySelector('.project-deep-link');
        link?.focus();
        return;
      }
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

const contact = document.querySelector('body[data-home-page] #kontakt');
if (contact) {
  // Published bookmarks used this fragment before the contact section became the closing panel.
  function followFormerRoleLink() {
    if (location.hash === '#rolle') location.replace('#kontakt');
  }
  followFormerRoleLink();
  addEventListener('hashchange', followFormerRoleLink);

  const button = contact.querySelector('.contact-copy-address');
  const address = contact.querySelector('.contact-address');
  const feedback = contact.querySelector('.contact-feedback');
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      feedback.textContent = 'E-Mail-Adresse kopiert.';
    } catch {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(address);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      feedback.textContent = 'Bitte die Adresse über das Kontextmenü kopieren.';
    }
  });
}
