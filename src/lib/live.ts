// What the parish office publishes from the members area: dates, notices, pinned pictures and a few lines of text.
// The build writes these into the pages so Google can read them, and src/scripts/live.ts refreshes them in the browser.
// Both use the functions below, so there is only one version of each piece of HTML.

export const project = 'https://stqfkdwxexrdwqvjhizh.supabase.co';
// This key is public by design. The database's own rules decide what it can read.
export const key = 'sb_publishable_TCvsk5QRMml5RV5M5urXDA_0c-ycHN9';

export interface ChurchEvent { starts_on: string; start_time: string | null; title: string; summary: string }
export interface Notice { title: string; body: string; show_until: string | null }
export interface Picture { path: string; alt: string; caption: string; shape: string; zoom: number; focus_x: number; focus_y: number }
export interface SiteText { key: string; value: string }

async function read<T>(table: string, query: Record<string, string>): Promise<T[]> {
  const response = await fetch(`${project}/rest/v1/${table}?${new URLSearchParams(query)}`, {
    headers: { apikey: key },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`${table}: HTTP ${response.status}`);
  return response.json();
}

/** Today in Penkridge, as 2026-12-25 */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

const showingNow = () => ({
  published: 'is.true',
  show_from: `lte.${today()}`,
  or: `(show_until.is.null,show_until.gte.${today()})`,
  order: 'show_from.desc',
});

export const readEvents = () =>
  read<ChurchEvent>('events', { select: 'starts_on,start_time,title,summary', published: 'is.true', starts_on: `gte.${today()}`, order: 'starts_on.asc,start_time.asc', limit: '12' });
export const readNotices = () => read<Notice>('notices', { select: 'title,body,show_until', ...showingNow(), limit: '5' });
export const readPictures = () => read<Picture>('board_pictures', { select: 'path,alt,caption,shape,zoom,focus_x,focus_y', ...showingNow(), limit: '3' });
export const readPastNotices = () =>
  read<Notice>('notices', { select: 'title,body,show_until', published: 'is.true', keep: 'is.true', show_until: `lt.${today()}`, order: 'show_until.desc', limit: '30' });
export const readSiteText = () => read<SiteText>('site_text', { select: 'key,value' });

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = (text: string) => text.replace(/[&<>"']/g, (character) => entities[character]);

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

/**
 * For the build: if the members database can't be reached, carry on and let the browser fill the list in.
 * The build that goes live sets REQUIRE_LIVE, so it stops instead of publishing pages with the dates missing.
 */
export async function orEmpty<T>(reading: Promise<T[]>): Promise<T[]> {
  try {
    return await reading;
  } catch (error) {
    if (import.meta.env.REQUIRE_LIVE) throw error;
    console.warn(`Live content left out of this build. ${error}`);
    return [];
  }
}
