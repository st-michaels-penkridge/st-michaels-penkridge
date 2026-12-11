// Church seasons: the site takes on the colour of the season, as the altar frontal does.
// Advent runs from Advent Sunday to 23 December, Christmas from 24 December to Epiphany (6 January),
// Easter from Easter Day to the day before Pentecost, and Pentecost for its own week.
// To preview a season, add ?season=advent (or christmas, easter, pentecost, none) to any page address.
(function () {
  "use strict";
  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var year = today.getFullYear();

  function daysAfter(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  // Easter Day in the Western church (the Meeus/Jones/Butcher method)
  function easterDay(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }

  function seasonOn() {
    var christmas = new Date(year, 11, 25);
    // Advent Sunday is the fourth Sunday before Christmas Day
    var adventSunday = daysAfter(christmas, -(christmas.getDay() || 7) - 21);
    var easter = easterDay(year);
    var pentecost = daysAfter(easter, 49);
    if (today >= adventSunday && today < new Date(year, 11, 24)) return "advent";
    if (today >= new Date(year, 11, 24) || today <= new Date(year, 0, 6)) return "christmas";
    if (today >= easter && today < pentecost) return "easter";
    if (today >= pentecost && today < daysAfter(pentecost, 7)) return "pentecost";
    return "";
  }

  var preview = new URLSearchParams(location.search).get("season");
  var season = /^(advent|christmas|easter|pentecost|none)$/.test(preview) ? preview : seasonOn();
  if (season && season !== "none") document.documentElement.setAttribute("data-season", season);
})();

(function () {
  "use strict";
  // Size the full-screen hero to whatever height the header really is
  var mast = document.querySelector(".masthead");
  function sizeHero() {
    if (mast) document.documentElement.style.setProperty("--mast-h", mast.offsetHeight + "px");
  }
  sizeHero();
  window.addEventListener("resize", sizeHero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeHero);

  // A soft shadow under the header once the page has moved
  if (mast) {
    var onScroll = function () { mast.classList.toggle("is-scrolled", window.scrollY > 4); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Buttons and donate buttons: a light that follows the cursor, and a gentle magnet pull on .btn.
  // Only for mouse and trackpad users, and never when motion is turned off.
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fine) return;

  document.querySelectorAll(".btn, .btn-give, .btn-line, .nav a[data-nav='donate']").forEach(function (btn) {
    btn.addEventListener("pointermove", function (e) {
      var r = btn.getBoundingClientRect();
      var x = e.clientX - r.left;
      var y = e.clientY - r.top;
      btn.style.setProperty("--mx", x + "px");
      btn.style.setProperty("--my", y + "px");
      if (still) return;
      var tx = ((x - r.width / 2) / r.width) * 6;
      var ty = ((y - r.height / 2) / r.height) * 5;
      btn.style.setProperty("--tx", tx.toFixed(1) + "px");
      btn.style.setProperty("--ty", ty.toFixed(1) + "px");
    });
    btn.addEventListener("pointerleave", function () {
      btn.style.removeProperty("--tx");
      btn.style.removeProperty("--ty");
    });
  });

  // Stained glass: each window tilts slightly towards the cursor
  if (still) return;
  document.querySelectorAll(".lancet").forEach(function (glass) {
    glass.addEventListener("pointermove", function (e) {
      var r = glass.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      glass.style.setProperty("--ry", (px * 14).toFixed(2) + "deg");
      glass.style.setProperty("--rx", (-py * 6).toFixed(2) + "deg");
      glass.style.setProperty("--gx", ((px + 0.5) * 100).toFixed(1) + "%");
      glass.style.setProperty("--gy", ((py + 0.5) * 100).toFixed(1) + "%");
      glass.classList.add("is-tilting");
    });
    glass.addEventListener("pointerleave", function () {
      ["--rx", "--ry"].forEach(function (p) { glass.style.removeProperty(p); });
      glass.classList.remove("is-tilting");
    });
  });
})();

// Main menu: dropdowns on wide screens; on phones a Menu button opens a panel listing every page
(function () {
  "use strict";
  var mast = document.querySelector(".masthead");
  var toggle = document.querySelector(".nav-toggle");
  var groups = Array.prototype.slice.call(document.querySelectorAll(".nav-group"));
  function setGroup(g, open) {
    g.classList.toggle("is-open", open);
    g.querySelector(".nav-group-btn").setAttribute("aria-expanded", String(open));
  }
  function closeAll(except) { groups.forEach(function (g) { if (g !== except) setGroup(g, false); }); }
  groups.forEach(function (g) {
    var btn = g.querySelector(".nav-group-btn");
    btn.addEventListener("click", function () {
      var open = !g.classList.contains("is-open");
      closeAll(g); setGroup(g, open);
    });
    g.addEventListener("focusout", function (e) {
      if (!g.contains(e.relatedTarget) && window.matchMedia("(min-width: 1024px)").matches) setGroup(g, false);
    });
  });
  // Aim: moving from a tab down to its open menu, the pointer may cross the next tab. While it heads for the
  // menu (inside the triangle from where it left the tab to the menu's top corners) that menu stays open and
  // the crossed tab doesn't open its own. Pausing on the other tab for a moment opens it as usual.
  var nav = document.getElementById("site-nav");
  var mouse = window.matchMedia("(hover: hover) and (min-width: 1024px)");
  var aim = null, apex = null, aimTimer = 0;
  function side(p, a, b) { return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); }
  function inTriangle(p, a, b, c) {
    var d1 = side(p, a, b), d2 = side(p, b, c), d3 = side(p, c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }
  function stopAim() {
    clearTimeout(aimTimer);
    if (aim) aim.classList.remove("is-aim");
    if (nav) nav.classList.remove("is-aiming");
    aim = null; apex = null;
  }
  if (nav) {
    groups.forEach(function (g) {
      g.querySelector(".nav-group-btn").addEventListener("mouseleave", function (e) {
        if (!mouse.matches || g.contains(e.relatedTarget)) return;
        var m = g.querySelector(".nav-menu");
        if (getComputedStyle(m).visibility !== "visible") return;
        stopAim(); aim = g; apex = { x: e.clientX, y: e.clientY };
      });
    });
    document.addEventListener("mousemove", function (e) {
      if (!aim) return;
      var p = { x: e.clientX, y: e.clientY };
      if (aim.contains(e.target) && e.target.closest(".nav-menu")) return stopAim();
      var r = aim.querySelector(".nav-menu").getBoundingClientRect();
      var ok = inTriangle(p, apex, { x: r.left - 8, y: r.top + 4 }, { x: r.right + 8, y: r.top + 4 });
      if (!ok) return stopAim();
      if (!nav.classList.contains("is-aiming")) { aim.classList.add("is-aim"); nav.classList.add("is-aiming"); }
      clearTimeout(aimTimer);
      aimTimer = setTimeout(stopAim, 300);
    });
  }

  // The button reads "Close" while the menu is open
  function word(open) {
    var w = toggle.querySelector(".nav-toggle-word");
    if (w) w.textContent = open ? "Close" : "Menu";
    if (open) mast.style.setProperty("--menu-h", document.getElementById("site-nav").offsetHeight + "px");
    // Where the button sits, so the panel can spill out of it and fold back in
    var r = toggle.getBoundingClientRect();
    mast.style.setProperty("--toggle-l", r.left + "px");
    mast.style.setProperty("--toggle-r", (document.documentElement.clientWidth - r.right) + "px");
  }
  // While the full-screen menu is open, the page under it can't be tabbed to or read out, like a dialog
  function behind(off) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el !== mast && el.tagName !== "SCRIPT") el.inert = off;
    });
  }
  // Closing fades the panel out first (.is-closing), then the menu is put away
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function closeMenu(focus) {
    if (!mast.classList.contains("nav-open") || mast.classList.contains("is-closing")) return;
    toggle.setAttribute("aria-expanded", "false"); word(false);
    if (focus) toggle.focus();
    function done() { mast.classList.remove("nav-open", "is-closing"); closeAll(); behind(false); }
    if (still) return done();
    mast.classList.add("is-closing");
    setTimeout(done, 280);
  }
  if (toggle && mast) {
    toggle.addEventListener("click", function () {
      if (mast.classList.contains("is-closing")) return;
      if (mast.classList.contains("nav-open")) return closeMenu(false);
      mast.classList.add("nav-open");
      behind(true);
      toggle.setAttribute("aria-expanded", "true");
      word(true);
    });
  }
  document.addEventListener("click", function (e) {
    if (mast && mast.classList.contains("nav-open")) {
      // A click on the dimmed page closes the menu
      if (!e.target.closest("#site-nav") && !e.target.closest(".nav-toggle")) closeMenu(false);
      return;
    }
    if (!e.target.closest || !e.target.closest(".nav-group")) {
      if (window.matchMedia("(min-width: 1024px)").matches) closeAll();
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (mast && mast.classList.contains("nav-open") && toggle) { closeMenu(true); return; }
    var g = document.activeElement && document.activeElement.closest && document.activeElement.closest(".nav-group");
    closeAll();
    if (g) g.querySelector(".nav-group-btn").focus();
  });
})();

// Sign in: the link in the header says whether you're signed in to the members area on this browser.
// The members area keeps its session in localStorage (Supabase's "sb-...-auth-token"), so no network call is needed.
(function () {
  "use strict";
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav-account"));
  if (!links.length) return;
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } }
  function session() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (/^sb-.+-auth-token$/.test(key)) {
          var s = read(key);
          if (s && s.refresh_token) return s.user || {};
        }
      }
    } catch (e) { return null; }
    // The members demo (no Supabase settings) keeps its own pretend sign-in
    var cfg = window.SMP_SUPABASE;
    if (!(cfg && cfg.url)) {
      var demo = read("smp-members-demo-1");
      if (demo && demo.signedIn) return {};
    }
    return null;
  }
  function initial(user) {
    var meta = user.user_metadata || {};
    var name = meta.full_name || meta.name || user.email || "";
    return name.trim().charAt(0).toUpperCase();
  }
  function paint() {
    var user = session();
    links.forEach(function (a) {
      a.classList.toggle("is-signed-in", Boolean(user));
      a.querySelector(".nav-account-word").textContent = user ? "Members" : "Sign in";
      a.querySelector(".nav-account-state").textContent = user ? " area, you're signed in" : "";
      a.querySelector(".nav-account-mark").textContent = user ? initial(user) : "";
    });
  }
  paint();
  window.addEventListener("storage", paint);
  window.addEventListener("pageshow", paint);
  document.addEventListener("smp-auth", paint);
})();

// Cookies: on a first visit a bar asks once, with "Accept all" and "Reject all" given equal weight.
// Google's map sets cookies, so it loads only after "Accept all", or once when someone presses "Show the map".
// The answer is remembered in this browser and can be changed on the privacy page.
(function () {
  "use strict";
  var KEY = "smp-cookies";
  var settings = document.querySelector("[data-cookie-settings]");
  var bar = null;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function store(choice) {
    try { localStorage.setItem(KEY, choice); } catch (e) { /* storage blocked: ask again next visit */ }
  }
  function load(box) {
    var frame = document.createElement("iframe");
    frame.title = "Google map showing St Michael's Church, Penkridge";
    frame.src = box.getAttribute("data-src");
    frame.referrerPolicy = "no-referrer-when-downgrade";
    box.replaceWith(frame);
  }
  function loadAll() {
    document.querySelectorAll(".map-facade").forEach(load);
  }
  function ask() {
    if (bar) return;
    bar = document.createElement("div");
    bar.className = "cookie-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Cookies");
    bar.innerHTML = '<p>We use optional cookies, such as Google Maps for our map. You can change your mind at any time on our <a href="/privacy.html#cookies">privacy page</a>.</p>' +
      '<div class="actions"><button type="button" class="btn-square btn-line" data-choice="accepted">Accept all</button>' +
      '<button type="button" class="btn-square btn-line" data-choice="rejected">Reject all</button></div>';
    bar.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-choice]");
      if (!btn) return;
      store(btn.getAttribute("data-choice"));
      bar.remove();
      bar = null;
      if (btn.getAttribute("data-choice") === "accepted") loadAll();
    });
    document.body.appendChild(bar);
  }

  // "Show the map" still loads that one map, just this once
  document.querySelectorAll(".map-facade .map-load").forEach(function (btn) {
    btn.addEventListener("click", function () { load(btn.closest(".map-facade")); });
  });
  if (settings) settings.addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    ask();
  });
  if (stored() === "accepted") loadAll();
  else if (!stored()) ask();
})();

// Find a grave: example surnames roll down through the empty search field to prompt
// a search. They stop once someone types, and stay still for people who turn motion off.
(function () {
  "use strict";
  var form = document.querySelector(".grave-search");
  var hint = form && form.querySelector(".grave-hint");
  if (!hint) return;
  var input = form.querySelector("input"), name = hint.querySelector(".grave-name");
  // Surnames of a similar width, so the gap before the "…" stays small
  var names = ["Smith", "Wright", "Walker", "Taylor", "Green", "Turner", "Harris", "Baker", "Clarke", "Morris", "Parker", "Lewis",
    "Wilson", "Carter", "Mason", "Bailey", "Fisher", "Davies", "Evans", "Barker", "Moore", "Marsh", "Rogers", "Butler"];
  var i = 0, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  input.placeholder = "";
  hint.hidden = false;
  function typed() { form.classList.toggle("typed", input.value !== ""); }
  typed(); // a name the browser kept from last time
  // Hold the name's space at the width of the longest surname, so the "…" after it never moves
  function fit() {
    var widest = 0, shown = name.textContent;
    name.style.minWidth = "";
    names.forEach(function (n) {
      name.textContent = n;
      widest = Math.max(widest, name.getBoundingClientRect().width);
    });
    name.textContent = shown;
    name.style.minWidth = Math.ceil(widest) + "px";
  }
  fit();
  if (document.fonts) document.fonts.ready.then(fit);
  input.addEventListener("input", typed);
  if (still) return;
  setInterval(function () {
    if (input.value) return;
    name.classList.add("out");
    setTimeout(function () {
      i = (i + 1) % names.length;
      name.textContent = names[i];
      name.classList.remove("out");
      name.classList.add("prep");
      void name.offsetWidth;
      name.classList.remove("prep");
    }, 250);
  }, 1560);
})();

// Home: if the visitor is still on the hero after 5 seconds (once the finger on the first Sunday tab has finished)
// and hasn't scrolled or touched anything, the page lifts a little to show there is more below and drops back,
// on the same spring as the menu. The CSS does the moving; this only sets the classes.
(function () {
  var hero = document.querySelector(".hero-altar");
  if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var root = document.documentElement;
  var busy = false;
  var stop = function () { busy = true; };
  var inputs = ["wheel", "touchstart", "keydown", "pointerdown", "scroll"];
  inputs.forEach(function (type) { window.addEventListener(type, stop, { passive: true }); });
  setTimeout(function () {
    inputs.forEach(function (type) { window.removeEventListener(type, stop); });
    if (busy || window.scrollY > 0 || document.querySelector(".masthead.nav-open")) return;
    root.classList.add("hint-down");
    setTimeout(function () {
      root.classList.replace("hint-down", "hint-up");
      setTimeout(function () { root.classList.remove("hint-up"); }, 700);
    }, 1400);
  }, 5000);
})();

// Pull past the page: drag down at the very top (or keep scrolling up with a wheel or trackpad) and the page stretches
// away like rubber to show a dove flying down with an olive sprig; past the bottom, a candle lights under the footer's
// night sky. Let go and it springs back. The CSS draws and moves everything from --pull-top and --pull-bot.
(function () {
  var root = document.documentElement;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var max = Math.min(260, window.innerHeight * 0.38);
  var scenes = null, pull = { top: 0, bot: 0 }, timer = null;

  var dove =
    '<svg viewBox="0 0 220 160" preserveAspectRatio="xMidYMax meet"><defs>' +
    '<linearGradient id="pull-wb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e4edf6"/></linearGradient>' +
    '<linearGradient id="pull-wf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d5e2ef"/><stop offset="1" stop-color="#eef3f8"/></linearGradient></defs>' +
    '<g class="pull-dove" stroke="#b7c6d6" stroke-width=".8" stroke-linejoin="round">' +
    '<path class="pull-far" d="M108 82C116 58 136 34 172 18C170 26 172 30 179 32C174 38 176 42 183 45C176 50 176 54 182 58C164 68 142 78 124 86Z" fill="url(#pull-wf)"/>' +
    '<path d="M150 88C164 86 180 80 196 74C198 80 197 84 194 86C200 88 200 92 196 94C200 97 199 101 194 102C180 100 164 98 150 96Z" fill="url(#pull-wb)"/>' +
    '<path d="M156 92L192 80M156 94L194 92M156 96L192 100" stroke="#cfdbe7" stroke-width=".7"/>' +
    '<path d="M44 80C44 70 52 64 61 65C70 66 76 74 84 80C100 90 128 90 152 88C156 92 156 96 152 98C134 106 112 108 92 104C74 100 60 94 52 88C48 86 45 84 44 80Z" fill="url(#pull-wb)"/>' +
    '<path d="M45 77L36 80L45 82Z" fill="#e0a35b" stroke="none"/><circle cx="53" cy="74" r="1.9" fill="#1d2430" stroke="none"/>' +
    '<path d="M38 81C34 88 30 92 22 98" stroke="#5c7a40" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
    '<g fill="#7a9a55" stroke="none"><ellipse cx="33" cy="88" rx="6" ry="2.3" transform="rotate(-60 33 88)"/><ellipse cx="27" cy="94" rx="6" ry="2.3" transform="rotate(-25 27 94)"/>' +
    '<ellipse cx="24" cy="90" rx="5" ry="2" transform="rotate(-80 24 90)"/><ellipse cx="20" cy="99" rx="5.5" ry="2.1" transform="rotate(-10 20 99)"/>' +
    '<circle cx="30" cy="97" r="2" fill="#3f4a2a"/><circle cx="35" cy="93" r="1.7" fill="#3f4a2a"/></g>' +
    '<g class="pull-near"><path d="M80 84C84 58 98 30 128 6C128 15 131 19 138 19C134 26 137 30 145 30C139 37 141 41 150 42C143 48 144 52 152 55C136 68 114 80 98 90Z" fill="url(#pull-wb)"/>' +
    '<path d="M96 70C104 58 116 48 132 40M92 60C100 46 112 34 126 26M101 80C112 72 126 64 142 56" stroke="#d3dfeb" fill="none"/></g></g></svg>';

  var candle =
    '<svg viewBox="0 0 120 150" preserveAspectRatio="xMidYMin meet"><defs>' +
    '<radialGradient id="pull-glow"><stop offset="0" stop-color="#ffd58a" stop-opacity=".7"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="pull-wax" x1="0" x2="1"><stop offset="0" stop-color="#e9dfcb"/><stop offset=".45" stop-color="#fbf6ec"/><stop offset="1" stop-color="#d9ccb2"/></linearGradient></defs>' +
    '<circle class="pull-glow" cx="60" cy="50" r="50" fill="url(#pull-glow)"/>' +
    '<rect x="47" y="62" width="26" height="74" rx="2" fill="url(#pull-wax)"/>' +
    '<path d="M47 64C47 62 49 61 52 62C54 63 54 72 56 72C58 72 57 64 60 63L73 63V66C71 66 70 78 68 78C66 78 67 68 65 66H47Z" fill="#fbf6ec"/>' +
    '<path d="M60 62V54" stroke="#2a2420" stroke-width="1.6" stroke-linecap="round"/>' +
    '<g class="pull-light"><path class="pull-flame" d="M60 30C66 40 68 47 65 53C63 57 57 57 55 53C52 47 54 40 60 30Z" fill="#ffb347"/>' +
    '<path class="pull-flame" d="M60 42C63 47 63 51 61 54C60 55 59 55 58 54C57 51 57 47 60 42Z" fill="#fff4d6"/></g>' +
    '<path d="M36 138C36 134 46 132 60 132C74 132 84 134 84 138C84 142 74 144 60 144C46 144 36 142 36 138Z" fill="#b8913f"/>' +
    '<path d="M42 137H78" stroke="#e3c48e" stroke-width="1.2" stroke-linecap="round"/></svg>';

  function build() {
    scenes = {};
    [["top", dove, "Peace be with you"], ["bot", candle, "The light of Christ"]].forEach(function (s) {
      var box = document.createElement("div");
      box.className = "pull-scene pull-" + s[0];
      box.setAttribute("aria-hidden", "true");
      box.innerHTML = s[1] + '<p class="pull-say">' + s[2] + "</p>";
      document.body.appendChild(box);
      scenes[s[0]] = box;
    });
  }

  // Easy at first, stiffer the further it goes, never past max
  function stretch(distance) { return max * (1 - 1 / (distance / max * 0.9 + 1)); }

  function show(edge, distance) {
    if (!scenes) build();
    clearTimeout(timer);
    var footer = document.querySelector("body > .footer");
    if (footer) root.style.setProperty("--foot-h", footer.offsetHeight + "px");
    root.classList.remove("pull-settle");
    root.classList.add("pulling");
    pull[edge] = stretch(distance);
    root.style.setProperty("--pull-" + edge, pull[edge] + "px");
    var t = Math.min(1, pull[edge] / (max * 0.62));
    scenes[edge].classList.toggle("is-done", t >= 0.82);
    if (edge === "top") {
      var flap = still ? 0 : Math.sin(t * 14) * 26 * (1 - t * 0.6);
      scenes.top.querySelector(".pull-dove").setAttribute("transform", "translate(0 " + (-50 * (1 - t)) + ")");
      scenes.top.querySelector(".pull-near").setAttribute("transform", "rotate(" + flap + " 84 84)");
      scenes.top.querySelector(".pull-far").setAttribute("transform", "rotate(" + (-flap * 0.6) + " 112 84)");
    } else {
      var lit = Math.max(0, Math.min(1, (t - 0.45) / 0.4));
      scenes.bot.querySelector(".pull-light").setAttribute("opacity", lit);
      scenes.bot.querySelector(".pull-glow").setAttribute("transform", "translate(60 50) scale(" + lit + ") translate(-60 -50)");
    }
  }

  function release() {
    if (!pull.top && !pull.bot) return;
    pull.top = pull.bot = 0;
    root.classList.add("pull-settle");
    root.style.setProperty("--pull-top", "0px");
    root.style.setProperty("--pull-bot", "0px");
    clearTimeout(timer);
    timer = setTimeout(function () { root.classList.remove("pulling", "pull-settle"); }, still ? 0 : 560);
  }

  function atTop() { return window.scrollY <= 0; }
  function atBottom() { return window.innerHeight + window.scrollY >= root.scrollHeight - 1; }
  function busy(target) {
    return root.matches(".hint-down, .hint-up") || document.querySelector(".masthead.nav-open, dialog[open]") ||
      (target.closest && target.closest("dialog, input, textarea, select"));
  }

  // Touch: the pull only starts when the finger first moves towards an edge the page is already at
  var y0 = null, x0 = 0, edge = null;
  window.addEventListener("touchstart", function (e) {
    y0 = e.touches.length === 1 && !busy(e.target) ? e.touches[0].clientY : null;
    x0 = y0 === null ? 0 : e.touches[0].clientX;
    edge = null;
  }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (y0 === null) return;
    var dy = e.touches[0].clientY - y0;
    if (!edge) {
      if (Math.abs(e.touches[0].clientX - x0) > Math.abs(dy)) { y0 = null; return; }
      if (dy > 0 && atTop()) edge = "top";
      else if (dy < 0 && atBottom()) edge = "bot";
      else { y0 = null; return; }
    }
    e.preventDefault();
    show(edge, Math.max(0, edge === "top" ? dy : -dy));
  }, { passive: false });
  window.addEventListener("touchend", function () { if (edge) release(); y0 = null; edge = null; });
  window.addEventListener("touchcancel", function () { release(); y0 = null; edge = null; });

  // Wheel and trackpad: only a fresh scroll that starts at the edge pulls, so a fling that reaches the top just stops
  var wheelEdge = null, sum = 0, lastWheel = 0;
  window.addEventListener("wheel", function (e) {
    var now = Date.now(), fresh = now - lastWheel > 150;
    lastWheel = now;
    if (fresh) {
      sum = 0;
      wheelEdge = null;
      if (!e.ctrlKey && !busy(e.target) && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        if (e.deltaY < 0 && atTop()) wheelEdge = "top";
        else if (e.deltaY > 0 && atBottom()) wheelEdge = "bot";
      }
    }
    if (!wheelEdge) return;
    e.preventDefault();
    sum = Math.max(0, sum + (wheelEdge === "top" ? -e.deltaY : e.deltaY));
    show(wheelEdge, sum);
    clearTimeout(timer);
    timer = setTimeout(release, 180);
  }, { passive: false });
})();
