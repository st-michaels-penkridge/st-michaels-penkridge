// Signing in, making an account and asking to join
import { api } from './api.js';
import { frame, restart } from './app.js';
import { main } from './state.js';
import { act, add, button, clear, field, h, input, say } from './ui.js';

const isEmail = (text) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text);

// When Google or an old link sends someone back here with a problem, say what to do about it
function linkError() {
  const problem = new URLSearchParams(location.hash.slice(1)).get('error_description') || new URLSearchParams(location.search).get('error_description');
  if (!problem) return null;
  history.replaceState(null, '', location.pathname);
  if (/signups? not allowed|user not found|not allowed for this instance/i.test(problem))
    return "That account's email address isn't on our list. Use the email address the church has for you, or ask to join below.";
  if (/expired|invalid/i.test(problem)) return 'That sign-in link has run out or was already used. Ask for a new one below.';
  return "That sign-in didn't work. Please try again.";
}

// Google's light button, drawn to its branding rules
const GOOGLE_LOGO =
  '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

function googleButton() {
  const google = h('button', { type: 'button', class: 'button m-google' });
  google.innerHTML = GOOGLE_LOGO;
  add(google, 'Continue with Google');
  google.addEventListener(
    'click',
    act(google, () => api.signInWithGoogle()),
  );
  return google;
}

const link = (text, onclick) => h('button', { type: 'button', class: 'button quiet', text, onclick });
const privacy = () => h('a', { href: 'privacy.html', text: 'How we look after your details' });

/** Swap what's in the form side for something else */
function show(title, ...content) {
  add(clear(main), h('p', { class: 'm-help' }, h('a', { href: '/', text: '← Back to the website' })), h('h1', { text: title }), ...content);
}

export function signInPage() {
  frame(false);
  const problem = linkError();
  if (problem) say(problem, 'error');
  choices();
}

function choices() {
  const email = input({ type: 'email', name: 'email', autocomplete: 'email', required: true });
  const send = button('Email me a sign-in link', 'button', { icon: 'post' });
  const form = h('form', { class: 'm-form', novalidate: true }, field('Email', email), send);
  form.addEventListener(
    'submit',
    act(send, async () => {
      const address = email.value.trim();
      if (!isEmail(address)) throw new Error('Please put in a full email address, like name@example.com.');
      await api.sendLink(address);
      checkEmail(address);
    }),
  );
  show(
    'Sign in',
    h('p', { text: 'For groups, rotas and the newsletter. No password needed.' }),
    api.google && [googleButton(), h('p', { class: 'm-or', text: 'or' })],
    form,
    h('p', { class: 'm-help' }, 'New to the members area? ', api.open ? link('Make an account', makeAccount) : link('Ask to join', askToJoin), '. ', privacy()),
  );
}

function checkEmail(address, isNew = false) {
  say('');
  const code = input({ name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', required: true, class: 'm-code' });
  const go = button('Sign in');
  const form = h('form', { class: 'm-form', novalidate: true }, field('Or type the 6-digit code from the email', code), go);
  form.addEventListener(
    'submit',
    act(go, async () => {
      const digits = code.value.replace(/\D/g, '');
      if (digits.length !== 6) throw new Error('The code is 6 numbers long.');
      await api.verifyCode(address, digits);
      await restart();
    }),
  );
  show(
    'Check your email',
    isNew
      ? h('p', null, 'A link is on its way to ', h('strong', { text: address }), '. Open it to finish making your account. It works once, for the next hour.')
      : h('p', null, 'If ', h('strong', { text: address }), ' is on our list, a sign-in link is on its way. It works once, for the next hour.'),
    form,
    h(
      'p',
      { class: 'm-help' },
      'Nothing after a few minutes? Check your junk folder, or call the parish office on ',
      h('a', { href: 'tel:+441785714344', text: '01785 714344' }),
      '.',
    ),
    resendButton(address),
    link('Use a different email address', choices),
  );
  code.focus();
}

// Supabase allows one email a minute to each address, so the button counts that minute down
function resendButton(address) {
  const resend = h('button', { type: 'button', class: 'button quiet' });
  function wait() {
    const ready = Date.now() + 60_000;
    const tick = () => {
      const left = Math.ceil((ready - Date.now()) / 1000);
      resend.disabled = left > 0;
      resend.textContent = left > 0 ? `Send the link again in ${left}s` : 'Send the link again';
      if (left <= 0 || !resend.isConnected) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
  }
  resend.addEventListener('click', async () => {
    await act(resend, () => api.sendLink(address), 'A new link and code are on their way. The newest one is the one that works.')();
    wait();
  });
  wait();
  return resend;
}

function makeAccount() {
  say('');
  const name = input({ name: 'name', autocomplete: 'name', required: true, maxlength: '80' });
  const email = input({ type: 'email', name: 'email', autocomplete: 'email', required: true });
  const news = input({ type: 'checkbox', name: 'newsletter' });
  const send = button('Make my account');
  const form = h(
    'form',
    { class: 'm-form', novalidate: true },
    field('Your name', name),
    field('Email', email),
    h('label', { class: 'm-check' }, news, ' Send me the church newsletter by email'),
    send,
  );
  form.addEventListener(
    'submit',
    act(send, async () => {
      const address = email.value.trim();
      if (!name.value.trim()) throw new Error('Please give your name.');
      if (!isEmail(address)) throw new Error('Please put in a full email address, like name@example.com.');
      await api.makeAccount(name.value.trim(), address, news.checked);
      checkEmail(address, true);
    }),
  );
  show(
    'Join us',
    h('p', { text: "You don't need to be on a rota. Anyone can have an account." }),
    form,
    h('p', { class: 'm-help' }, 'We use your email to sign you in, and for the newsletter if you tick the box. ', privacy()),
    link('I already have an account', choices),
  );
  name.focus();
}

function askToJoin() {
  say('');
  const name = input({ name: 'name', autocomplete: 'name', required: true, maxlength: '80' });
  const email = input({ type: 'email', name: 'email', autocomplete: 'email', required: true });
  const note = h('textarea', { name: 'message', rows: '3', maxlength: '300' });
  const send = button('Ask to join', 'button', { icon: 'send' });
  const form = h(
    'form',
    { class: 'm-form', novalidate: true },
    field('Your name', name),
    field('Email', email),
    field('Anything we should know (optional)', note, 'For example which team you help with.'),
    send,
  );
  form.addEventListener(
    'submit',
    act(send, async () => {
      if (!name.value.trim()) throw new Error('Please give your name.');
      if (!isEmail(email.value.trim())) throw new Error('Please put in a full email address.');
      await api.requestAccess(name.value.trim(), email.value.trim(), note.value.trim());
      say('');
      show('Thank you', h('p', { text: "We've passed your request to the parish office. They'll be in touch by email." }), link('Back to sign in', choices));
    }),
  );
  show(
    'Ask to join',
    h('p', { text: 'The parish office will check, then send you an invite.' }),
    form,
    h('p', { class: 'm-help' }, 'We keep only your name and email address. ', privacy()),
    link('Back to sign in', choices),
  );
  name.focus();
}
