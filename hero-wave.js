// Animated dotted terrain behind the hero: a perspective grid of points whose
// height follows layered sine waves plus a soft central dome. Plain Canvas 2D.
// The dots react to the visitor: they part around the mouse or finger, get
// carried along by quick moves, and ripple outwards from a click or tap, then
// spring back. Untouched, the terrain looks exactly as it always has.
// Pauses when the hero is off screen or the tab is hidden; draws one still
// frame for reduced-motion users.

const CAMERA_HEIGHT = 2.4;
const NEAR = 1.6;
const FAR = 13;
const WORLD_WIDTH = 22;

// Interaction feel. Distances are CSS pixels, times are seconds.
const STIFFNESS = 58;      // pull back to the resting place
const DAMPING = 7.5;       // below critical, so dots wobble a little as they settle
const PUSH = 72;           // how far a dot right under the pointer moves aside
const CARRY = 5.5;         // how strongly a moving pointer drags dots with it
const RIPPLE_SPEED = 560;
const RIPPLE_LIFE = 1.3;
const RIPPLE_WIDTH = 70;
const RIPPLE_FORCE = 4200;
const FLATTEN = 1.7;       // ripples are ellipses, so they lie on the terrain

function heightAt(x, z, t) {
  const swell = 0.32 * Math.sin(x * 0.55 + t * 0.6) + 0.22 * Math.sin(z * 0.9 - t * 0.9) + 0.12 * Math.sin((x + z) * 1.3 + t * 0.4);
  const dx = x;
  const dz = z - 6.5;
  const dome = 1.5 * Math.exp(-(dx * dx * 0.55 + dz * dz * 0.35));
  return swell + dome;
}

export function setupHeroWave(canvas) {
  if (!canvas?.getContext) return;
  const context = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // The canvas sits behind the hero text, so the whole hero listens for it.
  const surface = canvas.closest('section') || canvas;
  let width = 0;
  let height = 0;
  let columns = 0;
  let rows = 0;
  let frame = 0;
  let visible = false;
  let previousTime = 0;
  const start = performance.now();

  // Each dot's displacement and velocity, as [x, y, vx, vy] per dot.
  let motion = new Float32Array(0);
  let moving = false;
  const pointer = { active: false, x: 0, y: 0, vx: 0, vy: 0, time: 0 };
  let ripples = [];

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Fewer points on small screens keeps the frame cost low on phones.
    columns = width < 700 ? 56 : 96;
    rows = width < 700 ? 34 : 46;
    if (motion.length !== columns * rows * 4) motion = new Float32Array(columns * rows * 4);
    draw(reducedMotion.matches ? 0 : (performance.now() - start) / 1000, 0);
  }

  function draw(t, step) {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    const horizon = height * 0.5;
    const focal = Math.max(width, height * 1.2) * 0.62;
    const centerX = width / 2;
    const reach = width < 700 ? 130 : 200;
    const simulate = step > 0 && (pointer.active || ripples.length > 0 || moving);
    let energy = 0;
    for (let j = rows - 1; j >= 0; j--) {
      const z = NEAR + (j / (rows - 1)) * (FAR - NEAR);
      const depth = 1 - (z - NEAR) / (FAR - NEAR);
      const alpha = 0.08 + depth * 0.62;
      const size = 0.6 + depth * 1.5;
      // Distant dots move less, which keeps the perspective believable.
      const give = 0.35 + depth * 0.65;
      const resting = `rgba(245,245,242,${alpha.toFixed(3)})`;
      context.fillStyle = resting;
      for (let i = 0; i < columns; i++) {
        const x = (i / (columns - 1) - 0.5) * WORLD_WIDTH;
        const y = heightAt(x, z, t);
        let screenX = centerX + (x / z) * focal;
        let screenY = horizon + ((CAMERA_HEIGHT - y) / z) * focal * 0.55;
        // The margin keeps dots just outside the canvas ready to be pushed into it.
        if (screenX < -60 || screenX > width + 60 || screenY > height + 60) continue;
        const k = (j * columns + i) * 4;
        if (simulate) {
          let forceX = 0;
          let forceY = 0;
          if (pointer.active) {
            const dx = screenX - pointer.x;
            const dy = screenY - pointer.y;
            const distance = Math.hypot(dx, dy);
            if (distance < reach) {
              const falloff = (1 - distance / reach) ** 2;
              const push = (PUSH * STIFFNESS * falloff * give) / (distance || 1);
              forceX += dx * push + pointer.vx * CARRY * falloff * give;
              forceY += dy * push + pointer.vy * CARRY * falloff * give;
            }
          }
          for (const ripple of ripples) {
            const dx = screenX - ripple.x;
            const dy = (screenY - ripple.y) * FLATTEN;
            const distance = Math.hypot(dx, dy);
            const offset = Math.abs(distance - ripple.age * RIPPLE_SPEED);
            if (offset < RIPPLE_WIDTH) {
              const strength = (RIPPLE_FORCE * (1 - offset / RIPPLE_WIDTH) * (1 - ripple.age / RIPPLE_LIFE) * give) / (distance || 1);
              forceX += dx * strength;
              forceY += dy * strength;
            }
          }
          const vx = motion[k + 2] + (forceX - STIFFNESS * motion[k] - DAMPING * motion[k + 2]) * step;
          const vy = motion[k + 3] + (forceY - STIFFNESS * motion[k + 1] - DAMPING * motion[k + 3]) * step;
          motion[k + 2] = vx;
          motion[k + 3] = vy;
          motion[k] += vx * step;
          motion[k + 1] += vy * step;
          energy = Math.max(energy, Math.abs(motion[k]) + Math.abs(motion[k + 1]) + (Math.abs(vx) + Math.abs(vy)) * 0.1);
        }
        screenX += motion[k];
        screenY += motion[k + 1];
        if (screenX < -4 || screenX > width + 4 || screenY > height + 4) continue;
        // A displaced dot lights up a little, then fades back as it settles.
        const lift = simulate ? Math.min(Math.hypot(motion[k], motion[k + 1]) / 45, 1) : 0;
        if (lift > 0.03) {
          const lit = size * (1 + lift * 0.7);
          context.fillStyle = `rgba(245,245,242,${(alpha + (1 - alpha) * lift * 0.75).toFixed(3)})`;
          context.fillRect(screenX, screenY, lit, lit);
          context.fillStyle = resting;
        } else context.fillRect(screenX, screenY, size, size);
      }
    }
    if (simulate) {
      moving = energy > 0.05;
      // Settled: drop the last invisible fraction so the terrain rests exactly in place.
      if (!moving && !pointer.active && !ripples.length) motion.fill(0);
    }
  }

  function loop(now) {
    // A capped step keeps the springs stable after a slow frame.
    const step = Math.min((now - (previousTime || now)) / 1000, 1 / 30);
    previousTime = now;
    ripples.forEach(ripple => { ripple.age += step; });
    ripples = ripples.filter(ripple => ripple.age < RIPPLE_LIFE);
    draw((now - start) / 1000, step);
    // The pointer's speed fades unless new moves arrive.
    const fade = Math.exp(-step * 9);
    pointer.vx *= fade;
    pointer.vy *= fade;
    frame = requestAnimationFrame(loop);
  }
  function play() {
    if (frame || !visible || document.hidden || reducedMotion.matches) return;
    previousTime = 0;
    frame = requestAnimationFrame(loop);
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    release();
  }

  function place(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    const x = clientX - bounds.left;
    const y = clientY - bounds.top;
    const now = performance.now();
    const elapsed = (now - pointer.time) / 1000;
    if (pointer.active && elapsed > 0) {
      const limit = value => Math.max(-1400, Math.min(1400, value));
      // Blend with the previous speed: raw per-event speeds are jittery.
      pointer.vx += (limit((x - pointer.x) / Math.max(elapsed, 0.004)) - pointer.vx) * 0.35;
      pointer.vy += (limit((y - pointer.y) / Math.max(elapsed, 0.004)) - pointer.vy) * 0.35;
    } else {
      pointer.vx = 0;
      pointer.vy = 0;
    }
    Object.assign(pointer, { active: true, x, y, time: now });
  }
  function release() { pointer.active = false; }
  function ripple() {
    // Bound simultaneous ripples during rapid taps.
    if (ripples.length >= 5) ripples.shift();
    ripples.push({ x: pointer.x, y: pointer.y, age: 0 });
  }

  // Mouse and pen use pointer events. Touch uses touch events, because browsers cancel
  // a finger's pointer events once it scrolls; these stay passive, so scrolling is untouched.
  surface.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') place(event.clientX, event.clientY); }, { passive: true });
  surface.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') return;
    place(event.clientX, event.clientY);
    ripple();
  }, { passive: true });
  surface.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') release(); });
  surface.addEventListener('touchstart', event => {
    release();
    place(event.touches[0].clientX, event.touches[0].clientY);
    ripple();
  }, { passive: true });
  surface.addEventListener('touchmove', event => place(event.touches[0].clientX, event.touches[0].clientY), { passive: true });
  surface.addEventListener('touchend', release);
  surface.addEventListener('touchcancel', release);
  window.addEventListener('blur', release);

  new ResizeObserver(resize).observe(canvas);
  // Off screen: stop drawing.
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) play(); else pause(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) { pause(); motion.fill(0); ripples = []; draw(0, 0); } else play();
  });
}
