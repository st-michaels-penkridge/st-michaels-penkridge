// Movement as you scroll. It runs in script rather than CSS so that it works the same on iPhones.
// Pages mark what moves with data attributes, and nothing moves for people who ask their device for less motion.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

// Moving things by script always lags a finger a little, which shows as a shake, so on touch screens photos stay put
const touch = matchMedia('(hover: none)').matches;

// The height of the screen before the phone's toolbar slides away. Following every change of it would make the page jump
// under a finger, so it is only read again when the width changes too.
let screenWidth = innerWidth;
let screenHeight = innerHeight;

// Some browsers, such as the Google app on iPhones, make the whole page taller as their bars slide away, and even svh and
// lvh follow. A photo that fills the screen would then swell like a zoom, so touch screens hold on to the first heights.
const root = document.documentElement;
function holdHeights() {
  if (!touch) return;
  const ruler = document.createElement('div');
  ruler.style.position = 'absolute';
  ruler.style.visibility = 'hidden';
  root.append(ruler);
  for (const unit of ['svh', 'lvh']) {
    ruler.style.height = `100${unit}`;
    root.style.setProperty(`--${unit}`, `${ruler.getBoundingClientRect().height / 100}px`);
  }
  ruler.remove();
}
holdHeights();

addEventListener('resize', () => {
  if (touch && innerWidth === screenWidth) return;
  screenWidth = innerWidth;
  screenHeight = innerHeight;
  holdHeights();
});

const header = document.querySelector<HTMLElement>('[data-header]');
const headWords = document.querySelector<HTMLElement>(':is([data-hero], [data-head]) .wrap');
const drifting = all('[data-drift]');
const moments = all('[data-moment]');

function draw() {
  // The header is clear over the photo at the top of the page, and solid once the words on it would run underneath
  if (header && headWords) header.classList.toggle('solid', headWords.getBoundingClientRect().top < header.offsetHeight);
  if (still) return;

  if (touch) return;

  // Photos drift slower than the page
  for (const photo of drifting) {
    const band = photo.closest('section, [data-head]')!.getBoundingClientRect();
    if (band.bottom < 0 || band.top > innerHeight) continue;
    const through = clamp((innerHeight - band.top) / (innerHeight + band.height)) * 2 - 1;
    photo.style.transform = `translateY(${through * 7}%)`;
  }

  // Each moment of the morning dims and settles back as the next one slides over it
  moments.forEach((moment, i) => {
    const next = moments[i + 1];
    if (!next) return;
    const covered = clamp(1 - next.getBoundingClientRect().top / innerHeight);
    moment.style.setProperty('--covered', String(covered));
  });
}

// These wait, once their last line has been on screen, while the next part slides up over them.
// Each is the first thing in its parent, so the parent's top is where it started.
if (!still) {
  all('[data-stays]').forEach((part) => {
    part.style.position = 'sticky';
    const settle = () => part.style.setProperty('top', `${Math.min(0, screenHeight - part.offsetHeight)}px`);
    new ResizeObserver(settle).observe(part);
    addEventListener('resize', settle);
    // Going back to a link with the keyboard uncovers it
    part.addEventListener('focusin', ({ target }) => {
      if (!(target as HTMLElement).matches(':focus-visible')) return;
      const start = part.parentElement!.getBoundingClientRect().top + scrollY;
      const last = start + Math.max(0, part.offsetHeight - innerHeight);
      if (scrollY > last) scrollTo({ top: last, behavior: 'instant' });
    });
  });
}

let waiting = false;
function redraw() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => {
    waiting = false;
    draw();
  });
}
addEventListener('scroll', redraw, { passive: true });
addEventListener('resize', redraw);
draw();

// Headings, rows and cards below the first screen rise into place once
if (!still) {
  const arriving = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add('in');
        arriving.unobserve(target);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const item of all('[data-rise], .section :is(h2, .lead, .prose, .grid > *, .rows > li, .band)')) {
    if (item.getBoundingClientRect().top < innerHeight || item.parentElement?.closest('.rise')) continue;
    item.classList.add('rise');
    arriving.observe(item);
  }
}
