// One group: what it is, who is on when, and who is in it. Leaders also get the tools to run it
import { api } from './api.js';
import { joinButton, joinRequests } from './groups.js';
import { rotaTable } from './rota-table.js';
import { leadTools } from './rota-tools.js';
import { main, nameOf, onRota, state } from './state.js';
import { add, clear, empty, h, section } from './ui.js';
import { showWaiting } from './waiting.js';

export async function rotaPage() {
  const data = await api.rota(new URLSearchParams(location.search).get('rota'));
  if (!data) {
    add(main, h('h1', { text: 'Group not found' }), h('p', null, h('a', { href: 'rota.html', text: 'See all groups' })));
    return;
  }
  drawRota(data);
}

function drawRota(data) {
  const a = state.access;
  const rota = data.rota;
  const isLead = a.admin || a.leads.includes(rota.id);
  const onTeam = data.team.some((t) => t.profile_id === state.myId);
  async function reload() {
    showWaiting();
    drawRota(await api.rota(rota.slug));
  }

  clear(main);
  const club = rota.kind === 'club';
  const photo = document.getElementById(`group-photo-${rota.slug}`)?.content.cloneNode(true);
  add(
    main,
    h(
      'div',
      { class: 'm-rota-head' },
      h(
        'div',
        { class: 'm-hello' },
        h('p', { class: 'm-no-print' }, h('a', { href: 'rota.html', text: 'All groups' })),
        h('h1', { text: rota.name }),
        rota.description && h('p', { class: 'lead', text: rota.description }),
        !onTeam && joinButton(rota),
      ),
      photo,
    ),
  );
  // Who is in a group is for the people in it
  if (!onTeam && !a.admin) return;

  const asking = isLead ? state.asked.filter((request) => request.rota_id === rota.id) : [];
  if (asking.length) add(main, add(section('Asking to join'), joinRequests(asking)));

  if (!club && !data.positions.length) add(main, empty(`This rota has no jobs yet.${isLead ? ' Add one below.' : ''}`));
  else if (!club && !data.services.length) add(main, empty(`No dates yet.${isLead ? ' Add some below.' : ''}`));

  if (data.positions.length && data.services.length) {
    add(
      main,
      add(
        section("Who's on"),
        h('div', { class: 'm-table-wrap' }, rotaTable(data, { isLead, onTeam, reload })),
        h(
          'div',
          { class: 'm-row m-no-print' },
          h('button', { type: 'button', class: 'button ghost', icon: 'print', text: 'Print the rota', onclick: () => window.print() }),
          onTeam && onRota() && h('a', { href: 'my-rota.html', text: 'See only my dates' }),
        ),
      ),
    );
  }

  if (isLead) add(main, leadTools(data, reload));
  else if (data.team.length)
    add(
      main,
      add(
        section("Who's in it"),
        h('p', {
          text: data.team
            .map((t) => nameOf(t.profile_id) + (t.is_lead ? ' (leads it)' : ''))
            .sort()
            .join(', '),
        }),
      ),
    );
}
