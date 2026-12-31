// For editors and admins: notices, pictures, dates and the few lines of text the public site shows
import { api } from './api.js';
import { main } from './app.js';
import { act, add, button, clear, confirmButton, empty, field, h, input, plainDate, say, section, today } from './ui.js';

export async function editorPage() {
  add(
    main,
    h('p', { class: 'lead', text: "Saved content updates What's on. Published notices also appear on the Notices page, between the dates you choose." }),
    h('p', null, h('a', { href: '/events.html', target: '_blank', rel: 'noopener', text: "Open the What's on page" })),
  );
  // Pictures need the notice board database update; until it's applied the rest of the editor still works
  const res = await Promise.all([api.events(), api.notices(), api.siteText(), api.pictures().catch(() => null)]);
  add(main, eventsEditor(res[0]), noticesEditor(res[1]), picturesEditor(res[3]), textEditor(res[2]));
}

// Shown above every save button that puts words on the public website
const beforeYouPublish = () =>
  h('p', {
    class: 'm-help',
    text: "Anyone can read this, not only members. Check with people before you name them, above all if they're ill or grieving.",
  });

function counter(el, max) {
  const c = h('span', { class: 'm-count', 'aria-live': 'off' });
  function upd() {
    c.textContent = `${el.value.length} of ${max}`;
  }
  el.addEventListener('input', upd);
  upd();
  return c;
}

function eventForm(evt, onDone) {
  const d = evt || { starts_on: '', start_time: '', title: '', summary: '', published: true };
  const date = input({ type: 'date', value: d.starts_on || '', required: true });
  const t = input({ type: 'time', value: (d.start_time || '').slice(0, 5) });
  const title = input({ value: d.title, maxlength: '80', required: true });
  const summary = h('textarea', { rows: '3', maxlength: '300' });
  summary.value = d.summary || '';
  const pub = input({ type: 'checkbox', checked: d.published !== false });
  const save = button(evt ? 'Save changes' : 'Add to Coming up', 'button slim');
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
      evt
        ? h('button', {
            type: 'button',
            class: 'button quiet',
            text: 'Cancel',
            onclick() {
              onDone(false);
            },
          })
        : null,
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

function eventsEditor(list) {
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
          h('button', { type: 'button', class: 'button quiet', text: 'Edit', onclick: edit }),
          confirmButton(
            'Remove',
            'Yes, remove it',
            async () => {
              await api.deleteEvent(e.id);
              say('Removed.', 'ok');
              redraw();
            },
            'button quiet',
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

function noticeForm(n, onDone) {
  const d = n || { title: '', body: '', show_from: today(), show_until: '', published: true, keep: false };
  const title = input({ value: d.title, maxlength: '80', required: true });
  const body = h('textarea', { rows: '3', maxlength: '600' });
  body.value = d.body || '';
  const from = input({ type: 'date', value: d.show_from || today(), required: true });
  const until = input({ type: 'date', value: d.show_until || '' });
  const pub = input({ type: 'checkbox', checked: d.published !== false });
  const keep = input({ type: 'checkbox', checked: !!d.keep });
  const save = button(n ? 'Save changes' : 'Add the notice', 'button slim');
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
      n
        ? h('button', {
            type: 'button',
            class: 'button quiet',
            text: 'Cancel',
            onclick() {
              onDone(false);
            },
          })
        : null,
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

function noticesEditor(list) {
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

// Notice board pictures
// A chosen photo is shrunk to 1600px and saved as a JPEG.
// Drawing it afresh also drops any location data the camera stored in it.
function shrink(file) {
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = h('canvas', { width: String(Math.round(img.naturalWidth * k)), height: String(Math.round(img.naturalHeight * k)) });
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(
        (b) => {
          if (b) done(b);
          else fail(new Error("That picture couldn't be read. Try another."));
        },
        'image/jpeg',
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      fail(new Error("That file isn't a picture we can use. Try a JPEG or PNG."));
    };
    img.src = url;
  });
}

// The picture inside its frame, cropped the same way as on the home page
function cropped(src, p) {
  const img = h('img', { alt: '', src: src || null });
  img.style.setProperty('--x', `${p.focus_x}%`);
  img.style.setProperty('--y', `${p.focus_y}%`);
  img.style.setProperty('--zoom', p.zoom);
  return img;
}

function pictureForm(p, onDone) {
  const d = p || { alt: '', caption: '', shape: 'portrait', zoom: 1, focus_x: 50, focus_y: 50, show_from: today(), show_until: '', published: true };
  let file = null,
    src = d.src || '';
  const pick = input({ type: 'file', accept: 'image/jpeg,image/png,image/webp', required: !p });
  const shape = h(
    'select',
    null,
    [
      ['portrait', 'Portrait (A4, for newsletters)'],
      ['square', 'Square'],
      ['landscape', 'Landscape'],
    ].map((o) => h('option', { value: o[0], text: o[1], selected: o[0] === d.shape })),
  );
  const zoom = input({ type: 'range', min: '1', max: '3', step: '0.05', value: String(d.zoom) });
  const fx = input({ type: 'range', min: '0', max: '100', value: String(d.focus_x) });
  const fy = input({ type: 'range', min: '0', max: '100', value: String(d.focus_y) });
  const alt = input({ value: d.alt, maxlength: '200', required: true });
  const caption = input({ value: d.caption || '', maxlength: '120' });
  const from = input({ type: 'date', value: d.show_from || today(), required: true });
  const until = input({ type: 'date', value: d.show_until || '' });
  const pub = input({ type: 'checkbox', checked: d.published !== false });
  const img = cropped(src, d);
  const frame = h('div', { class: 'board-frame m-crop' }, img);
  const preview = h('figure', { class: 'board-picture m-crop-preview' }, frame, h('figcaption', { text: 'Drag the picture to move it, or use the sliders.' }));

  function draw() {
    preview.setAttribute('data-shape', shape.value);
    img.style.setProperty('--x', `${fx.value}%`);
    img.style.setProperty('--y', `${fy.value}%`);
    img.style.setProperty('--zoom', zoom.value);
    preview.hidden = !src;
  }
  [shape, zoom, fx, fy].forEach((c) => {
    c.addEventListener('input', draw);
  });

  // Dragging the picture right shows more of its left side, and so on
  let drag = null;
  function clamp(v) {
    return Math.round(Math.max(0, Math.min(100, v)));
  }
  frame.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, fx: +fx.value, fy: +fy.value };
    frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = frame.getBoundingClientRect();
    fx.value = clamp(drag.fx - (((e.clientX - drag.x) / r.width) * 100) / zoom.value);
    fy.value = clamp(drag.fy - (((e.clientY - drag.y) / r.height) * 100) / zoom.value);
    draw();
  });
  frame.addEventListener('pointerup', () => {
    drag = null;
  });
  frame.addEventListener('pointercancel', () => {
    drag = null;
  });

  pick.addEventListener('change', async () => {
    if (!pick.files[0]) return;
    try {
      file = await shrink(pick.files[0]);
      if (src.slice(0, 5) === 'blob:') URL.revokeObjectURL(src);
      src = URL.createObjectURL(file);
      img.src = src;
      fx.value = fy.value = '50';
      zoom.value = '1';
      draw();
    } catch (err) {
      say(err.message, 'error');
    }
  });
  draw();

  const save = button(p ? 'Save changes' : 'Pin it to the notice board', 'button slim');
  const f = h(
    'form',
    { class: 'm-form m-edit' },
    field(
      p ? 'Swap the picture (optional)' : 'Picture',
      pick,
      "A photo or scan, such as this month's newsletter. Only use pictures the church has permission to share, and no photos of children without their parents' consent.",
    ),
    preview,
    h('div', { class: 'm-row m-wrap' }, field('Shape', shape), field('Size', zoom, 'Slide right to zoom in.')),
    h('div', { class: 'm-row m-wrap' }, field('Left and right', fx), field('Up and down', fy)),
    field('Describe the picture', alt, 'For people who can\'t see it, for example "The November newsletter".'),
    field('Caption (optional)', caption),
    h('div', { class: 'm-row m-wrap' }, field('Show from', from), field('Until (optional)', until, 'Leave empty to show it until you remove it.')),
    h('label', { class: 'm-check' }, pub, ' Show it on the website'),
    h(
      'div',
      { class: 'm-row' },
      save,
      p
        ? h('button', {
            type: 'button',
            class: 'button quiet',
            text: 'Cancel',
            onclick() {
              onDone(false);
            },
          })
        : null,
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
          shape: shape.value,
          zoom: Number(zoom.value),
          focus_x: Number(fx.value),
          focus_y: Number(fy.value),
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

function picturesEditor(list) {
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

function textEditor(list) {
  const s = section('Times and details', "What's on page");
  add(
    s,
    h('p', { class: 'm-help', text: "Single lines on the What's on page. Leave one empty and the page points people to the parish Facebook page instead." }),
  );
  list.forEach((t) => {
    const v = h('textarea', { rows: '2', maxlength: '400' });
    v.value = t.value || '';
    const save = button('Save', 'button quiet');
    const f = h('form', { class: 'm-form m-edit' }, field(t.label, v, t.help), save);
    f.addEventListener(
      'submit',
      act(
        save,
        async () => {
          await api.saveSiteText(t.key, v.value.trim());
        },
        'Saved.',
      ),
    );
    add(s, f);
  });
  return s;
}
