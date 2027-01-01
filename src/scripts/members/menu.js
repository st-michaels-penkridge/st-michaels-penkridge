// The menu: down the side on a computer, along the bottom on a phone
import { api } from './api.js';
import { restart } from './app.js';
import { icon } from './icon.js';
import { allowed, page, PAGES } from './pages.js';
import { onRota } from './state.js';
import { act, h, say } from './ui.js';

function signOutButton() {
  const button = h('button', { type: 'button', class: 'button quiet', icon: 'leave', text: 'Sign out' });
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

export function menu() {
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
    h('div', { class: 'm-out' }, h('a', { href: '/', icon: 'church', text: 'Church website' }), signOutButton()),
  );
}
