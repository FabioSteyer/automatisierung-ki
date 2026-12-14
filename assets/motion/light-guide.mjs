import { createPerfGuard } from './perf-guard.mjs';

// Desktop preview based on the Geist release. Keep the original hero and mobile paths.
// On desktop each wave settles at its own pace. The waves leave the viewport at different heights.
export const GUIDE_SECTION_SELECTOR = 'main .hero, #angebot, .scene-principle, #projekte, .project-chapter, #kontakt';
export const GUIDE_LINE_COUNT = 18;
// Detail pages have no homepage sections. There the whole journey of the strands is spread over the
// length of the page: loose at the top, gathered while reading, fanned out towards the end.
export const GUIDE_DETAIL_SPAN = 11.3;
// Legal desktop pages share a reading-distance scale, independent of document length.
export const GUIDE_LEGAL_LINES_PER_STAGE = 18;
export function computeLegalGuideSection(scrollY, lineHeight) {
  return Math.max(0, Number(scrollY) || 0) / ((Number(lineHeight) > 0 ? Number(lineHeight) : 28) * GUIDE_LEGAL_LINES_PER_STAGE);
}
export function computeGuideProgress(scrollY, scrollHeight, viewportHeight) {
  const range = Number(scrollHeight) - Number(viewportHeight);
  if (!(range > 0)) return 0;
  return Math.min(1, Math.max(0, (Number(scrollY) || 0) / range));
}

// The project run moves at a constant low rate. The two cubic ramps meet it
// with the same slope, so scrolling across a boundary never stops the waves.
export function guideTravel(y, first, last, bottom) {
  if (!(bottom > 0) || y <= 0) return 0;
  if (y >= bottom) return 1;
  if (!(first > 0 && last > first && bottom > last)) return y / bottom;
  const entry = .46, exit = .66;
  const slow = (exit - entry) / (last - first);
  if (y < first) {
    const t = y / first;
    return entry * t + (entry - first * slow) * t * t * (1 - t);
  }
  if (y <= last) return entry + slow * (y - first);
  const t = (y - last) / (bottom - last);
  return exit + (1 - exit) * t * t * (3 - 2 * t) + slow * (bottom - last) * t * (1 - t) ** 2;
}

// Section position: the whole part is the index of the last section whose top edge has passed the
// middle of the screen, the fraction is the progress through that section.
export function computeGuideSection(rects, middle) {
  let value = 0;
  rects.forEach((rect, index) => {
    if (!rect || !(rect.height > 0) || !(rect.top <= middle)) return;
    value = index + Math.min(1, Math.max(0, (middle - rect.top) / rect.height));
  });
  return value;
}

// Without the sideways track (reduced motion, low windows) the strands still gather: the section
// position stands in for the track progress.
export function resolveGuideTrack(trackProgress, section) {
  if (trackProgress >= 0 && trackProgress <= 1) return trackProgress;
  const t = Math.min(1, Math.max(0, (section - 2) / 1));
  return t * t * (3 - 2 * t);
}

export function resolveGuideSettings(level, devicePixelRatio) {
  if (level === 'full') return { lineCount: GUIDE_LINE_COUNT, pixelRatio: Math.min(2, Math.max(1, devicePixelRatio || 1)), animate: true };
  return { lineCount: 10, pixelRatio: 1, animate: level !== 'static' };
}

// Large screens get fewer device pixels per CSS pixel, so the stage never draws more than the budget.
export const GUIDE_PIXEL_BUDGET = 2600000;
export function computeGuideRatio(pixelRatio, width, height) {
  if (!(width > 0) || !(height > 0)) return 1;
  return Math.max(0.5, Math.min(pixelRatio, Math.sqrt(GUIDE_PIXEL_BUDGET / (width * height))));
}

const VERTEX_SOURCE = 'attribute vec2 aPosition;void main(){gl_Position=vec4(aPosition,0.0,1.0);}';
const FRAGMENT_SOURCE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float u_travel; uniform vec2 u_finish; uniform vec2 u_res; uniform float u_time; uniform float u_sec; uniform float u_vel; uniform float u_track; uniform float u_lines; uniform float u_detail; uniform float u_wash; uniform float u_legal;
uniform vec2 u_ptr; uniform vec3 u_bg; uniform vec3 u_paper; uniform vec3 u_path; uniform vec3 u_mark; uniform vec3 u_deep;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
float sec(float a, float b){ return clamp((u_sec-a)/max(b-a,1e-3),0.,1.); }
void main(){
  vec2 uv = gl_FragCoord.xy / u_res; float asp = u_res.x/u_res.y; vec2 p = vec2((uv.x-.5)*asp, uv.y-.5);
  if (u_wash > .5 && u_finish.x < 0.) {
    vec2 offset = vec2((uv.x - .91) * asp, uv.y - .48 - .1 * sin(u_sec * .45));
    float glow = exp(-dot(offset, offset) * 9.);
    gl_FragColor = vec4(mix(u_paper, u_path, .14 * glow), 1.);
    return;
  }
  float wide = smoothstep(.6, 1.3, asp);
  // Every transition has a wide, overlapping window, so nothing switches at a section border.
  float order = .94*smoothstep(0., 5., u_sec) + .06*smoothstep(0., 1., u_track);
  float vorg = smoothstep(1.7, 2.2, u_sec)*(1. - smoothstep(2.8, 3.3, u_sec));
  float chIn = sec(3.0, 4.6); chIn = chIn*chIn*(3. - 2.*chIn);
  float chOut = sec(9.3, 10.5); chOut = chOut*chOut*(3. - 2.*chOut);
  float chW = chIn*(1. - chOut);
  float cs = clamp((u_sec - 3.4)/6.6, 0., 1.);
  float split = chW*(.03 + .17*cs);
  float down = sec(1.3, 2.3); down = down*down*(3. - 2.*down);
  float strandY = -.29*down*(1. - chIn) + chW*mix(-.3, .26, cs);
  float fan = sec(9.4, 10.6); fan = fan*fan*(3. - 2.*fan);
  float conv = sec(10.4, 11.3); conv = conv*conv*(3. - 2.*conv);
  // Fade the extra project contrast as the section approaches the footer.
  bool desktop = u_finish.x >= 0.;
  float legal = desktop ? u_legal : 0.;
  float alignWaves = smoothstep(.65, 1.6, u_sec);
  float spread = smoothstep(3.25, 9.35, u_sec);
  bool home = desktop && u_detail < .5;
  float travel = u_travel;
  float exitT = clamp((travel - .66)/.34, 0., 1.);
  float closing = exitT < .1 ? exitT*exitT*(20. - 100.*exitT) : exitT;
  float band = u_finish.y;
  float glow = 0., core = 0., pulseGlow = 0., markGlow = 0.;
  for (int i = 0; i < ${GUIDE_LINE_COUNT}; i++) {
    float fi = float(i);
    if (fi >= u_lines) { break; }
    float r = hash(vec2(fi, 3.1));
    float far = hash(vec2(fi, 7.7)); far *= far;
    float group = mod(fi, 3.) - 1.;
    float wild = (r - .5)*.9 + .2*sin(p.x*(1.6+r*2.) + fi*1.7 + u_time*(.15+r*.2)) + .1*sin(p.x*4.1 - fi + u_time*.3);
    // Legal pages keep individual waves, with less of the opening scatter.
    wild *= mix(1., .54, legal);
    float braid = chW*.035*sin(p.x*3.5 + group*2.1 + u_time*.4 + u_sec*2.2);
    float lane = fi / (u_lines - 1.) - .5;
    float bundle = strandY + .24*lane + .015*(r-.5) + .035*sin(p.x*1.3 + u_time*.2) + group*split + braid + chW*mix(-.08, .08, cs)*p.x;
    float y = mix(wild, bundle, order);
    float yfan = (fi/(u_lines - 1.) - .5)*.72 * mix(1., clamp(1. - (uv.x - .15)*.85, .30, 1.), conv);
    y = mix(y, yfan, fan);
    vec2 d2 = vec2(p.x - (u_ptr.x-.5)*asp, p.y - (u_ptr.y-.5)); y += .03*exp(-dot(d2,d2)*18.)*(1. - order*.5);
    if (desktop && u_detail > .5 && u_sec > .65) {
      // Preserve the phase of each original wave as its excursion gradually decreases.
      float settle = smoothstep(.65, 2.8 + 1.25*r, u_sec);
      float phase = fi*1.7 + u_time*(.15+r*.2);
      float wave = sin(p.x*(1.6+r*2.) + phase + spread*(fi*.27 + u_sec*.38));
      float ripple = sin(p.x*4.1 - fi + u_time*.3 + spread*u_sec*.52);
      float offset = mix(-.12, .08, spread) + lane*mix(.38, .66, spread);
      // Preserve the original calculation on every other page.
      if (legal > .5) offset -= .2*smoothstep(.6, 1., spread)*lane*mix(.38, .66, spread);
      float path = offset + (.042 + .04*r)*wave + .024*ripple;
      float loose = mix(wild, path, settle);
      float pointer = .03*exp(-dot(d2,d2)*18.)*(1. - order*.5);
      y = mix(y, loose + pointer, alignWaves);
    }
    if (home) {
      // Each strand keeps its opening phase and starts approaching its own
      // part of the outlet immediately. Only the rate changes at the projects.
      float t = travel + (r - .5)*.48*travel*(1. - travel);
      float phase = fi*1.7 + u_time*(.15 + r*.2);
      float wave = sin(p.x*(1.6 + r*2.) + phase + t*(1.3 + 1.2*r));
      float ripple = sin(p.x*4.1 - fi + u_time*.3 + t*2.3);
      float body = (r - .5)*mix(.9, .57, t)
                 + mix(.2, .095, t)*wave + mix(.1, .05, t)*ripple;

      // Preserve most of the opening height order at the edge, so strands
      // do not all cross one another on the way to their final band.
      float edgeLane = mix(r - .5, lane, .18);
      float drift = sin(uv.x*12. + u_time*.26 + edgeLane*2.6);
      float bend = sin(uv.x*16. + phase + t*2.6);
      float outlet = -.5 + band*(1. + edgeLane*.76 + .155*drift + .085*bend);
      float approach = smoothstep(.32, 1.03, uv.x)*t;
      float pointer = .03*exp(-dot(d2,d2)*18.);
      float path = mix(body, outlet, approach) + pointer*(1. - .55*t)*(1. - approach);
      y = mix(y, path, smoothstep(0., .12, travel));
    }
    float d = abs(p.y - y);
    float w = (.0011 + .0008*r)*(1. + 3.5*far) + .0005*u_vel;
    float line = w/(d + w*1.5) / (1. + 1.6*far);
    glow += line*(.35 + .25*r);
    core += line*line*(.6 + .4*r);
    float run = fract(p.x*.35 - u_time*(.12 + .1*r) - u_sec*.35 - r);
    float q = (run - .5)*26.;
    float pulse = exp(-q*q)*line*(1. - far);
    if (mod(fi, 6.) < 1.) markGlow += pulse; else pulseGlow += pulse;
  }
  // On detail pages text runs wider and stands directly on the stage, so the strands keep further right and fainter.
  float textSide = mix(mix(.22, .14, u_detail), 1., smoothstep(mix(.3, .55, u_detail), mix(.8, .97, u_detail), uv.x));
  float calm = mix(textSide, 1., max(vorg, chW*.45)*(1. - u_detail)) * (1. - .35*chW) * mix(.55, 1., wide) * mix(1., .7, u_detail);
  // Light paper ground; the strands draw as fine ink lines instead of glowing.
  float quiet = calm*mix(.45, 1., textSide) * (${GUIDE_LINE_COUNT}./u_lines);
  quiet *= mix(1., 1.35 + .85*chW, (1. - u_detail)*smoothstep(.15, .8, textSide));
  if (desktop) {
    // Carry the waves across both margins and the gap between the project columns.
    quiet = mix(quiet, (1.25 + .55*textSide)*(${GUIDE_LINE_COUNT}./u_lines), chW*(1. - closing));
    if (u_detail > .5) quiet = (.45 + .45*textSide)*(${GUIDE_LINE_COUNT}./u_lines);
  }
  vec3 col = mix(u_paper*.99, u_paper*1.012, uv.y*.7 + .08*fbm(p*1.5 + u_time*.02));
  col = mix(col, mix(u_path, u_deep, .5), clamp(glow*.02*quiet, 0., .18));
  col = mix(col, u_deep, (1. - exp(-core*.8))*.6*quiet);
  col = mix(col, mix(u_deep, u_bg, .5), clamp(pulseGlow*.6*quiet, 0., .7));
  col = mix(col, u_mark, clamp(markGlow*.9*quiet, 0., .8));
  if (!desktop) {
    vec2 meet = vec2((uv.x-.98)*asp, uv.y-.5);
    col = mix(col, u_path, conv * .22 * exp(-dot(meet, meet)*30.));
  }
  col += (hash(mod(gl_FragCoord.xy, 512.)) - .5)/255.;
  gl_FragColor = vec4(min(col, 1.), 1.);
}`;
const CONTEXT_OPTIONS = { alpha: false, antialias: false, powerPreference: 'low-power' };
const NOOP = Object.freeze({ disconnect() {} });
const COLORS = [['u_bg', '--signal-bg', '101a3c'], ['u_paper', '--signal-result', 'f4f6fb'], ['u_path', '--signal-path', '6d8dff'], ['u_mark', '--signal-question', 'ee5a95'], ['u_deep', '--signal-deep', '3560f0']];

function readColor(styles, name, fallback) {
  const match = /^#([0-9a-f]{6})$/i.exec(styles?.getPropertyValue(name).trim() ?? '');
  const hex = match ? match[1] : fallback;
  return [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

function prepare(canvas) {
  try {
    const gl = canvas.getContext('webgl', CONTEXT_OPTIONS) || canvas.getContext('experimental-webgl', CONTEXT_OPTIONS);
    if (!gl || gl.isContextLost()) return null;
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
    const program = vertex && fragment ? gl.createProgram() : null;
    if (!program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? { gl, program, shaders: [vertex, fragment] } : null;
  } catch {
    return null;
  }
}

export function initLightGuide({ canvas, reduced, windowObject, getTrack }) {
  if (!canvas || typeof canvas.getContext !== 'function' || !windowObject?.requestAnimationFrame) return NOOP;
  const documentObject = canvas.ownerDocument;
  const prepared = prepare(canvas);
  if (!prepared) {
    canvas.dataset.guideState = 'fallback';
    return NOOP;
  }
  const { gl, program, shaders } = prepared;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const styles = windowObject.getComputedStyle?.(documentObject.documentElement);
  for (const [name, token, fallback] of COLORS) gl.uniform3fv(uniform(name), readColor(styles, token, fallback));
  const locations = { travel: uniform('u_travel'), finish: uniform('u_finish'), res: uniform('u_res'), time: uniform('u_time'), sec: uniform('u_sec'), vel: uniform('u_vel'), track: uniform('u_track'), lines: uniform('u_lines'), ptr: uniform('u_ptr') };
  const sections = [...documentObject.querySelectorAll(GUIDE_SECTION_SELECTOR)];
  const detail = !documentObject.querySelector('body[data-home-page]');
  const legal = documentObject.body.hasAttribute('data-legal-page');
  gl.uniform1f(uniform('u_detail'), detail ? 1 : 0);
  gl.uniform1f(uniform('u_legal'), legal ? 1 : 0);
  gl.uniform1f(uniform('u_wash'), canvas.dataset.guideSurface === 'wash' ? 1 : 0);
  canvas.dataset.guideMode = detail ? 'detail' : 'home';

  const guard = createPerfGuard();
  let level = reduced ? 'static' : 'full';
  let settings = resolveGuideSettings(level, windowObject.devicePixelRatio);
  let frameHandle = 0;
  let lastStamp = 0;
  let seconds = 0;
  let frames = 0;
  let stills = 0;
  let stillKey = '';
  let layoutObserver;
  let velocity = 0;
  let lastScroll = windowObject.scrollY || 0;
  let section = 0;
  let sectionText = '';
  let stopped = false;
  const pointer = [0.5, 0.5];
  const pointerTarget = [0.5, 0.5];

  const firstProject = sections.findIndex(el => el.matches('.project-chapter'));
  const lastProject = sections.findLastIndex(el => el.matches('.project-chapter'));
  let travel = 0;
  let legalLineHeight = 28;
  function measureSection() {
    const height = windowObject.innerHeight;
    const y = windowObject.scrollY || 0;
    if (legal) return computeLegalGuideSection(y, legalLineHeight);
    const bottom = documentObject.documentElement.scrollHeight - height;
    if (detail) return computeGuideProgress(y, bottom + height, height) * GUIDE_DETAIL_SPAN;
    const rects = sections.map(el => el.getBoundingClientRect());
    const mid = height * .5;
    if (firstProject >= 0) {
      const first = rects[firstProject].top + y - mid;
      // On very tall displays the last chapter may never leave the centre.
      const last = Math.min(rects[lastProject].bottom + y - mid, bottom - Math.min(320, height * .4));
      travel = guideTravel(y, first, last, bottom);
    }
    return computeGuideSection(rects, mid);
  }

  function resize() {
    if (legal) {
      const textStyles = windowObject.getComputedStyle?.(documentObject.querySelector('.legal-page') || documentObject.body);
      legalLineHeight = parseFloat(textStyles?.lineHeight) || (parseFloat(textStyles?.fontSize) || 17.5) * 1.6;
    }
    // Zoom or another monitor changes the device pixel ratio.
    settings = resolveGuideSettings(level, windowObject.devicePixelRatio);
    const ratio = computeGuideRatio(windowObject.innerWidth < 1025 ? Math.min(1, settings.pixelRatio) : settings.pixelRatio, canvas.clientWidth, canvas.clientHeight);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl.viewport(0, 0, width, height);
  }

  function draw() {
    // Both sizes use the wave path; the outlet band is measured in CSS pixels.
    gl.uniform1f(locations.travel, travel);
    gl.uniform2f(locations.finish, 1, 112 / Math.max(1, windowObject.innerHeight));
    gl.uniform2f(locations.res, canvas.width, canvas.height);
    gl.uniform1f(locations.time, seconds);
    gl.uniform1f(locations.sec, section);
    gl.uniform1f(locations.vel, velocity);
    gl.uniform1f(locations.track, resolveGuideTrack(getTrack ? getTrack() : -1, section));
    gl.uniform1f(locations.lines, windowObject.innerWidth < 1025 ? Math.min(12, settings.lineCount) : settings.lineCount);
    gl.uniform2f(locations.ptr, pointer[0], 1 - pointer[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const text = section.toFixed(2);
    if (text !== sectionText) { sectionText = text; canvas.dataset.guideSection = text; }
  }

  function cancel() {
    if (frameHandle) windowObject.cancelAnimationFrame(frameHandle);
    frameHandle = 0;
    lastStamp = 0;
  }

  // One still picture that follows the scroll position without time, pointer or easing.
  // Only drawn when the picture would change, so a frozen stage costs nothing while reading.
  function drawStill(force = false) {
    const next = measureSection();
    // The sideways track moves while the pinned section stands still, so it is part of the picture.
    const key = `${travel.toFixed(7)}|${next.toFixed(2)}|${resolveGuideTrack(getTrack ? getTrack() : -1, next).toFixed(2)}`;
    if (!force && key === stillKey) return;
    stillKey = key;
    section = next;
    velocity = 0;
    draw();
    stills += 1;
    canvas.dataset.guideStills = String(stills);
  }

  function settle() {
    cancel();
    // State first: a canvas hidden as fallback has no size to measure.
    canvas.dataset.guideState = 'static';
    resize();
    drawStill(true);
    // Font swaps and scene sizing can move the section under a stationary reader.
    if (!layoutObserver && windowObject.ResizeObserver) {
      layoutObserver = new windowObject.ResizeObserver(scheduleStill);
      layoutObserver.observe(documentObject.body);
      for (const element of sections) layoutObserver.observe(element);
    }
    documentObject.fonts?.ready.then(scheduleStill);
  }

  function frame(stamp) {
    frameHandle = 0;
    if (stopped) return;
    if (lastStamp) {
      const delta = stamp - lastStamp;
      if (delta > 0 && delta < 1000) seconds += delta / 1000;
      const next = guard.sample(delta);
      if (next !== level) {
        level = next;
        settings = resolveGuideSettings(level, windowObject.devicePixelRatio);
        canvas.dataset.guideQuality = level;
        if (!settings.animate) { settle(); return; }
        resize();
      }
    }
    lastStamp = stamp;
    const scroll = windowObject.scrollY || 0;
    velocity += (Math.min(1, Math.abs(scroll - lastScroll) / 60) - velocity) * 0.08;
    lastScroll = scroll;
    section += (measureSection() - section) * 0.18;
    pointer[0] += (pointerTarget[0] - pointer[0]) * 0.06;
    pointer[1] += (pointerTarget[1] - pointer[1]) * 0.06;
    draw();
    frames += 1;
    if (frames % 30 === 0) canvas.dataset.guideFrames = String(frames);
    frameHandle = windowObject.requestAnimationFrame(frame);
  }

  function start() {
    if (stopped || frameHandle || !settings.animate || documentObject.hidden) return;
    frameHandle = windowObject.requestAnimationFrame(frame);
  }

  function onResize() {
    resize();
    if (!frameHandle && !stopped) drawStill(true);
  }

  let stillHandle = 0;
  function scheduleStill() {
    if (frameHandle || stillHandle || stopped || settings.animate) return;
    stillHandle = windowObject.requestAnimationFrame(() => { stillHandle = 0; if (!stopped) drawStill(); });
  }

  function onPointer(event) {
    if (!(windowObject.innerWidth > 0) || !(windowObject.innerHeight > 0)) return;
    pointerTarget[0] = event.clientX / windowObject.innerWidth;
    pointerTarget[1] = event.clientY / windowObject.innerHeight;
  }

  function onVisibility() {
    if (documentObject.hidden) { cancel(); return; }
    if (!stopped && !settings.animate) drawStill(true);
    start();
  }

  function onContextLost(event) {
    event.preventDefault?.();
    stopped = true;
    cancel();
    canvas.dataset.guideState = 'fallback';
  }

  canvas.dataset.guideQuality = level;
  canvas.dataset.guideFrames = '0';
  canvas.addEventListener('webglcontextlost', onContextLost);
  windowObject.addEventListener('resize', onResize);
  windowObject.addEventListener('scroll', scheduleStill, { passive: true });
  windowObject.addEventListener('pointermove', onPointer, { passive: true });
  documentObject.addEventListener('visibilitychange', onVisibility);
  if (settings.animate) {
    canvas.dataset.guideState = 'live';
    resize();
    section = measureSection();
    draw();
    start();
  } else {
    settle();
  }

  return {
    disconnect() {
      stopped = true;
      cancel();
      if (stillHandle) windowObject.cancelAnimationFrame(stillHandle);
      stillHandle = 0;
      // The canvas keeps its context; a restart compiles a new program, so the old one is released.
      gl.deleteProgram(program);
      for (const shader of shaders) gl.deleteShader(shader);
      gl.deleteBuffer(buffer);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      windowObject.removeEventListener('resize', onResize);
      windowObject.removeEventListener('scroll', scheduleStill);
      layoutObserver?.disconnect();
      windowObject.removeEventListener('pointermove', onPointer);
      documentObject.removeEventListener('visibilitychange', onVisibility);
    }
  };
}
