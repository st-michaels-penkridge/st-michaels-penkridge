// What the parish office publishes from the members area: dates, notices, pinned pictures and a few lines of text.
// The build and the browser both read it here. live-html.ts turns it into HTML.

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
