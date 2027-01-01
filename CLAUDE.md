# Portfolio — project notes for Claude

Personal portfolio for Akshay Chavan. Vanilla HTML/CSS/JS built with Vite. No framework, no tests for the public site.
Live: https://akshaychavan44githubio.vercel.app (repo: akshaychavan44/akshaychavan44.github.io, branch `main`; Vercel builds it to `dist` on every push, see `vercel.json`). GitHub Pages also serves the repo, but as unbuilt source that cannot run, so a script at the top of `index.html` forwards https://akshaychavan44.github.io to the Vercel site. Check the live site on Vercel, in a browser.

## Commands
- `npm run dev` — dev server at http://localhost:5173 (`.claude/launch.json` uses 127.0.0.1:5174).
- `npm run build` / `npm run preview` — production build to `dist/` (gitignored).
- `node tests/admin-api.mjs <url>` — checks the local admin API against a running dev server.

## Where content lives (check before editing)
- **`public/content.json`** — profile text, contact/social links, résumé, and all **projects** (`projects[]`, with `visible` flags). Rendered by `portfolio-content.js`.
- **`index.html`** — static markup for **Experience**, **Education**, **About**, **Skills** and the hero. Skills lane items are read from the HTML, not from JSON. Edit these directly.
- Local admin studio (`admin.html`, `login.html`, `admin.js`, `login.js`) edits `content.json` through a dev-server-only API defined in `vite.config.mjs`. It is excluded from the build. Credentials live in the git-ignored `.local/`.

Sections in order: hero (`#home`), `#projects`, `#skills`, `#experience`, `#about`, `#education`, `#cta`, `#contact`.

## CSS
Stylesheets are loaded in this order and **later files win**: `styles.css` → `responsive.css` → `presentation.css` → `portfolio-motion.css` → `section-theme.css` → `studio.css`. `studio.css` is the current design system (`.s-*` classes, dark/light panels). Much of the older CSS is legacy; when a style does not apply, look in `studio.css` first. Mobile breakpoint is `max-width:767px`. `main > section` is full-screen on desktop; the mobile block at the end of `studio.css` lets sections fit their content.

## JS
`main.js` is the entry. It loads content, then `script.js`, then `stacking.js` (header tone per section, in-page links, scroll reveals). Motion and cursor helpers: `portfolio-motion.js`, `minimal-cursor.js`, `hero-wave.js` (dots react to mouse/touch), `nav-letter-flip.js`. `hero-entrance.js` is the opening scene: hero words and lines fall from above the screen, lowest row first, and the split-up text is restored afterwards (skipped for reduced motion and deep links). `edu-timeline.js` fills the Education rail and reveals entries on scroll. `work-cards.js` lays out Selected work: from 1000px wide it moves every project into three staggered columns (no "View all" button); below that the grid and button remain. It also runs the curtain reveal: a picture uncovers bottom to top over about 1.8s, 1.5s on a phone (`--curtain-time` in `studio.css`), starting only when enough of it is on screen. `experience-thread.js` draws the red thread in `#experience`: it starts at the heading's full stop, passes both jobs (which mirror each other in `studio.css`) and grows with the scroll. Its route is planned for exactly two jobs; with any other number it is left out. `letter-form.js` runs the "Dear Akshay" letter in `#contact`: there is no server, so it opens Gmail / the mail app / WhatsApp with the letter already written. `letter-seal.js` plays first: the letter slides into a copy of the envelope, is postmarked and flies off, then `#letterSealed` takes its place (reduced motion skips straight there). Keep the scene well under 5 seconds, or browsers block the new tab and visitors must use the button. `#contact` plus the one-line footer are sized to fill exactly one desktop screen (`--footer-height` in `studio.css`); `footerDescription` in `content.json` is no longer shown.

## Rules for this repo
- **Never invent portfolio facts** (stats, dates, years, roles, claims). Use what is in `content.json` / `index.html`, or ask the owner first. Show the source facts when drafting copy.
- Preview PNG/JPG files in the repo root and `tmp/` are local screenshots, not site assets. Do not delete or commit new ones unprompted.
- Do not commit `.local/`, `.env*`, `dist/` or `vite*.log` (already ignored). `.claude/` is local tool config and is currently untracked.
- Commit and push only when asked.
- When changing layout, check it at phone width (about 390px) as well as desktop.
