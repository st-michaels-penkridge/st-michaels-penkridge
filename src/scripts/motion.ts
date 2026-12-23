// Movement as you scroll. It runs in script rather than CSS so that it works the same on iPhones.
// Pages mark what moves with data attributes, and nothing moves for people who ask their device for less motion.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

const header = document.querySelector<HTMLElement>('[data-header]');
const headWords = document.querySelector<HTMLElement>(':is([data-hero], [data-head]) .wrap');
const hero = document.querySelector<HTMLElement>('[data-hero]');
const drifting = all('[data-drift]');
const moments = all('[data-moment]');
const years = document.querySelector<HTMLElement>('[data-years]');
const row = document.querySelector<HTMLElement>('[data-row]');
const number = document.querySelector<HTMLElement>('[data-row] [data-age="years"]');
// Without motion the row is swiped or scrolled by hand, so only then does it need to take the keyboard
if (row && !still) row.removeAttribute('tabindex');

// The row does its moving as the band arrives, and has the last photo in place by the time the band is mid-screen
function crossing(band: HTMLElement) {
  const under = header?.offsetHeight ?? 0;
  const spare = Math.max(1, innerHeight - under - band.offsetHeight);
  return { start: under + spare, end: under + spare * 0.5 };
}

function draw() {
  // The header is clear over the photo at the top of the page, and solid once the words on it would run underneath
  if (header && headWords) header.classList.toggle('solid', headWords.getBoundingClientRect().top < header.offsetHeight);
  if (still) return;

  // The home page photo zooms in while the church's name rises over it
  if (hero) {
    const zoom = clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));
    hero.style.setProperty('--zoom', String(zoom));
    hero.style.setProperty('--name', String(clamp((zoom - 0.1) / 0.45)));
  }

  // The row of photos moves sideways while its band crosses the screen
  if (years && row && number) {
    const { top, bottom } = years.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight) {
      const { start, end } = crossing(years);
      const along = clamp((start - top) / (start - end));
      const moved = along * (row.scrollWidth - innerWidth);
      row.style.transform = `translateX(${-moved}px)`;

      // The number goes with the row until its first figure is half off the page, then stays there while the photos arrive.
      // It settles level with the middle of them, or clear above them where they can't all fit beside it.
      const hold = number.offsetLeft + number.offsetWidth / 6;
      const away = clamp(moved / hold);
      const photos = [...row.querySelectorAll('figure')];
      const fits = innerWidth - (row.scrollWidth - photos[0].offsetLeft) >= (number.offsetWidth * 5) / 6;
      const frame = photos[0].querySelector('button')!;
      const lift = number.offsetTop - (fits ? frame.offsetTop + (frame.offsetHeight - number.offsetHeight) / 2 : photos[0].offsetTop - number.offsetHeight - 8);
      number.style.transform = `translate(${Math.max(0, moved - hold)}px, ${-away * lift}px)`;
      row.style.setProperty('--away', String(away));

      // With no mouse to point with, the photo you are on is the one nearest the middle of the screen
      const offCentre = photos.map((photo) => Math.abs(photo.offsetLeft + photo.offsetWidth / 2 - moved - innerWidth / 2));
      const nearest = Math.min(...offCentre);
      photos.forEach((photo, i) => photo.classList.toggle('on', offCentre[i] === nearest && nearest < photo.offsetWidth / 2));
    }
  }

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
    const settle = () => part.style.setProperty('top', `${Math.min(0, innerHeight - part.offsetHeight)}px`);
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

// Moving to a photo in the row with the keyboard scrolls the page to where that photo is in view
row?.addEventListener('focusin', ({ target }) => {
  if (still || !years) return;
  years.scrollLeft = 0;
  const photo = (target as HTMLElement).closest('figure');
  if (!photo || !(target as HTMLElement).matches(':focus-visible')) return;
  const along = clamp((photo.offsetLeft + photo.offsetWidth / 2 - innerWidth / 2) / (row.scrollWidth - innerWidth));
  const { start, end } = crossing(years);
  scrollTo({ top: years.offsetTop - start + along * (start - end), behavior: 'instant' });
});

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
