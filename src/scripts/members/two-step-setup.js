// Turning two-step sign-in on, from My details
import { api } from './api.js';
import { route } from './app.js';
import { state } from './state.js';
import { aboutApp, getApp, role, tools, twoStepGate } from './two-step.js';
import { act, add, button, clear, field, h, input, say, section } from './ui.js';

export async function twoStepSetup() {
  const part = section('Two-step sign-in');
  part.id = 'two-step';
  const box = h('div');
  add(part, box);
  async function draw() {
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
          ` When you sign in, you'll be asked for the code from your authenticator app before the ${tools()} open${a.admin_account ? '' : 's'}.`,
        ),
      );
      if (a.editor_account && !a.editor)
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
        text: a.editor_account
          ? `You're ${role()}, so you need this. As well as the email link, you'll type a code from an authenticator app.`
          : "Optional for members. As well as the email link, you'll type a code from an authenticator app.",
      }),
      aboutApp(),
      h('p', { text: 'We suggest Google Authenticator. Get it first:' }),
      getApp(),
      h('p', { class: 'm-help', text: 'On an iPhone you can use the built-in Passwords app instead, if you prefer.' }),
    );
    const start = h('button', { type: 'button', class: 'button slim', text: 'Set it up' });
    start.addEventListener(
      'click',
      act(start, async () => {
        const enrolment = await api.mfaEnroll();
        add(clear(box), codeForm(enrolment));
        box.querySelector('.m-code').focus();
      }),
    );
    add(box, start);
  }
  await draw();
  return part;
}

/** The square to scan, then the first code from the app */
function codeForm({ qr, secret, factorId }) {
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
        h('img', { class: 'm-qr', src: qr, alt: 'QR code for your authenticator app', width: '180', height: '180' }),
        h(
          'p',
          { class: 'm-key' },
          h('span', { class: 'm-label', text: "Can't scan it? Type this into the app instead: " }),
          h('code', { text: secret.replace(/(.{4})/g, '$1 ').trim() }),
        ),
      ),
      h('li', null, 'The app now shows 6 numbers that change every 30 seconds. Type the numbers you see now.', field('The 6 numbers', code)),
    ),
    turnOn,
  );
  form.addEventListener(
    'submit',
    act(turnOn, async () => {
      await api.mfaVerify(factorId, code.value.replace(/\D/g, ''));
      state.access = await api.access();
      say('Two-step sign-in is on.', 'ok');
      await route();
    }),
  );
  return form;
}
