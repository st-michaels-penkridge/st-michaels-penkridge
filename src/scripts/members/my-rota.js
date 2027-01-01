// Every date you're down for, and the dates you're away
import { api } from './api.js';
import { route } from './app.js';
import { bigDate, cover, coverActions } from './dates.js';
import { plainDate, time, today } from './format.js';
import { main, mine } from './state.js';
import { act, add, button, field, h, input, intro, rows, say, section } from './ui.js';

export async function myRotaPage() {
  const [dates, away, swaps] = await Promise.all([api.myDates(), api.myAway(), api.openSwaps()]);
  add(main, intro('My rota', dates.length ? "The dates you're down for." : "You're not down for anything yet. Your rota lead will put you on."), swaps.map(cover));
  if (dates.length)
    add(
      main,
      rows(
        dates.map((date) =>
          h(
            'li',
            null,
            bigDate(date.starts_at),
            h('div', { class: 'm-row-words' }, h('h2', { class: 'm-title', text: date.job }), h('p', { text: `${date.service} at ${time(date.starts_at)}, ${date.rota}` })),
            coverActions(date),
          ),
        ),
      ),
    );
  const teams = mine().filter((group) => group.kind === 'rota');
  add(
    main,
    teams.length > 0 &&
      h(
        'div',
        { class: 'm-row' },
        teams.map((group) => h('a', { class: 'button ghost', icon: 'next', href: `rota.html?rota=${encodeURIComponent(group.slug)}`, text: `The whole ${group.name} rota` })),
      ),
    awayDates(away),
  );
}

function awayDates(away) {
  const part = section("Dates you're away", "Add them here so your rota lead doesn't put you down.");
  if (away.length)
    add(
      part,
      rows(
        away.map((dates) => {
          const label = dates.starts_on === dates.ends_on ? plainDate(dates.starts_on) : `${plainDate(dates.starts_on)} to ${plainDate(dates.ends_on)}`;
          const remove = h('button', { type: 'button', class: 'button quiet', icon: 'remove', text: 'Remove', 'aria-label': `Remove ${label}` });
          remove.addEventListener(
            'click',
            act(remove, async () => {
              await api.removeAway(dates.id);
              route();
            }),
          );
          return h('li', null, h('span', { class: 'm-row-words', text: label }), remove);
        }),
      ),
    );
  const from = input({ type: 'date', min: today(), required: true });
  const to = input({ type: 'date', min: today(), required: true });
  from.addEventListener('change', () => {
    to.min = from.value || today();
    if (!to.value || to.value < from.value) to.value = from.value;
  });
  const go = button('Add these dates', 'button', { icon: 'add' });
  const form = h('form', { class: 'm-form m-inline-form' }, field('From', from), field('To', to), go);
  form.addEventListener(
    'submit',
    act(go, async () => {
      if (!from.value || !to.value) throw new Error("Choose the first and last day you're away.");
      if (to.value < from.value) throw new Error("The last day can't be before the first.");
      await api.addAway(from.value, to.value);
      say('Added. Your rota lead will see it.', 'ok');
      route();
    }),
  );
  return add(part, form);
}
