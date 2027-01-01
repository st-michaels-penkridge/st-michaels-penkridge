// Every page of the members area, once: its name, its icon and who it is for
import { state } from './state.js';

// `icon` is a name from src/lib/icons.ts. `short` is the name under it on phones, where there's less room
export const PAGES = {
  home: { label: 'Home', href: './', icon: 'home' },
  mine: { label: 'My rota', href: 'my-rota.html', icon: 'rota' },
  rota: { label: 'Groups', href: 'rota.html', icon: 'people' },
  newsletter: { label: 'Newsletter', short: 'News', href: 'newsletter.html', icon: 'post' },
  account: { label: 'My details', short: 'Me', href: 'account.html', title: 'My details', icon: 'person' },
  requests: { label: 'Requests', href: 'requests.html', title: 'Requests', needs: 'admin', icon: 'requests' },
  editor: { label: 'Notice board', href: 'editor.html', title: 'Notice board', needs: 'editor', icon: 'notice' },
  people: { label: 'People', href: 'people.html', title: 'People', needs: 'admin', icon: 'card' },
  suggest: { under: 'rota' },
};

export const root = document.getElementById('members-app');
export const page = PAGES[root.dataset.page];
// my_access() answers twice for each level: `editor_account` says they are one, `editor` that they've also typed their code
export const allowed = (item) => !item.needs || state.access[`${item.needs}_account`];
