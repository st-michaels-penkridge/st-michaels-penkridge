// What's waiting for you, beside each page in the menu
import { api } from './api.js';
import { page, PAGES, root } from './pages.js';
import { onRota, state } from './state.js';
import { add, clear, h } from './ui.js';

// Only things you can do something about, or a newsletter you haven't opened
const WAITING = {
  requests: { words: 'waiting', count: async () => (state.access.admin ? state.asked.length + (await api.waiting()) : 0) },
  mine: { words: 'needing cover', count: async () => (onRota() ? (await api.openSwaps()).length : 0) },
  rota: { words: 'asking to join', count: () => state.asked.filter((request) => state.access.leads.includes(request.rota_id)).length },
  newsletter: { words: 'new', dot: true, count: async () => (page !== PAGES.newsletter && isUnread(await api.newestNewsletter()) ? 1 : 0) },
};

// Which newsletter was opened last is kept in this browser only
const READ = 'newsletter-read';
function isUnread(sentAt) {
  try {
    return Boolean(sentAt) && sentAt > (localStorage.getItem(READ) ?? '');
  } catch {
    return false;
  }
}
export function markRead(sentAt) {
  try {
    if (isUnread(sentAt)) localStorage.setItem(READ, sentAt);
  } catch {
    // Storage is blocked, so there's no dot either
  }
}

/** Fills the numbers in after the page is up, so they never hold it back. Without an answer there's simply no number. */
export function showWaiting() {
  for (const [name, { words, dot, count }] of Object.entries(WAITING)) {
    const place = root.querySelector(`.m-menu a[href="${PAGES[name].href}"] .m-badge-place`);
    if (!place) continue;
    Promise.resolve()
      .then(count)
      .then((n) => {
        clear(place);
        if (n) add(place, h('span', { class: dot ? 'm-badge is-dot' : 'm-badge', text: dot ? '' : n > 9 ? '9+' : n }), h('span', { class: 'm-unseen', text: ` ${words}` }));
      })
      .catch(() => {});
  }
}
