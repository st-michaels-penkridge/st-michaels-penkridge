// How the dates, notices and pictures the office publishes look on the page. The build writes these into the pages so
// Google can read them, and src/scripts/live.ts refreshes them in the browser, so there is only one version of each.
import { type ChurchEvent, type Notice, type Picture, project } from './live';

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text: string) => text.replace(/[&<>"']/g, (character) => entities[character]);

const dayAndMonth = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

const facebook = 'https://www.facebook.com/penkridgeparishchurch';

export function eventList(events: ChurchEvent[]): string {
  if (!events.length) return `<li><p>Nothing in the diary just now. New dates go up here as soon as they're fixed, and on the <a href="${facebook}">parish Facebook page</a>.</p></li>`;
  return events
    .map((event) => {
      const time = event.start_time?.slice(0, 5);
      const weekday = dayAndMonth(event.starts_on, { weekday: 'long' });
      return `<li>
  <time datetime="${escape(event.starts_on)}${time ? `T${escape(time)}` : ''}"><strong>${dayAndMonth(event.starts_on, { day: 'numeric' })}</strong> ${dayAndMonth(event.starts_on, { month: 'long' })}</time>
  <div><h3>${escape(event.title)}</h3><p>${weekday}${time ? ` at ${escape(time)}` : ''}. ${escape(event.summary)}</p></div>
</li>`;
    })
    .join('');
}

/** The next date in the diary, as a link for the top of the home page */
export const nextEvent = ([event]: ChurchEvent[]): string =>
  event ? `<a href="/events.html">Coming up: ${escape(event.title)}, ${dayAndMonth(event.starts_on, { weekday: 'long', day: 'numeric', month: 'long' })}</a>` : '';

export const noticeList = (notices: Notice[]): string =>
  notices.length
    ? notices.map((notice) => `<li><h3>${escape(notice.title)}</h3><p>${escape(notice.body)}</p></li>`).join('')
    : `<li><p>No notices just now. See <a href="/events.html">What's on</a> for services and events.</p></li>`;

export const pastList = (notices: Notice[]): string =>
  notices
    .map((notice) => `<li><time datetime="${escape(notice.show_until!)}">${dayAndMonth(notice.show_until!, { day: 'numeric', month: 'long', year: 'numeric' })}</time><div><h3>${escape(notice.title)}</h3><p>${escape(notice.body)}</p></div></li>`)
    .join('');

// The browser applies the crop the office chose, because the security policy blocks styles written into HTML
export const pictureList = (pictures: Picture[]): string =>
  pictures
    .map((picture) => {
      const file = `${project}/storage/v1/object/public/notice-board/${encodeURIComponent(picture.path)}`;
      const crop = `data-x="${Number(picture.focus_x)}" data-y="${Number(picture.focus_y)}" data-zoom="${Number(picture.zoom)}"`;
      return `<li><figure><a href="${file}" data-shape="${escape(picture.shape)}"><img src="${file}" alt="${escape(picture.alt)}" width="800" height="1000" loading="lazy" ${crop}></a>${picture.caption && `<figcaption>${escape(picture.caption)}</figcaption>`}</figure></li>`;
    })
    .join('');
