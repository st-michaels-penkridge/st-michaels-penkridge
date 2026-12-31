// Small building blocks used by every members page
export const TZ = 'Europe/London';
// Build elements safely: text always goes in as text, never as HTML
export function h(tag, attrs) {
  const el = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach((k) => {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
  }
  for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
  return el;
}
// add(parent, child, child, ...): strings become text, arrays are flattened, empty values skipped
export function add(el) {
  for (let i = 1; i < arguments.length; i++) {
    const c = arguments[i];
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) {
      c.forEach((x) => {
        add(el, x);
      });
      continue;
    }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function dayLong(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
}
export function dayShort(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
}
export function time(iso) {
  return new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}
// "2026-11-08" as a date on its own, with no time zone shift
export function plainDate(ymd, opts) {
  const p = String(ymd).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', opts || { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
export function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function today() {
  return ymd(new Date());
}
export function firstName(name) {
  return String(name || '').split(' ')[0] || 'there';
}

// One place for messages, read out by screen readers
export const flash = h('div', { class: 'm-flash', role: 'status', 'aria-live': 'polite' });
export function say(msg, kind) {
  clear(flash);
  if (!msg) return;
  flash.className = `m-flash is-${kind || 'ok'}`;
  add(flash, h('p', { text: msg }));
  if (kind === 'error') flash.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// Run an action from a button: stop double clicks, show errors in plain words
export function act(btn, fn, okMsg) {
  return async (e) => {
    if (e) e.preventDefault();
    if (btn.disabled) return;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    try {
      await fn();
      if (okMsg) say(okMsg, 'ok');
    } catch (err) {
      say(err.message || String(err), 'error');
    } finally {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  };
}

// A button that asks "are you sure?" in place before it does anything
export function confirmButton(label, confirmLabel, fn, cls) {
  const b = h('button', { type: 'button', class: cls || 'button quiet', text: label });
  let armed = false,
    timer = null;
  b.addEventListener('click', async () => {
    if (!armed) {
      armed = true;
      b.textContent = confirmLabel;
      b.classList.add('is-armed');
      timer = setTimeout(() => {
        armed = false;
        b.textContent = label;
        b.classList.remove('is-armed');
      }, 5000);
      return;
    }
    clearTimeout(timer);
    armed = false;
    b.classList.remove('is-armed');
    b.textContent = label;
    await act(b, fn)();
  });
  return b;
}

export function field(label, input, help) {
  const id = input.id || `f${Math.random().toString(36).slice(2, 9)}`;
  input.id = id;
  let helpEl = null;
  if (help) {
    helpEl = h('span', { class: 'm-help', id: `${id}-help`, text: help });
    input.setAttribute('aria-describedby', `${id}-help`);
  }
  return h('div', { class: 'm-field' }, h('label', { for: id, text: label }), helpEl, input);
}
export function input(attrs) {
  return h('input', Object.assign({ type: 'text' }, attrs));
}
export function button(label, cls, attrs) {
  return h('button', Object.assign({ type: 'submit', class: cls || 'button', text: label }, attrs || {}));
}
export function section(title, note) {
  const s = h('section', { class: 'm-section' });
  add(s, h('h2', { text: title }));
  if (note) add(s, h('p', { class: 'm-help', text: note }));
  return s;
}
/** A list split by hairlines: what something is, a line about it, then what you can do */
export function rows(items) {
  return h('ul', { class: 'm-rows' }, items);
}
export function row(title, note, ...rest) {
  return h('li', null, h('div', { class: 'm-row-words' }, h('h3', { text: title }), note && h('p', { text: note })), rest);
}
/** A quiet band with one thing to do */
export function panel(title, words, ...rest) {
  return h('section', { class: 'm-panel' }, h('div', { class: 'm-row-words' }, h('h2', { class: 'm-title', text: title }), h('p', { text: words })), rest);
}

/** The one or two lines that open a page */
export function intro(title, lead) {
  return h('div', { class: 'm-hello' }, h('h1', { text: title }), lead && h('p', { class: 'lead', text: lead }));
}
export function empty(text) {
  return h('p', { class: 'm-empty', text });
}

export function download(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
