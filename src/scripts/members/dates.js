// A person's own dates, and asking for cover. Home shows the next one, My rota shows them all.
import { api } from './api.js';
import { route } from './app.js';
import { dayLong, time } from './format.js';
import { nameOf } from './state.js';
import { act, add, button, clear, confirmButton, field, h, input, panel, say } from './ui.js';

/** "I can't make this" for one date. `after` runs when the answer changes. */
export function coverActions(date) {
  const actions = h('div', { class: 'm-actions' });
  const quiet = (text, onclick) => h('button', { type: 'button', class: 'button quiet', text, onclick });
  function draw() {
    clear(actions);
    if (date.swap_id) {
      const cancel = quiet('I can make it after all');
      cancel.addEventListener(
        'click',
        act(cancel, async () => {
          await api.cancelSwap(date.swap_id);
          date.swap_id = null;
          draw();
          say("Good, you're still down for this date.", 'ok');
        }),
      );
      return add(actions, h('span', { class: 'm-tag', text: 'Looking for cover' }), cancel);
    }
    const ask = h('button', { type: 'button', class: 'button ghost', icon: 'close', text: "I can't make it" });
    ask.addEventListener('click', () => {
      const note = input({ maxlength: '200', placeholder: 'For example: away that weekend' });
      const send = button('Ask the team', 'button', { icon: 'send' });
      const form = h(
        'form',
        { class: 'm-form m-swap-form' },
        field('Why? (optional, your team will see this)', note),
        h('div', { class: 'm-row' }, send, quiet('Not now', draw)),
      );
      form.addEventListener(
        'submit',
        act(send, async () => {
          date.swap_id = await api.requestSwap(date.id, note.value.trim());
          draw();
          say("Your team can now see that you need cover. You're still down until someone takes it.", 'ok');
        }),
      );
      add(clear(actions), form);
      note.focus();
    });
    return add(actions, ask);
  }
  draw();
  return actions;
}

const part = (iso, options) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Europe/London', ...options });
/** The day as big figures, read out as a whole date */
export function bigDate(iso) {
  return h(
    'p',
    { class: 'm-big-date' },
    h('span', { text: part(iso, { weekday: 'long' }) }),
    ' ',
    h('strong', { text: part(iso, { day: 'numeric' }) }),
    ' ',
    h('span', { text: part(iso, { month: 'long' }) }),
  );
}

/** A teammate's date that you could take */
export function cover(swap) {
  const take = confirmButton(
    "I'll do it",
    "Yes, I'll do it",
    async () => {
      await api.takeSwap(swap.id);
      say(`Thank you. ${dayLong(swap.starts_at)} is now yours.`, 'ok');
      route();
    },
    'button',
    'tick',
  );
  const why = swap.note ? ` “${swap.note}”` : '';
  return panel(`Can you cover ${dayLong(swap.starts_at)}?`, `${nameOf(swap.requested_by)} can't do ${swap.job}, ${swap.rota}, at ${time(swap.starts_at)}.${why}`, take);
}
