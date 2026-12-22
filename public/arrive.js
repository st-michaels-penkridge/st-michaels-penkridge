// Runs before a page is first drawn. If the last page was left by src/scripts/leave.ts, this one starts
// under the same colour or photo, so the change reads as one movement instead of a cut.
try {
  const how = sessionStorage.getItem('arriving');
  sessionStorage.removeItem('arriving');
  if (how) document.documentElement.classList.add(`arriving-${how}`);
} catch {
  // Storage is blocked, so the page simply appears
}
