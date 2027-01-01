// The newsletter: getting it, stopping it, reading it and, for editors, writing it
import { api } from './api.js';
import { route } from './app.js';
import { main, state } from './state.js';
import { act, add, button, confirmButton, field, h, input, intro, rows, say, section } from './ui.js';
import { markRead } from './waiting.js';

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric' });

export async function newsletterPage() {
  const token = new URLSearchParams(location.search).get('stop');
  if (token) return stopPage(token);

  const [gets, letters] = await Promise.all([api.getsNewsletter(), api.newsletters()]);
  const press = h('button', { type: 'button', class: gets ? 'button ghost' : 'button', icon: gets ? 'close' : 'post', text: gets ? 'Stop sending it' : 'Send it to me' });
  press.addEventListener(
    'click',
    act(press, async () => {
      await api.setNewsletter(!gets);
      say(gets ? "Stopped. You won't get any more." : "You're on the list. Every newsletter also has a link to stop it.", 'ok');
      route();
    }),
  );
  add(
    main,
    intro('Newsletter', 'News from the church by email.'),
    h(
      'section',
      { class: 'm-panel' },
      h(
        'div',
        { class: 'm-row-words' },
        h('h2', { class: 'm-title', text: gets ? 'You get it by email' : "You don't get it by email" }),
        h('p', { text: gets ? 'Stop it here whenever you like.' : 'You can still read every one on this page.' }),
      ),
      press,
    ),
  );
  if (state.access.editor) add(main, writing(letters.filter((letter) => !letter.sent_at)));
  const sent = letters.filter((letter) => letter.sent_at);
  markRead(sent[0]?.sent_at);
  add(
    main,
    add(
      section('Read them here'),
      sent.length
        ? rows(sent.map((letter, i) => h('li', null, h('details', { class: 'm-letter', open: i === 0 }, h('summary', null, h('h3', { text: letter.title }), h('span', { text: day(letter.sent_at) })), h('div', { class: 'm-letter-body', text: letter.body })))))
        : h('p', { text: 'The first one is still to come.' }),
    ),
  );
}

// From the link in an email. It asks first, because some mail programs open every link to check it's safe.
function stopPage(token) {
  const stop = h('button', { type: 'button', class: 'button', icon: 'close', text: 'Stop the newsletter' });
  const words = h('p', { text: "Press the button and we won't send you any more." });
  stop.addEventListener(
    'click',
    act(stop, async () => {
      await api.stopNewsletter(token);
      words.textContent = "Done. You won't get any more newsletters.";
      stop.remove();
    }),
  );
  add(main, h('h1', { text: 'Newsletter' }), words, stop, h('p', null, h('a', { href: '/', text: 'Church website' })));
}

function writing(drafts) {
  const part = section('Write the next one', 'It goes to everyone who asked for it. Check with people before you name them.');
  for (const draft of [...drafts, null]) {
    if (!draft && drafts.length) continue;
    const title = input({ value: draft?.title ?? '', maxlength: '80', required: true });
    const body = h('textarea', { rows: '12', maxlength: '8000' });
    body.value = draft?.body ?? '';
    const save = button('Save for later', 'button ghost', { icon: 'tick' });
    const keep = async () => {
      if (!title.value.trim() || !body.value.trim()) throw new Error('Give it a title and some words first.');
      await api.saveNewsletter({ id: draft?.id, title: title.value.trim(), body: body.value.trim() });
    };
    const form = h(
      'form',
      { class: 'm-form' },
      field('Title', title, 'This is also the subject of the email.'),
      field('The newsletter', body, 'Leave an empty line between paragraphs.'),
      h(
        'div',
        { class: 'm-row' },
        draft &&
          confirmButton(
            'Send it',
            'Yes, email everyone now',
            async () => {
              await keep();
              const { sent, missed } = await api.sendNewsletter(draft.id);
              say(`Sent to ${sent} ${sent === 1 ? 'person' : 'people'}.${missed ? ` ${missed} could not be sent.` : ''}`, missed ? 'error' : 'ok');
              route();
            },
            'button',
            'send',
          ),
        save,
        draft &&
          confirmButton(
            'Throw it away',
            'Yes, throw it away',
            async () => {
              await api.deleteNewsletter(draft.id);
              route();
            },
            'button quiet',
            'remove',
          ),
      ),
      !draft && h('p', { class: 'm-help', text: 'Save it first, then you can read it through and send it.' }),
    );
    form.addEventListener(
      'submit',
      act(save, async () => {
        await keep();
        say('Saved. Nobody has been sent it yet.', 'ok');
        route();
      }),
    );
    add(part, form);
  }
  return part;
}
