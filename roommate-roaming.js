/* Viewport-space locomotion for the roommate in the active section.
 * Translation is independent of the artwork's joint and face animation.
 */
(() => {
  'use strict';
  const home = document.querySelector('#hero-roommates');
  if (!home || !document.querySelector('#worlds')?.hidden) return;
  const terminal = home.querySelector('#playground');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'roommate-roaming-layer';
  layer.setAttribute('role', 'group');
  layer.setAttribute('aria-label', '当前区段的 AI 室友');
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const travelSpeed = {walk: 32, run: 86, jump: 82, fly: 62};
  const profiles = {
    claude:   {modes: ['walk', 'walk', 'run', 'jump', 'fly'], rest: [1800, 4200]},
    gpt:      {modes: ['fly', 'fly', 'fly', 'jump', 'walk', 'run'], rest: [1100, 2800]},
    deepseek: {modes: ['walk', 'walk', 'jump', 'fly'], rest: [1400, 3300]}
  };
  const actors = [...home.querySelectorAll('.hero-roommate-node')].map(node => ({
    node, button: node.querySelector('button'), profile: profiles[node.dataset.roommate],
    x: 0, y: 0, w: 0, h: 0, bumpTime: 0, blockedTime: 0, path: null, action: 'idle', wait: 0,
    hold: 0, hover: false, focused: false, recall: false, recallTime: 0, recallTarget: null, lastMode: '', direction: 1
  }));

  const sectionRoommates = {'#home': 'deepseek', '#projects': 'gpt', '#about': 'claude', '#connect': 'claude'};
  let visibleActor;
  let frame = 0, previous = 0, obstacles = [], geometryDirty = true;
  let lastGeometry = 0, viewportTop = 12, scrollTimer = 0;
  const nav = document.querySelector('.site-nav');
  const obstacleSelector = '.site-nav, #playground, .hero-copy a, main button:not(.hero-roommate-button), main summary, main input, main textarea, .project-card a, .project-card .project-media, .about-portrait, .connect-card';
  // Text is measured as actual line fragments, including nested inline
  // spans. Empty space between lettered blocks remains traversable.
  const textNodes = [];
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (/\S/.test(t.data) && !t.parentElement.closest('[hidden], .sr-only, #playground, .hero-roommate-node, .project-media, svg, script, style'))
      textNodes.push(t);
  }
  const footer = document.querySelector('.site-footer');
  if (footer) {
    const walker = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (/\S/.test(walker.currentNode.data)) textNodes.push(walker.currentNode);
  }
  const range = document.createRange();
  const visibleRect = r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  const rectData = (r, kind) => ({left:r.left, right:r.right, top:r.top, bottom:r.bottom, kind});
  const separation = (x, y, a, r) => Math.max(
    r.left - (x + a.w / 2), x - a.w / 2 - r.right,
    r.top - (y + a.h / 2), y - a.h / 2 - r.bottom
  );
  // A little breathing room also accounts for animated limbs and body lean.
  const collision = (x, y, a, r) =>
    separation(x, y, a, r) < (r.kind === 'text' ? 13 : 10);


  function bounds(a) {
    const top = viewportTop;
    return {
      left: a.w / 2 + 12, right: Math.max(a.w / 2 + 12, innerWidth - a.w / 2 - 12),
      top: a.h / 2 + top, bottom: Math.max(a.h / 2 + top, innerHeight - a.h / 2 - 14)
    };
  }
  function confine(a, p) {
    const b = bounds(a);
    return {x: clamp(p.x, b.left, b.right), y: clamp(p.y, b.top, b.bottom)};
  }
  function getDock(a) {
    const b = bounds(a);
    if (a.node.dataset.roommate === 'deepseek') {
      const panel = terminal.getBoundingClientRect();
      // Start beside the full-height console, or above it in the stacked layout.
      const x = panel.left > innerWidth / 3 ? panel.left - a.w / 2 - 24 : b.right;
      const y = panel.left > innerWidth / 3 ? mix(b.top, b.bottom, .76) : panel.top - a.h / 2 - 20;
      return confine(a, {x, y});
    }
    return {x: b.right, y: mix(b.top, b.bottom, .76)};
  }
  function nearestOpenSpot(a, ideal) {
    const b = bounds(a);
    const x = clamp(ideal.x, b.left, b.right);
    const y = clamp(ideal.y, b.top, b.bottom);
    let nearest = null;
    let bestDistance = Infinity;
    function consider(x, y) {
      const point = {x, y};
      const gap = distance(point, ideal);
      if (gap >= bestDistance || !clearAt(a, point)) return;
      nearest = point;
      bestDistance = gap;
    }
    consider(x, y);
    if (bestDistance === 0) return nearest;
    const columns = Math.ceil((b.right - b.left) / 28) || 1;
    const rows = Math.ceil((b.bottom - b.top) / 28) || 1;
    for (let row = 0; row <= rows; row++) {
      const cy = mix(b.top, b.bottom, row / rows);
      consider(x, cy);
      for (let column = 0; column <= columns; column++) {
        const cx = mix(b.left, b.right, column / columns);
        consider(cx, cy);
        if (row === 0) consider(cx, y);
      }
    }
    return nearest;
  }

  function recallDock(a) {
    if (a.recallTarget && clearAt(a, a.recallTarget)) return a.recallTarget;
    return a.recallTarget = nearestOpenSpot(a, getDock(a));
  }

  function placeInView(a, ideal, delay) {
    // Recover even if no unobstructed flight path exits the current rectangle.
    const point = nearestOpenSpot(a, ideal);
    if (!point) return false;
    Object.assign(a, point);
    a.blockedTime = 0;
    rest(a, delay);
    return true;
  }
  function refreshGeometry() {
    viewportTop = Math.max(12, (nav?.getBoundingClientRect().bottom || 0) + 12);
    obstacles = [...document.querySelectorAll(obstacleSelector)]
      .filter(el => !el.closest('[hidden]') && el.getClientRects().length)
      .map(el => el.getBoundingClientRect())
      .filter(visibleRect)
      .map(r => rectData(r, 'control'));
    for (const text of textNodes) {
      const owner = text.parentElement;
      if (!owner || owner.closest('[hidden], .sr-only') || !owner.getClientRects().length) continue;
      const closed = owner.closest('details:not([open])');
      if (closed && !owner.closest('summary')) continue;
      if (!visibleRect(owner.getBoundingClientRect()) || getComputedStyle(owner).visibility === 'hidden') continue;
      range.setStart(text, text.data.search(/\S/));
      range.setEnd(text, text.data.trimEnd().length);
      for (const r of range.getClientRects()) if (visibleRect(r)) obstacles.push(rectData(r, 'text'));
    }
    if (visibleActor) {
      visibleActor.w = visibleActor.node.offsetWidth;
      visibleActor.h = visibleActor.node.offsetHeight;
    }
    geometryDirty = false;
  }
  function clearAt(a, p) {
    const b = bounds(a);
    if (p.x < b.left - .1 || p.x > b.right + .1 || p.y < b.top - .1 || p.y > b.bottom + .1) return false;
    return !obstacles.some(r => collision(p.x, p.y, a, r));
  }

  // Ground travel has a short acceleration and deceleration; flight takes a
  // soft curved route, while jumping follows a single ballistic-looking arc.
  function point(path, t) {
    let progress = t;
    if (path.mode === 'fly') progress = smooth(t);
    else if (path.mode === 'walk' || path.mode === 'run') progress = t < .13
      ? (t * t / .26) / .87
      : t > .87 ? 1 - ((1 - t) ** 2 / .26) / .87 : (t - .065) / .87;
    let y = mix(path.from.y, path.to.y, progress);
    if (path.mode === 'fly') y += Math.sin(Math.PI * t) * path.arc;
    else if (path.mode === 'jump') y -= 4 * t * (1 - t) * path.arc;
    return {x: mix(path.from.x, path.to.x, progress), y};
  }
  function makePath(a, target, mode) {
    const from = {x: a.x, y: a.y};
    const length = distance(from, target);
    const duration = Math.max(mode === 'jump' ? 820 : 900, length / travelSpeed[mode] * 1000);
    const ceiling = Math.max(0, Math.min(from.y, target.y) - bounds(a).top - 2);
    const arc = mode === 'jump' ? Math.min(ceiling, random(27, 51))
      : mode === 'fly' ? -Math.min(ceiling, random(12, 36)) : 0;
    return {from, to: target, mode, duration, elapsed: 0, arc};
  }
  function usable(a, path) {
    // If scrolling moved a control under a roommate, allow it to escape
    // the intersection, but never enter a new blocked area.
    let escaped = clearAt(a, path.from);
    const steps = Math.max(14, Math.ceil((distance(path.from, path.to) + Math.abs(path.arc) * 2) / 12));
    for (let i = 1; i <= steps; i++) {
      const p = point(path, i / steps);
      const clear = clearAt(a, p);
      if (escaped && !clear) return false;
      if (clear) escaped = true;
    }
    return escaped && clearAt(a, path.to);
  }
  // Instead of running through a line of text, sometimes approach its
  // clearance boundary, decelerate, then react with a small recoil.
  function textRebound(a, intended) {
    if (intended.mode === 'jump' || !clearAt(a, intended.from)) return null;
    const steps = Math.max(14, Math.ceil(distance(intended.from, intended.to) / 9));
    let last = intended.from;
    for (let i = 1; i <= steps; i++) {
      const p = point(intended, i / steps);
      if (!clearAt(a, p)) {
        const text = obstacles.find(r => r.kind === 'text' && collision(p.x, p.y, a, r));
        if (!text || distance(intended.from, last) < 45) return null;
        const rebound = makePath(a, last, intended.mode);
        rebound.arc = 0;
        rebound.bump = true;
        return usable(a, rebound) ? rebound : null;
      }
      last = p;
    }
    return null;
  }
  function bump(a) {
    a.bumpTime = 360;
    a.node.classList.add('is-bumping');
    rest(a, 420);
  }
  function setAction(a, action, duration = 1000) {
    if (a.action !== action) {
      a.action = action;
      a.node.dataset.action = action;
    }
    a.node.style.setProperty('--action-duration', duration + 'ms');
  }
  function start(a, path) {
    a.path = path;
    a.lastMode = path.mode;
    a.direction = path.to.x < a.x ? -1 : 1;
    a.node.style.setProperty('--travel-direction', a.direction);
    setAction(a, path.mode, path.duration);
  }
  function rest(a, ms = random(...a.profile.rest)) {
    a.path = null;
    a.wait = ms;
    setAction(a, 'idle');
  }
  function choosePath(a) {
    const b = bounds(a), dock = a.recall ? recallDock(a) : null;
    const choices = a.profile.modes.filter(mode => mode !== a.lastMode);
    // Most new destinations come from the whole viewport, not from the dock.
    let rebound = null;
    for (let attempt = 0; attempt < 64; attempt++) {
      if (attempt === 10 && rebound && Math.random() < .55) { start(a, rebound); return; }
      const mode = attempt < 40 ? choices[Math.floor(random(0, choices.length))] : 'fly';
      let target;
      if (a.recall && dock && attempt < 28) {
        target = dock;
        if (attempt > 12) target = confine(a, {x: mix(a.x, dock.x, .50) + random(-45, 45), y: mix(a.y, dock.y, .50) + random(-70, 25)});
      } else if (mode === 'fly') {
        target = {x: random(b.left, b.right), y: random(b.top, b.bottom)};
      } else {
        const dir = Math.random() < .5 ? -1 : 1;
        const travel = mode === 'jump' ? random(53, 96) : mode === 'run' ? random(100, 230) : random(65, 150);
        target = confine(a, {x: a.x + dir * travel, y: a.y + random(-14, 14)});
      }
      if (distance(a, target) < (a.recall ? 12 : 50)) continue;
      const path = makePath(a, target, a.recall || !clearAt(a, a) ? 'fly' : mode);
      if (path.mode === 'jump' && path.arc < 18) continue;
      if (!usable(a, path)) {
        if (!a.recall && !rebound && attempt < 10) rebound = textRebound(a, path);
        continue;
      }
      start(a, path);
      return;
    }
    if (rebound) { start(a, rebound); return; }
    rest(a, random(400, 800));
  }
  function render(a) {
    a.node.style.transform = 'translate3d(' + (a.x - a.w / 2).toFixed(2) + 'px,' + (a.y - a.h / 2).toFixed(2) + 'px,0)';
    // During a fast scroll, text can move under an actor in one frame.
    // Fade the actor, never the typography; at contact it is fully hidden.
    let gap = Infinity;
    for (const r of obstacles) gap = Math.min(gap, separation(a.x, a.y, a, r));
    const opacity = smooth(clamp((gap - 5) / 8, 0, 1));
    a.node.style.setProperty('--roam-opacity', opacity.toFixed(3));
    a.node.classList.toggle('is-text-occluded', opacity < .95);
  }

  function advanceActor(a, dt) {
    a.hold = Math.max(0, a.hold - dt);
    a.bumpTime = Math.max(0, a.bumpTime - dt);
    if (a.bumpTime === 0) a.node.classList.remove('is-bumping');
    if (a.recall) {
      a.recallTime -= dt;
      if (a.recallTime <= 0) {a.recall = false; a.recallTarget = null;}
    }
    const obstructed = !clearAt(a, a);
    const wasObstructed = a.node.classList.contains('is-yielding');
    a.node.classList.toggle('is-yielding', obstructed);
    if (obstructed) {
      a.hold = 0;
      a.blockedTime += dt;
      if (!wasObstructed && !a.path) a.wait = 0;
      if (a.blockedTime >= 550) {
        a.blockedTime = 0;
        if (placeInView(a, a, 400)) {
          a.node.classList.remove('is-yielding');
          render(a);
          return;
        }
      }
    } else a.blockedTime = 0;
    if (!obstructed && (a.hover || a.focused || a.hold > 0 && !a.recall)) {
      render(a);
      return;
    }
    if (a.path) {
      const p = a.path;
      p.elapsed = Math.min(p.duration, p.elapsed + dt);
      const next = point(p, p.elapsed / p.duration);
      // A newly expanded menu or scrolling must not be traversed.
      if (!clearAt(a, next) && clearAt(a, a)) {
        bump(a);
      } else {
        Object.assign(a, confine(a, next));
        if (p.elapsed >= p.duration) {
          if (a.recall && a.recallTarget && distance(a, a.recallTarget) < 20) {
            a.recall = false;
            a.recallTarget = null;
            rest(a, 4700);
          } else if (p.bump) bump(a);
          else rest(a, a.recall ? 50 : a.action === 'jump' ? 450 : undefined);
        }
      }
    } else {
      a.wait -= dt;
      if (a.recall && a.recallTarget && distance(a, a.recallTarget) < 20) { a.recall = false; a.recallTarget = null; rest(a, 4700); }
      else if (a.wait <= 0) choosePath(a);
    }
    render(a);
  }

  function tick(now) {
    const dt = previous ? Math.min(45, now - previous) : 0;
    previous = now;
    const a = visibleActor;
    if (geometryDirty || now - lastGeometry > 800) {
      refreshGeometry();
      if (a.path && !clearAt(a, a.path.to)) rest(a, 0);
      lastGeometry = now;
    }
    advanceActor(a, dt);
    frame = requestAnimationFrame(tick);
  }

  function updateViewport() {
    const section = nav.querySelector('.nav-links a[aria-current="location"]')?.hash || '#home';
    const next = actors.find(a => a.node.dataset.roommate === sectionRoommates[section]);
    const changed = next !== visibleActor;
    layer.hidden = !next;
    if (changed) {
      if (visibleActor) {
        visibleActor.node.hidden = true;
        visibleActor.hover = false;
        visibleActor.focused = false;
      }
      visibleActor = next;
      if (!next) return;
      next.node.hidden = false;
      next.node.dataset.action = 'idle';
      next.node.classList.remove('is-yielding', 'is-bumping');
      next.recall = false;
      next.hold = 0;
      next.bumpTime = 0;
    }
    const a = visibleActor;
    if (!a) return;
    refreshGeometry();
    a.recallTarget = null;
    if (changed || preference.matches || !clearAt(a, a)) {
      const dock = getDock(a);
      if (!placeInView(a, changed || preference.matches ? dock : a, 1400)) {
        Object.assign(a, dock);
        rest(a, 0);
      }
    }
    a.node.classList.toggle('is-yielding', !clearAt(a, a));
    render(a);
  }

  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    const quiet = document.hidden || scrollTimer !== 0;
    layer.classList.toggle('is-scrolling', scrollTimer !== 0);
    layer.classList.toggle('is-motion-paused', quiet || preference.matches);
    if (quiet) return;
    updateViewport();
    if (visibleActor && !preference.matches) frame = requestAnimationFrame(tick);
  }

  for (const a of actors) {
    const stop = () => { if (a === visibleActor) { a.recall = false; a.recallTarget = null; rest(a, 350); } };
    a.button.addEventListener('pointerenter', () => { a.hover = true; stop(); });
    a.button.addEventListener('pointerleave', () => { a.hover = false; a.wait = 600; });
    a.button.addEventListener('focusin', () => { a.focused = a.button.matches(':focus-visible'); stop(); });
    a.button.addEventListener('focusout', () => { a.focused = false; a.wait = 600; });
    a.button.addEventListener('pointerdown', () => { a.focused = false; stop(); });
  }
  window.addEventListener('yubai:roommate-line', ({detail}) => {
    const a = actors.find(a => a.node.dataset.roommate === detail?.id);
    if (!a || a !== visibleActor) return;
    // Replies during a group recall must not strand a character mid-route.
    if (!a.recall) { rest(a, 900); a.hold = 2300; }
  });
  window.addEventListener('yubai:roommates-chat-start', () => {
    const a = visibleActor;
    if (!a || preference.matches) return;
    geometryDirty = true;
    a.recall = true;
    a.recallTime = 12000;
    a.recallTarget = null;
    a.hold = 0;
    a.focused = false;
    rest(a, 0);
  });
  document.addEventListener('visibilitychange', sync);
  preference.addEventListener('change', sync);
  window.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      scrollTimer = 0;
      sync();
    }, 160);
    sync();
  }, {passive: true});
  window.addEventListener('resize', () => requestAnimationFrame(sync), {passive: true});
  function layoutChanged() {
    geometryDirty = true;
    if (preference.matches) sync();
  }
  document.addEventListener('toggle', layoutChanged, true);
  document.fonts?.ready.then(layoutChanged);

  document.body.append(layer);
  for (const a of actors) {
    a.node.hidden = true;
    layer.append(a.node);
  }
  sync();
})();
