// Every page of the members area, once: its name, its icon and who it is for
import { state } from './state.js';

// `icon` is drawn in a 24 by 24 box. `short` is the name under it on phones, where there's less room
export const PAGES = {
  home: { label: 'Home', href: './', icon: 'M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20' },
  mine: { label: 'My rota', href: 'my-rota.html', icon: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8M8.5 15l2.5 2.5 4.5-4.5' },
  rota: {
    label: 'Groups',
    href: 'rota.html',
    icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 11a3 3 0 1 0-1-5.8M17.5 14.3c2.3.6 3.7 2.5 4 5.7',
  },
  newsletter: { label: 'Newsletter', short: 'News', href: 'newsletter.html', icon: 'M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5' },
  account: {
    label: 'My details',
    short: 'Me',
    href: 'account.html',
    title: 'My details',
    icon: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c.7-4 3.5-6 7.5-6s6.8 2 7.5 6',
  },
  requests: { label: 'Requests', href: 'requests.html', title: 'Requests', needs: 'admin', icon: 'M4 13h4.5l1.5 3h4l1.5-3H20M4 13l2.5-8h11L20 13v6.5H4z' },
  editor: { label: 'Notice board', href: 'editor.html', title: 'Notice board', needs: 'editor', icon: 'M4 4.5h16v15H4zM8 9h8M8 12.5h8M8 16h5' },
  people: {
    label: 'People',
    href: 'people.html',
    title: 'People',
    needs: 'admin',
    icon: 'M5 3.5h14v17H5zM12 11.5a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M8.3 17c.4-2 1.7-3 3.7-3s3.3 1 3.7 3',
  },
  suggest: { under: 'rota' },
};

export const root = document.getElementById('members-app');
export const page = PAGES[root.dataset.page];
// my_access() answers twice for each level: `editor_account` says they are one, `editor` that they've also typed their code
export const allowed = (item) => !item.needs || state.access[`${item.needs}_account`];
