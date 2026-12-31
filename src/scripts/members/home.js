// What is next for the person who signed in, then everything else
import { api } from './api.js';
import { main, nameOf, route, state } from './app.js';
import { twoStepGate } from './two-step.js';
import { act, add, button, clear, confirmButton, dayLong, empty, field, firstName, h, input, plainDate, say, section, time, today } from './ui.js';

const part = () => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
};

export async function homePage() {
  const a = state.access;
  add(
    main,
    h('div', { class: 'm-hello' }, h('p', { class: 'm-help', text: dayLong(new Date()) }), h('h1', { text: `Good ${part()}, ${firstName(a.full_name)}` })),
  );
  if (a.editor_account && !a.editor) add(main, twoStepGate('banner'));

  if (a.admin) {
    const waiting = (await api.accessRequests()).length;
    if (waiting)
      add(
        main,
        h(
          'div',
          { class: 'm-card' },
          h('h2', { text: waiting === 1 ? 'Someone is asking to join' : `${waiting} people are asking to join` }),
          h('a', { class: 'button', href: 'people.html', text: 'See who' }),
        ),
      );
  }

  // The notices are a nicety, so the page still opens if they can't be read
  const [dates, swaps, away, notices] = await Promise.all([api.myDates(), api.openSwaps(), api.myAway(), api.publicNotices().catch(() => [])]);

  const next = section('Your next dates');
  if (dates.length) add(next, h('ul', { class: 'm-dates' }, dates.map(dateItem)));
  else add(next, empty("You're not down for anything yet. Your rota lead will put you on."));
  add(main, next);

  // Swaps the person could take
  if (swaps.length) {
    const s2 = section('Can you cover?', "Someone on your team can't make these. If you take one, it moves to you straight away.");
    add(
      s2,
      h(
        'ul',
        { class: 'm-dates' },
        swaps.map((w) => {
          const take = confirmButton(
            "I'll do it",
            "Yes, I'll do it",
            async () => {
              await api.takeSwap(w.id);
              say(`Thank you. ${dayLong(w.starts_at)} is now yours.`, 'ok');
              route();
            },
            'button slim',
          );
          return h(
            'li',
            { class: 'm-date' },
            h('p', { text: `${dayLong(w.starts_at)}, ${time(w.starts_at)}` }),
            h('h3', { text: w.job }),
            h('p', { text: `${w.rota}, ${w.service}. Asked by ${nameOf(w.requested_by)}.` }),
            w.note && h('p', { text: `“${w.note}”` }),
            h('div', { class: 'm-actions' }, take),
          );
        }),
      ),
    );
    add(main, s2);
  }

  // Notices and quick links, side by side
  const board = section('Notices this week');
  if (notices.length) {
    add(
      board,
      h(
        'ul',
        { class: 'm-notices' },
        notices.map((n) =>
          h(
            'li',
            null,
            h('a', { href: '/notices.html', text: n.title }),
            n.show_until && h('span', { class: 'm-help', text: `Until ${plainDate(n.show_until, { weekday: 'short', day: 'numeric', month: 'short' })}` }),
          ),
        ),
      ),
    );
  } else add(board, empty('No notices just now.'));
  if (a.editor_account) add(board, h('a', { class: 'button', href: 'editor.html', text: 'Post a notice' }));

  const quick = section('Quick links');
  const links = [['rota.html', state.rotas.length === 1 ? `The ${state.rotas[0].name} rota` : 'All rotas']];
  if (a.admin_account) links.push(['people.html', 'Invite someone or answer requests']);
  links.push(['account.html', 'Update my details'], ['account.html#your-data', 'Download my data']);
  add(
    quick,
    h(
      'ul',
      { class: 'm-links' },
      links.map(([href, text]) => h('li', null, h('a', { href, text }))),
    ),
  );
  add(main, h('div', { class: 'm-pair' }, board, quick));

  // Away dates
  const s3 = section("Dates you're away", "Your rota lead sees these, so you're not put down when you can't come.");
  if (away.length) {
    add(
      s3,
      h(
        'ul',
        { class: 'm-away' },
        away.map((x) => {
          const label = x.starts_on === x.ends_on ? plainDate(x.starts_on) : `${plainDate(x.starts_on)} to ${plainDate(x.ends_on)}`;
          const rm = h('button', { type: 'button', class: 'button quiet', text: 'Remove', 'aria-label': `Remove ${label}` });
          rm.addEventListener(
            'click',
            act(rm, async () => {
              await api.removeAway(x.id);
              route();
            }),
          );
          return h('li', null, h('span', { text: label }), rm);
        }),
      ),
    );
  }
  const from = input({ type: 'date', min: today(), required: true });
  const to = input({ type: 'date', min: today(), required: true });
  from.addEventListener('change', () => {
    to.min = from.value || today();
    if (!to.value || to.value < from.value) to.value = from.value;
  });
  const addAway = button('Add these dates', 'button slim');
  const awayForm = h('form', { class: 'm-form m-inline-form' }, field('From', from), field('To', to), addAway);
  awayForm.addEventListener(
    'submit',
    act(addAway, async () => {
      if (!from.value || !to.value) throw new Error("Choose the first and last day you're away.");
      if (to.value < from.value) throw new Error("The last day can't be before the first.");
      await api.addAway(from.value, to.value);
      say('Added. Your rota lead will see it.', 'ok');
      route();
    }),
  );
  add(s3, away.length ? awayForm : h('details', { class: 'm-more' }, h('summary', { class: 'button quiet', text: "Add dates you're away" }), awayForm));
  add(main, s3);
}

function dateItem(d) {
  const actions = h('div', { class: 'm-actions' });
  function draw() {
    clear(actions);
    if (d.swap_id) {
      const cancel = h('button', { type: 'button', class: 'button quiet', text: 'Cancel the swap' });
      cancel.addEventListener(
        'click',
        act(cancel, async () => {
          await api.cancelSwap(d.swap_id);
          d.swap_id = null;
          draw();
          say("Swap request cancelled. You're still down for this date.", 'ok');
        }),
      );
      add(actions, h('span', { class: 'm-tag m-tag-red', text: 'Looking for cover' }), cancel);
    } else {
      const ask = h('button', { type: 'button', class: 'button quiet', text: "I can't make this" });
      ask.addEventListener('click', () => {
        clear(actions);
        const note = input({ maxlength: '200', placeholder: 'For example: away that weekend' });
        const send = button('Ask the team', 'button slim');
        const back = h('button', { type: 'button', class: 'button quiet', text: 'Not now', onclick: draw });
        const form = h(
          'form',
          { class: 'm-form m-swap-form' },
          field('Why? (optional, your team will see this)', note),
          h('div', { class: 'm-row' }, send, back),
        );
        form.addEventListener(
          'submit',
          act(send, async () => {
            d.swap_id = await api.requestSwap(d.id, note.value.trim());
            draw();
            say("Your team can now see that you need cover. You're still down until someone takes it.", 'ok');
          }),
        );
        add(actions, form);
        note.focus();
      });
      add(actions, ask);
    }
  }
  draw();
  return h(
    'li',
    { class: 'm-date' },
    h('p', { text: `${dayLong(d.starts_at)}, ${time(d.starts_at)}` }),
    h('h3', { text: d.job }),
    h('p', { text: `${d.rota}, ${d.service}` }),
    actions,
  );
}
