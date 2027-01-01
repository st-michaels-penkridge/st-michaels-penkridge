// The members area: works out who is signed in, then draws the page they asked for
import { accountPage } from './account.js';
import { api } from './api.js';
import { groupsPage, suggestPage } from './groups.js';
import { homePage } from './home.js';
import { menu } from './menu.js';
import { myRotaPage } from './my-rota.js';
import { newsletterPage } from './newsletter.js';
import { editorPage } from './notice-board.js';
import { allowed, page, PAGES, root } from './pages.js';
import { peoplePage } from './people.js';
import { requestsPage } from './requests.js';
import { signInPage } from './sign-in.js';
import { main, state } from './state.js';
import { twoStepGate } from './two-step.js';
import { add, clear, flash, h, say } from './ui.js';
import { showWaiting } from './waiting.js';

// What draws each page
const DRAW = {
  home: homePage,
  mine: myRotaPage,
  rota: groupsPage,
  newsletter: newsletterPage,
  account: accountPage,
  requests: requestsPage,
  editor: editorPage,
  people: peoplePage,
  suggest: suggestPage,
};

/** Draw everything again, as someone new */
export function restart() {
  state.signedIn = null;
  return route();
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
        h('a', { class: 'button', icon: 'next', href: './', text: 'Back to members home' }),
      );
    } else if (page.needs && !state.access[page.needs]) add(main, twoStepGate('page'));
    else await DRAW[root.dataset.page]();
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
