// Experience: a red thread unrolls from the full stop of the heading and grows with the
// scroll. It passes the first job, turns back under it, sweeps across to the second job on
// the other side, and runs out of the section into the red panel below.
// Without JavaScript the jobs are plain rows; with reduced motion the thread is simply drawn.

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 767px)');
const SVG = 'http://www.w3.org/2000/svg';
const SAMPLES = 480;
const SIDEWAYS = 0.3; // how much scrolling a sideways stretch takes, compared with a downward one
const START = 0.76; // where down the screen the tip is when the thread starts...
const END = 0.6; // ...and when it leaves the section

export function setupExperienceThread(section) {
  const container = section?.querySelector('.container');
  const jobs = section ? [...section.querySelectorAll('.s-job')] : [];
  if (jobs.length !== 2) return; // the route below is drawn for two jobs

  const svg = add(container, 'svg', 's-thread');
  svg.setAttribute('aria-hidden', 'true');
  const track = add(svg, 'path', 's-thread__track');
  const line = add(svg, 'path', 's-thread__line');
  const knots = jobs.map(() => add(svg, 'circle', 's-thread__knot'));
  const tip = add(svg, 'circle', 's-thread__tip');
  tip.setAttribute('r', 7);
  section.classList.add('is-threaded');

  let route = null;
  let grown = 0; // the share of the scroll distance that is drawn so far
  let frame = 0;
  let previous = 0;

  function measure() {
    const { points, stops, top, bottom } = plan(section, container, jobs);
    const d = rounded(points, narrow.matches ? 40 : 90);
    track.setAttribute('d', d);
    line.setAttribute('d', d);
    const length = line.getTotalLength();
    // The tip should keep level with the reader, so scrolling is shared out by how far each
    // stretch goes down, plus a little for going sideways.
    const samples = [];
    let effort = 0;
    for (let i = 0; i <= SAMPLES; i++) {
      const { x, y } = line.getPointAtLength(length * i / SAMPLES);
      const last = samples.at(-1);
      if (last) effort += Math.abs(y - last.y) + Math.abs(x - last.x) * SIDEWAYS;
      samples.push({ x, y, effort });
    }
    knots.forEach((knot, i) => {
      knot.setAttribute('cx', stops[i].x);
      knot.setAttribute('cy', stops[i].y);
      knot.setAttribute('r', 7);
    });
    const reached = stops.map(stop => {
      const distance = sample => Math.hypot(sample.x - stop.x, sample.y - stop.y);
      return samples.reduce((best, sample) => distance(sample) < distance(best) ? sample : best).effort / effort;
    });
    route = { length, samples, effort, reached, top, bottom };
    line.style.strokeDasharray = `${length} ${length}`;
    draw();
    schedule();
  }

  function draw() {
    const { length, samples, effort, reached } = route;
    const share = grown * effort;
    let i = samples.findIndex(sample => sample.effort >= share);
    if (i < 1) i = 1;
    const [a, b] = [samples[i - 1], samples[i]];
    const between = b.effort > a.effort ? Math.min((share - a.effort) / (b.effort - a.effort), 1) : 1;
    line.style.strokeDashoffset = length * (1 - (i - 1 + between) / SAMPLES);
    tip.setAttribute('cx', a.x + (b.x - a.x) * between);
    tip.setAttribute('cy', a.y + (b.y - a.y) * between);
    knots.forEach((knot, k) => knot.classList.toggle('is-reached', grown >= reached[k] - .004));
  }

  function step(now) {
    frame = 0;
    const top = container.getBoundingClientRect().top;
    const from = innerHeight * START;
    const distance = route.bottom - route.top + innerHeight * (START - END);
    const target = reducedMotion.matches ? 1 : Math.min(Math.max((from - top - route.top) / distance, 0), 1);
    const elapsed = Math.min(now - previous, 50);
    previous = now;
    // Ease towards the scroll position, so wheel steps come out as one smooth pull.
    grown = reducedMotion.matches || Math.abs(target - grown) < .0005 ? target : grown + (target - grown) * (1 - Math.exp(-elapsed / 140));
    draw();
    jobs.forEach((job, i) => {
      // A job arrives with the thread, or at the latest when it is well up the screen.
      // Once shown it stays, so scrolling back never leaves blanks.
      const bounds = job.getBoundingClientRect();
      if (grown >= route.reached[i] - .1 || bounds.top < innerHeight * .5) job.classList.add('is-shown');
    });
    if (grown !== target) schedule();
  }
  function schedule() { if (!frame && route) { frame = requestAnimationFrame(step); } }

  addEventListener('scroll', schedule, { passive: true });
  new ResizeObserver(measure).observe(section);
  narrow.addEventListener('change', measure);
  reducedMotion.addEventListener('change', schedule);
  document.fonts?.ready.then(measure);
}

function add(parent, name, className) {
  const element = document.createElementNS(SVG, name);
  element.setAttribute('class', className);
  parent.append(element);
  return element;
}

// Layout position inside the container, ignoring any animation that is still moving the element.
function place(element, container) {
  let left = 0;
  let top = 0;
  for (let node = element; node && node !== container; node = node.offsetParent) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return { left, top, right: left + element.offsetWidth, bottom: top + element.offsetHeight };
}

// Corner points of the route, in container coordinates.
function plan(section, container, jobs) {
  const stopMark = place(section.querySelector('.s-title .s-accent'), container);
  const [first, second] = jobs.map(job => ({
    head: place(job.querySelector('.s-job__head'), container),
    role: place(job.querySelector('.s-job__role'), container),
    body: place(job.querySelector('.s-job__body'), container),
  }));
  const width = container.offsetWidth;
  const bottom = container.offsetHeight + parseFloat(getComputedStyle(section).paddingBottom) + 8;
  // The red full stop sits on the baseline, near the bottom right of its box.
  const size = parseFloat(getComputedStyle(section.querySelector('.s-title')).fontSize);
  const start = { x: (stopMark.left + stopMark.right) / 2, y: (stopMark.top + stopMark.bottom) / 2 + size * .3 };
  const between = (Math.max(first.head.bottom, first.body.bottom) + Math.min(second.head.top, second.body.top)) / 2;
  const level = role => role.top + parseFloat(getComputedStyle(jobs[0].querySelector('.s-job__role')).lineHeight) / 2;

  if (narrow.matches) {
    const left = 7;
    const right = width - 7;
    const under = first.head.top - 42;
    const turn = Math.min(start.x + 90, right);
    return {
      top: start.y, bottom,
      points: [start, { x: turn, y: start.y }, { x: turn, y: under }, { x: left, y: under }, { x: left, y: between }, { x: right, y: between }, { x: right, y: bottom }],
      stops: [{ x: left, y: level(first.role) }, { x: right, y: level(second.role) }],
    };
  }
  const lane = (first.body.right + first.head.left) / 2; // between description and name
  const edge = second.head.left / 2; // left of the second name
  const exit = (second.head.right + second.body.left) / 2;
  const loop = Math.min(first.head.bottom + 44, between - 48); // the turn under the first name
  const under = second.head.bottom + 44;
  return {
    top: start.y, bottom,
    points: [
      start, { x: lane, y: start.y }, { x: lane, y: loop }, { x: width - 8, y: loop }, { x: width - 8, y: between },
      { x: edge, y: between }, { x: edge, y: under }, { x: exit, y: under }, { x: exit, y: bottom },
    ],
    stops: [{ x: lane, y: level(first.role) }, { x: edge, y: level(second.role) }],
  };
}

// Joins the corner points with straight stretches and large round bends.
function rounded(points, largest) {
  const parts = [`M${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const into = Math.hypot(corner.x - before.x, corner.y - before.y);
    const out = Math.hypot(after.x - corner.x, after.y - corner.y);
    const radius = Math.min(largest, into / 2, out / 2);
    const towards = (from, length, share) => `${(corner.x + (from.x - corner.x) / (length || 1) * share).toFixed(1)} ${(corner.y + (from.y - corner.y) / (length || 1) * share).toFixed(1)}`;
    // .448 of the radius from the corner makes the bend a quarter circle.
    parts.push(`L${towards(before, into, radius)}`, `C${towards(before, into, radius * .448)} ${towards(after, out, radius * .448)} ${towards(after, out, radius)}`);
  }
  const last = points.at(-1);
  parts.push(`L${last.x} ${last.y}`);
  return parts.join('');
}
