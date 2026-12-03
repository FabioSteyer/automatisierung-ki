// Scroll-linked depth effects for the project introduction and role section.
export const DEPTH_START_SCALE = 0.78;
export const SURFACE_START_SCALE = 1.06;

// Wraps every word of the headline for one entrance at page load. The accessible name stays intact.
export function splitHeadline(heading, documentObject) {
  if (!heading || !documentObject?.createElement || heading.dataset.split) return [];
  const words = heading.textContent.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  heading.dataset.split = 'words';
  heading.setAttribute('aria-label', words.join(' '));
  heading.textContent = '';
  return words.map((word, index) => {
    const outer = documentObject.createElement('span');
    outer.className = 'word';
    outer.setAttribute('aria-hidden', 'true');
    const inner = documentObject.createElement('span');
    inner.className = 'word-inner';
    inner.textContent = word;
    outer.append(inner);
    heading.append(outer);
    if (index < words.length - 1) heading.append(' ');
    return inner;
  });
}

const OFF = Object.freeze({ disconnect() {} });

// Puts the plain sentence back once the entrance has run, so the heading is ordinary text again.
export function restoreHeadline(heading) {
  if (!heading?.dataset?.split) return;
  heading.textContent = heading.getAttribute('aria-label') ?? heading.textContent;
  heading.removeAttribute('aria-label');
  delete heading.dataset.split;
}

export function initJourney({ documentRoot, documentBody, windowObject, reduced, entrance = false }) {
  const section = documentBody?.querySelector?.('.scene-principle');
  const track = section?.querySelector?.('.process-flow');
  if (!section || !track || !documentRoot?.dataset) return OFF;
  const { gsap, ScrollTrigger } = windowObject ?? {};
  if (reduced || !gsap || !ScrollTrigger || typeof gsap.context !== 'function') {
    documentRoot.dataset.journey = 'off';
    return OFF;
  }
  const documentObject = section.ownerDocument;
  const heading = documentBody.querySelector('main .hero h1');
  let refreshTimer = 0;
  let context = null;
  function build(withEntrance) {
    documentRoot.dataset.journey = 'on';
    context = gsap.context(() => {
      if (withEntrance) {
        const words = splitHeadline(heading, documentObject);
        if (words.length) gsap.from(words, { y: '1.1em', opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07, delay: 0.15, onComplete: () => restoreHeadline(heading) });
      }
      const intro = documentBody.querySelector('#projekte');
      if (intro) {
        gsap.fromTo([...intro.children], { scale: DEPTH_START_SCALE, opacity: 0.2, filter: 'blur(6px)' }, {
          scale: 1, opacity: 1, filter: 'blur(0px)', ease: 'none',
          scrollTrigger: { trigger: intro, start: 'top bottom', end: 'top 30%', scrub: true }
        });
      }
      const role = documentBody.querySelector('#rolle');
      if (role) {
        gsap.fromTo([...role.children], { scale: SURFACE_START_SCALE, opacity: 0.4 }, {
          scale: 1, opacity: 1, ease: 'none',
          // Clamped, so the text is complete at the end of the page even where the section never reaches the middle of a tall screen.
          scrollTrigger: { trigger: role, start: 'clamp(top bottom)', end: 'clamp(center center)', scrub: true }
        });
      }
    });
    ScrollTrigger.refresh();
  }
  function teardown() {
    context?.revert();
    restoreHeadline(heading);
    context = null;
  }
  build(entrance);
  const onBeforePrint = teardown;
  const onAfterPrint = () => { if (!context) build(false); };
  // The page can change its height after the positions were measured (the header leaves the flow, demos grow).
  // Measured positions then point a few pixels off, so they are taken again once the height has settled.
  let heightTimer = 0;
  let knownHeight = documentObject.documentElement.scrollHeight;
  const heightWatch = typeof windowObject.ResizeObserver === 'function' ? new windowObject.ResizeObserver(() => {
    if (heightTimer) windowObject.clearTimeout?.(heightTimer);
    heightTimer = windowObject.setTimeout?.(() => {
      heightTimer = 0;
      const height = documentObject.documentElement.scrollHeight;
      if (height === knownHeight || !context) return;
      ScrollTrigger.refresh();
      knownHeight = documentObject.documentElement.scrollHeight;
    }, 150) ?? 0;
  }) : null;
  heightWatch?.observe(documentBody);
  windowObject.addEventListener?.('beforeprint', onBeforePrint);
  windowObject.addEventListener?.('afterprint', onAfterPrint);
  // Fonts and graphics can settle after the first measurement.
  refreshTimer = windowObject.setTimeout?.(() => { refreshTimer = 0; ScrollTrigger.refresh(); }, 300) ?? 0;


  return {
    disconnect() {
      if (refreshTimer) windowObject.clearTimeout?.(refreshTimer);
      refreshTimer = 0;
      heightWatch?.disconnect();
      if (heightTimer) windowObject.clearTimeout?.(heightTimer);
      heightTimer = 0;
      windowObject.removeEventListener?.('beforeprint', onBeforePrint);
      windowObject.removeEventListener?.('afterprint', onAfterPrint);
      teardown();
      documentRoot.dataset.journey = 'off';
    }
  };
}
