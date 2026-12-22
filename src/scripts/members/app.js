// The members area: works out who is signed in, then draws the page they asked for
import { accountPage } from './account.js';
import { api, leaveDemo } from './api.js';
import { homePage } from './home.js';
import { editorPage } from './notice-board.js';
import { peoplePage } from './people.js';
import { rotaPage } from './rota.js';
import { signInPage, waitingPage } from './sign-in.js';
import { twoStepGate } from './two-step.js';
import { act, add, clear, flash, h, say } from './ui.js';

const PAGES = {
  home: { label: 'Home', href: './', draw: homePage },
  rota: { label: 'Rotas', href: 'rota.html', draw: rotaPage },
  editor: { label: 'Notice board', href: 'editor.html', draw: editorPage, title: 'Notice board', admin: true },
  people: { label: 'People', href: 'people.html', draw: peoplePage, title: 'People', admin: true },
  account: { label: 'My details', href: 'account.html', draw: accountPage, title: 'My details' },
};

const root = document.getElementById('members-app');
const page = PAGES[root.dataset.page];

export const main = h('div', { class: 'm-main' });
export const state = { access: null, names: {}, people: [], rotas: [], signedIn: null, myId: null };
export const nameOf = (id) => state.names[id] || 'Someone';

/** Draw everything again, as someone new */
export function restart() {
  state.signedIn = null;
  return route();
}

function demoBar() {
  if (api.mode !== 'demo') return null;
  const role = api.demoRole();
  const roles = { member: 'Daniel, a member', lead: 'Ruth, the AV rota lead', admin: 'Alex, an admin' };
  const pick = h(
    'select',
    {
      id: 'demo-role',
      onchange() {
        api.setDemoRole(pick.value);
        say('');
        restart();
      },
    },
    Object.entries(roles).map(([value, text]) => h('option', { value, text, selected: value === role })),
  );
  return h(
    'aside',
    { class: 'm-demo ink m-no-print', 'aria-label': 'Demo' },
    h('p', null, h('strong', { text: 'Demo with made-up names. ' }), 'Nothing here is real, and changes stay in this browser.'),
    h(
      'div',
      { class: 'm-row' },
      h('label', { for: 'demo-role', text: 'See it as' }),
      pick,
      h('button', {
        type: 'button',
        class: 'button quiet',
        text: 'Start again',
        onclick() {
          api.resetDemo();
          say('The demo has been reset.');
          restart();
        },
      }),
      h('button', { type: 'button', class: 'button quiet', text: 'Leave the demo', onclick: leaveDemo }),
    ),
  );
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

function header() {
  const links = Object.values(PAGES).filter((item) => !item.admin || state.access.admin_account);
  return h(
    'header',
    { class: 'm-header m-no-print' },
    h('a', { class: 'm-name', href: '/', text: "St Michael's" }),
    h(
      'nav',
      { 'aria-label': 'Members area' },
      links.map((item) => h('a', { href: item.href, text: item.label, 'aria-current': item === page && 'page' })),
    ),
    signOutButton(),
  );
}

/** Empty the page and put the right surroundings back. The page itself then fills `main`. */
export function frame(signedIn = true, title = page.title) {
  root.dataset.view = signedIn ? 'app' : 'signed-out';
  clear(root);
  clear(main);
  if (signedIn) {
    add(root, demoBar(), header(), h('main', { id: 'main', class: 'wrap' }, flash, main));
    if (title) add(main, h('h1', { text: title }));
    return;
  }
  // A photo of the church on one side, one short form on the other
  const photo = document.getElementById('members-photo').content.cloneNode(true);
  add(root, demoBar(), h('main', { id: 'main', class: 'm-sign-in' }, photo, h('div', { class: 'm-sign-in-form' }, flash, main)));
}

async function loadBasics() {
  const [people, rotas] = await Promise.all([api.people(), api.rotas()]);
  state.people = people;
  state.rotas = rotas;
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
    if (!session) return signInPage();
    state.access = await api.access();
    if (!state.access.approved) return waitingPage();
    await loadBasics();
    frame();
    if (page.admin && !state.access.admin_account) {
      add(
        main,
        h('p', { text: 'This page is for the parish office and other admins.' }),
        h('a', { class: 'button', href: './', text: 'Back to members home' }),
      );
    } else if (page.admin && !state.access.admin) add(main, twoStepGate('page'));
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
