// What is next for the person who signed in, then their groups and the church's news
import { api } from './api.js';
import { main, mine, nameOf, route, state } from './app.js';
import { bigDate, coverActions } from './dates.js';
import { twoStepGate } from './two-step.js';
import { act, add, confirmButton, dayLong, firstName, h, intro, plainDate, row, rows, say, section, time } from './ui.js';

const part = () => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
};
const link = (href, text) => h('a', { href, text });

export async function homePage() {
  const a = state.access;
  const groups = mine();
  // The news is a nicety, so the page still opens if it can't be read
  const [dates, swaps, notices, letters, requests, ideas] = await Promise.all([
    a.approved ? api.myDates() : [],
    a.approved ? api.openSwaps() : [],
    api.publicNotices().catch(() => []),
    api.newsletters().catch(() => []),
    a.admin ? api.accessRequests() : [],
    a.admin ? api.suggestions() : [],
  ]);

  add(main, groups.length ? intro(`Good ${part()}, ${firstName(a.full_name)}`) : intro(`Welcome, ${firstName(a.full_name)}`));
  if (a.editor_account && !a.editor) add(main, twoStepGate('banner'));

  const waiting = requests.length + (a.admin ? state.asked.length : 0) + ideas.filter((idea) => idea.status === 'new').length;
  if (waiting)
    add(
      main,
      panel(
        waiting === 1 ? 'Someone is waiting for an answer' : `${waiting} people are waiting for an answer`,
        'They have asked to join, or sent an idea for a group.',
        h('a', { class: 'button', href: 'requests.html', text: 'See who' }),
      ),
    );

  if (dates.length) add(main, nextDate(dates[0]));
  for (const swap of swaps) add(main, cover(swap));
  if (!groups.length) add(main, await firstSteps());

  const yours =
    groups.length > 0 &&
    add(
      section('Your groups'),
      rows(
        groups.map((group) => {
          const next = dates.find((date) => date.slug === group.slug);
          return row(group.name, next ? `Next: ${dayLong(next.starts_at)}` : group.description, link(`rota.html?rota=${encodeURIComponent(group.slug)}`, 'Open'));
        }),
      ),
      h('p', null, link('rota.html', 'Find another group')),
    );

  const [letter] = letters.filter((item) => item.sent_at);
  const news = [
    ...notices.map((notice) =>
      row(
        notice.title,
        notice.show_until && `Until ${plainDate(notice.show_until, { weekday: 'long', day: 'numeric', month: 'long' })}`,
        link('/notices.html', 'Read it'),
      ),
    ),
    letter && row(letter.title, 'The newest newsletter', link('newsletter.html', 'Read it')),
  ].filter(Boolean);
  const church = add(section('From the church'), news.length ? rows(news) : h('p', { text: 'No news just now.' }));
  add(main, yours ? h('div', { class: 'm-pair' }, yours, church) : church);
}

function panel(title, words, ...rest) {
  return h('section', { class: 'm-panel' }, h('div', { class: 'm-row-words' }, h('h2', { class: 'm-title', text: title }), h('p', { text: words })), rest);
}

function nextDate(date) {
  return h(
    'section',
    { class: 'm-next accent' },
    bigDate(date.starts_at),
    h(
      'div',
      { class: 'm-row-words' },
      h('h2', { text: 'Your next date' }),
      h('p', { class: 'm-title', text: date.job }),
      h('p', { text: `${date.service} at ${time(date.starts_at)}, with the ${date.rota}` }),
    ),
    coverActions(date),
  );
}

function cover(swap) {
  const take = confirmButton(
    "I'll do it",
    "Yes, I'll do it",
    async () => {
      await api.takeSwap(swap.id);
      say(`Thank you. ${dayLong(swap.starts_at)} is now yours.`, 'ok');
      route();
    },
    'button',
  );
  const why = swap.note ? ` “${swap.note}”` : '';
  return panel(`Can you cover ${dayLong(swap.starts_at)}?`, `${nameOf(swap.requested_by)} can't do ${swap.job}, ${swap.rota}, at ${time(swap.starts_at)}.${why}`, take);
}

/** For an account that isn't in a group yet */
async function firstSteps() {
  const gets = await api.getsNewsletter();
  const send = h('button', { type: 'button', class: 'button ghost', text: 'Send it to me' });
  send.addEventListener(
    'click',
    act(send, async () => {
      await api.setNewsletter(true);
      say("You're on the list for the newsletter.", 'ok');
      route();
    }),
  );
  return add(section('What you can do'), rows([
    row('Join a group', 'See the rotas and clubs, and ask to join one.', h('a', { class: 'button', href: 'rota.html', text: 'See the groups' })),
    row(
      'Get the newsletter',
      gets ? "You're on the list. Stop it whenever you like." : 'News from the church by email. Stop it whenever you like.',
      gets ? link('newsletter.html', 'Open') : send,
    ),
    row('Suggest something new', "A rota, a club or a group we don't have yet.", h('a', { class: 'button ghost', href: 'suggest.html', text: 'Suggest it' })),
  ]));
}
