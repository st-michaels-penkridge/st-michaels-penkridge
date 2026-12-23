/** How long the church has stood since St Michael's Day, 29 September 1226, in whole years and months */
export function churchAge(now: Date) {
  let months = (now.getFullYear() - 1226) * 12 + now.getMonth() - 8;
  // A month is only complete on its 29th, or on the last day of a February that has no 29th
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  if (now.getDate() < Math.min(29, lastDay)) months -= 1;
  return { years: Math.floor(months / 12), months: months % 12 };
}
