// One rota: who is on when. Leads also get the tools to run it
import { api } from './api.js';
import { main, nameOf, state } from './app.js';
import { act, add, button, clear, confirmButton, dayLong, dayShort, empty, field, h, input, say, section, time, today, ymd, TZ } from './ui.js';

export async function rotaPage() {
  let slug = new URLSearchParams(location.search).get('rota');
  if (!slug) {
    if (state.rotas.length === 1) slug = state.rotas[0].slug;
    else {
      add(main, h('h1', { text: 'Rotas' }));
      const s = h('section', { class: 'm-section' });
      if (!state.rotas.length) add(s, empty('There are no rotas yet.'));
      add(
        s,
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
      add(main, s);
      return;
    }
  }
  const data = await api.rota(slug);
  if (!data) {
    add(main, h('div', { class: 'm-card' }, h('h1', { text: 'Rota not found' }), h('a', { href: 'rota.html', text: 'See all rotas' })));
    return;
  }
  drawRota(data);
}

function drawRota(data) {
  const a = state.access;
  const me = state.myId;
  const rota = data.rota;
  const isLead = a.admin || a.leads.includes(rota.id);
  const onTeam = data.team.some((t) => t.profile_id === me);
  const teamIds = data.team.map((t) => t.profile_id);
  const swapByAsg = {};
  data.swaps.forEach((w) => {
    swapByAsg[w.assignment_id] = w;
  });
  function awayOn(pid, iso) {
    const day = new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
    return data.away.some((x) => x.profile_id === pid && x.starts_on <= day && x.ends_on >= day);
  }
  async function reload() {
    drawRota(await api.rota(rota.slug));
  }

  clear(main);
  const head = h(
    'div',
    { class: 'm-rota-head' },
    h('div', null, h('h1', { text: rota.name }), rota.description ? h('p', { class: 'm-help', text: rota.description }) : null),
    h(
      'div',
      { class: 'm-row m-no-print' },
      h('button', {
        type: 'button',
        class: 'button quiet',
        text: 'Print',
        onclick() {
          window.print();
        },
      }),
      state.rotas.length > 1 ? h('a', { class: 'button quiet', href: 'rota.html', text: 'All rotas' }) : null,
    ),
  );
  add(main, head);

  if (!data.positions.length) add(main, empty(`This rota has no jobs yet.${isLead ? ' Add one below.' : ''}`));
  if (!data.services.length) add(main, empty(`No dates yet.${isLead ? ' Add some below.' : ''}`));

  if (data.positions.length && data.services.length) {
    add(main, h('p', { class: 'm-help m-no-print', text: "Your dates are highlighted. “Needs cover” means that person can't make it." }));
    const table = h(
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
    add(main, h('div', { class: 'm-table-wrap' }, table));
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
      const edit = h('button', { type: 'button', class: 'button quiet m-no-print', text: 'Edit' });
      edit.addEventListener('click', () => {
        const title = input({ value: sv.title, maxlength: '80' });
        const notes = input({ value: sv.notes || '', maxlength: '300' });
        const save = button('Save', 'button slim');
        const form = h(
          'form',
          { class: 'm-form m-mini-form' },
          field('Service', title),
          field('Note', notes),
          h(
            'div',
            { class: 'm-row' },
            save,
            a.admin
              ? confirmButton(
                  'Remove date',
                  'Yes, remove it',
                  async () => {
                    await api.deleteService(sv.id);
                    say('Date removed.', 'ok');
                    reload();
                  },
                  'button quiet',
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
      });
      add(th, edit);
    }
    return h(
      'tr',
      null,
      th,
      data.positions.map((p) => cell(sv, p)),
    );
  }

  function cell(sv, p) {
    const here = data.assignments.filter((x) => x.service_id === sv.id && x.position_id === p.id);
    const td = h('td', { 'data-label': p.name });
    const list = h('ul', { class: 'm-chips' });
    here.forEach((x) => {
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
            ),
          );
        }
      }
      if (isLead && !awayOn(x.profile_id, sv.starts_at)) {
        /* fine */
      }
      if (isLead && awayOn(x.profile_id, sv.starts_at)) add(chip, h('span', { class: 'm-tag', text: 'Away' }));
      if (isLead) {
        const rm = h('button', {
          type: 'button',
          class: 'm-x m-no-print',
          'aria-label': `Take ${nameOf(x.profile_id)} off ${dayShort(sv.starts_at)}`,
          text: '×',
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
      add(list, chip);
    });
    if (here.length) add(td, list);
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
      if (choices.length && here.length < 10) {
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
        add(td, sel);
      }
      if (!here.length && !choices.length) add(td, h('span', { class: 'm-nobody', text: 'Add people to the team first' }));
    }
    return td;
  }

  if (isLead) add(main, leadTools(data, reload));
  else add(main, h('p', { class: 'm-help', text: "Can't make one of your dates? Press “I can't make this” beside it on the Home page." }));
}

function leadTools(data, reload) {
  const a = state.access;
  const rota = data.rota;
  const wrap = h('div', { class: 'm-tools m-no-print' });

  // Add dates
  const s1 = section('Add dates', 'For the rota lead');
  const weeks = h(
    'select',
    null,
    [4, 6, 8, 12].map((n) => h('option', { value: n, selected: n === 8, text: n })),
  );
  const at = input({ type: 'time', value: '10:30', required: true });
  const title = input({ value: 'Holy Communion', maxlength: '80' });
  const skip = input({ type: 'checkbox', checked: true });
  const go = button('Add the dates', 'button slim');
  const last = data.services.length ? data.services[data.services.length - 1].starts_at : null;
  const fromDay = last ? new Date(new Date(last).getTime() + 86400000) : new Date();
  const f1 = h(
    'form',
    { class: 'm-form' },
    h('div', { class: 'm-row m-wrap' }, field('Sundays', weeks), field('At', at), field('Service', title)),
    h('label', { class: 'm-check' }, skip, ' Leave out the third Sunday of the month'),
    h('p', { class: 'm-help', text: last ? `Starts after the last date on the rota, ${dayLong(last)}.` : 'Starts this coming Sunday.' }),
    go,
  );
  f1.addEventListener(
    'submit',
    act(go, async () => {
      const n = await api.addSundays(ymd(fromDay), +weeks.value, at.value, title.value.trim() || 'Holy Communion', skip.checked);
      say(n === 1 ? 'Added 1 date.' : `Added ${n} dates.`, 'ok');
      reload();
    }),
  );
  const oneDay = input({ type: 'date', min: today(), required: true });
  const oneAt = input({ type: 'time', value: '10:30', required: true });
  const oneTitle = input({ value: 'Holy Communion', maxlength: '80', required: true });
  const go2 = button('Add this date', 'button quiet');
  const f2 = h(
    'form',
    { class: 'm-form' },
    h('h3', { text: 'Or a single date' }),
    h('div', { class: 'm-row m-wrap' }, field('Date', oneDay), field('At', oneAt), field('Service', oneTitle)),
    go2,
  );
  f2.addEventListener(
    'submit',
    act(go2, async () => {
      if (!oneDay.value) throw new Error('Choose the date.');
      await api.addService(oneDay.value, oneAt.value, oneTitle.value.trim());
      say('Date added.', 'ok');
      reload();
    }),
  );
  add(s1, f1, f2);
  add(wrap, s1);

  // Team
  const s2 = section('The team');
  api
    .contacts()
    .then((cs) => {
      const byId = {};
      cs.forEach((c) => {
        byId[c.profile_id] = c;
      });
      const rows = data.team.slice().sort((x, y) => nameOf(x.profile_id).localeCompare(nameOf(y.profile_id)));
      if (!rows.length) add(s2, empty('Nobody on this team yet.'));
      add(
        s2,
        h(
          'ul',
          { class: 'm-people' },
          rows.map((t) => {
            const c = byId[t.profile_id] || {};
            const actions = h('div', { class: 'm-row' });
            if (a.admin) {
              const lead = h('button', { type: 'button', class: 'button quiet', text: t.is_lead ? 'Stop leading' : 'Make lead' });
              lead.addEventListener(
                'click',
                act(lead, async () => {
                  await api.setTeamMember(rota.id, t.profile_id, true, !t.is_lead);
                  reload();
                }),
              );
              add(actions, lead);
            }
            if (!t.is_lead || a.admin) {
              add(
                actions,
                confirmButton(
                  'Take off the team',
                  'Yes, take them off',
                  async () => {
                    await api.setTeamMember(rota.id, t.profile_id, false, false);
                    say(`${nameOf(t.profile_id)} is off the team, and off its future dates.`, 'ok');
                    reload();
                  },
                  'button quiet',
                ),
              );
            }
            return h(
              'li',
              null,
              h(
                'div',
                null,
                h('strong', { text: nameOf(t.profile_id) }),
                t.is_lead ? h('span', { class: 'm-tag', text: 'Lead' }) : null,
                h(
                  'span',
                  { class: 'm-contact' },
                  c.email ? h('a', { href: `mailto:${c.email}`, text: c.email }) : null,
                  c.phone ? h('a', { href: `tel:${c.phone.replace(/\s/g, '')}`, text: c.phone }) : null,
                ),
              ),
              actions,
            );
          }),
        ),
      );
      const others = state.people.filter((p) => p.approved && data.team.every((t) => t.profile_id !== p.id));
      if (others.length) {
        const who = h(
          'select',
          { required: true },
          h('option', { value: '', text: 'Choose someone…' }),
          others.map((p) => h('option', { value: p.id, text: p.full_name })),
        );
        const addBtn = button('Add to the team', 'button slim');
        const f = h('form', { class: 'm-form m-inline-form' }, field('Add a member to the team', who), addBtn);
        f.addEventListener(
          'submit',
          act(addBtn, async () => {
            if (!who.value) throw new Error('Choose who to add.');
            await api.setTeamMember(rota.id, who.value, true, false);
            say(`${nameOf(who.value)} is on the team.`, 'ok');
            reload();
          }),
        );
        add(s2, f);
      }
      add(s2, h('p', { class: 'm-help', text: 'Someone not listed? Ask the parish office to invite them to the members area.' }));
    })
    .catch((e) => {
      say(e.message, 'error');
    });
  add(wrap, s2);

  // Jobs
  const s3 = section('Jobs on this rota');
  add(s3, h('p', { class: 'm-help', text: 'Each job is a column on the rota. “People needed” is how many you want each time.' }));
  data.positions.forEach((p) => {
    const nm = input({ value: p.name, maxlength: '60', required: true });
    const need = input({ type: 'number', min: '1', max: '10', value: p.needed });
    const save = button('Save', 'button quiet');
    const f = h(
      'form',
      { class: 'm-form m-inline-form' },
      field('Job', nm),
      field('People needed', need),
      save,
      confirmButton(
        'Remove',
        'Yes, remove the job and its names',
        async () => {
          await api.deletePosition(p.id);
          reload();
        },
        'button quiet',
      ),
    );
    f.addEventListener(
      'submit',
      act(
        save,
        async () => {
          await api.savePosition(p.id, { name: nm.value.trim(), needed: Math.max(1, Math.min(10, +need.value || 1)) });
          reload();
        },
        'Saved.',
      ),
    );
    add(s3, f);
  });
  const newName = input({ maxlength: '60', required: true, placeholder: 'For example: Sound desk' });
  const newNeed = input({ type: 'number', min: '1', max: '10', value: '1' });
  const addJob = button('Add the job', 'button slim');
  const fj = h('form', { class: 'm-form m-inline-form' }, field('New job', newName), field('People needed', newNeed), addJob);
  fj.addEventListener(
    'submit',
    act(
      addJob,
      async () => {
        if (!newName.value.trim()) throw new Error('Give the job a name.');
        await api.addPosition(rota.id, newName.value.trim(), Math.max(1, Math.min(10, +newNeed.value || 1)), data.positions.length + 1);
        reload();
      },
      'Job added.',
    ),
  );
  add(s3, fj);
  add(wrap, s3);

  // Name and description
  const s4 = section('About this rota');
  const rn = input({ value: rota.name, maxlength: '60', required: true });
  const rd = h('textarea', { rows: '2', maxlength: '300' });
  rd.value = rota.description || '';
  const saveR = button('Save', 'button quiet');
  const fr = h('form', { class: 'm-form' }, field('Name', rn), field('What the team does', rd), saveR);
  fr.addEventListener(
    'submit',
    act(
      saveR,
      async () => {
        await api.saveRota(rota.id, { name: rn.value.trim(), description: rd.value.trim() });
        state.rotas = await api.rotas();
        reload();
      },
      'Saved.',
    ),
  );
  add(s4, fr);
  add(wrap, s4);
  return wrap;
}
