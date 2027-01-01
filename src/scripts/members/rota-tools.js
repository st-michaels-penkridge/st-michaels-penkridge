// What a leader can do for their group: add dates, look after the team and the jobs, and say what the group is
import { api } from './api.js';
import { dayLong, today, ymd } from './format.js';
import { nameOf, state } from './state.js';
import { act, add, button, confirmButton, empty, field, h, input, say, section } from './ui.js';

export function leadTools(data, reload) {
  const club = data.rota.kind === 'club';
  return h('div', { class: 'm-tools m-no-print' }, !club && addDates(data, reload), team(data, reload), !club && jobs(data, reload), about(data.rota, reload));
}

function addDates(data, reload) {
  const box = section('Add dates');
  const weeks = h(
    'select',
    null,
    [4, 6, 8, 12].map((n) => h('option', { value: n, selected: n === 8, text: n })),
  );
  const at = input({ type: 'time', value: '10:30', required: true });
  const title = input({ value: 'Holy Communion', maxlength: '80' });
  const skip = input({ type: 'checkbox', checked: true });
  const go = button('Add the dates', 'button slim', { icon: 'add' });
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
  const go2 = button('Add this date', 'button quiet', { icon: 'add' });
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
  add(box, f1, f2);
  return box;
}

function team(data, reload) {
  const a = state.access;
  const rota = data.rota;
  const box = section(rota.kind === 'club' ? 'People' : 'The team');
  api
    .contacts()
    .then((cs) => {
      const byId = {};
      cs.forEach((c) => {
        byId[c.profile_id] = c;
      });
      const rows = data.team.slice().sort((x, y) => nameOf(x.profile_id).localeCompare(nameOf(y.profile_id)));
      if (!rows.length) add(box, empty('Nobody in it yet.'));
      add(
        box,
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
                  'remove',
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
        const addBtn = button('Add to the team', 'button slim', { icon: 'add' });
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
        add(box, f);
      }
      add(box, h('p', { class: 'm-help', text: 'Someone not listed? Ask the parish office to invite them to the members area.' }));
    })
    .catch((e) => {
      say(e.message, 'error');
    });
  return box;
}

function jobs(data, reload) {
  const box = section('Jobs on this rota');
  add(box, h('p', { class: 'm-help', text: 'Each job is a column on the rota. “People needed” is how many you want each time.' }));
  data.positions.forEach((p) => {
    const nm = input({ value: p.name, maxlength: '60', required: true });
    const need = input({ type: 'number', min: '1', max: '10', value: p.needed });
    const save = button('Save', 'button quiet', { icon: 'tick' });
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
        'remove',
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
    add(box, f);
  });
  const newName = input({ maxlength: '60', required: true, placeholder: 'For example: Sound desk' });
  const newNeed = input({ type: 'number', min: '1', max: '10', value: '1' });
  const addJob = button('Add the job', 'button slim', { icon: 'add' });
  const fj = h('form', { class: 'm-form m-inline-form' }, field('New job', newName), field('People needed', newNeed), addJob);
  fj.addEventListener(
    'submit',
    act(
      addJob,
      async () => {
        if (!newName.value.trim()) throw new Error('Give the job a name.');
        await api.addPosition(data.rota.id, newName.value.trim(), Math.max(1, Math.min(10, +newNeed.value || 1)), data.positions.length + 1);
        reload();
      },
      'Job added.',
    ),
  );
  add(box, fj);
  return box;
}

function about(rota, reload) {
  const box = section('About this group');
  const rn = input({ value: rota.name, maxlength: '60', required: true });
  const rd = h('textarea', { rows: '2', maxlength: '300' });
  rd.value = rota.description || '';
  const saveR = button('Save', 'button quiet', { icon: 'tick' });
  const fr = h('form', { class: 'm-form' }, field('Name', rn), field('What it does', rd), saveR);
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
  add(box, fr);
  return box;
}
