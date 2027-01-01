// Pictures pinned to the notice board, on the Notices page
import { api } from './api.js';
import { cancelButton } from './editor-parts.js';
import { plainDate, today } from './format.js';
import { cropped, cropper } from './picture-crop.js';
import { shrink } from './shrink.js';
import { act, add, button, clear, confirmButton, empty, field, h, input, say, section } from './ui.js';

function pictureForm(p, onDone) {
  const d = p || { alt: '', caption: '', shape: 'portrait', zoom: 1, focus_x: 50, focus_y: 50, show_from: today(), show_until: '', published: true };
  let file = null,
    src = d.src || '';
  const pick = input({ type: 'file', accept: 'image/jpeg,image/png,image/webp', required: !p });
  const alt = input({ value: d.alt, maxlength: '200', required: true });
  const caption = input({ value: d.caption || '', maxlength: '120' });
  const from = input({ type: 'date', value: d.show_from || today(), required: true });
  const until = input({ type: 'date', value: d.show_until || '' });
  const pub = input({ type: 'checkbox', checked: d.published !== false });
  const crop = cropper(src, d);

  pick.addEventListener('change', async () => {
    if (!pick.files[0]) return;
    try {
      file = await shrink(pick.files[0]);
      if (src.slice(0, 5) === 'blob:') URL.revokeObjectURL(src);
      src = URL.createObjectURL(file);
      crop.show(src);
    } catch (err) {
      say(err.message, 'error');
    }
  });

  const save = button(p ? 'Save changes' : 'Pin it to the notice board', 'button slim', { icon: 'tick' });
  const f = h(
    'form',
    { class: 'm-form m-edit' },
    field(
      p ? 'Swap the picture (optional)' : 'Picture',
      pick,
      "A photo or scan, such as this month's newsletter. Only use pictures the church has permission to share, and no photos of children without their parents' consent.",
    ),
    crop.preview,
    crop.controls,
    field('Describe the picture', alt, 'For people who can\'t see it, for example "The November newsletter".'),
    field('Caption (optional)', caption),
    h('div', { class: 'm-row m-wrap' }, field('Show from', from), field('Until (optional)', until, 'Leave empty to show it until you remove it.')),
    h('label', { class: 'm-check' }, pub, ' Show it on the website'),
    h(
      'div',
      { class: 'm-row' },
      save,
      p && cancelButton(onDone),
    ),
  );
  f.addEventListener(
    'submit',
    act(save, async () => {
      if (!src) throw new Error('Choose a picture first.');
      if (!alt.value.trim()) throw new Error("Describe the picture for people who can't see it.");
      if (until.value && until.value < from.value) throw new Error("The last day can't be before the first.");
      await api.savePicture(
        {
          id: p && p.id,
          path: p && p.path,
          src: p && p.src,
          alt: alt.value.trim(),
          caption: caption.value.trim(),
          ...crop.value(),
          show_from: from.value,
          show_until: until.value || null,
          published: pub.checked,
        },
        file,
      );
      say(p ? 'Saved.' : 'Pinned to the notice board.', 'ok');
      onDone(true);
    }),
  );
  return f;
}

export function picturesEditor(list) {
  const s = section('Notice board pictures', 'Notices page');
  if (!list) {
    add(s, empty("Pictures need a database update before they can be used. It's in supabase/migrations: ask whoever set up the members area to apply it."));
    return s;
  }
  add(
    s,
    h('p', {
      class: 'm-help',
      text: 'Pin up to three pictures, such as the newsletter or a poster, on the left of the Notices page. Visitors can tap one to see it full size. They appear and come down on the dates you choose.',
    }),
  );
  add(s, h('a', { href: '/notices.html', target: '_blank', rel: 'noopener', text: 'View the Notices page ↗' }));
  const body = h('div');
  async function redraw() {
    drawList(await api.pictures());
  }
  function drawList(items) {
    clear(body);
    const t = today();
    if (!items.length) add(body, empty('No pictures pinned.'));
    add(
      body,
      h(
        'ul',
        { class: 'm-items' },
        items.map((p) => {
          const li = h('li', { class: 'm-item' });
          const live = p.published && p.show_from <= t && (!p.show_until || p.show_until >= t);
          function view() {
            clear(li);
            add(
              li,
              h('figure', { class: 'board-picture m-thumb', 'data-shape': p.shape }, h('div', { class: 'board-frame' }, cropped(p.src, p))),
              h(
                'div',
                { class: 'm-item-body' },
                h('h3', { text: p.alt }),
                p.caption ? h('p', { text: p.caption }) : null,
                h('p', {
                  class: 'm-help',
                  text:
                    plainDate(p.show_from, { day: 'numeric', month: 'short' }) +
                    (p.show_until ? ` to ${plainDate(p.show_until, { day: 'numeric', month: 'short' })}` : ' onwards'),
                }),
                h('span', {
                  class: `m-tag${live ? ' m-tag-red' : ''}`,
                  text: live ? 'On the website now' : p.published ? 'Not showing on these dates' : 'Hidden from the website',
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
                      pictureForm(p, (c) => {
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
                    await api.deletePicture(p);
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
        h('summary', { text: 'Pin a picture' }),
        pictureForm(null, () => {
          redraw();
        }),
      ),
    );
  }
  drawList(list);
  add(s, body);
  return s;
}
