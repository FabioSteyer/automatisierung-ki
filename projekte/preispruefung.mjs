// Die Auswahl ändert sich nur durch eine bewusste Eingabe, nie beim Scrollen.
const desk = document.querySelector('.pp-desk');
const pin = desk.closest('.pp-pin');
const options = [...desk.querySelectorAll('[data-select]')];
const checks = [...desk.querySelectorAll('.pp-check')];
const reset = desk.querySelector('.pp-reset');
const hint = desk.querySelector('.pp-hint');
const rows = desk.querySelectorAll('tr');
let last;

function fit() {
  const height = pin.offsetHeight;
  pin.style.setProperty('--pp-half', Math.ceil(height / 2) + 'px');
  pin.style.setProperty('--pp-top', Math.min(72, innerHeight - height - 12) + 'px');
}

function focusOn(element) {
  fit();
  element.focus({preventScroll: true});
  const rect = element.getBoundingClientRect();
  const box = desk.getBoundingClientRect();
  const bottom = reset.hidden ? rect.bottom : box.bottom;
  if (rect.top < 74 || bottom > innerHeight - 12 || rect.bottom > innerHeight) {
    // Auch bei geringer Höhe den nächsten Bedienschritt im Blick behalten.
    if (bottom - rect.top <= innerHeight - 90 && rect.top >= 74) {
      window.scrollBy({top: bottom - innerHeight + 12, behavior: 'instant'});
    } else {
      element.scrollIntoView({block: 'center', behavior: 'instant'});
    }
  }
}

function select(number) {
  const current = checks[number - 1];
  desk.toggleAttribute('data-active', !!current);
  hint.hidden = !!current;
  reset.hidden = !current;
  for (const row of rows) {
    for (const cell of row.cells) {
      cell.toggleAttribute('data-selected', !!current && cell.cellIndex === number);
    }
  }
  checks.forEach((check, i) => {
    const active = check === current;
    options[i].setAttribute('aria-pressed', String(active));
    check.hidden = !active;
    check.querySelector('.pp-question').hidden = false;
    check.querySelector('.pp-finding').hidden = true;
  });
  if (current) {
    last = options[number - 1];
    focusOn(current.querySelector('h3'));
  } else if (last) {
    focusOn(last);
  }
}

for (const button of document.querySelectorAll('[data-select]')) {
  button.hidden = false;
  button.addEventListener('click', () => select(Number(button.dataset.select)));
}
for (const check of checks) {
  const button = check.querySelector('.pp-show');
  button.hidden = false;
  button.addEventListener('click', () => {
    check.querySelector('.pp-question').hidden = true;
    const finding = check.querySelector('.pp-finding');
    finding.hidden = false;
    focusOn(finding.querySelector('h3'));
  });
}
reset.addEventListener('click', () => select(0));
desk.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !reset.hidden) select(0);
});
select(0);
desk.querySelector('.pp-controls').hidden = false;
desk.dataset.ready = '';
fit();
new ResizeObserver(fit).observe(pin);
addEventListener('resize', fit, {passive: true});

const reader = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.dataset.seen = '';
    reader.unobserve(entry.target);
  }
}, {threshold: .4});
reader.observe(document.querySelector('.pp-scan'));
