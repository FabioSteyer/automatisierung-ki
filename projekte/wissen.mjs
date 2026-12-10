// Lokales Beispiel mit vorgegebenen Zuständen. Keine Anfragen oder gespeicherten Nutzerdaten.
const lab = document.querySelector('.wk-lab');
const screens = new Map([...lab.querySelectorAll('[data-screen]')].map(el => [el.dataset.screen, el]));
const room = lab.querySelector('.memory-b strong');
const description = lab.querySelector('.memory-b p');
const original = description.textContent;
const actions = lab.querySelector('.wk-actions');
const first = lab.querySelector('[data-go="edit3"]');
let lastChoice = first;

function size() {
  lab.style.setProperty('--wk-half', Math.ceil(lab.offsetHeight / 2) + 'px');
}

function bringIntoView(target) {
  size();
  target.focus({preventScroll:true});
  const box = lab.getBoundingClientRect();
  const focus = target.getBoundingClientRect();
  if (box.top >= 56 && box.bottom <= innerHeight - 8) return;
  if (box.height <= innerHeight - 76) {
    lab.scrollIntoView({block:'center', behavior:'instant'});
  } else if (focus.top < 65 || focus.bottom > innerHeight - 12 || box.bottom > innerHeight) {
    const goal = Math.min(focus.top - 80, box.bottom - innerHeight + 12);
    window.scrollBy({top:goal, behavior:'instant'});
  }
}

function show(name, focus = true) {
  const page = screens.get(name);
  if (!page) return;
  const start = name === 'start';
  const changed = !start && name !== 'edit3' && name !== 'reply3';
  lab.dataset.view = name;
  for (const screen of screens.values()) screen.hidden = screen !== page;
  actions.hidden = start;
  lab.querySelector('.memory-answer').hidden = !start;
  room.textContent = changed ? 'Raum 5' : 'Raum 3';
  description.textContent = start ? original : changed ? 'Liest die aktualisierte Projektnotiz.' : 'Liest die bisherige Projektnotiz.';
  if (focus) bringIntoView(start ? lastChoice : page.querySelector('h3'));
}

for (const button of lab.querySelectorAll('[data-go]')) {
  button.hidden = false;
  button.addEventListener('click', () => {
    if (button.closest('.wk-choices')) lastChoice = button;
    show(button.dataset.go);
  });
}
actions.querySelector('[data-back]').addEventListener('click', () => show('start'));
actions.querySelector('[data-reset]').addEventListener('click', () => {
  lastChoice = first;
  show('start');
});
lab.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !actions.hidden) show('start');
});
for (const link of document.querySelectorAll('.wk-jump')) {
  link.hidden = false;
  link.addEventListener('click', () => {
    const active = screens.get(lab.dataset.view);
    bringIntoView(active.querySelector('button') || actions.querySelector('[data-back]'));
  });
}
show('start', false);
lab.dataset.live = '';
size();
new ResizeObserver(size).observe(lab);

// Nur die Illustration spielt beim Lesen einmal ab. Der Workshop bleibt unangetastet.
const relay = document.querySelector('.wk-relay');
const replay = relay.querySelector('[data-preview-replay]');
function play() {
  relay.classList.remove('wk-playing');
  void relay.offsetWidth;
  relay.classList.add('wk-playing');
}
replay.addEventListener('click', play);
const watching = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  play();
  watching.disconnect();
}, {threshold:.52});
watching.observe(relay);
const root = document.documentElement;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
function updateMotion() {
  replay.hidden = root.dataset.motion !== 'full' || preference.matches;
}
new MutationObserver(updateMotion).observe(root, {attributes:true, attributeFilter:['data-motion']});
preference.addEventListener('change', updateMotion);
updateMotion();
