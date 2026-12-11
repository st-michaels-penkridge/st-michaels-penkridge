// The 404 page: Bethlehem on a starry night, cut into thin paper slips that hang and fold like sequins.
// Every slip carries a line of scripture (King James Version). Brush down or right to fold the slips over
// and read the paper side; brush up or left to fold them back into the picture.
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

    var sx = W * (upright ? 0.68 : 0.7), sy = H * (upright ? 0.45 : 0.2), sr = Math.min(W, H) * 0.09;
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

  function build() {
    W = scene.clientWidth; H = scene.clientHeight; dpr = window.devicePixelRatio || 1;
    if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint();
    sw = W < 600 ? 104 : 140; sh = Math.round(sw * 0.34); step = sh + 2;
    var font = Math.max(9, Math.round(sh * 0.24));
    ctx.font = font + "px 'Bellota Text', sans-serif";
    slips = []; seed = 11;
    var cols = Math.ceil(W / sw) + 1, n = 0;
    for (var row = 0, y = -sh * 0.2; y < H; row++, y += step) {
      for (var c = 0; c < cols; c++) {
        var x = c * sw - (row % 2) * sw / 2, r = READINGS[n++ % READINGS.length];
        var f = font, lines;
        for (;;) { // a long verse gets smaller letters, so it always fits on two lines
          ctx.font = f + "px 'Bellota Text', sans-serif";
          lines = wrap(r[0], sw - 12);
          if (lines.length <= 2 || f <= 7) break;
          f -= 0.5;
        }
        slips.push({
          x: x, y: y, tilt: (rand() - 0.5) * 0.05, lines: lines, ref: r[1], font: f,
          side: 0, from: 0, t: 1, delay: 0
        });
      }
    }
    draw();
  }

  function face(s, side) {
    var lift = s.font + 2;
    if (side === 0) {
      ctx.drawImage(art, (s.x) * dpr, s.y * dpr, sw * dpr, sh * dpr, 0, 0, sw, sh);
      ctx.fillStyle = "rgba(255, 255, 255, .06)"; ctx.fillRect(0, 0, sw, sh / 2); // the light catching the paper
      ctx.fillStyle = "rgba(235, 238, 245, .2)"; // the verse shows faintly, so the picture reads first
    } else {
      ctx.fillStyle = "#dfe1e6"; ctx.fillRect(0, 0, sw, sh);
      ctx.fillStyle = "rgba(255, 255, 255, .5)"; ctx.fillRect(0, 0, sw, sh / 2);
      ctx.fillStyle = "#16161a";
    }
    ctx.font = s.font + "px 'Bellota Text', sans-serif";
    s.lines.forEach(function (l, i) { ctx.fillText(l, 6, lift + i * s.font * 1.15); });
    if (side === 1) { ctx.fillStyle = "#8a6a1f"; ctx.fillText(s.ref, 6, lift + 2 * s.font * 1.2); }
    ctx.fillStyle = "rgba(0, 0, 0, .12)"; ctx.fillRect(0, sh * 0.5, sw, 1); // the fold in the paper
  }

  function draw() {
    ctx.fillStyle = "#030305"; ctx.fillRect(0, 0, W, H);
    var busy = false;
    slips.forEach(function (s) {
      if (s.t < 1) {
        busy = true;
        if (s.delay > 0) s.delay -= 16; else s.t = Math.min(1, s.t + 0.06);
      }
      var squash = Math.abs(Math.cos(Math.PI * s.t)), side = s.t < 0.5 ? s.from : s.side;
      ctx.save();
      ctx.translate(s.x + sw / 2, s.y); ctx.rotate(s.tilt); ctx.translate(-sw / 2, 0);
      ctx.scale(1, Math.max(0.06, squash));
      ctx.fillStyle = "rgba(0, 0, 0, .35)"; ctx.fillRect(1, 2, sw, sh); // shadow on the slip below
      ctx.beginPath(); ctx.rect(0, 0, sw, sh); ctx.clip();
      face(s, side);
      if (s.t < 1) { ctx.fillStyle = "rgba(0, 0, 0, " + (1 - squash) * 0.5 + ")"; ctx.fillRect(0, 0, sw, sh); }
      ctx.restore();
    });
    return busy;
  }

  function flip(s, side, delay) {
    if (s.side === side) return;
    s.from = s.side; s.side = side; s.t = still.matches ? 1 : 0; s.delay = still.matches ? 0 : delay;
  }

  function brush(e) {
    var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (pointer) {
      var dx = x - pointer.x, dy = y - pointer.y, len = Math.hypot(dx, dy);
      if (len > 1) {
        var side = dx + dy > 0 ? 1 : 0;
        slips.forEach(function (s) {
          var cx = s.x + sw / 2, cy = s.y + sh / 2;
          var t = Math.max(0, Math.min(1, ((cx - pointer.x) * dx + (cy - pointer.y) * dy) / (len * len)));
          var ox = Math.abs(cx - pointer.x - dx * t), oy = Math.abs(cy - pointer.y - dy * t);
          if (ox < sw * 0.6 && oy < sh * 0.9) flip(s, side, t * 30);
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
