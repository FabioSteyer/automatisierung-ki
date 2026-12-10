// Das Beispiel bleibt auch ohne Bewegung von Anfang bis Ende lesbar.
const invite = document.querySelector('.sc-invite');
const journal = document.querySelector('.sc-dialog');
invite.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  event.stopPropagation();
  journal.focus({preventScroll: true});
  journal.scrollIntoView({block: 'start', behavior: 'instant'});
});

const preference = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set();
const scenes = document.querySelectorAll('[data-sc-demo], .sc-map');
function update() {
  const full = document.documentElement.dataset.motion === 'full' && !preference.matches && !document.hidden;
  scenes.forEach(scene => scene.classList.toggle('sc-play', full && visible.has(scene)));
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  update();
}, {rootMargin:'0px 0px -8% 0px'});
scenes.forEach(scene => observer.observe(scene));
new MutationObserver(update).observe(document.documentElement, {attributes:true, attributeFilter:['data-motion']});
preference.addEventListener('change', update);
document.addEventListener('visibilitychange', update);
