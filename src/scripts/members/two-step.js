// The second step that admins take when they sign in
import { api } from './api.js';
import { route, state } from './app.js';
import { act, add, button, field, h, input, say } from './ui.js';

// Official store pages for Google Authenticator, so nobody is left stranded at the setup step
export function getApp() {
  function store(label, href) {
    return h('a', { class: 'button quiet', href, target: '_blank', rel: 'noopener', text: label });
  }
  return h(
    'p',
    { class: 'm-get-app' },
    store('Get it on the App Store', 'https://apps.apple.com/gb/app/google-authenticator/id388497605'),
    store('Get it on Google Play', 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2'),
  );
}

// Admins type their two-step code before the admin tools open
export function twoStepGate(where, after) {
  const card = h('div', { class: 'm-card m-gate' });
  api
    .mfaFactors()
    .then((factors) => {
      if (!factors.length) {
        add(
          card,
          h('h2', { text: 'Turn on two-step sign-in' }),
          h('p', {
            text: "You're an admin, so you need two-step sign-in before the admin tools open. It takes a minute with the free Google Authenticator app on your phone.",
          }),
          getApp(),
          h('a', { class: 'button', href: 'account.html#two-step', text: 'Set it up' }),
        );
        return;
      }
      const code = input({ inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', class: 'm-code' });
      const go = button('Unlock admin tools');
      const form = h('form', { class: 'm-form m-inline-form' }, field('Code from your authenticator app', code), go);
      form.addEventListener(
        'submit',
        act(go, async () => {
          await api.mfaVerify(factors[0].id, code.value.replace(/\D/g, ''));
          state.access = await api.access();
          say('Admin tools unlocked.', 'ok');
          if (after) after();
          else route();
        }),
      );
      add(
        card,
        h('h2', { text: where === 'banner' ? 'Unlock the admin tools' : 'Admin tools are locked' }),
        h('p', {
          text:
            api.mode === 'demo'
              ? 'Type the 6-digit code from your authenticator app. In the demo, any 6 numbers work.'
              : 'Type the 6-digit code from your authenticator app.',
        }),
        form,
      );
    })
    .catch((e) => {
      say(e.message, 'error');
    });
  return card;
}
