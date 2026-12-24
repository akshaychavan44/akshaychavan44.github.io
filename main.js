import { contentReady } from './portfolio-content.js';
import { setupNameIntro } from './portfolio-motion.js';
import { setupMinimalCursor } from './minimal-cursor.js';
import { setupHeroWave } from './hero-wave.js';

setupMinimalCursor();
setupHeroWave(document.querySelector('.s-hero__wave'));

// Refresh starts a fresh visit at the introduction, rather than the last chapter.
if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
  history.scrollRestoration = 'manual';
  history.replaceState(history.state, '', `${location.pathname}${location.search}#home`);
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

const revealPortfolio = setupNameIntro();
contentReady.then(async () => {
  await import('./script.js');
  const { setupStacking } = await import('./stacking.js');
  const { setupEduTimeline } = await import('./edu-timeline.js');
  const { setupExperienceThread } = await import('./experience-thread.js');
  const { setupLetterForm } = await import('./letter-form.js');
  const { setupWorkCards } = await import('./work-cards.js');
  setupWorkCards(document.getElementById('projects'));
  setupStacking();
  setupExperienceThread(document.getElementById('experience'));
  setupEduTimeline(document.querySelector('.s-edu'));
  setupLetterForm(document.getElementById('letterForm'));
}).finally(revealPortfolio);
