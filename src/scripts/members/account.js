// My details: a person's own name and phone, what we send them, two-step sign-in and their data
import { api } from './api.js';
import { route } from './app.js';
import { main, onRota, state } from './state.js';
import { twoStepSetup } from './two-step-setup.js';
import { act, add, button, download, field, h, input, say, section } from './ui.js';

export async function accountPage() {
  const [me, getsNewsletter] = await Promise.all([api.myDetails(), api.getsNewsletter()]);
  add(main, details(me), whatWeSend(getsNewsletter));
  add(main, await twoStepSetup());
  add(main, yourData());
}

function details(me) {
  const box = section('Your details');
  const nm = input({ value: me.full_name, maxlength: '80', required: true, autocomplete: 'name' });
  const ph = input({ type: 'tel', value: me.phone || '', maxlength: '20', autocomplete: 'tel' });
  const save = button('Save', 'button slim', { icon: 'tick' });
  const f = h(
    'form',
    { class: 'm-form' },
    field('Name', nm, 'This is how your name shows on the rotas.'),
    h(
      'div',
      { class: 'm-field' },
      h('span', { class: 'm-label', text: 'Email address' }),
      h('p', { class: 'm-static', text: me.email }),
      h('span', { class: 'm-help', text: 'To change it, ask the parish office.' }),
    ),
    field('Phone (optional)', ph, 'Only your rota leads and the parish office can see it.'),
    save,
  );
  f.addEventListener(
    'submit',
    act(
      save,
      async () => {
        if (!nm.value.trim()) throw new Error('Please give your name.');
        await api.saveMyDetails({ full_name: nm.value.trim(), phone: ph.value.trim() });
        state.access = await api.access();
      },
      'Saved.',
    ),
  );
  add(box, f);
  return box;
}

function whatWeSend(getsNewsletter) {
  const box = section('What we send you');
  const news = input({ type: 'checkbox', checked: getsNewsletter });
  news.addEventListener('change', async () => {
    try {
      await api.setNewsletter(news.checked);
      say(news.checked ? "You're on the list for the newsletter." : "Stopped. You won't get any more.", 'ok');
    } catch (error) {
      news.checked = !news.checked;
      say(error.message, 'error');
    }
  });
  add(box, h('label', { class: 'm-check' }, news, ' The newsletter'), onRota() && h('p', { class: 'm-help', text: "You also get a reminder in the week before each date you're down for." }));
  return box;
}

function yourData() {
  const box = section('Your data');
  box.id = 'your-data';
  add(
    box,
    h('p', {
      text: "We keep your name, your email address, your phone number if you've added one, which groups you're in or have asked to join, your rota dates and away dates, ideas you've sent, and whether you get the newsletter. Nothing else.",
    }),
  );
  const dl = h('button', { type: 'button', class: 'button quiet', icon: 'download', text: 'Download my data' });
  dl.addEventListener(
    'click',
    act(dl, async () => {
      download('my-st-michaels-data.json', await api.myData());
    }),
  );
  const confirmText = input({ autocomplete: 'off', placeholder: 'delete' });
  const del = button('Delete my account', 'button quiet m-danger', { icon: 'remove' });
  const fd = h('form', { class: 'm-form m-inline-form' }, field('To delete your account and everything above, type “delete”', confirmText), del);
  fd.addEventListener(
    'submit',
    act(del, async () => {
      if (confirmText.value.trim().toLowerCase() !== 'delete') throw new Error('Type the word delete to confirm.');
      await api.deleteMe();
      state.signedIn = null;
      say('Your account and everything we held about you has been deleted.', 'ok');
      route();
    }),
  );
  add(
    box,
    h('div', { class: 'm-row' }, dl),
    fd,
    h('p', { class: 'm-help' }, h('a', { href: 'privacy.html', text: 'Read how we look after your details' }), '.'),
  );
  return box;
}
