// The 404 page: Bethlehem on a starry night, cut into thin paper slips that hang and fold like sequins.
// Each slip folds in half like a sequin: brush right and its left half folds over to show a verse
// (King James Version) on its back; brush left to open it again, or to fold the right half over to show another verse.
(function () {
  var scene = document.querySelector(".slip-scene");
  if (!scene) return;
  var cv = scene.querySelector("canvas"), ctx = cv.getContext("2d");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");

  var READINGS = [
    ["There was no room for them in the inn", "Luke 2:7"],
    ["Wrapped him in swaddling clothes", "Luke 2:7"],
    ["And laid him in a manger", "Luke 2:7"],
    ["Shepherds abiding in the field", "Luke 2:8"],
    ["Keeping watch over their flock by night", "Luke 2:8"],
    ["Fear not: for, behold, I bring you good tidings", "Luke 2:10"],
    ["Unto you is born this day in the city of David a Saviour", "Luke 2:11"],
    ["A multitude of the heavenly host praising God", "Luke 2:13"],
    ["Glory to God in the highest", "Luke 2:14"],
    ["On earth peace, good will toward men", "Luke 2:14"],
    ["Let us now go even unto Bethlehem", "Luke 2:15"],
    ["Mary kept all these things, and pondered them in her heart", "Luke 2:19"],
    ["My soul doth magnify the Lord", "Luke 1:46"],
    ["We have seen his star in the east", "Matthew 2:2"],
    ["The star went before them", "Matthew 2:9"],
    ["They rejoiced with exceeding great joy", "Matthew 2:10"],
    ["Gold, and frankincense, and myrrh", "Matthew 2:11"],
    ["Emmanuel, which being interpreted is, God with us", "Matthew 1:23"],
    ["Thou shalt call his name JESUS", "Matthew 1:21"],
    ["But thou, Bethlehem Ephratah", "Micah 5:2"],
    ["The people that walked in darkness have seen a great light", "Isaiah 9:2"],
    ["Unto us a child is born, unto us a son is given", "Isaiah 9:6"],
    ["Wonderful, Counsellor, The mighty God", "Isaiah 9:6"],
    ["The Prince of Peace", "Isaiah 9:6"],
    ["And shall call his name Immanuel", "Isaiah 7:14"],
    ["Arise, shine; for thy light is come", "Isaiah 60:1"],
    ["The light shineth in darkness", "John 1:5"],
    ["The Word was made flesh, and dwelt among us", "John 1:14"],
    ["I am the light of the world", "John 8:12"],
    ["For God so loved the world", "John 3:16"],
    ["In my Father's house are many mansions", "John 14:2"],
    ["I am the way, the truth, and the life", "John 14:6"],
    ["Seek, and ye shall find", "Matthew 7:7"],
    ["Knock, and it shall be opened unto you", "Matthew 7:7"],
    ["He was lost, and is found", "Luke 15:24"],
    ["The heavens declare the glory of God", "Psalm 19:1"],
    ["He telleth the number of the stars", "Psalm 147:4"],
    ["Thy word is a lamp unto my feet", "Psalm 119:105"],
    ["The Lord is my shepherd; I shall not want", "Psalm 23:1"]
  ];

  var W, H, dpr, sw, sh, step, art, slips = [], pointer = null, lastMove = 0;

  // A fixed seed, so the town and the stars are the same on every visit
  var seed;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  // Bethlehem: deep sky, silver stars, the gold star with its long ray, hills, and a town of domes and flat roofs
  function paint() {
    seed = 7;
    art = document.createElement("canvas");
    art.width = W * dpr; art.height = H * dpr;
    var g = art.getContext("2d"), upright = W < H;
    g.scale(dpr, dpr);
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#05060d"); sky.addColorStop(0.65, "#141a33"); sky.addColorStop(0.85, "#262c4a");
    g.fillStyle = sky; g.fillRect(0, 0, W, H);

    for (var i = 0, n = W * H / 2200; i < n; i++) {
      g.fillStyle = "rgba(225, 228, 236, " + (0.35 + rand() * 0.6) + ")";
      g.beginPath(); g.arc(rand() * W, rand() * H * 0.7, 0.5 + rand() * 1.3, 0, 7); g.fill();
    }

    var sx = W * (upright ? 0.7 : 0.78), sy = H * (upright ? 0.12 : 0.2), sr = Math.min(W, H) * 0.09;
    var glow = g.createRadialGradient(sx, sy, 0, sx, sy, sr * 3.2);
    glow.addColorStop(0, "rgba(240, 210, 130, .45)"); glow.addColorStop(1, "rgba(240, 210, 130, 0)");
    g.fillStyle = glow; g.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
    var ray = g.createLinearGradient(0, sy, 0, H * 0.8);
    ray.addColorStop(0, "rgba(240, 210, 130, .35)"); ray.addColorStop(1, "rgba(240, 210, 130, 0)");
    g.fillStyle = ray;
    g.beginPath(); g.moveTo(sx - 2, sy); g.lineTo(sx - sr * 0.9, H * 0.8); g.lineTo(sx + sr * 0.9, H * 0.8); g.lineTo(sx + 2, sy); g.fill();
    g.fillStyle = "#e9c46a";
    g.beginPath();
    for (var k = 0; k < 16; k++) { // four long points, the lowest longest, and four short ones
      var a = k * Math.PI / 8 - Math.PI / 2;
      var len = k % 4 === 0 ? (k === 8 ? 1.9 : 1.15) : k % 2 === 0 ? 0.42 : 0.12;
      g.lineTo(sx + Math.cos(a) * sr * len, sy + Math.sin(a) * sr * len);
    }
    g.fill();

    g.fillStyle = "#1c2240";
    g.beginPath(); g.moveTo(0, H * 0.74);
    g.quadraticCurveTo(W * 0.25, H * 0.64, W * 0.5, H * 0.72); g.quadraticCurveTo(W * 0.8, H * 0.8, W, H * 0.68);
    g.lineTo(W, H); g.lineTo(0, H); g.fill();

    // The town, along a low ridge under the star
    var base = H * 0.88, x = W * (upright ? 0.02 : 0.3), end = W * (upright ? 0.98 : 0.97), unit = Math.max(18, Math.min(W, H * 1.4) / 26);
    while (x < end) {
      var bw = unit * (1.4 + rand() * 2), bh = unit * (1.2 + rand() * 2.8);
      g.fillStyle = "#05060a";
      g.fillRect(x, base - bh, bw, bh + 2);
      if (rand() < 0.4) { g.beginPath(); g.arc(x + bw / 2, base - bh, bw * 0.38, Math.PI, 0); g.fill(); }
      else if (rand() < 0.3) g.fillRect(x + bw * 0.3, base - bh - unit * 1.4, bw * 0.4, unit * 1.4);
      g.fillStyle = "#e9c46a"; // lamplit windows
      for (var wy = base - bh + unit * 0.5; wy < base - unit * 0.6; wy += unit * 0.9) {
        for (var wx = x + unit * 0.35; wx < x + bw - unit * 0.5; wx += unit * 0.8) if (rand() < 0.25) g.fillRect(wx, wy, unit * 0.26, unit * 0.36);
      }
      x += bw + unit * rand() * 0.5;
    }
    g.fillStyle = "#030305";
    g.beginPath(); g.moveTo(0, H * 0.9); g.quadraticCurveTo(W * 0.5, H * 0.84, W, H * 0.9); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  }

  function wrap(text, room) {
    var lines = [""];
    text.split(" ").forEach(function (word) {
      var next = lines[lines.length - 1] ? lines[lines.length - 1] + " " + word : word;
      if (ctx.measureText(next).width > room && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = next;
    });
    return lines;
  }

  // Fits a verse into one half of a slip: smaller letters for a long verse, never more than three lines
  function setVerse(r, room, font) {
    var f = font, lines;
    for (;;) {
      ctx.font = f + "px 'Bellota Text', sans-serif";
      lines = wrap(r[0], room);
      if ((lines.length <= 3 && f + 3 + (lines.length - 1) * f * 1.15 <= sh - 5 - f * 1.15) || f <= 7) break; // leaves a line clear for the reference
      f -= 0.5;
    }
    return { lines: lines, ref: r[1], font: f };
  }

  function build() {
    W = scene.clientWidth; H = scene.clientHeight; dpr = window.devicePixelRatio || 1;
    if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint();
    sw = W < 600 ? 128 : 176; sh = Math.round(sw * 0.36); step = sh + 2;
    var font = Math.max(8, Math.round(sh * 0.19));
    slips = []; seed = 11;
    var cols = Math.ceil(W / sw) + 1, n = 0;
    for (var row = 0, y = -sh * 0.2; y < H; row++, y += step) {
      for (var c = 0; c < cols; c++) {
        slips.push({
          x: c * sw - (row % 2) * sw / 2, y: y, tilt: (rand() - 0.5) * 0.05,
          // four verses to a slip: one faint on the picture side of each half, another on the back of each half
          faces: [0, 1, 2, 3].map(function () { return setVerse(READINGS[n++ % READINGS.length], sw / 2 - 10, font); }),
          fold: 0, target: 0, delay: 0, changed: 0
        });
      }
    }
    draw();
  }

  // The front of a half is its piece of the picture; the back is silver paper with a verse
  function front(s, half) {
    var ox = half * sw / 2;
    ctx.drawImage(art, (s.x + ox) * dpr, s.y * dpr, sw / 2 * dpr, sh * dpr, ox, 0, sw / 2, sh);
    ctx.fillStyle = "rgba(255, 255, 255, .06)"; ctx.fillRect(ox, 0, sw / 2, sh / 2); // the light catching the paper
    var v = s.faces[half];
    ctx.font = v.font + "px 'Bellota Text', sans-serif";
    ctx.fillStyle = "rgba(235, 238, 245, .11)"; // faint, so the picture still reads first
    v.lines.forEach(function (l, i) { ctx.fillText(l, ox + 5, v.font + 3 + i * v.font * 1.15); });
  }
  function back(v, x) {
    ctx.fillStyle = "#dfe1e6"; ctx.fillRect(x, 0, sw / 2, sh);
    ctx.fillStyle = "rgba(255, 255, 255, .45)"; ctx.fillRect(x, 0, sw / 2, sh / 2);
    ctx.font = v.font + "px 'Bellota Text', sans-serif";
    ctx.fillStyle = "#16161a";
    v.lines.forEach(function (l, i) { ctx.fillText(l, x + 5, v.font + 3 + i * v.font * 1.15); });
    ctx.fillStyle = "#8a6a1f";
    ctx.fillText(v.ref, x + 5, sh - 4);
  }

  // fold runs from -1 (right half laid over the left) through 0 (open flat) to 1 (left half laid over the right)
  function drawSlip(s) {
    var mid = sw / 2, f = s.fold, turn = Math.abs(f), c = Math.cos(Math.PI * turn);
    ctx.save();
    ctx.translate(s.x + mid, s.y + sh / 2); ctx.rotate(s.tilt); ctx.translate(-mid, -sh / 2);
    ctx.fillStyle = "rgba(0, 0, 0, .35)"; ctx.fillRect(1, 2, sw, sh); // shadow on the slip below
    ctx.beginPath(); ctx.rect(-sw, -2, sw * 3, sh + 4); ctx.clip();
    if (f === 0) { front(s, 0); front(s, 1); ctx.restore(); return; }
    var moving = f > 0 ? 0 : 1; // the half that folds over
    // Where it has lifted away, the picture shows dimly through the gap
    ctx.drawImage(art, (s.x + moving * mid) * dpr, s.y * dpr, mid * dpr, sh * dpr, moving * mid, 0, mid, sh);
    ctx.fillStyle = "rgba(3, 3, 5, .7)"; ctx.fillRect(moving * mid, 0, mid, sh);
    front(s, 1 - moving);
    ctx.save();
    ctx.translate(mid, 0);
    ctx.scale(c, 1); // swings over the crease in the middle
    var at; // where the half sits in this squeezed space, so it can be shaded
    if (c >= 0) { ctx.translate(-mid, 0); front(s, moving); at = moving * mid; }
    else { ctx.scale(-1, 1); at = moving === 0 ? 0 : -mid; back(s.faces[2 + moving], at); } // turned over, so unmirror the words
    ctx.fillStyle = "rgba(0, 0, 0, " + (1 - Math.abs(c)) * 0.45 + ")"; ctx.fillRect(at, 0, mid, sh);
    ctx.restore();
    ctx.fillStyle = "rgba(0, 0, 0, .35)"; ctx.fillRect(mid - 0.5, 0, 1, sh); // the crease
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = "#030305"; ctx.fillRect(0, 0, W, H);
    var busy = false;
    slips.forEach(function (s) {
      if (s.fold !== s.target) {
        busy = true;
        if (s.delay > 0) s.delay -= 16;
        else s.fold = s.target > s.fold ? Math.min(s.target, s.fold + 0.07) : Math.max(s.target, s.fold - 0.07);
      }
      drawSlip(s);
    });
    return busy;
  }

  // A stroke to the right folds an open slip's left half over, or opens a slip folded the other way; to the left, the mirror
  function push(s, way, delay) {
    var now = performance.now();
    if (now - s.changed < 400) return; // one change per pass of the hand
    var next = Math.max(-1, Math.min(1, s.target + way));
    if (next === s.target) return;
    s.target = next; s.changed = now; s.delay = still.matches ? 0 : delay;
    if (still.matches) s.fold = next;
  }

  function brush(e) {
    var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (pointer) {
      var dx = x - pointer.x, dy = y - pointer.y, len = Math.hypot(dx, dy);
      if (len > 1 && Math.abs(dx) >= Math.abs(dy) * 0.5) { // only a sideways stroke folds them
        var way = dx > 0 ? 1 : -1;
        slips.forEach(function (s) {
          var cx = s.x + sw / 2, cy = s.y + sh / 2;
          var t = Math.max(0, Math.min(1, ((cx - pointer.x) * dx + (cy - pointer.y) * dy) / (len * len)));
          var ox = Math.abs(cx - pointer.x - dx * t), oy = Math.abs(cy - pointer.y - dy * t);
          if (ox < sw * 0.5 && oy < sh * 0.6) push(s, way, t * 30);
        });
      }
    }
    pointer = { x: x, y: y }; lastMove = performance.now();
    wake();
  }
  cv.addEventListener("pointermove", brush);
  cv.addEventListener("pointerdown", function (e) { pointer = null; brush(e); });
  cv.addEventListener("pointerleave", function () { pointer = null; });

  var running = false;
  function wake() { if (!running) { running = true; requestAnimationFrame(loop); } }
  function loop() {
    running = false;
    if (draw() || performance.now() - lastMove < 300) wake();
  }

  var size = "";
  new ResizeObserver(function () {
    var now = scene.clientWidth + "x" + scene.clientHeight;
    if (now !== size) { size = now; build(); }
  }).observe(scene);
  document.fonts.load("16px 'Bellota Text'").then(build);
})();
