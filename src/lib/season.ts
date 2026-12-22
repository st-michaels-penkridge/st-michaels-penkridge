// The church season on a given day. The site takes its colour, as the altar frontal does.
export type Season = 'advent' | 'christmas' | 'lent' | 'easter' | 'pentecost' | 'ordinary';

export const seasons: readonly Season[] = ['advent', 'christmas', 'lent', 'easter', 'pentecost', 'ordinary'];

const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

// Easter Day in the Western church (the Meeus/Jones/Butcher method)
export function easterDay(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

export function seasonOn(date: Date): Season {
  const year = date.getFullYear();
  const day = new Date(year, date.getMonth(), date.getDate());
  const christmasEve = new Date(year, 11, 24);
  const christmasDay = new Date(year, 11, 25);
  // Advent Sunday is the fourth Sunday before Christmas Day
  const adventSunday = addDays(christmasDay, -(christmasDay.getDay() || 7) - 21);
  const easter = easterDay(year);

  if (day >= christmasEve || day <= new Date(year, 0, 6)) return 'christmas';
  if (day >= adventSunday) return 'advent';
  if (day >= addDays(easter, -46) && day < easter) return 'lent';
  if (day >= easter && day < addDays(easter, 49)) return 'easter';
  if (day >= addDays(easter, 49) && day < addDays(easter, 56)) return 'pentecost';
  return 'ordinary';
}
