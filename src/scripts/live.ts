import { readEvents, readNotices, readPastNotices, readPictures, readSiteText } from '../lib/live';
import { eventList, nextEvent, noticeList, pastList, pictureList } from '../lib/live-html';

// If the database can't be reached, whatever the build wrote into the page stays
async function fill<T>(name: string, reading: () => Promise<T[]>, html: (rows: T[]) => string) {
  const list = document.querySelector<HTMLElement>(`[data-live="${name}"]`);
  if (!list) return;
  const rows = await reading().catch(() => null);
  if (!rows) return;
  list.innerHTML = html(rows);
  const section = list.closest<HTMLElement>('[data-live-section]');
  if (section) section.hidden = !rows.length;
  crop(list);
}

function crop(list: ParentNode) {
  for (const image of list.querySelectorAll<HTMLImageElement>('img[data-zoom]')) {
    const { x, y, zoom } = image.dataset;
    image.style.objectPosition = image.style.transformOrigin = `${x}% ${y}%`;
    image.style.scale = zoom!;
  }
}

crop(document);

fill('events', readEvents, eventList);
fill('next', readEvents, nextEvent);
fill('notices', readNotices, noticeList);
fill('pictures', readPictures, pictureList);
fill('past', readPastNotices, pastList);

const lines = document.querySelectorAll<HTMLElement>('[data-text]');
if (lines.length) {
  readSiteText()
    .then((rows) => {
      for (const line of lines) {
        const value = rows.find((row) => row.key === line.dataset.text)?.value;
        if (value) line.textContent = value;
      }
    })
    .catch(() => {});
}
