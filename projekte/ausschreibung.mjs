const story = document.querySelector('.lv-story');
const stage = story.querySelector('.lv-stage');
const sheet = story.querySelector('.case-sheet');
const map = story.querySelector('.lv-map');
const chapters = Array.from(story.querySelectorAll('[data-step]'));
const desktop = matchMedia('(min-width: 1025px) and (prefers-reduced-motion: no-preference)');

for (const trigger of story.querySelectorAll('[data-example]')) {
  const panel = document.getElementById('lv-' + trigger.dataset.example);
  trigger.setAttribute('aria-controls', panel.id);
  if (!('commandForElement' in trigger)) trigger.addEventListener('click', () => panel.showModal());
}
for (const panel of document.querySelectorAll('dialog[id^="lv-"]')) {
  const close = panel.querySelector('[data-close]');
  if (!('commandForElement' in close)) close.addEventListener('click', () => panel.close());
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
  });
}

// The returned sheet is the same DOM node as the one in the incoming transition.
let frame = 0;
function follow() {
  frame = 0;
  if (!story.hasAttribute('data-live')) return;
  const line = innerHeight * .48;
  const current = chapters.filter(block => block.getBoundingClientRect().top <= line).pop();
  const next = current?.dataset.step ?? '0';
  if (next === story.dataset.scene) return;
  const showRoute = ['1', '2', '3'].includes(next);
  story.dataset.scene = next;
  sheet.inert = showRoute;
  map.inert = !showRoute;
}
function requestFollow() {
  if (!frame && story.hasAttribute('data-live')) frame = requestAnimationFrame(follow);
}
function layout() {
  const height = Math.max(sheet.offsetHeight, map.offsetHeight);
  const live = desktop.matches && document.documentElement.dataset.motion === 'full'
    && height + 110 < innerHeight;
  story.toggleAttribute('data-live', live);
  if (live) {
    stage.style.setProperty('--half-stage', height / 2 + 'px');
    requestFollow();
  } else {
    delete story.dataset.scene;
    sheet.inert = map.inert = false;
  }
}
new MutationObserver(layout).observe(document.documentElement, {
  attributes: true, attributeFilter: ['data-motion']
});
const observer = new ResizeObserver(layout);
observer.observe(sheet);
observer.observe(map);
desktop.addEventListener('change', layout);
addEventListener('resize', layout);
addEventListener('pageshow', layout);
addEventListener('scroll', requestFollow, {passive: true});
layout();

// When the sheet has left the viewport, use its miniature at the lower return link.
addEventListener('pageswap', event => {
  const transition = event.viewTransition;
  if (!transition || !desktop.matches) return;
  const mini = document.querySelector('.lv-mini').getBoundingClientRect();
  if (sheet.getBoundingClientRect().bottom > 0 || mini.bottom <= 0 || mini.top >= innerHeight) return;
  const root = document.documentElement;
  root.setAttribute('data-return-mini', '');
  const clear = () => root.removeAttribute('data-return-mini');
  transition.finished.then(clear, clear);
});
addEventListener('pageshow', () => document.documentElement.removeAttribute('data-return-mini'));
