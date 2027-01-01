// Notices, on the Notices, What's on and Bygone days pages
import { api } from './api.js';
import { beforeYouPublish, cancelButton, counter } from './editor-parts.js';
import { plainDate, today } from './format.js';
import { act, add, button, clear, confirmButton, empty, field, h, input, say, section } from './ui.js';

function noticeForm(n, onDone) {
  const d = n || { title: '', body: '', show_from: today(), show_until: '', published: true, keep: false };
  const title = input({ value: d.title, maxlength: '80', required: true });
  const body = h('textarea', { rows: '3', maxlength: '600' });
  body.value = d.body || '';
  const from = input({ type: 'date', value: d.show_from || today(), required: true });
  const until = input({ type: 'date', value: d.show_until || '' });
  const pub = input({ type: 'checkbox', checked: d.published !== false });
  const keep = input({ type: 'checkbox', checked: !!d.keep });
  const save = button(n ? 'Save changes' : 'Add the notice', 'button slim', { icon: 'tick' });
  const f = h(
    'form',
    { class: 'm-form m-edit' },
    field('Title', title),
    field('The notice', body),
    counter(body, 600),
    h('div', { class: 'm-row m-wrap' }, field('Show from', from), field('Until (optional)', until, 'Leave empty to show it until you remove it.')),
    h('label', { class: 'm-check' }, pub, ' Show it on the website'),
    h('label', { class: 'm-check' }, keep, ' Keep it in Bygone days after its last day'),
    beforeYouPublish(),
    h(
      'div',
      { class: 'm-row' },
      save,
      n && cancelButton(onDone),
    ),
  );
  f.addEventListener(
    'submit',
    act(save, async () => {
      if (!title.value.trim()) throw new Error('Give the notice a title.');
      if (until.value && until.value < from.value) throw new Error("The last day can't be before the first.");
      if (keep.checked && !until.value) throw new Error('Give it a last day, so it knows when to move to Bygone days.');
      await api.saveNotice({
        id: n && n.id,
        title: title.value.trim(),
        body: body.value.trim(),
        show_from: from.value,
        show_until: until.value || null,
        published: pub.checked,
        keep: keep.checked,
      });
      say(n ? 'Saved.' : 'Notice added.', 'ok');
      onDone(true);
    }),
  );
  return f;
}

export function noticesEditor(list) {
  const s = section('Notices', "Notices, What's on and Bygone days");
  add(
    s,
    h('p', {
      class: 'm-help',
      text: 'Publish a short update for the church community. Up to five appear on the Notices page and on What\'s on, between the dates you choose. Tick "Keep it in Bygone days" and, once its last day has passed, it moves to Past events on the Bygone days page. These notices are public, so keep private team messages out of them.',
    }),
  );
  add(s, h('a', { href: '/notices.html', target: '_blank', rel: 'noopener', text: 'View the Notices page ↗' }));
  const body = h('div');
  async function redraw() {
    drawList(await api.notices());
  }
  function drawList(items) {
    clear(body);
    const t = today();
    if (!items.length) add(body, empty('No notices.'));
    add(
      body,
      h(
        'ul',
        { class: 'm-items' },
        items.map((n) => {
          const li = h('li', { class: 'm-item' });
          const live = n.published && n.show_from <= t && (!n.show_until || n.show_until >= t);
          function view() {
            clear(li);
            add(
              li,
              h(
                'div',
                { class: 'm-item-date' },
                h('strong', {
                  text:
                    plainDate(n.show_from, { day: 'numeric', month: 'short' }) +
                    (n.show_until ? ` to ${plainDate(n.show_until, { day: 'numeric', month: 'short' })}` : ' onwards'),
                }),
              ),
              h(
                'div',
                { class: 'm-item-body' },
                h('h3', { text: n.title }),
                n.body ? h('p', { text: n.body }) : null,
                h('span', {
                  class: `m-tag${live ? ' m-tag-red' : ''}`,
                  text: live
                    ? 'On the website now'
                    : n.published && n.keep && n.show_until && n.show_until < t
                      ? 'In Bygone days'
                      : n.published
                        ? 'Not showing on these dates'
                        : 'Hidden from the website',
                }),
              ),
              h(
                'div',
                { class: 'm-row' },
                h('button', {
                  type: 'button',
                  class: 'button quiet',
                  icon: 'edit',
                  text: 'Edit',
                  onclick() {
                    clear(li);
                    add(
                      li,
                      noticeForm(n, (c) => {
                        if (c) redraw();
                        else view();
                      }),
                    );
                  },
                }),
                confirmButton(
                  'Remove',
                  'Yes, remove it',
                  async () => {
                    await api.deleteNotice(n.id);
                    say('Removed.', 'ok');
                    redraw();
                  },
                  'button quiet',
                  'remove',
                ),
              ),
            );
          }
          view();
          return li;
        }),
      ),
    );
    add(
      body,
      h(
        'details',
        { class: 'm-add-box' },
        h('summary', { text: 'Add a notice' }),
        noticeForm(null, () => {
          redraw();
        }),
      ),
    );
  }
  drawList(list);
  add(s, body);
  return s;
}
