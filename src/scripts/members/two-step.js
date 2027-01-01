// The second step that admins and editors take when they sign in
import { api } from './api.js';
import { route } from './app.js';
import { state } from './state.js';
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

// What the app is, for someone who has never heard of one
export function aboutApp() {
  return h('p', {
    text: 'An authenticator app is a free app on your phone. It shows a 6-digit code for this website that changes every 30 seconds. Typing it here proves it is really you.',
  });
}

// What the code opens: everything for an admin, the notice board for an editor
export const tools = () => (state.access.admin_account ? 'admin tools' : 'notice board');
export const role = () => (state.access.admin_account ? 'an admin' : 'an editor');

// Admins and editors type their two-step code before their tools open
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
            text: `You're ${role()}, so you need a second code before the ${tools()} open${state.access.admin_account ? '' : 's'}. The code comes from an authenticator app. Setting it up takes about a minute.`,
          }),
          aboutApp(),
          h('p', { text: 'We suggest Google Authenticator. Get it first:' }),
          getApp(),
          h('a', { class: 'button', icon: 'next', href: 'account.html#two-step', text: 'Set it up' }),
        );
        return;
      }
      const code = input({ inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', class: 'm-code' });
      const go = button(`Unlock ${state.access.admin_account ? '' : 'the '}${tools()}`, 'button', { icon: 'unlock' });
      const form = h('form', { class: 'm-form m-inline-form' }, field('Code from your authenticator app', code), go);
      form.addEventListener(
        'submit',
        act(go, async () => {
          await api.mfaVerify(factors[0].id, code.value.replace(/\D/g, ''));
          state.access = await api.access();
          say(state.access.admin_account ? 'Admin tools unlocked.' : 'Notice board unlocked.', 'ok');
          if (after) after();
          else route();
        }),
      );
      add(
        card,
        h('h2', { text: where === 'banner' ? `Unlock the ${tools()}` : state.access.admin_account ? 'Admin tools are locked' : 'The notice board is locked' }),
        aboutApp(),
        h('p', { text: 'Open the app you used when you set this up, find this website in it, and type the code it shows now.' }),
        form,
        h('h3', { text: "Don't have the app on this phone?" }),
        h('p', {
          text: "Most people use Google Authenticator. Get it here, then sign in to it with the Google account you used before and your codes should come back. If you set this up in the iPhone's Passwords app, look there instead.",
        }),
        getApp(),
        h('p', { class: 'm-help', text: 'Still no code for this website? Ask whoever looks after the website to reset it, and you can set it up again.' }),
      );
    })
    .catch((e) => {
      say(e.message, 'error');
    });
  return card;
}
