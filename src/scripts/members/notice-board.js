// For editors and admins: everything the public site shows that the office can change
import { api } from './api.js';
import { eventsEditor } from './editor-events.js';
import { noticesEditor } from './editor-notices.js';
import { picturesEditor } from './editor-pictures.js';
import { textEditor } from './editor-text.js';
import { main } from './state.js';
import { add, h } from './ui.js';

export async function editorPage() {
  add(
    main,
    h('p', { class: 'lead', text: "Saved content updates What's on. Published notices also appear on the Notices page, between the dates you choose." }),
    h('p', null, h('a', { href: '/events.html', target: '_blank', rel: 'noopener', text: "Open the What's on page" })),
  );
  // Pictures need the notice board database update; until it's applied the rest of the editor still works
  const res = await Promise.all([api.events(), api.notices(), api.siteText(), api.pictures().catch(() => null)]);
  add(main, eventsEditor(res[0]), noticesEditor(res[1]), picturesEditor(res[3]), textEditor(res[2]));
}
