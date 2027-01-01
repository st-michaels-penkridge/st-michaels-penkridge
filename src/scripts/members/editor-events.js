// What's coming up, on the What's on page
import { api } from './api.js';
import { beforeYouPublish, cancelButton, counter } from './editor-parts.js';
import { plainDate, today } from './format.js';
import { act, add, button, clear, confirmButton, empty, field, h, input, say, section } from './ui.js';

function eventForm(evt, onDone) {
  const d = evt || { starts_on: '', start_time: '', title: '', summary: '', published: true };
  const date = input({ type: 'date', value: d.starts_on || '', required: true });
  const t = input({ type: 'time', value: (d.start_time || '').slice(0, 5) });
  const title = input({ value: d.title, maxlength: '80', required: true });
  const summary = h('textarea', { rows: '3', maxlength: '300' });
  summary.value = d.summary || '';
  const pub = input({ type: 'checkbox', checked: d.published !== false });
  const save = button(evt ? 'Save changes' : 'Add to Coming up', 'button slim', { icon: 'tick' });
  const f = h(
    'form',
    { class: 'm-form m-edit' },
    h('div', { class: 'm-row m-wrap' }, field('Date', date), field('Time (optional)', t)),
    field('Title', title),
    field('A line or two about it', summary),
    counter(summary, 300),
    h('label', { class: 'm-check' }, pub, ' Show it on the website'),
    beforeYouPublish(),
    h(
      'div',
      { class: 'm-row' },
      save,
      evt && cancelButton(onDone),
    ),
  );
  f.addEventListener(
    'submit',
    act(save, async () => {
      if (!date.value || !title.value.trim()) throw new Error('Give the event a date and a title.');
      await api.saveEvent({
        id: evt && evt.id,
        starts_on: date.value,
        start_time: t.value || null,
        title: title.value.trim(),
        summary: summary.value.trim(),
        published: pub.checked,
      });
      say(evt ? 'Saved.' : 'Added to Coming up.', 'ok');
      onDone(true);
    }),
  );
  return f;
}

export function eventsEditor(list) {
  const s = section('Coming up', "What's on page");
  const body = h('div');
  async function redraw() {
    drawList(await api.events());
  }
  function drawList(items) {
    clear(body);
    const t = today();
    const upcoming = items.filter((e) => e.starts_on >= t);
    const past = items.filter((e) => e.starts_on < t).reverse();
    if (!upcoming.length) add(body, empty('Nothing coming up. Add the next event below.'));
    add(body, h('ul', { class: 'm-items' }, upcoming.map(item)));
    if (past.length)
      add(body, h('details', { class: 'm-past' }, h('summary', { text: `Past events (${past.length})` }), h('ul', { class: 'm-items' }, past.map(item))));
    const addBox = h(
      'details',
      { class: 'm-add-box', open: !upcoming.length },
      h('summary', { text: 'Add an event' }),
      eventForm(null, () => {
        redraw();
      }),
    );
    add(body, addBox);
  }
  function item(e) {
    const li = h('li', { class: `m-item${e.published ? '' : ' is-draft'}` });
    function view() {
      clear(li);
      add(
        li,
        h(
          'div',
          { class: 'm-item-date' },
          h('strong', { text: plainDate(e.starts_on, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }),
          e.start_time ? h('span', { text: e.start_time.slice(0, 5) }) : null,
        ),
        h(
          'div',
          { class: 'm-item-body' },
          h('h3', { text: e.title }),
          e.summary ? h('p', { text: e.summary }) : null,
          e.published ? null : h('span', { class: 'm-tag', text: 'Hidden from the website' }),
        ),
        h(
          'div',
          { class: 'm-row' },
          h('button', { type: 'button', class: 'button quiet', icon: 'edit', text: 'Edit', onclick: edit }),
          confirmButton(
            'Remove',
            'Yes, remove it',
            async () => {
              await api.deleteEvent(e.id);
              say('Removed.', 'ok');
              redraw();
            },
            'button quiet',
            'remove',
          ),
        ),
      );
    }
    function edit() {
      clear(li);
      add(
        li,
        eventForm(e, (changed) => {
          if (changed) redraw();
          else view();
        }),
      );
    }
    view();
    return li;
  }
  drawList(list);
  add(s, body);
  return s;
}
