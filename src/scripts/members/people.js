// For admins: who is in the members area, and what each of them may do
import { api } from './api.js';
import { route } from './app.js';
import { invite } from './invite.js';
import { recentChanges } from './recent-changes.js';
import { main, state } from './state.js';
import { act, add, button, confirmButton, field, h, input, say, section } from './ui.js';

export async function peoplePage() {
  const [requests, contacts, activity] = await Promise.all([api.accessRequests(), api.contacts(), api.activity()]);
  const groups = await groupsOf();
  // "Invite" on the Requests page opens this one with the form filled in
  const asked = requests.find((q) => q.id === new URLSearchParams(location.search).get('invite'));
  add(main, invite(asked), members(contacts, groups), newRota(), recentChanges(activity));
}

/** The names of the groups each person is in */
async function groupsOf() {
  const teamsOf = {};
  for (let i = 0; i < state.rotas.length; i++) {
    const r = await api.rota(state.rotas[i].slug);
    r.team.forEach((t) => {
      (teamsOf[t.profile_id] = teamsOf[t.profile_id] || []).push(r.rota.name + (t.is_lead ? ' (lead)' : ''));
    });
  }
  return teamsOf;
}

function members(contacts, teamsOf) {
  const byId = {};
  contacts.forEach((c) => {
    byId[c.profile_id] = c;
  });
  const box = section('Members');
  const people = state.people.slice().sort((x, y) => x.full_name.localeCompare(y.full_name));
  add(
    box,
    h(
      'div',
      { class: 'm-table-wrap' },
      h(
        'table',
        { class: 'm-table' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            ['Name', 'Contact', 'Groups', 'Actions'].map((x) => h('th', { scope: 'col', text: x })),
          ),
        ),
        h(
          'tbody',
          null,
          people.map((p) => {
            const c = byId[p.id] || {};
            return h(
              'tr',
              null,
              h(
                'td',
                { 'data-label': 'Name' },
                h('strong', { text: p.full_name || 'No name yet' }),
                (p.is_admin || p.is_editor) && h('span', { class: 'm-tag', text: p.is_admin ? 'Admin' : 'Editor' }),
                p.approved ? null : h('span', { class: 'm-tag', text: 'Not in a group yet' }),
              ),
              h(
                'td',
                { 'data-label': 'Contact' },
                h('span', { class: 'm-contact' }, c.email && h('a', { href: `mailto:${c.email}`, text: c.email }), c.phone && h('a', { href: `tel:${c.phone.replace(/\s/g, '')}`, text: c.phone })),
              ),
              h('td', { 'data-label': 'Groups', text: (teamsOf[p.id] || []).join(', ') || 'None' }),
              h('td', { 'data-label': '' }, actionsFor(p)),
            );
          }),
        ),
      ),
    ),
  );
  add(
    box,
    h('p', {
      class: 'm-help',
      text: "Editors change the notice board, What's on and the page text. They can't see contact details or this page. Admins can do everything, so keep them to two or three people.",
    }),
    h('p', { class: 'm-help', text: 'Removing someone deletes their account, contact details, team places, dates and away dates. Do it when they leave.' }),
  );
  return box;
}

/** What an admin can do about one person */
function actionsFor(p) {
  const acts = h('div', { class: 'm-row' });
  // An admin can already do what an editor can, and someone nobody has let in yet can't be either
  if (!p.is_admin && p.approved) {
    add(
      acts,
      confirmButton(
        p.is_editor ? 'Remove editor' : 'Make editor',
        p.is_editor ? 'Yes, remove editor' : 'Yes, make editor',
        async () => {
          await api.setEditor(p.id, !p.is_editor);
          say(
            p.is_editor
              ? `${p.full_name} is no longer an editor.`
              : `${p.full_name} is now an editor. They'll need to set up two-step sign-in, then they can change the notice board.`,
            'ok',
          );
          route();
        },
        'button quiet',
      ),
    );
  }
  if (p.approved)
    add(
      acts,
      confirmButton(
        p.is_admin ? 'Remove admin' : 'Make admin',
        p.is_admin ? 'Yes, remove admin' : 'Yes, make admin',
        async () => {
          await api.setAdmin(p.id, !p.is_admin);
          say(p.is_admin ? `${p.full_name} is no longer an admin.` : `${p.full_name} is now an admin. They'll need to set up two-step sign-in.`, 'ok');
          route();
        },
        'button quiet',
      ),
    );
  if (p.id !== state.myId) {
    add(
      acts,
      confirmButton(
        'Remove',
        'Yes, delete their account',
        async () => {
          await api.removeMember(p.id);
          say(`${p.full_name} has been removed, with their dates and details.`, 'ok');
          route();
        },
        'button quiet',
        'remove',
      ),
    );
  }
  return acts;
}

function newRota() {
  const box = section('Add a rota');
  const rn = input({ maxlength: '60', required: true, placeholder: 'For example: Readers' });
  const rd = input({ maxlength: '300' });
  const addR = button('Add the rota', 'button slim', { icon: 'add' });
  const fr = h(
    'form',
    { class: 'm-form' },
    h('div', { class: 'm-row m-wrap' }, field('Rota name', rn), field('What the team does', rd)),
    addR,
    h('p', { class: 'm-help', text: "A new rota starts with one job, “On duty”, which its lead can rename. Choose a lead on the rota's page." }),
  );
  fr.addEventListener(
    'submit',
    act(addR, async () => {
      if (!rn.value.trim()) throw new Error('Give the rota a name.');
      const made = await api.addRota(rn.value.trim(), rd.value.trim());
      location.href = `rota.html?rota=${encodeURIComponent(made.slug)}`;
    }),
  );
  add(box, fr);
  return box;
}
