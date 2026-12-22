// Changing page is never a hard cut. The season's colour sweeps out of whatever was pressed until it covers the
// screen, and the next page appears from under it (public/arrive.js and global.css do that half).
// When the link is a photo that the next page opens with, the photo grows into place there instead.
const glide = 'cubic-bezier(0.23, 1, 0.32, 1)';

// In the browser's top layer, so it also covers the open menu
function cover(name: string) {
  const layer = document.createElement('div');
  layer.className = `cover ${name}`;
  layer.popover = 'manual';
  document.body.append(layer);
  layer.showPopover();
  return layer;
}

function go(href: string, how: 'sweep' | 'photo') {
  try {
    sessionStorage.setItem('arriving', how);
  } catch {
    // Storage is blocked, so the next page simply appears
  }
  location.href = href;
}

async function sweep(href: string, x: number, y: number) {
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const at = `at ${x}px ${y}px`;
  await cover('sweep').animate({ clipPath: [`circle(0px ${at})`, `circle(${far}px ${at})`] }, { duration: 420, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' }).finished;
  go(href, 'sweep');
}

async function openPhoto(href: string, photo: HTMLImageElement) {
  const { left, top, width, height } = photo.parentElement!.getBoundingClientRect();
  const layer = cover('photo');
  const frame = document.createElement('div');
  const copy = photo.cloneNode() as HTMLImageElement;
  // The same file the next page's heading asks for, so it is ready when that page opens
  copy.sizes = 'max(100vw, 150vh)';
  copy.loading = 'eager';
  frame.append(copy);
  layer.append(frame);

  const timing = { duration: 650, easing: glide, fill: 'forwards' } as const;
  layer.animate({ backgroundColor: ['rgb(255 255 255 / 0)', 'rgb(255 255 255 / 1)'] }, { ...timing, easing: 'ease' });
  // Ends exactly where PageHead.astro puts its photo
  copy.animate({ top: ['0%', '-8%'], height: ['100%', '116%'] }, timing);
  await frame.animate(
    { left: [`${left}px`, '0px'], top: [`${top}px`, '0px'], width: [`${width}px`, '100vw'], height: [`${height}px`, '78dvh'], borderRadius: ['6px', '0px'] },
    timing,
  ).finished;
  go(href, 'photo');
}

let leaving = false;
document.addEventListener('click', (event) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return;
  const to = new URL(link.href);
  const aPage = to.origin === location.origin && /(\/|\.html)$/.test(to.pathname);
  if (!aPage || (to.pathname === location.pathname && to.search === location.search)) return;

  event.preventDefault();
  if (leaving) return;
  leaving = true;
  const photo = link.closest('[data-life]') ? document.querySelector<HTMLImageElement>('[data-strip] .on img') : link.querySelector('img');
  if (photo?.offsetWidth) return void openPhoto(link.href, photo);
  // A link opened from the keyboard has no pointer, so the colour starts from the middle of the link
  const box = link.getBoundingClientRect();
  void sweep(link.href, event.detail ? event.clientX : box.left + box.width / 2, event.detail ? event.clientY : box.top + box.height / 2);
});

// The Back button can bring this page back exactly as it was left, covered over
addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  leaving = false;
  document.querySelectorAll('.cover').forEach((layer) => layer.remove());
});
