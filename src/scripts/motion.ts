// Movement as you scroll. It runs in script rather than CSS so that it works the same on iPhones.
// Pages mark what moves with data attributes, and nothing moves for people who ask their device for less motion.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

const header = document.querySelector<HTMLElement>('[data-header]');
const head = document.querySelector<HTMLElement>('[data-hero], [data-head]');
const hero = document.querySelector<HTMLElement>('[data-hero]');
const drifting = all('[data-drift]');
const moments = all('[data-moment]');
const years = document.querySelector<HTMLElement>('[data-years]');
const row = document.querySelector<HTMLElement>('[data-row]');
const number = document.querySelector<HTMLElement>('[data-row] [data-age="years"]');
// Without motion the row is swiped or scrolled by hand, so only then does it need to take the keyboard
if (row && !still) row.removeAttribute('tabindex');

function draw() {
  // The header is clear over the photo at the top of the page, and solid after it
  if (header && head) header.classList.toggle('solid', head.getBoundingClientRect().bottom < header.offsetHeight + 8);
  if (still) return;

  // The home page photo zooms in while the church's name rises over it
  if (hero) {
    const zoom = clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));
    hero.style.setProperty('--zoom', String(zoom));
    hero.style.setProperty('--name', String(clamp((zoom - 0.1) / 0.45)));
  }

  // Scrolling down moves the row of photos sideways, and each photo drifts a little inside its frame
  if (years && row && number) {
    const { top, bottom } = years.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight) {
      const along = clamp(-top / Math.max(1, years.offsetHeight - innerHeight));
      const moved = along * (row.scrollWidth - innerWidth);
      row.style.transform = `translateX(${-moved}px)`;

      // The number goes with the row until its first figure is half off the page, then stays there while the photos arrive.
      // It settles level with the middle of them, or clear above them where they can't all fit beside it.
      const hold = number.offsetLeft + number.offsetWidth / 6;
      const away = clamp(moved / hold);
      const photos = [...row.querySelectorAll('figure')];
      const fits = innerWidth - (row.scrollWidth - photos[0].offsetLeft) >= (number.offsetWidth * 5) / 6;
      const frame = photos[0].querySelector('button')!;
      const lift = number.offsetTop - (fits ? frame.offsetTop + (frame.offsetHeight - number.offsetHeight) / 2 : frame.offsetTop - number.offsetHeight - 16);
      number.style.transform = `translate(${Math.max(0, moved - hold)}px, ${-away * lift}px)`;
      row.style.setProperty('--away', String(away));

      // With no mouse to point with, the photo you are on is the one nearest the middle of the screen
      const fromMiddle = photos.map((photo) => Math.abs(photo.offsetLeft + photo.offsetWidth / 2 - moved - innerWidth / 2));
      const nearest = fromMiddle.indexOf(Math.min(...fromMiddle));
      photos.forEach((photo, i) => photo.classList.toggle('on', i === (along === 1 && !fits ? photos.length - 1 : nearest)));

      for (const photo of row.querySelectorAll<HTMLElement>('img')) {
        const frame = photo.parentElement!.getBoundingClientRect();
        const across = clamp((frame.left + frame.width / 2) / innerWidth - 0.5, -0.7, 0.7);
        photo.style.setProperty('--drift', `${across * -10}%`);
      }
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

// Moving to a photo in the row with the keyboard scrolls the page to where that photo is in view
row?.addEventListener('focusin', ({ target }) => {
  if (still || !years) return;
  row.parentElement!.scrollLeft = 0;
  const photo = (target as HTMLElement).closest('figure');
  if (!photo || !(target as HTMLElement).matches(':focus-visible')) return;
  const along = clamp((photo.offsetLeft + photo.offsetWidth / 2 - innerWidth / 2) / (row.scrollWidth - innerWidth));
  scrollTo({ top: years.offsetTop + along * (years.offsetHeight - innerHeight), behavior: 'instant' });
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
