// How a picture sits in its frame: its shape, how far it is zoomed in, and which part shows
import { field, h, input } from './ui.js';

// The picture inside its frame, cropped the same way as on the home page
export function cropped(src, p) {
  const img = h('img', { alt: '', src: src || null });
  img.style.setProperty('--x', `${p.focus_x}%`);
  img.style.setProperty('--y', `${p.focus_y}%`);
  img.style.setProperty('--zoom', p.zoom);
  return img;
}

/** A preview to drag, and the sliders that do the same. `show` puts another picture in it, `value` is what to save. */
export function cropper(src, d) {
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
  const img = cropped(src, d);
  const frame = h('div', { class: 'board-frame m-crop' }, img);
  const preview = h('figure', { class: 'board-picture m-crop-preview' }, frame, h('figcaption', { text: 'Drag the picture to move it, or use the sliders.' }));

  function draw() {
    preview.setAttribute('data-shape', shape.value);
    img.style.setProperty('--x', `${fx.value}%`);
    img.style.setProperty('--y', `${fy.value}%`);
    img.style.setProperty('--zoom', zoom.value);
    preview.hidden = !img.getAttribute('src');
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

  draw();

  return {
    preview,
    controls: [
      h('div', { class: 'm-row m-wrap' }, field('Shape', shape), field('Size', zoom, 'Slide right to zoom in.')),
      h('div', { class: 'm-row m-wrap' }, field('Left and right', fx), field('Up and down', fy)),
    ],
    show(url) {
      img.src = url;
      fx.value = fy.value = '50';
      zoom.value = '1';
      draw();
    },
    value: () => ({ shape: shape.value, zoom: Number(zoom.value), focus_x: Number(fx.value), focus_y: Number(fy.value) }),
  };
}
