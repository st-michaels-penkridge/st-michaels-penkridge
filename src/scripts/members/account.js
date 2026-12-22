// My details, two-step sign-in, and a person's own data
import { api } from './api.js';
import { frame, main, route, state } from './app.js';
import { getApp, twoStepGate } from './two-step.js';
import { act, add, button, clear, download, field, h, input, say, section } from './ui.js';

export async function accountPage() {
  const me = await api.myDetails();

  const s1 = section('Your details');
  const nm = input({ value: me.full_name, maxlength: '80', required: true, autocomplete: 'name' });
  const ph = input({ type: 'tel', value: me.phone || '', maxlength: '20', autocomplete: 'tel' });
  const save = button('Save', 'button slim');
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
  add(s1, f);
  add(main, s1);

  // Two-step sign-in
  const s2 = section('Two-step sign-in');
  s2.id = 'two-step';
  const box = h('div');
  add(s2, box);
  add(main, s2);
  async function drawTwoStep() {
    clear(box);
    const factors = await api.mfaFactors();
    const a = state.access;
    if (factors.length) {
      add(
        box,
        h(
          'p',
          null,
          h('span', { class: 'm-tag m-tag-red', text: 'On.' }),
          " When you sign in, you'll be asked for the code from your authenticator app before the admin tools open.",
        ),
      );
      if (a.admin_account && !a.admin)
        add(
          box,
          twoStepGate('banner', () => {
            route();
          }),
        );
      return;
    }
    add(
      box,
      h('p', {
        text: a.admin_account
          ? "You're an admin, so you need this. As well as the email link, you'll type a code from an app on your phone, so nobody can get into the admin tools with just your email."
          : "Optional for members. As well as the email link, you'll type a code from an app on your phone.",
      }),
      h('p', { text: "You'll need the free Google Authenticator app on your phone. Get it first:" }),
      getApp(),
      h('p', { class: 'm-help', text: 'On an iPhone you can use the built-in Passwords app instead, if you prefer.' }),
    );
    const start = h('button', { type: 'button', class: 'button slim', text: 'Set it up' });
    start.addEventListener(
      'click',
      act(start, async () => {
        const e = await api.mfaEnroll();
        clear(box);
        const code = input({ inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', class: 'm-code', required: true });
        const turnOn = button('Turn it on', 'button slim');
        const form = h(
          'form',
          { class: 'm-form' },
          h(
            'ol',
            { class: 'm-steps' },
            h(
              'li',
              null,
              "Open the Google Authenticator app. Tap the + button, then “Scan a QR code”. Don't have it yet? ",
              getApp(),
              h('p', {
                class: 'm-help',
                text: 'Using the iPhone Passwords app instead: find or add an entry for this website, tap “Set Up Verification Code”, then “Scan QR Code with Camera”.',
              }),
            ),
            h(
              'li',
              null,
              'The square to scan:',
              e.qr
                ? h('img', { class: 'm-qr', src: e.qr, alt: 'QR code for your authenticator app', width: '180', height: '180' })
                : h('p', { class: 'm-help', text: "In the demo there's no QR code. Type any 6 numbers below." }),
              h(
                'p',
                { class: 'm-key' },
                h('span', { class: 'm-label', text: "Can't scan it? Type this into the app instead: " }),
                h('code', { text: e.secret.replace(/(.{4})/g, '$1 ').trim() }),
              ),
            ),
            h('li', null, 'The app now shows 6 numbers that change every 30 seconds. Type the numbers you see now.', field('The 6 numbers', code)),
          ),
          turnOn,
        );
        form.addEventListener(
          'submit',
          act(turnOn, async () => {
            await api.mfaVerify(e.factorId, code.value.replace(/\D/g, ''));
            state.access = await api.access();
            say('Two-step sign-in is on.', 'ok');
            frame();
            await accountPage();
          }),
        );
        add(box, form);
        code.focus();
      }),
    );
    add(box, start);
  }
  await drawTwoStep();

  // Your data
  const s3 = section('Your data');
  s3.id = 'your-data';
  add(
    s3,
    h('p', {
      text: "We keep your name, your email address, your phone number if you've added one, which teams you're on, your rota dates and your away dates. Nothing else.",
    }),
  );
  const dl = h('button', { type: 'button', class: 'button quiet', text: 'Download my data' });
  dl.addEventListener(
    'click',
    act(dl, async () => {
      download('my-st-michaels-data.json', await api.myData());
    }),
  );
  const confirmText = input({ autocomplete: 'off', placeholder: 'delete' });
  const del = button('Delete my account', 'button quiet m-danger');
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
    s3,
    h('div', { class: 'm-row' }, dl),
    fd,
    h('p', { class: 'm-help' }, h('a', { href: 'privacy.html', text: 'Read how we look after your details' }), '.'),
  );
  add(main, s3);
}
