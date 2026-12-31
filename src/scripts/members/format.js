// How dates, times and names are written across the members area, always in Penkridge's own time

export const TZ = 'Europe/London';

export function dayLong(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
}
export function dayShort(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
}
export function time(iso) {
  return new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}
// "2026-11-08" as a date on its own, with no time zone shift
export function plainDate(ymd, opts) {
  const p = String(ymd).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', opts || { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
export function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function today() {
  return ymd(new Date());
}
export function firstName(name) {
  return String(name || '').split(' ')[0] || 'there';
}
