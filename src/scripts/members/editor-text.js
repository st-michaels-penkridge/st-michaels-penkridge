// Single lines of text on the What's on page
import { api } from './api.js';
import { act, add, button, field, h, section } from './ui.js';

export function textEditor(list) {
  const s = section('Times and details', "What's on page");
  add(
    s,
    h('p', { class: 'm-help', text: "Single lines on the What's on page. Leave one empty and the page points people to the parish Facebook page instead." }),
  );
  list.forEach((t) => {
    const v = h('textarea', { rows: '2', maxlength: '400' });
    v.value = t.value || '';
    const save = button('Save', 'button quiet', { icon: 'tick' });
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
