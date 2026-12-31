// Pieces shared by the forms that change the public website
import { h } from './ui.js';

// Shown above every save button that puts words on the public website
export const beforeYouPublish = () =>
  h('p', {
    class: 'm-help',
    text: "Anyone can read this, not only members. Check with people before you name them, above all if they're ill or grieving.",
  });

/** How much of the space has been used */
export function counter(el, max) {
  const c = h('span', { class: 'm-count', 'aria-live': 'off' });
  function upd() {
    c.textContent = `${el.value.length} of ${max}`;
  }
  el.addEventListener('input', upd);
  upd();
  return c;
}

/** `onDone(false)` puts things back as they were */
export const cancelButton = (onDone) => h('button', { type: 'button', class: 'button quiet', text: 'Cancel', onclick: () => onDone(false) });
