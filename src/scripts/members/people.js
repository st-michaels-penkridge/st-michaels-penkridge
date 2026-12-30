// For admins: invites, requests, members, rotas and recent changes
import { api } from './api.js';
import { main, nameOf, route, state } from './app.js';
import { act, add, button, confirmButton, empty, field, h, input, say, section, TZ } from './ui.js';

export async function peoplePage() {
  const res = await Promise.all([api.accessRequests(), api.contacts(), api.activity()]);
  const requests = res[0],
    contacts = res[1],
    activity = res[2];
  const byId = {};
  contacts.forEach((c) => {
    byId[c.profile_id] = c;
  });
  const teamsOf = {};
  for (let i = 0; i < state.rotas.length; i++) {
    const r = await api.rota(state.rotas[i].slug);
    r.team.forEach((t) => {
      (teamsOf[t.profile_id] = teamsOf[t.profile_id] || []).push(r.rota.name + (t.is_lead ? ' (lead)' : ''));
    });
  }

  // Invite form first, so "Invite" on a request can fill it in
  const inviteSection = section('Invite someone');
  const nm = input({ maxlength: '80', required: true, autocomplete: 'off' });
  const em = input({ type: 'email', required: true, autocomplete: 'off' });
  let reqId = null;
  const boxes = state.rotas.map((r) => ({
    id: r.id,
    el: input({ type: 'checkbox' }),
    name: r.name,
  }));
  const send = button('Send the invite');
  const inviteForm = h(
    'form',
    { class: 'm-form' },
    h('div', { class: 'm-row m-wrap' }, field('Name', nm), field('Email address', em)),
    boxes.length
      ? h(
          'fieldset',
          { class: 'm-fieldset' },
          h('legend', { text: 'Put them on these teams (optional)' }),
          boxes.map((b) => h('label', { class: 'm-check' }, b.el, ` ${b.name}`)),
        )
      : null,
    send,
    h('p', { class: 'm-help', text: 'They get an email with a link to sign in. Only invite people the church already knows.' }),
  );
  inviteForm.addEventListener(
    'submit',
    act(send, async () => {
      const r = await api.invite({
        email: em.value.trim(),
        full_name: nm.value.trim(),
        request_id: reqId,
        rota_ids: boxes.filter((b) => b.el.checked).map((b) => b.id),
      });
      say(
        r.already_had_account
          ? `${nm.value.trim()} already had an account. They're approved and can sign in from the members page.`
          : `Invite sent to ${em.value.trim()}.`,
        'ok',
      );
      route();
    }),
  );
  add(inviteSection, inviteForm);

  if (requests.length) {
    const s0 = section('Asking to join');
    add(
      s0,
      h(
        'ul',
        { class: 'm-items' },
        requests.map((q) =>
          h(
            'li',
            { class: 'm-item' },
            h(
              'div',
              { class: 'm-item-date' },
              h('strong', { text: 'Asked' }),
              h('span', { text: new Date(q.created_at).toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' }) }),
            ),
            h(
              'div',
              { class: 'm-item-body' },
              h('h3', { text: q.full_name }),
              h('p', { text: q.email }),
              q.message ? h('p', { class: 'm-note', text: `“${q.message}”` }) : null,
            ),
            h(
              'div',
              { class: 'm-row' },
              h('button', {
                type: 'button',
                class: 'button slim',
                text: 'Invite',
                onclick() {
                  nm.value = q.full_name;
                  em.value = q.email;
                  reqId = q.id;
                  inviteSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  nm.focus();
                },
              }),
              confirmButton(
                'Decline',
                'Yes, decline',
                async () => {
                  await api.declineRequest(q.id);
                  say('Request declined and deleted.', 'ok');
                  route();
                },
                'button quiet',
              ),
            ),
          ),
        ),
      ),
    );
    add(main, s0);
  }
  add(main, inviteSection);

  // Members
  const s2 = section('Members');
  const people = state.people.slice().sort((x, y) => x.full_name.localeCompare(y.full_name));
  add(
    s2,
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
            ['Name', 'Email', 'Phone', 'Teams', 'Actions'].map((x) => h('th', { scope: 'col', text: x })),
          ),
        ),
        h(
          'tbody',
          null,
          people.map((p) => {
            const c = byId[p.id] || {};
            const self = p.id === state.myId;
            const acts = h('div', { class: 'm-row' });
            // An admin can already do what an editor can
            if (!p.is_admin) {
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
            if (!self) {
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
                ),
              );
            }
            return h(
              'tr',
              null,
              h(
                'td',
                { 'data-label': 'Name' },
                h('strong', { text: p.full_name || 'No name yet' }),
                (p.is_admin || p.is_editor) && h('span', { class: 'm-tag', text: p.is_admin ? 'Admin' : 'Editor' }),
                p.approved ? null : h('span', { class: 'm-tag', text: 'Not approved' }),
              ),
              h('td', { 'data-label': 'Email' }, c.email ? h('a', { href: `mailto:${c.email}`, text: c.email }) : ''),
              h('td', { 'data-label': 'Phone', text: c.phone || '' }),
              h('td', { 'data-label': 'Teams', text: (teamsOf[p.id] || []).join(', ') || 'None' }),
              h('td', { 'data-label': '' }, acts),
            );
          }),
        ),
      ),
    ),
  );
  add(
    s2,
    h('p', {
      class: 'm-help',
      text: "Editors change the notice board, What's on and the page text. They can't see contact details or this page. Admins can do everything, so keep them to two or three people.",
    }),
    h('p', { class: 'm-help', text: 'Removing someone deletes their account, contact details, team places, dates and away dates. Do it when they leave.' }),
  );
  add(main, s2);

  // Rotas
  const s3 = section('Rotas');
  add(
    s3,
    h(
      'ul',
      { class: 'm-rotas' },
      state.rotas.map((r) =>
        h(
          'li',
          null,
          h('a', { href: `rota.html?rota=${encodeURIComponent(r.slug)}` }, h('strong', { text: r.name }), h('span', { text: r.description || '' })),
        ),
      ),
    ),
  );
  const rn = input({ maxlength: '60', required: true, placeholder: 'For example: Readers' });
  const rd = input({ maxlength: '300' });
  const addR = button('Add the rota', 'button slim');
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
  add(s3, fr);
  add(main, s3);

  // Recent changes
  const s4 = section('Recent changes');
  if (!activity.length) add(s4, empty('Nothing changed yet.'));
  else
    add(
      s4,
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
  add(main, s4);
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
