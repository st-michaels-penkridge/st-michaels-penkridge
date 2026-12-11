// The 404 page's night sky: a Bible reading and the star of Bethlehem in rectangular sequins, each hung from its top edge.
// Brush down or right to turn the sequins over (gold on black becomes black on silver), up or left to turn them back.
(function () {
  var band = document.querySelector(".sequin-band");
  if (!band) return;
  var cv = band.querySelector("canvas"), ctx = cv.getContext("2d");
  var quote = band.querySelector(".sequin-reading p"), ref = band.querySelector(".sequin-reading cite");
  var turn = band.querySelector("button");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Short words for the sequins, the whole verse (King James Version) for the caption
  var READINGS = [
    { sew: "The light shineth in darkness", verse: "And the light shineth in darkness; and the darkness comprehended it not.", ref: "John 1:5" },
    { sew: "Glory to God in the highest", verse: "Glory to God in the highest, and on earth peace, good will toward men.", ref: "Luke 2:14" },
    { sew: "Arise, shine; for thy light is come", verse: "Arise, shine; for thy light is come, and the glory of the LORD is risen upon thee.", ref: "Isaiah 60:1" },
    { sew: "We have seen his star", verse: "For we have seen his star in the east, and are come to worship him.", ref: "Matthew 2:2" },
    { sew: "Unto us a child is born", verse: "For unto us a child is born, unto us a son is given.", ref: "Isaiah 9:6" }
  ];
  var reading = READINGS[Math.floor(Math.random() * READINGS.length)];
  quote.textContent = reading.verse;
  ref.textContent = reading.ref;

  // Each colour of sequin is drawn once, then stamped thousands of times
  var COLOURS = { black: ["#2a2a33", "#101015"], silver: ["#f1f2f5", "#9a9ea8"], gold: ["#f0d58a", "#a87b2a"] };
  var sprites = {}, glint;
  var W, H, gap, rowH, tw, th, dpr, sequins = [], pointer = null, lastMove = 0;

  function sprite(light, dark) {
    var c = document.createElement("canvas"), w = Math.ceil(tw * dpr), h = Math.ceil(th * dpr), g = c.getContext("2d");
    c.width = w; c.height = h;
    var fill = g.createLinearGradient(0, 0, w, h);
    fill.addColorStop(0, light); fill.addColorStop(1, dark);
    g.fillStyle = fill; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(0, 0, 0, .5)"; g.beginPath(); g.arc(w / 2, h * 0.16, Math.max(0.6, w * 0.1), 0, 7); g.fill(); // the hole it hangs from
    return c;
  }

  // Draw the star and the words big and white on a hidden canvas, then read which sequins they cover
  function wrap(g, size, room) {
    g.font = "700 " + size + "px 'Bellota Text', sans-serif";
    var lines = [], line = "";
    reading.sew.split(" ").forEach(function (word) {
      var next = line ? line + " " + word : word;
      if (line && g.measureText(next).width > room) { lines.push(line); line = word; } else line = next;
    });
    lines.push(line);
    return lines;
  }

  function pattern() {
    var m = document.createElement("canvas"), g = m.getContext("2d");
    // The biggest letters that fit the words on two lines (four on a phone), so each stroke is several sequins wide
    var room = Math.min(W, 1100) - gap * 8, most = W < 600 ? 4 : 2, size = gap * 14, lines;
    while ((lines = wrap(g, size, room)).length > most || lines.some(function (l) { return g.measureText(l).width > room; })) size -= gap / 2;
    var starR = Math.min(W * 0.22, size * 1.1), top = gap * 3 + starR * 2.1;
    H = Math.ceil(top + gap * 2 + lines.length * size * 1.15 + gap * 3);
    m.width = W; m.height = H;
    g.fillStyle = "#f00"; // red marks the star
    g.beginPath();
    for (var i = 0; i < 16; i++) { // eight points, the lowest one long, as the star over Bethlehem is often drawn
      var a = i * Math.PI / 8 - Math.PI / 2, long = i % 4 === 0 ? (i === 8 ? 1.05 : 0.8) : i % 2 === 0 ? 0.38 : 0.2;
      g.lineTo(W / 2 + Math.cos(a) * starR * long, gap * 3 + starR * 0.85 + Math.sin(a) * starR * long);
    }
    g.fill();
    g.fillStyle = "#0f0"; // green marks the words
    g.font = "700 " + size + "px 'Bellota Text', sans-serif";
    g.textAlign = "center"; g.textBaseline = "top";
    g.strokeStyle = "#0f0"; g.lineWidth = gap * 0.7; g.lineJoin = "round"; // thickens the thin strokes so no letter breaks up
    lines.forEach(function (l, n) {
      g.fillText(l, W / 2, top + gap * 2 + n * size * 1.15);
      g.strokeText(l, W / 2, top + gap * 2 + n * size * 1.15);
    });
    return g;
  }

  function build() {
    dpr = window.devicePixelRatio || 1;
    W = cv.clientWidth;
    gap = W < 600 ? 6 : 8; rowH = gap * 1.15; tw = gap - 1; th = rowH - 1;
    var g = pattern(), data = g.getImageData(0, 0, W, H).data;
    sprites = { black: sprite.apply(null, COLOURS.black), silver: sprite.apply(null, COLOURS.silver), gold: sprite.apply(null, COLOURS.gold) };
    glint = sprite("rgba(255, 255, 255, .9)", "rgba(255, 255, 255, 0)");
    sequins = [];
    for (var y = rowH / 2; y < H; y += rowH) {
      for (var x = gap / 2; x < W; x += gap) {
        var p = (Math.round(y) * W + Math.round(x)) * 4, kind = data[p] > 128 ? "star" : data[p + 1] > 128 ? "word" : "sky";
        var speck = kind === "sky" && Math.random() < 0.035;
        sequins.push({
          x: x, y: y, side: 0, from: 0, t: 1, delay: 0,
          faces: kind === "sky" ? [speck ? "silver" : "black", "silver"] : ["gold", "black"],
          speck: speck, shade: 0.82 + Math.random() * 0.18, twinkle: Math.random() * 6.28
        });
      }
    }
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function flip(s, side, delay) {
    if (s.side === side) return;
    s.from = s.side; s.side = side; s.t = still.matches ? 1 : 0; s.delay = still.matches ? 0 : delay;
  }

  // Brushing: every sequin near the stroke lies the way the hand went
  function brush(e) {
    var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (pointer) {
      var dx = x - pointer.x, dy = y - pointer.y, len = Math.hypot(dx, dy);
      if (len > 1) {
        var side = dx + dy > 0 ? 1 : 0, reach = gap * 2.6;
        sequins.forEach(function (s) {
          var t = Math.max(0, Math.min(1, ((s.x - pointer.x) * dx + (s.y - pointer.y) * dy) / (len * len)));
          if (Math.hypot(s.x - pointer.x - dx * t, s.y - pointer.y - dy * t) < reach) flip(s, side, t * 40);
        });
      }
    }
    pointer = { x: x, y: y }; lastMove = performance.now();
    wake();
  }
  cv.addEventListener("pointermove", brush);
  cv.addEventListener("pointerleave", function () { pointer = null; });

  // The button turns the whole sky over in a wave from top left, for keyboards and small screens
  turn.addEventListener("click", function () {
    var side = sequins.some(function (s) { return s.side === 0; }) ? 1 : 0;
    sequins.forEach(function (s) { flip(s, side, (s.x + s.y) * 0.6); });
    wake();
  });

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    var busy = false, twinkle = !still.matches;
    sequins.forEach(function (s) {
      if (s.t < 1) {
        busy = true;
        if (s.delay > 0) s.delay -= 16; else s.t = Math.min(1, s.t + 0.07);
      }
      var face = s.t < 0.5 ? s.faces[s.from] : s.faces[s.side], squash = Math.abs(Math.cos(Math.PI * s.t));
      var alpha = s.shade;
      if (twinkle && s.speck && s.side === 0) alpha *= 0.55 + 0.45 * Math.sin(now / 700 + s.twinkle);
      ctx.globalAlpha = alpha;
      // Folds over its top edge: shorter as it turns, darker while it faces away from the light
      var top = s.y - th / 2, h = th * Math.max(0.1, squash);
      ctx.drawImage(sprites[face], s.x - tw / 2, top, tw, h);
      if (s.t < 1) { ctx.globalAlpha = (1 - squash) * 0.6; ctx.fillStyle = "#000"; ctx.fillRect(s.x - tw / 2, top, tw, h); }
      if (s.t < 1 && s.t > 0.6) { ctx.globalAlpha = (1 - s.t) * 1.5; ctx.drawImage(glint, s.x - tw / 2, top, tw, h); }
    });
    if (pointer) { // sequins near the hand catch the light
      sequins.forEach(function (s) {
        var d = Math.hypot(s.x - pointer.x, s.y - pointer.y);
        if (d < 70) { ctx.globalAlpha = (1 - d / 70) * 0.35; ctx.drawImage(glint, s.x - tw / 2, s.y - th / 2, tw, th); }
      });
    }
    ctx.globalAlpha = 1;
    return busy;
  }

  // Full speed while anything moves; otherwise just enough for the stars to twinkle, and nothing when off screen
  var visible = true, running = false;
  function wake() {
    if (!running && visible) { running = true; requestAnimationFrame(loop); }
  }
  function loop(now) {
    running = false;
    var busy = draw(now) || now - lastMove < 400;
    if (!visible) return;
    if (busy) wake();
    else if (!still.matches) { running = true; setTimeout(function () { running = false; wake(); }, 120); }
  }
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    wake();
  }).observe(cv);

  var width = 0;
  new ResizeObserver(function () {
    if (cv.clientWidth === width) return;
    width = cv.clientWidth;
    build(); wake();
  }).observe(cv);

  // Wait for the site's own font, so the sequins spell the words in it
  document.fonts.load("700 40px 'Bellota Text'").then(function () { build(); wake(); });
})();
