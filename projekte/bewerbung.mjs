const folder = document.querySelector('.jb-folder');
const tabs = [...folder.querySelectorAll('input[name="example"]')];
const answers = [...folder.querySelectorAll('input[name="answer"]')];
const desktop = matchMedia('(min-width: 1025px)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const readingOrder = ['match', 'match', 'match', 'letter', 'letter', 'interview'];
let manual = false;
let scheduled = 0;

// Use the natural sheet height first. Only short windows need a scrollable sheet.
function sizeSheet() {
  const page = folder.querySelector('.jb-' + tabs.find(t => t.checked).id);
  const head = folder.querySelector('.jb-cover').offsetHeight;
  const tall = desktop.matches && page.scrollHeight + head + 136 > innerHeight;
  folder.style.setProperty('--jb-head', head + 'px');
  folder.toggleAttribute('data-tall', tall);
  for (const sheet of folder.querySelectorAll('.jb-page')) {
    sheet.toggleAttribute('data-lenis-prevent', sheet === page && tall);
  }
  folder.style.setProperty('--jb-half', folder.offsetHeight / 2 + 'px');
}
function openPage(id, user) {
  const tab = tabs.find(item => item.id === id);
  const panel = folder.querySelector('.jb-' + id);
  tab.checked = true;
  panel.scrollTop = 0;
  sizeSheet();
  if (!user) return;
  manual = true;
  tab.focus({preventScroll:true});
  const rect = folder.getBoundingClientRect();
  if (rect.top < 42 || rect.top > innerHeight * .42 || rect.bottom < 200) {
    folder.scrollIntoView({block:'start', behavior:'instant'});
  }
}
function refresh() {
  scheduled = 0;
  if (manual || !desktop.matches || motion.matches || document.documentElement.dataset.motion !== 'full') return;
  const here = chapters.filter(c => c.getBoundingClientRect().top <= innerHeight * .46).pop();
  const id = readingOrder[here?.dataset.chapter ?? 0];
  if (!document.getElementById(id).checked) openPage(id, false);
}
function enqueue() {
  if (!manual && !scheduled) scheduled = requestAnimationFrame(refresh);
}
folder.addEventListener('focusin', () => { manual = true; });
folder.addEventListener('click', () => { manual = true; });
folder.addEventListener('change', event => {
  manual = true;
  if (tabs.includes(event.target)) openPage(event.target.id, false);
  else showReply();
});
document.querySelectorAll('[data-open]').forEach(button => {
  button.addEventListener('click', () => {
    if (button.closest('.jb-part-3')) folder.querySelector('details').open = true;
    openPage(button.dataset.open, true);
  });
});
function showReply() {
  sizeSheet();
  const reply = folder.querySelector('.jb-reply');
  const panel = reply.closest('.jb-page');
  const bottom = reply.getBoundingClientRect().bottom;
  const excess = bottom - Math.min(innerHeight - 14, panel.getBoundingClientRect().bottom);
  if (excess > 0) reply.scrollIntoView({block:'nearest',behavior:'instant'});
}
folder.querySelector('[data-switch]').addEventListener('click', () => {
  const next = answers.find(item => !item.checked);
  next.checked = true;
  next.focus({preventScroll:true});
  showReply();
});
folder.querySelector('details').addEventListener('toggle', sizeSheet);
const visible = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.toggleAttribute('data-seen', entry.isIntersecting);
}, {threshold: .14});
for (const el of document.querySelectorAll('.jb-visual, .jb-folder')) visible.observe(el);
new ResizeObserver(sizeSheet).observe(folder);
new MutationObserver(enqueue).observe(document.documentElement, {attributes:true, attributeFilter:['data-motion']});
addEventListener('resize', () => { sizeSheet(); enqueue(); });
addEventListener('pageshow', () => { sizeSheet(); enqueue(); });
addEventListener('scroll', enqueue, {passive:true});
document.fonts.ready.then(sizeSheet);
sizeSheet();
enqueue();
