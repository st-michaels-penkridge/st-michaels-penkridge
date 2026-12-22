/** How long the church has stood since St Michael's Day, 29 September 1226 */
export function churchAge(now: Date) {
  const year = now.getFullYear();
  const feast = (y: number) => new Date(y, 8, 29);
  const lastFeast = now >= feast(year) ? feast(year) : feast(year - 1);
  const midnight = new Date(year, now.getMonth(), now.getDate());
  return {
    years: lastFeast.getFullYear() - 1226,
    // Rounded, because the clocks change by an hour twice a year
    days: Math.round((midnight.getTime() - lastFeast.getTime()) / 86_400_000),
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
  };
}
