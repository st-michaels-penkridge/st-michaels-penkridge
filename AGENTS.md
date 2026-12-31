# St Michael's Penkridge website - rules for every agent

This is the static website for St Michael's Church, Penkridge, built with Astro into plain HTML, CSS and JavaScript. Tobi and Will look after it. Every agent working in this repo follows these rules.

## The rebuild
The site is being rewritten in `src/`. Plan: https://claude.ai/artifact/TnzQuFCPS6PxCXhaywzip2
- `src/lib/church.ts` holds the church's facts and `src/lib/pages.ts` holds the page list. Change them there, never in a page.
- `src/styles/global.css` holds the design rules. Reuse its variables and classes. Styles for one component go in that component.
- `src/lib/live.ts` reads the dates and notices the office publishes from the members area, and `live-html.ts` turns them into HTML.
- `Photo.astro` shows a "coming soon" space until there is a church photo to put in it.
- `public/` is copied to the site as it is. Photos go in `src/assets/` so Astro can resize them.
- Every public address stays the same, such as `/visit.html`.
- Every file and function has one job, said in the comment at its top. If a change gives one a second job, put that in its own file.
- `src/scripts/members/` is the members area. `app.js` decides who sees what, `pages.js` lists the pages, each page has its own file, and `live.js` talks to Supabase. The tests swap `live.js` for made-up people in `tests/fake-members.js`, so both must offer the same functions.
- `site.css`, `buttons.js`, `fonts/`, `images/` and `graveyard/` in the top folder are left over from the old site. Nothing in `src/` uses them.

## The site
- The churchyard page loads the gravefindr widget from gravefindr.co.uk. Do not rebuild or restyle it.
- The PCC has approved the members area. Do not touch its config or any Supabase settings unless the task says so.
- Pages in `members/` always keep their `noindex` tag. Never add or remove `noindex` on public pages unless the plan says so.
- Do not change `CNAME`. Do not break the existing QR welcome popup.

## The four standards - every change meets all four

### 1. Fast
- Astro builds the pages, and visitors get plain HTML, CSS and very little JavaScript. No other frameworks, libraries or new dependencies.
- Write the least code that does the job cleanly. Readable beats clever: no golfed one-liners.
- Reuse existing classes, components and CSS variables before adding new ones. Delete any code you replace. No duplicate rules, unused selectors or inline styles.
- JavaScript only when HTML/CSS can't do it. No JS for layout.
- Images: photos under 250KB, `width` and `height` set, `loading="lazy"` on anything below the first screen.
- No new web fonts, third-party scripts or embeds unless the plan says so.

### 2. Legal (UK)
Agents flag legal issues. They never decide them. Tobi and the PCC sign off.
- Personal data: any form, sign-up or members feature must link to the privacy notice. Never add new data collection unless the plan says so.
- Cookies: anything that sets non-essential cookies or loads third-party embeds (maps, video, analytics, social widgets) gets flagged for cookie consent. Never add trackers.
- Accessibility (WCAG 2.2 AA): headings in order, a label on every input, visible focus states, text contrast of at least 4.5:1, everything usable by keyboard, meaningful alt text.
- Copyright: only use images and text the church owns or has permission for. Keep existing photo credits and licence notes (e.g. CC BY) intact.
- Photos of children or identifiable people: never add new ones unless the plan says consent is confirmed.

### 3. Errorless
- Valid HTML, no broken internal links, no console errors, no missing files.
- Works at 375px (phone) and desktop widths.
- `npm run dev` shows the site while you work. `npm test` builds and re-tests the whole site: HTML validity, links, and every page on a phone and a desktop (errors, missing files, images, accessibility, page weight, members pages hidden from Google). No task is ticked until it passes, and nothing reaches main unless the same tests pass again on GitHub.
- Never weaken, skip or delete a test to make it pass. Only Tobi changes `tests/site.config.mjs`.

### 4. Tasteful
- Match the existing design: same type scale, spacing, colours, buttons and components. The design notes in `.ai/PLAN.md` (written by Opus) take priority.
- Calm and dignified for a parish audience: generous whitespace, clear hierarchy, comfortable line lengths (about 60-75 characters).
- No gradients, glassmorphism, emoji icons, stock "AI" styling, auto-playing media or new pop-ups.
- Anything new should look like it was always part of the site.

## Facts about the church
- Never invent facts: addresses, postcodes, service times, fees, names, phone numbers, emails, giving links.
- If a fact is missing, leave the existing placeholder or add `<!-- TODO: what is needed -->` and mention it in your report.
- UK English in all site text.

## Working rules
- Do only the task you were given. No extra "improvements".
- Never commit, push or change git history. Tobi commits through GitHub Desktop.
- Never read or print `.env` files, keys or passwords.
- When you finish, report: files changed, what you did in one line each, anything you were unsure about.

## Workflow files
- `.ai/HANDOFF.md` - where the work stands (21 Nov 2026): branch, what changed, open items. Read it first.
- `.ai/PLAN.md` - the current plan, written by Opus in Claude Code (`/handoff`).
- `.ai/LOG.md` - one line per finished task, plus questions and legal flags for Tobi.
- `.claude/debt-log.md` - existing clean-up notes, if present.
