// Who is on when: a row for each date, a column for each job. Leaders can change it where it stands
import { api } from './api.js';
import { dayShort, time, TZ } from './format.js';
import { nameOf, state } from './state.js';
import { act, add, button, confirmButton, field, h, input, say } from './ui.js';

export function rotaTable(data, { isLead, onTeam, reload }) {
  const me = state.myId;
  const teamIds = data.team.map((t) => t.profile_id);
  const swapByAsg = Object.fromEntries(data.swaps.map((w) => [w.assignment_id, w]));
  function awayOn(pid, iso) {
    const day = new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
    return data.away.some((x) => x.profile_id === pid && x.starts_on <= day && x.ends_on >= day);
  }

  function serviceRow(sv) {
    const th = h(
      'th',
      { scope: 'row' },
      h('span', { class: 'm-when', text: dayShort(sv.starts_at) }),
      h('span', { class: 'm-what', text: `${time(sv.starts_at)} ${sv.title}` }),
      sv.notes ? h('span', { class: 'm-what', text: sv.notes }) : null,
    );
    if (isLead) {
      const edit = h('button', { type: 'button', class: 'button quiet m-no-print', icon: 'edit', text: 'Edit' });
      edit.addEventListener('click', () => editService(sv, edit));
      add(th, edit);
    }
    return h(
      'tr',
      null,
      th,
      data.positions.map((p) => cell(sv, p)),
    );
  }

  /** Swaps the Edit button for a small form about that date */
  function editService(sv, edit) {
    const title = input({ value: sv.title, maxlength: '80' });
    const notes = input({ value: sv.notes || '', maxlength: '300' });
    const save = button('Save', 'button slim', { icon: 'tick' });
    const form = h(
      'form',
      { class: 'm-form m-mini-form' },
      field('Service', title),
      field('Note', notes),
      h(
        'div',
        { class: 'm-row' },
        save,
        state.access.admin
          ? confirmButton(
              'Remove date',
              'Yes, remove it',
              async () => {
                await api.deleteService(sv.id);
                say('Date removed.', 'ok');
                reload();
              },
              'button quiet',
              'remove',
            )
          : null,
      ),
    );
    form.addEventListener(
      'submit',
      act(
        save,
        async () => {
          await api.saveService(sv.id, { title: title.value.trim() || sv.title, notes: notes.value.trim() });
          reload();
        },
        'Saved.',
      ),
    );
    edit.replaceWith(form);
    title.focus();
  }

  function cell(sv, p) {
    const here = data.assignments.filter((x) => x.service_id === sv.id && x.position_id === p.id);
    const td = h('td', { 'data-label': p.name });
    if (here.length)
      add(
        td,
        h(
          'ul',
          { class: 'm-chips' },
          here.map((x) => chipFor(x, sv)),
        ),
      );
    else if (!isLead) add(td, h('span', { class: 'm-nobody', text: 'Nobody yet' }));

    if (isLead) {
      const taken = here.map((x) => x.profile_id);
      const choices = teamIds
        .filter((id) => !taken.includes(id))
        .map((id) => ({
          id,
          name: nameOf(id),
          away: awayOn(id, sv.starts_at),
        }))
        .sort((x, y) => x.away - y.away || x.name.localeCompare(y.name));
      if (choices.length && here.length < 10) add(td, picker(sv, p, here, choices));
      if (!here.length && !choices.length) add(td, h('span', { class: 'm-nobody', text: 'Add people to the team first' }));
    }
    return td;
  }

  /** One person on one date, with what can be done about it */
  function chipFor(x, sv) {
    const mine = x.profile_id === me;
    const swap = swapByAsg[x.id];
    const chip = h(
      'li',
      { class: `m-chip${mine ? ' is-mine' : ''}${swap ? ' is-swap' : ''}` },
      h('span', { text: nameOf(x.profile_id) + (mine ? ' (you)' : '') }),
    );
    if (swap) {
      add(chip, h('span', { class: 'm-tag m-tag-red', text: 'Needs cover' }));
      if (onTeam && !mine) {
        add(
          chip,
          confirmButton(
            "I'll do it",
            "Yes, I'll do it",
            async () => {
              await api.takeSwap(swap.id);
              say('Thank you. This date is now yours.', 'ok');
              reload();
            },
            'button slim m-no-print',
            'tick',
          ),
        );
      }
    }
    if (isLead && awayOn(x.profile_id, sv.starts_at)) add(chip, h('span', { class: 'm-tag', text: 'Away' }));
    if (isLead) {
      const rm = h('button', {
        type: 'button',
        class: 'm-x m-no-print',
        'aria-label': `Take ${nameOf(x.profile_id)} off ${dayShort(sv.starts_at)}`,
        icon: 'close',
      });
      rm.addEventListener(
        'click',
        act(rm, async () => {
          await api.unassign(x.id);
          reload();
        }),
      );
      add(chip, rm);
    }
    return chip;
  }

  /** The list a leader picks from to put someone on */
  function picker(sv, p, here, choices) {
    const sel = h(
      'select',
      { class: 'm-add m-no-print', 'aria-label': `Put someone on ${p.name}, ${dayShort(sv.starts_at)}` },
      h('option', { value: '', text: here.length >= p.needed ? 'Add another…' : 'Add someone…' }),
      choices.map((c) => h('option', { value: c.id, text: c.name + (c.away ? ' (away)' : '') })),
    );
    sel.addEventListener('change', async () => {
      if (!sel.value) return;
      sel.disabled = true;
      try {
        await api.assign(sv.id, p.id, sel.value);
        reload();
      } catch (e) {
        say(e.message, 'error');
        sel.disabled = false;
        sel.value = '';
      }
    });
    return sel;
  }

  return h(
    'table',
    { class: 'm-rota' },
    h(
      'thead',
      null,
      h(
        'tr',
        null,
        h('th', { scope: 'col', text: 'Date' }),
        data.positions.map((p) => h('th', { scope: 'col', text: p.name })),
      ),
    ),
    h(
      'tbody',
      null,
      data.services.map((sv) => serviceRow(sv)),
    ),
  );
}
