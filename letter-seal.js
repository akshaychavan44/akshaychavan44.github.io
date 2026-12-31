// The sealing scene for the "Dear Akshay" letter: the page shrinks into the envelope,
// the flap folds shut, a dated postmark lands and the envelope flies off the screen.
// The scene uses a copy of the page's envelope, placed around the real letter, so the
// layout never moves. Everything temporary is removed again when it ends.

const POSTMARK = `<svg class="s-seal__postmark" viewBox="0 0 200 90" fill="none" stroke="currentColor" stroke-width="2.4">
  <circle cx="45" cy="45" r="41"/><circle cx="45" cy="45" r="28" stroke-width="1.6"/>
  <path id="postmarkArc" d="M14 45a31 31 0 0 1 62 0" stroke="none"/>
  <text font-size="10"><textPath href="#postmarkArc" startOffset="50%" text-anchor="middle" data-city></textPath></text>
  <text x="45" y="49" text-anchor="middle" font-size="11" data-date></text>
  <path d="M93 24q9-8 18 0t18 0 18 0 18 0 18 0M93 39q9-8 18 0t18 0 18 0 18 0 18 0M93 54q9-8 18 0t18 0 18 0 18 0 18 0M93 69q9-8 18 0t18 0 18 0 18 0 18 0"/>
</svg>`;

// Layout position inside `host`. Offsets ignore transforms, so tilted pieces measure true.
function boxWithin(host, element) {
  let left = 0;
  let top = 0;
  for (let node = element; node && node !== host; node = node.offsetParent) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}

// Phones hide the envelope, so there it rises over the foot of the letter instead.
function envelopeBox(host, envelope, page) {
  if (envelope.offsetParent) return boxWithin(host, envelope);
  const width = Math.min(page.width, 420);
  const height = Math.round(width / 1.75);
  return { left: page.left + (page.width - width) / 2, top: page.top + page.height - height, width, height };
}

/** Plays the scene and leaves `host` with the class `is-sealed`, which hides the letter. */
export async function sealLetter(host, letter, envelope) {
  const animations = [];
  const play = (element, keyframes, duration, easing, delay = 0) => {
    const animation = element.animate(keyframes, { duration, easing, delay, fill: 'both' });
    animations.push(animation);
    return animation.finished;
  };
  const playAll = (elements, ...args) => Promise.all(elements.map(element => play(element, ...args)));
  const resting = element => getComputedStyle(element).transform;

  const page = boxWithin(host, letter);
  const box = envelopeBox(host, envelope, page);
  const risesIn = !envelope.offsetParent;

  const back = document.createElement('div');
  back.className = 's-seal__back';
  back.innerHTML = '<span class="s-seal__flap"></span>';
  const front = envelope.cloneNode(true);
  front.classList.add('s-seal__front');
  front.insertAdjacentHTML('beforeend', POSTMARK);
  front.querySelector('[data-city]').textContent = envelope.querySelector('.s-envelope__place').textContent.split(',')[0].trim().toUpperCase();
  front.querySelector('[data-date]').textContent = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase();
  const pieces = [back, front];
  pieces.forEach(piece => {
    piece.setAttribute('aria-hidden', 'true');
    Object.assign(piece.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  });
  const flap = back.firstElementChild;
  const postmark = front.querySelector('.s-seal__postmark');

  // The page scales from its centre, so every stop is the distance between two centres.
  const x = box.left + box.width / 2 - (page.left + page.width / 2);
  const y = box.top + box.height / 2 - (page.top + page.height / 2);
  const scale = `scale(${(box.width * 0.88) / page.width}, ${(box.height * 0.8) / page.height})`;
  const above = `translate(${x}px, ${y - box.height}px) ${scale}`;
  const inside = `translate(${x}px, ${y}px) ${scale}`;
  const flapOpen = 'perspective(700px) rotateX(0deg)';
  const flapShut = 'perspective(700px) rotateX(-90deg)';

  try {
    host.classList.add('is-sealing');
    host.append(...pieces);
    front.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    // 1. The ink fades, then the page shrinks above the envelope while its flap opens.
    await Promise.all([
      playAll([...letter.children], [{ opacity: 1 }, { opacity: 0 }], 240, 'ease'),
      ...(risesIn ? [playAll(pieces, [{ opacity: 0, translate: '0 48px' }, { opacity: 1, translate: '0 0' }], 420, 'cubic-bezier(.22,1,.36,1)')] : []),
    ]);
    await Promise.all([
      ...pieces.map(piece => play(piece, [{ transform: resting(piece) }, { transform: 'none' }], 500, 'cubic-bezier(.22,1,.36,1)')),
      play(flap, [{ transform: flapShut }, { transform: flapOpen }], 420, 'ease-out', 200),
      play(letter, [{ transform: resting(letter) }, { transform: above }], 760, 'cubic-bezier(.7,0,.2,1)'),
    ]);
    // 2. It drops inside and the flap folds shut.
    await play(letter, [{ transform: above }, { transform: inside }], 520, 'cubic-bezier(.5,0,.3,1)');
    await play(flap, [{ transform: flapOpen }, { transform: flapShut }], 260, 'ease-in');
    host.classList.add('is-sealed');
    // 3. The postmark lands and the envelope takes the knock.
    await play(postmark, [
      { opacity: 0, transform: 'rotate(-16deg) scale(2.1)' },
      { opacity: 1, transform: 'rotate(-9deg) scale(1)' },
    ], 220, 'cubic-bezier(.6,0,1,.6)');
    await playAll(pieces, [{ transform: 'none' }, { transform: 'translateY(6px) scale(.985)' }, { transform: 'none' }], 240, 'ease-out');
    // 4. It leans back, then flies off past the right edge of the screen.
    const exit = document.documentElement.clientWidth - front.getBoundingClientRect().left + 80;
    await playAll(pieces, [
      { transform: 'none' },
      { transform: 'translate(-28px, 4px) rotate(-3deg)', offset: 0.3 },
      { transform: `translate(${exit}px, ${-box.height * 0.9}px) rotate(13deg)` },
    ], 950, 'cubic-bezier(.6,0,.7,.4)', 220);
  } finally {
    host.classList.add('is-sealed');
    host.classList.remove('is-sealing');
    pieces.forEach(piece => piece.remove());
    animations.forEach(animation => animation.cancel());
  }
}
