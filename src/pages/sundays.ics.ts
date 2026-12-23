import type { APIRoute } from 'astro';
import { church } from '../lib/church';

// Holy Communion every Sunday except the third, for people's own calendars.
// TODO: confirm service pattern with Greg
const lines = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  "PRODID:-//St Michael's Penkridge//Sundays//EN",
  'BEGIN:VTIMEZONE',
  'TZID:Europe/London',
  'BEGIN:DAYLIGHT',
  'DTSTART:19700329T010000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'TZOFFSETFROM:+0000',
  'TZOFFSETTO:+0100',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'DTSTART:19701025T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0000',
  'END:STANDARD',
  'END:VTIMEZONE',
  'BEGIN:VEVENT',
  'UID:sundays@stmichaelspenkridge.co.uk',
  'DTSTAMP:20261222T000000Z',
  'DTSTART;TZID=Europe/London:20261227T103000',
  'DTEND;TZID=Europe/London:20261227T120000',
  'RRULE:FREQ=MONTHLY;BYDAY=1SU,2SU,4SU,5SU',
  "SUMMARY:Holy Communion at St Michael's",
  `LOCATION:${church.address.street}\\, ${church.address.town} ${church.address.postcode}`,
  'END:VEVENT',
  'END:VCALENDAR',
];

export const GET: APIRoute = () => new Response(`${lines.join('\r\n')}\r\n`);
