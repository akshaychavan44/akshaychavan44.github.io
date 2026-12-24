// Education timeline: a rail that fills as the page scrolls. Each entry appears,
// and its dot fills, when the line reaches it, so they arrive one by one.
// Without JavaScript or with reduced motion, every entry is simply visible.

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// The line's tip sits this far down the screen while scrolling.
const TIP = 0.7;

export function setupEduTimeline(list) {
  if (!list || reducedMotion.matches) return;
  const rows = [...list.children].map(row => ({ row, dot: row.querySelector('.s-edu__dot') }));
  let pending = false;

  function update() {
    pending = false;
    const bounds = list.getBoundingClientRect();
    if (!bounds.height) return;
    const tip = innerHeight * TIP;
    const progress = Math.min(Math.max((tip - bounds.top) / bounds.height, 0), 1);
    list.style.setProperty('--edu-progress', progress.toFixed(4));
    rows.forEach(({ row, dot }) => {
      const reached = dot.getBoundingClientRect().top <= tip;
      row.classList.toggle('is-reached', reached);
      // Once shown, an entry stays, so scrolling back up never leaves blanks.
      if (reached) row.classList.add('is-shown');
    });
  }
  const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(update); } };

  list.classList.add('is-animated');
  // Keyboard focus can land on an entry before the line gets there.
  list.addEventListener('focusin', event => event.target.closest('.s-edu__row')?.classList.add('is-shown'));
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(document.querySelector('main'));
  reducedMotion.addEventListener('change', () => list.classList.toggle('is-animated', !reducedMotion.matches));
  update();
}
