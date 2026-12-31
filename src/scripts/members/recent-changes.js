// The record of who changed what, in words
import { TZ } from './format.js';
import { nameOf, state } from './state.js';
import { add, empty, h, section } from './ui.js';

export function recentChanges(activity) {
  const box = section('Recent changes');
  if (!activity.length) add(box, empty('Nothing changed yet.'));
  else
    add(
      box,
      h(
        'div',
        { class: 'm-table-wrap' },
        h(
          'table',
          { class: 'm-table m-log' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              ['When', 'Who', 'What'].map((x) => h('th', { scope: 'col', text: x })),
            ),
          ),
          h(
            'tbody',
            null,
            activity.map((x) =>
              h(
                'tr',
                null,
                h('td', {
                  'data-label': 'When',
                  text: new Date(x.at).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
                }),
                h('td', { 'data-label': 'Who', text: x.actor ? nameOf(x.actor) : 'The system' }),
                h('td', { 'data-label': 'What', text: describe(x) }),
              ),
            ),
          ),
        ),
      ),
    );
  return box;
}

function describe(x) {
  const who = x.table_name === 'profiles' ? state.names[x.row_id] || 'someone who has since left' : '';
  const words = {
    'events:insert': 'added an event to Coming up',
    'events:update': 'changed an event',
    'events:delete': 'removed an event',
    'notices:insert': 'added a notice',
    'notices:update': 'changed a notice',
    'notices:delete': 'removed a notice',
    'board_pictures:insert': 'pinned a picture to the notice board',
    'board_pictures:update': 'changed a notice board picture',
    'board_pictures:delete': 'took a picture off the notice board',
    'site_text:update': `changed the page text (${String(x.row_id || '').replace(/_/g, ' ')})`,
    'services:insert': 'added a date',
    'services:update': 'changed a date',
    'services:delete': 'removed a date',
    'assignments:insert': 'put someone on a rota',
    'assignments:update': 'swapped a date',
    'assignments:delete': 'took someone off a rota',
    'rota_members:insert': 'added someone to a team',
    'rota_members:update': 'changed a team',
    'rota_members:delete': 'took someone off a team',
    'newsletters:insert': 'wrote a newsletter',
    'newsletters:update': 'changed or sent a newsletter',
    'newsletters:delete': 'removed a newsletter',
    'profiles:invited': `invited ${who}`,
    'profiles:approved': `approved ${who}`,
    'profiles:removed': 'removed a member',
    'profiles:made editor': `made ${who} an editor`,
    'profiles:editor removed': `stopped ${who} being an editor`,
    'profiles:made admin': `made ${who} an admin`,
    'profiles:admin removed': `stopped ${who} being an admin`,
  };
  return words[`${x.table_name}:${x.action}`] || `${x.action} ${x.table_name.replace(/_/g, ' ')}`;
}
