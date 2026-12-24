// Opening scene: everything in the hero falls from above the top edge of the screen and
// settles into its place, row by row, while the dotted terrain fades up behind it.
// Every animation ends in the element's normal state, and the split-up text is put
// back afterwards, so nothing here can leave the page hidden or rearranged.

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const FALL = 'cubic-bezier(.19,.78,.18,1)'; // quick drop, long soft landing

let played = false;

export function playHeroEntrance(delay = 0) {
  const hero = document.querySelector('.s-hero');
  // Skip it when the visitor lands further down the page, such as on #contact.
  if (played || !hero || reducedMotion.matches || !hero.animate || scrollY > innerHeight * .4) return;
  played = true;
  const title = splitWords(hero.querySelector('.s-hero__title'));
  const intro = splitWords(hero.querySelector('.s-hero__intro'));
  // [elements, delay from the left to the right screen edge, duration, blur, starting size]
  const cast = [
    [title.words, 650, 1750, 12, 1.12],
    [intro.words, 480, 1450, 0, 1],
    [hero.querySelectorAll('.s-hero__eyebrow, .s-hero__actions > *, .s-stats > div, .s-hero__scroll, .s-hero__meta > p'), 260, 1450, 0, 1],
  ].flatMap(([elements, sweep, duration, blur, scale]) => [...elements].map(element => {
    const box = element.getBoundingClientRect();
    return { element, box, wait: (box.left + box.width / 2) / innerWidth * sweep, duration, blur, scale };
  })).filter(item => item.box.height);

  // The lowest row lands first and the rest stack up above it, so nothing falls through
  // text that is already in place, and the headline arrives as the finish.
  const rows = [];
  cast.sort((a, b) => b.box.bottom - a.box.bottom).forEach(item => {
    const row = rows.at(-1);
    if (row && row.bottom - item.box.bottom < 12) row.items.push(item);
    else rows.push({ bottom: item.box.bottom, items: [item] });
  });
  const animations = rows.flatMap(({ items }, index) => items.map(({ element, box, wait, duration, blur, scale }) => {
    const soft = blur ? [{ filter: `blur(${blur}px)` }, { filter: 'blur(0)' }] : [];
    return element.animate([
      { opacity: 0, transform: `translateY(${-(box.bottom + 40)}px) scale(${scale})`, ...soft[0] },
      { opacity: 1, offset: .4 },
      { opacity: 1, transform: 'none', ...soft[1] },
    ], { delay: delay + index * 130 + wait, duration, easing: FALL, fill: 'backwards' });
  }));

  // Backdrop: the terrain brightens while the view eases back.
  animations.push(hero.querySelector('.s-hero__wave')?.animate(
    [{ opacity: 0, transform: 'scale(1.14)' }, { opacity: 1, transform: 'none' }],
    { delay, duration: 3200, easing: 'cubic-bezier(.25,.6,.2,1)', fill: 'backwards' },
  ));

  const running = animations.filter(Boolean);
  Promise.allSettled(running.map(animation => animation.finished)).then(() => { title.restore(); intro.restore(); });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) running.forEach(animation => animation.finish()); }, { once: true });
}

// Wraps each word in an inline block, keeping the spaces between them so lines break as before.
function splitWords(element) {
  if (!element) return { words: [], restore() {} };
  const original = [...element.childNodes];
  const words = [];
  let word = null;
  const pieces = [];
  const add = node => {
    if (!word) {
      word = document.createElement('span');
      word.className = 's-word';
      words.push(word);
      pieces.push(word);
    }
    word.append(node);
  };
  original.forEach(node => {
    // An accent such as the red full stop stays attached to the word before it.
    if (node.nodeType !== Node.TEXT_NODE) { add(node.cloneNode(true)); return; }
    node.textContent.split(/(\s+)/).filter(Boolean).forEach(part => {
      if (/^\s/.test(part)) { word = null; pieces.push(document.createTextNode(' ')); } else add(document.createTextNode(part));
    });
  });
  element.replaceChildren(...pieces);
  return {
    words,
    // If the text was replaced in the meantime, leave the newer text alone.
    restore() { if (words[0]?.parentNode === element) element.replaceChildren(...original); },
  };
}
