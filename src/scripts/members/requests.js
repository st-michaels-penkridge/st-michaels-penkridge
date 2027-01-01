// For admins: everything waiting for a yes or a no
import { api } from './api.js';
import { route } from './app.js';
import { joinRequests } from './groups.js';
import { main, nameOf, state } from './state.js';
import { act, add, confirmButton, h, row, rows, say, section } from './ui.js';

const KINDS = { rota: 'A rota', club: 'A club or group', other: 'An idea' };

export async function requestsPage() {
  const [newcomers, suggestions] = await Promise.all([api.accessRequests(), api.suggestions()]);
  const ideas = suggestions.filter((idea) => idea.status === 'new');
  if (!newcomers.length && !state.asked.length && !ideas.length) return add(main, h('p', { class: 'lead', text: 'Nothing is waiting for an answer.' }));

  if (state.asked.length) add(main, add(section('Asking to join a group'), joinRequests(state.asked)));

  if (newcomers.length)
    add(
      main,
      add(
        section('Asking to join the members area'),
        rows(
          newcomers.map((person) =>
            row(
              person.full_name,
              `${person.email}${person.message ? `. “${person.message}”` : ''}`,
              h(
                'div',
                { class: 'm-actions' },
                h('a', { class: 'button', icon: 'next', href: `people.html?invite=${person.id}`, text: 'Invite', 'aria-label': `Invite ${person.full_name}` }),
                confirmButton(
                  'Decline',
                  'Yes, decline',
                  async () => {
                    await api.declineRequest(person.id);
                    say('Request declined and deleted.', 'ok');
                    route();
                  },
                  'button ghost',
                  'close',
                ),
              ),
            ),
          ),
        ),
      ),
    );

  if (ideas.length)
    add(
      main,
      add(
        section('Ideas for new groups'),
        rows(
          ideas.map((idea) => {
            const from = nameOf(idea.profile_id);
            return row(
              idea.name,
              `${KINDS[idea.kind]}, from ${from}${idea.can_help ? ', who could help run it' : ''}.${idea.about ? ` “${idea.about}”` : ''}`,
              h('div', { class: 'm-actions' }, answer(idea, true, from), answer(idea, false, from)),
            );
          }),
        ),
        h('p', { class: 'm-help', text: 'Making a group puts it on the Groups page straight away. If the person offered to help run it, they become its leader, and can see the contact details of people who join.' }),
      ),
    );
}

function answer(idea, yes, from) {
  const press = h('button', { type: 'button', class: yes ? 'button' : 'button ghost', icon: yes ? 'tick' : 'close', text: yes ? (idea.kind === 'other' ? 'Say yes' : 'Make the group') : 'Say no' });
  press.addEventListener(
    'click',
    act(press, async () => {
      const slug = await api.answerSuggestion(idea.id, yes);
      say(slug ? `${idea.name} is on the Groups page.` : `${from} will see your answer.`, 'ok');
      route();
    }),
  );
  return press;
}
