// Every rota and club, asking to join one, and sending an idea for a new one
import { api } from './api.js';
import { route } from './app.js';
import { rotaPage } from './rota.js';
import { main, nameOf, state } from './state.js';
import { act, add, button, field, h, input, intro, row, rows, say, section } from './ui.js';

const hrefOf = (group) => `rota.html?rota=${encodeURIComponent(group.slug)}`;

/** Ask to join, or take the request back */
export function joinButton(group) {
  const asked = state.asked.some((request) => request.rota_id === group.id && request.profile_id === state.myId);
  const press = h('button', { type: 'button', class: asked ? 'button quiet' : 'button ghost', icon: !asked && 'add', text: asked ? 'Take it back' : 'Ask to join', 'aria-label': `${asked ? 'Take it back: you asked to join' : 'Ask to join'} ${group.name}` });
  press.addEventListener(
    'click',
    act(press, async () => {
      if (asked) await api.takeBackRequest(group.id);
      else await api.askToJoin(group.id);
      say(asked ? `You're no longer asking to join ${group.name}.` : `Asked. You'll see ${group.name} on your home page once someone says yes.`, 'ok');
      route();
    }),
  );
  return h('div', { class: 'm-actions' }, asked && h('span', { class: 'm-tag', text: "You've asked" }), press);
}

/** People asking to join a group, for whoever may answer */
export function joinRequests(requests) {
  const answer = (request, yes) => {
    const press = h('button', { type: 'button', class: yes ? 'button' : 'button ghost', icon: yes ? 'tick' : 'close', text: yes ? 'Let them in' : 'Not now' });
    press.addEventListener(
      'click',
      act(press, async () => {
        await api.answerJoin(request.rota_id, request.profile_id, yes);
        const name = nameOf(request.profile_id);
        say(yes ? `${name} is in the group now.` : `${name}'s request is cleared. They aren't told by email.`, 'ok');
        state.access = await api.access();
        route();
      }),
    );
    return press;
  };
  return rows(
    requests.map((request) =>
      row(
        nameOf(request.profile_id),
        `Would like to join ${state.rotas.find((group) => group.id === request.rota_id)?.name}`,
        h('div', { class: 'm-actions' }, answer(request, true), answer(request, false)),
      ),
    ),
  );
}

export async function groupsPage() {
  if (new URLSearchParams(location.search).get('rota')) return rotaPage();
  add(main, intro('Groups', 'Join in with something, or start something new.'));
  for (const [kind, title] of [['rota', 'Rotas'], ['club', 'Clubs']]) {
    const groups = state.rotas.filter((group) => group.kind === kind);
    if (!groups.length) continue;
    add(
      main,
      add(
        section(title),
        rows(
          groups.map((group) => {
            const inIt = state.access.rotas.includes(group.id);
            const asking = state.access.leads.includes(group.id) && state.asked.filter((request) => request.rota_id === group.id).length;
            return row(
              group.name,
              group.description,
              asking > 0 && h('span', { class: 'm-tag m-tag-red', text: `${asking} asking to join` }),
              inIt && h('a', { href: hrefOf(group), text: 'Open', 'aria-label': `Open ${group.name}, a group you're in` }),
              !inIt && state.access.admin && h('a', { href: hrefOf(group), text: 'Look', 'aria-label': `Look at ${group.name}` }),
              !inIt && joinButton(group),
            );
          }),
        ),
      ),
    );
  }
  add(
    main,
    h(
      'section',
      { class: 'm-panel' },
      h('div', { class: 'm-row-words' }, h('h2', { class: 'm-title', text: 'Something missing?' }), h('p', { text: "Suggest a rota, a club or a group, and we'll look at it." })),
      h('a', { class: 'button', icon: 'next', href: 'suggest.html', text: 'Suggest a group' }),
    ),
  );
}

const ANSWERS = { new: 'Being looked at', yes: 'Yes', no: 'Not this time' };

export async function suggestPage() {
  const ideas = (await api.suggestions()).filter((idea) => idea.profile_id === state.myId);
  const kinds = [
    ['rota', 'A rota'],
    ['club', 'A club or group'],
    ['other', 'Something else'],
  ].map(([value, label], i) => ({ value, label, el: input({ type: 'radio', name: 'kind', value, checked: i === 0 }) }));
  const name = input({ maxlength: '60', required: true });
  const about = h('textarea', { rows: '3', maxlength: '300' });
  const help = input({ type: 'checkbox' });
  const send = button('Send my idea', 'button', { icon: 'send' });
  const form = h(
    'form',
    { class: 'm-form' },
    h(
      'fieldset',
      { class: 'm-fieldset' },
      h('legend', { text: 'What is it?' }),
      kinds.map((kind) => h('label', { class: 'm-check' }, kind.el, ` ${kind.label}`)),
    ),
    field('What would you call it?', name),
    field('What would people do?', about),
    h('label', { class: 'm-check' }, help, ' I could help run it'),
    send,
  );
  form.addEventListener(
    'submit',
    act(send, async () => {
      if (!name.value.trim()) throw new Error('Give your idea a name.');
      await api.suggest({ kind: kinds.find((kind) => kind.el.checked).value, name: name.value.trim(), about: about.value.trim(), can_help: help.checked });
      say("Thank you. We'll look at it, and you'll see the answer on this page.", 'ok');
      route();
    }),
  );
  add(main, intro('Suggest a group', 'Tell us the idea. It only takes a minute.'), form);
  if (ideas.length)
    add(
      main,
      add(
        section("Ideas you've sent"),
        rows(
          ideas.map((idea) =>
            row(
              idea.name,
              `Sent on ${new Date(idea.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`,
              h('span', { class: 'm-tag', text: ANSWERS[idea.status] }),
            ),
          ),
        ),
      ),
    );
}
