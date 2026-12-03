import { createPerfGuard } from './perf-guard.mjs';

// The light guide is one fixed full-screen stage behind the whole homepage. Loose strands gather into
// a loose band across the process and introduction, rise through the six project chapters,
// then fan out and approach the contact area with space between their paths.
export const GUIDE_SECTION_SELECTOR = 'main .hero, #angebot, .scene-principle, #projekte, .project-chapter, #rolle, #kontakt';
export const GUIDE_LINE_COUNT = 18;
// Detail pages have no homepage sections. There the whole journey of the strands is spread over the
// length of the page: loose at the top, gathered while reading, fanned out and meeting at the end.
export const GUIDE_DETAIL_SPAN = 11.3;
export function computeGuideProgress(scrollY, scrollHeight, viewportHeight) {
  const range = Number(scrollHeight) - Number(viewportHeight);
  if (!(range > 0)) return 0;
  return Math.min(1, Math.max(0, (Number(scrollY) || 0) / range));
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
uniform vec2 u_res; uniform float u_time; uniform float u_sec; uniform float u_vel; uniform float u_track; uniform float u_lines; uniform float u_detail; uniform float u_wash;
uniform vec2 u_ptr; uniform vec3 u_bg; uniform vec3 u_paper; uniform vec3 u_path; uniform vec3 u_mark; uniform vec3 u_deep;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
float sec(float a, float b){ return clamp((u_sec-a)/max(b-a,1e-3),0.,1.); }
void main(){
  vec2 uv = gl_FragCoord.xy / u_res; float asp = u_res.x/u_res.y; vec2 p = vec2((uv.x-.5)*asp, uv.y-.5);
  if (u_wash > .5) {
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
  float glow = 0., core = 0., pulseGlow = 0., markGlow = 0.;
  for (int i = 0; i < ${GUIDE_LINE_COUNT}; i++) {
    float fi = float(i);
    if (fi >= u_lines) { break; }
    float r = hash(vec2(fi, 3.1));
    float far = hash(vec2(fi, 7.7)); far *= far;
    float group = mod(fi, 3.) - 1.;
    float wild = (r - .5)*.9 + .2*sin(p.x*(1.6+r*2.) + fi*1.7 + u_time*(.15+r*.2)) + .1*sin(p.x*4.1 - fi + u_time*.3);
    float braid = chW*.035*sin(p.x*3.5 + group*2.1 + u_time*.4 + u_sec*2.2);
    float lane = fi / (u_lines - 1.) - .5;
    float bundle = strandY + .24*lane + .015*(r-.5) + .035*sin(p.x*1.3 + u_time*.2) + group*split + braid + chW*mix(-.08, .08, cs)*p.x;
    float y = mix(wild, bundle, order);
    float yfan = (fi/(u_lines - 1.) - .5)*.72 * mix(1., clamp(1. - (uv.x - .15)*.85, .30, 1.), conv);
    y = mix(y, yfan, fan);
    vec2 d2 = vec2(p.x - (u_ptr.x-.5)*asp, p.y - (u_ptr.y-.5)); y += .03*exp(-dot(d2,d2)*18.)*(1. - order*.5);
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
  vec3 col = mix(u_paper*.99, u_paper*1.012, uv.y*.7 + .08*fbm(p*1.5 + u_time*.02));
  col = mix(col, mix(u_path, u_deep, .5), clamp(glow*.02*quiet, 0., .18));
  col = mix(col, u_deep, (1. - exp(-core*.8))*.6*quiet);
  col = mix(col, mix(u_deep, u_bg, .5), clamp(pulseGlow*.6*quiet, 0., .7));
  col = mix(col, u_mark, clamp(markGlow*.9*quiet, 0., .8));
  vec2 meet = vec2((uv.x-.98)*asp, uv.y-.5);
  col = mix(col, u_path, conv * .22 * exp(-dot(meet, meet)*30.));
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
  const locations = { res: uniform('u_res'), time: uniform('u_time'), sec: uniform('u_sec'), vel: uniform('u_vel'), track: uniform('u_track'), lines: uniform('u_lines'), ptr: uniform('u_ptr') };
  const sections = [...documentObject.querySelectorAll(GUIDE_SECTION_SELECTOR)];
  const detail = !documentObject.querySelector('body[data-home-page]');
  gl.uniform1f(uniform('u_detail'), detail ? 1 : 0);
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

  const measureSection = () => (detail
    ? computeGuideProgress(windowObject.scrollY, documentObject.documentElement.scrollHeight, windowObject.innerHeight) * GUIDE_DETAIL_SPAN
    : computeGuideSection(sections.map((element) => element.getBoundingClientRect()), windowObject.innerHeight * 0.5));

  function resize() {
    // Zoom or another monitor changes the device pixel ratio.
    settings = resolveGuideSettings(level, windowObject.devicePixelRatio);
    const ratio = computeGuideRatio(settings.pixelRatio, canvas.clientWidth, canvas.clientHeight);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl.viewport(0, 0, width, height);
  }

  function draw() {
    gl.uniform2f(locations.res, canvas.width, canvas.height);
    gl.uniform1f(locations.time, seconds);
    gl.uniform1f(locations.sec, section);
    gl.uniform1f(locations.vel, velocity);
    gl.uniform1f(locations.track, resolveGuideTrack(getTrack ? getTrack() : -1, section));
    gl.uniform1f(locations.lines, settings.lineCount);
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
    const key = `${next.toFixed(2)}|${resolveGuideTrack(getTrack ? getTrack() : -1, next).toFixed(2)}`;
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
