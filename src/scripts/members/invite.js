// Inviting someone to the members area. `asked` is a request to join, which fills the form in
import { api } from './api.js';
import { route } from './app.js';
import { state } from './state.js';
import { act, add, button, field, h, input, say, section } from './ui.js';

export function invite(asked) {
  const box = section('Invite someone');
  const nm = input({ value: asked && asked.full_name, maxlength: '80', required: true, autocomplete: 'off' });
  const em = input({ type: 'email', value: asked && asked.email, required: true, autocomplete: 'off' });
  const boxes = state.rotas.map((r) => ({
    id: r.id,
    el: input({ type: 'checkbox' }),
    name: r.name,
  }));
  const send = button('Send the invite', 'button', { icon: 'send' });
  const inviteForm = h(
    'form',
    { class: 'm-form' },
    h('div', { class: 'm-row m-wrap' }, field('Name', nm), field('Email address', em)),
    boxes.length
      ? h(
          'fieldset',
          { class: 'm-fieldset' },
          h('legend', { text: 'Put them in these groups (optional)' }),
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
        request_id: asked ? asked.id : null,
        rota_ids: boxes.filter((b) => b.el.checked).map((b) => b.id),
      });
      say(
        r.already_had_account
          ? `${nm.value.trim()} already had an account. They're approved and can sign in from the members page.`
          : `Invite sent to ${em.value.trim()}.`,
        'ok',
      );
      history.replaceState(null, '', location.pathname);
      route();
    }),
  );
  add(box, inviteForm);
  return box;
}
