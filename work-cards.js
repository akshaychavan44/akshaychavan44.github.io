// Selected work. On wide screens every project sits in three staggered columns with the
// section title at the top of the first one; smaller screens keep the simple grid and its
// "View all projects" button. Once a good part of a card's space is on screen, its picture is
// uncovered from the bottom up, the text rises after it, and the device drifts slightly.

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 1000px)');
const DRIFT = 0.06; // how far a device lags behind the scroll

export function setupWorkCards(section) {
  if (!section) return;
  arrange(section);
  if (!reducedMotion.matches) animate(section);
}

function arrange(section) {
  const container = section.querySelector('.container');
  const head = section.querySelector('.s-head');
  const grid = section.querySelector('.s-work__grid');
  const more = section.querySelector('.s-work__more');
  const selected = [...grid.children];
  const others = [...more.children];
  const columns = document.createElement('div');
  columns.className = 's-work__columns';

  function layout() {
    [...selected, ...others].forEach(card => card.classList.remove('is-tall'));
    section.classList.toggle('is-wide', wide.matches);
    if (!wide.matches) {
      container.prepend(head);
      grid.append(...selected);
      more.append(...others);
      columns.remove();
      return;
    }
    const tracks = [0, 1, 2].map(() => {
      const track = document.createElement('div');
      track.className = 's-work__column';
      return track;
    });
    columns.replaceChildren(...tracks);
    container.prepend(columns);
    tracks[0].append(head);
    // Each project goes to the shortest column so far, so the columns end close together.
    // The stylesheet then stretches the pictures to close whatever difference is left.
    const heights = tracks.map(track => parseFloat(getComputedStyle(track).paddingTop) + (track.firstElementChild?.offsetHeight || 0));
    [...selected, ...others].forEach(card => {
      const shortest = heights.indexOf(Math.min(...heights));
      tracks[shortest].append(card);
      heights[shortest] += card.offsetHeight + parseFloat(getComputedStyle(tracks[shortest]).rowGap);
    });
    // A picture stretched well past its width shows a larger device that runs off the side.
    const tall = [...columns.querySelectorAll('.s-project__media')].filter(media => media.offsetHeight > media.offsetWidth * 1.2);
    tall.forEach(media => media.parentElement.classList.add('is-tall'));
  }
  wide.addEventListener('change', layout);
  layout();
}

function animate(section) {
  const cards = [...section.querySelectorAll('.s-project')];
  section.classList.add('is-animated');
  // The picture and the text arrive separately. A picture waits until enough of it is on
  // screen for the whole uncovering to be seen, however tall the card is.
  let waiting = cards.flatMap(card => {
    const media = card.querySelector('.s-project__media');
    const body = card.querySelector('.s-project__body');
    return [
      { target: card, box: media || body, enough: box => Math.min(box.height * .45, innerHeight * .35) },
      { target: body, box: body, enough: () => innerHeight * .1 },
    ];
  });
  function reveal() {
    waiting = waiting.filter(({ target, box, enough }) => {
      const bounds = box.getBoundingClientRect();
      if (!bounds.height || innerHeight - bounds.top < enough(bounds)) return true;
      target.classList.add('is-in');
      return false;
    });
  }
  // Keyboard focus can land on a card before it has scrolled in.
  section.addEventListener('focusin', event => {
    const card = event.target.closest('.s-project');
    if (card) [card, card.querySelector('.s-project__body')].forEach(element => element.classList.add('is-in'));
  });

  const devices = cards.map(card => card.querySelector('.s-laptop')).filter(Boolean);
  const calm = matchMedia('(max-width: 767px), (pointer: coarse)');
  let pending = false;
  function drift() {
    pending = false;
    reveal();
    devices.forEach(device => {
      const stage = device.parentElement.getBoundingClientRect();
      if (stage.bottom < -200 || stage.top > innerHeight + 200) return;
      const offset = calm.matches ? 0 : (stage.top + stage.height / 2 - innerHeight / 2) * DRIFT;
      device.style.translate = `0 ${offset.toFixed(1)}px`;
    });
  }
  const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(drift); } };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(section); // "View all projects" makes more cards appear
  drift();
}
