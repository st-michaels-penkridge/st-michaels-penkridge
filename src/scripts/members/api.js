// Chooses the real members area or the practice copy. Only the one in use is downloaded.
// The choice lasts for the browser tab, so the links between pages keep working.
const FLAG = 'members-demo';
if (new URLSearchParams(location.search).has('demo')) sessionStorage.setItem(FLAG, 'yes');

export const api = sessionStorage.getItem(FLAG) ? (await import('./demo.js')).demoApi() : (await import('./live.js')).liveApi();

export function leaveDemo() {
  sessionStorage.removeItem(FLAG);
  location.href = '/members/';
}
