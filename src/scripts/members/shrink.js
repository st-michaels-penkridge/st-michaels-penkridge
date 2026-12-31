// A chosen photo is shrunk to 1600px and saved as a JPEG.
import { h } from './ui.js';

// Drawing it afresh also drops any location data the camera stored in it.
export function shrink(file) {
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
