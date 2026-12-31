// The members area: works out who is signed in, then draws the page they asked for
import { accountPage } from './account.js';
import { api } from './api.js';
import { groupsPage, suggestPage } from './groups.js';
import { homePage } from './home.js';
import { myRotaPage } from './my-rota.js';
import { newsletterPage } from './newsletter.js';
import { editorPage } from './notice-board.js';
import { peoplePage } from './people.js';
import { requestsPage } from './requests.js';
import { signInPage } from './sign-in.js';
import { twoStepGate } from './two-step.js';
import { act, add, clear, flash, h, say } from './ui.js';

// `icon` is drawn in a 24 by 24 box. `short` is the name under it on phones, where there's less room
const PAGES = {
  home: { label: 'Home', href: './', draw: homePage, icon: 'M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20' },
  mine: { label: 'My rota', href: 'my-rota.html', draw: myRotaPage, icon: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8M8.5 15l2.5 2.5 4.5-4.5' },
  rota: {
    label: 'Groups',
    href: 'rota.html',
    draw: groupsPage,
    icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 11a3 3 0 1 0-1-5.8M17.5 14.3c2.3.6 3.7 2.5 4 5.7',
  },
  newsletter: { label: 'Newsletter', short: 'News', href: 'newsletter.html', draw: newsletterPage, icon: 'M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5' },
  account: {
    label: 'My details',
    short: 'Me',
    href: 'account.html',
    draw: accountPage,
    title: 'My details',
    icon: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c.7-4 3.5-6 7.5-6s6.8 2 7.5 6',
  },
  requests: { label: 'Requests', href: 'requests.html', draw: requestsPage, title: 'Requests', needs: 'admin', icon: 'M4 13h4.5l1.5 3h4l1.5-3H20M4 13l2.5-8h11L20 13v6.5H4z' },
  editor: { label: 'Notice board', href: 'editor.html', draw: editorPage, title: 'Notice board', needs: 'editor', icon: 'M4 4.5h16v15H4zM8 9h8M8 12.5h8M8 16h5' },
  people: {
    label: 'People',
    href: 'people.html',
    draw: peoplePage,
    title: 'People',
    needs: 'admin',
    icon: 'M5 3.5h14v17H5zM12 11.5a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M8.3 17c.4-2 1.7-3 3.7-3s3.3 1 3.7 3',
  },
  suggest: { draw: suggestPage, under: 'rota' },
};

const root = document.getElementById('members-app');
const page = PAGES[root.dataset.page];
// my_access() answers twice for each level: `editor_account` says they are one, `editor` that they've also typed their code
const allowed = (item) => !item.needs || state.access[`${item.needs}_account`];

export const main = h('div', { class: 'm-main' });
export const state = { access: null, names: {}, people: [], rotas: [], asked: [], signedIn: null, myId: null };
/** The groups this person is in, and whether any of them has a rota */
export const mine = () => state.rotas.filter((group) => state.access.rotas.includes(group.id));
export const onRota = () => mine().some((group) => group.kind === 'rota');
export const nameOf = (id) => state.names[id] || 'Someone';

/** Draw everything again, as someone new */
export function restart() {
  state.signedIn = null;
  return route();
}

export function signOutButton() {
  const button = h('button', { type: 'button', class: 'button quiet', text: 'Sign out' });
  button.addEventListener(
    'click',
    act(button, async () => {
      await api.signOut();
      say("You're signed out.");
      await restart();
    }),
  );
  return button;
}

function icon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  svg.firstChild.setAttribute('d', path);
  return svg;
}

// Down the side on a computer, along the bottom on a phone
function menu() {
  const list = (label, name, items) =>
    items.length > 0 &&
    h(
      'nav',
      { class: name, 'aria-label': label },
      items.map((item) =>
        h(
          'a',
          { href: item.href, 'aria-current': (item === page || item === PAGES[page.under]) && 'page' },
          icon(item.icon),
          item.short ? [h('span', { class: 'm-long', text: item.label }), h('span', { class: 'm-short', text: item.short })] : item.label,
          h('span', { class: 'm-badge-place' }),
        ),
      ),
    );
  const all = Object.values(PAGES).filter((item) => item.label && allowed(item) && (item !== PAGES.mine || onRota()));
  return h(
    'header',
    { class: 'm-side m-no-print' },
    h('div', { class: 'm-name' }, h('a', { href: '/', text: "St Michael's" }), h('span', { text: 'Members area' })),
    list('Members area', 'm-menu', all.filter((item) => !item.needs)),
    list('Running the site', 'm-menu m-tools-menu', all.filter((item) => item.needs)),
    h('div', { class: 'm-out' }, h('a', { href: '/', text: 'Church website' }), signOutButton()),
  );
}

// What's waiting for you, beside each page in the menu. Only things you can do something about, or a newsletter you haven't opened.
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

/** Empty the page and put the right surroundings back. The page itself then fills `main`. */
export function frame(signedIn = true, title = page.title) {
  root.dataset.view = signedIn ? 'app' : 'signed-out';
  clear(root);
  clear(main);
  if (signedIn) {
    add(root, menu(), h('main', { id: 'main', class: 'm-page' }, flash, main));
    showWaiting();
    if (title) add(main, h('h1', { text: title }));
    return;
  }
  // A photo of the church on one side, one short form on the other
  const photo = document.getElementById('members-photo').content.cloneNode(true);
  add(root, h('main', { id: 'main', class: 'm-sign-in' }, photo, h('div', { class: 'm-sign-in-form' }, flash, main)));
}

async function loadBasics() {
  const [people, rotas, asked] = await Promise.all([api.people(), api.rotas(), api.joinRequests()]);
  state.people = people;
  state.rotas = rotas;
  state.asked = asked;
  state.names = Object.fromEntries(people.map((person) => [person.id, person.full_name || 'Unnamed member']));
}

let routing = false;
export async function route() {
  if (routing) return;
  routing = true;
  try {
    const session = await api.session();
    state.signedIn = Boolean(session);
    state.myId = session && session.id;
    // The link at the foot of a newsletter works without signing in
    if (!session && page === PAGES.newsletter && new URLSearchParams(location.search).get('stop')) {
      frame(false);
      return newsletterPage();
    }
    if (!session) return signInPage();
    state.access = await api.access();
    await loadBasics();
    frame();
    if (!allowed(page)) {
      add(
        main,
        h('p', { text: `This page is for the parish office and other ${page.needs}s.` }),
        h('a', { class: 'button', href: './', text: 'Back to members home' }),
      );
    } else if (page.needs && !state.access[page.needs]) add(main, twoStepGate('page'));
    else await page.draw();
  } catch (error) {
    // Without this, a failure before the page is drawn would leave "Loading" on the screen
    if (!flash.isConnected) add(clear(root), h('main', { id: 'main', class: 'wrap' }, h('h1', { text: 'Members area' }), flash));
    say(error.message || 'Something went wrong.', 'error');
  } finally {
    routing = false;
  }
}

/** Called once, by the page */
export function start() {
  api.onAuthChange(async (event) => {
    if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT') return;
    if (Boolean(await api.session()) !== state.signedIn) route();
  });
  return route();
}
