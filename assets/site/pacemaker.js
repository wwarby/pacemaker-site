/* Pacemaker website: watch mock-ups, a simulated 5K race, and small UI helpers. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var METRIC_ICONS = "/assets/site/img/metrics/";
  // Page text in the page language (set by _includes/home.html), English fallback.
  var T = window.PACEMAKER_TEXT || {};
  function tr(key, fallback) { return T[key] || fallback; }
  var GOAL_M = 5000;
  var GOAL_S = 25 * 60;
  var MILE = 1609.344;

  // ───────── Race simulation ─────────
  // A runner chasing a 25:00 5K, pace drifting a little either side of target,
  // with 1 km auto laps.
  var race = { t: 312, d: 1090, speed: 3.33, hr: 152, cad: 178, lapT: 296, lapD: 1000, lastT: 296, lastD: 1000, lap: 2, hrSum: 2400, n: 16 };

  function step(dt) {
    race.t += dt;
    var wobble = Math.sin(race.t / 47) * 0.16 + Math.sin(race.t / 13) * 0.05;
    race.speed = 3.36 + wobble;
    race.d += race.speed * dt;
    race.hr = Math.round(150 + wobble * 30 + Math.min(race.t / 120, 8));
    race.cad = Math.round(177 + wobble * 12);
    race.hrSum += race.hr; race.n += 1;
    if (race.d - race.lapD >= 1000) {
      race.lastT = race.t - race.lapT; race.lastD = race.d - race.lapD;
      race.lapT = race.t; race.lapD = race.d; race.lap += 1; race.hrSum = 0; race.n = 0;
    }
    if (race.d >= GOAL_M) { race = { t: 0, d: 0, speed: 3.36, hr: 140, cad: 176, lapT: 0, lapD: 0, lastT: 0, lastD: 0, lap: 1, hrSum: 0, n: 0 }; }
  }

  function clock(sec, signed) {
    var sign = "";
    if (signed) { sign = sec >= 1 ? "+" : sec <= -1 ? "-" : ""; sec = Math.abs(sec); }
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    var mm = h ? String(m).padStart(2, "0") : String(Math.floor(sec / 60));
    return sign + (h ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0");
  }

  // ───────── Every metric, as the watch would show it now ─────────
  // Indexed by the app's Metric ids. Each entry is [text, goal] where goal is
  // null for plain values, true when on target and false when not (green or red, or blue or orange).
  function values(miles) {
    var r = race, unit = miles ? MILE : 1000, feet = miles ? 3.28084 : 1;
    var remaining = Math.max(0, GOAL_M - r.d);
    var predicted = r.t + remaining / r.speed;
    var pace = unit / r.speed;
    var left = GOAL_S - r.t;
    var required = left > 0 && remaining > 0 ? unit / (remaining / left) : pace;
    var delta = predicted - GOAL_S;
    var gap = r.t - r.d / GOAL_M * GOAL_S;
    var goodPace = pace <= required;
    var dist = function (m) { return (m / unit).toFixed(2); };
    var whole = function (x) { return String(Math.round(x)); };
    var zone = 1 + (r.hr - 108) / 16;
    var now = new Date();
    var h24 = !/(am|pm)/i.test(now.toLocaleTimeString());
    var time = function (at) { return (h24 ? String(at.getHours()).padStart(2, "0") : String(at.getHours() % 12 || 12)) + ":" + String(at.getMinutes()).padStart(2, "0"); };
    var lapS = r.t - r.lapT, lapM = r.d - r.lapD;
    var averageFinish = GOAL_M * r.t / Math.max(r.d, 1), finish = new Date(now.getTime() + remaining / r.speed * 1000);
    var ahead = r.d - r.t / GOAL_S * GOAL_M, lapGap = lapS - lapM / GOAL_M * GOAL_S;
    return [
      [String(r.hr), null], [String(r.cad), null], [whole(r.speed * 74), null], [whole(r.t * 0.205), null],
      [clock(pace), goodPace], [clock(pace - required, true), goodPace], [dist(r.d), null], [dist(remaining), null],
      [clock(predicted), delta <= 0], [clock(delta, true), delta <= 0], [clock(r.t), null],
      [clock(unit * r.t / Math.max(r.d, 1)), null], [clock(lapM > 5 ? unit * lapS / lapM : 0), null],
      [clock(lapS), null], [dist(lapM), null], [clock(required), null], [clock(gap, true), gap <= 0],
      [String(Math.floor(zone * 10) / 10).replace(/^(\d)$/, "$1.0"), null],
      [time(now), null],
      [whole((12 + r.d / 250) * feet), null], [whole(46 * feet), null], ["82", null],
      // 22 onwards: the secondary fields.
      [clock(r.t + 37), null], [clock(r.t - 4), null], [clock(remaining / r.speed), null], [clock(r.lastT), null],
      [String(r.lap), null], [clock(r.lastD ? unit * r.lastT / r.lastD : 0), null], [clock(unit / 3.94), null],
      [clock(unit * (r.t - 4) / Math.max(r.d, 1)), null], [dist(r.lastD), null],
      [(r.speed * 3600 / unit).toFixed(1), null], [(r.d / Math.max(r.t, 1) * 3600 / unit).toFixed(1), null],
      ["151", null], ["168", null], [whole(r.n ? r.hrSum / r.n : r.hr), null], [whole(r.hr / 1.9), null],
      ["177", null], ["186", null], [(r.speed * 60 / r.cad * feet).toFixed(miles ? 1 : 2), null],
      ["248", null], ["312", null], [whole(r.speed * 74 + 3), null], ["756", null],
      [Math.min(5, 1 + r.t / 600).toFixed(1), null], [whole((9 + r.d / 300) * feet), null],
      [whole((r.d - r.lapD) / 250 * feet), null],
      // 47 onwards: average finish, finish clock, goal gap as distance, lap gap, rolling and grade adjusted pace, ...
      [clock(averageFinish), averageFinish <= GOAL_S], [time(finish), null],
      [(ahead >= 0 ? "+" : "-") + dist(Math.abs(ahead)), ahead >= 0], [clock(lapGap, true), lapGap <= 0],
      [clock(pace + 1), null], [clock(pace - 6), null],
      [((lapM > 5 ? lapM / lapS : r.speed) * 3600 / unit).toFixed(1), null], [(4.4 * 3600 / unit).toFixed(1), null],
      [whole((r.hr - 48) / 1.42), null], [clock(r.t * 0.6), null], [whole(r.cad - 1), null],
      [(r.speed * 74 / 70).toFixed(1), null], [whole((r.d - r.lapD) / 300 * feet), null],
      ["+" + (1.5 + Math.sin(r.t / 40)).toFixed(1), null], ["+" + whole((180 + Math.sin(r.t / 40) * 60) * feet), null], [clock(9), null],
      [dist((unit - r.d % unit) % unit), null], [clock(1200 - r.t % 1200), null]
    ];
  }

  // ───────── Watch rendering (screen.js draws as the app's source/Layout.mc does) ─────────
  // Slots are the app's seven settings: top 1, top 2, middle 1, middle 2, bottom 1, bottom 2, middle right.
  var DEFAULT_SLOTS = [0, 1, 4, 8, 7, 5, 10];
  var LAYOUT_SLOTS = {
    2: [4, -1, -1, -1, 8, -1, -1],
    3: [0, -1, 4, -1, 9, -1, -1],
    4: [8, -1, 4, 16, 7, -1, -1],
    7: [0, 1, 4, 8, 7, 5, 10]
  };
  // The fields that fill their box in the "filled boxes" picture
  var BOXES = [4, 16];
  // The screens that take turns, and how many seconds each stays
  var CYCLE = [{ fields: 6, slots: DEFAULT_SLOTS }, { fields: 2, slots: LAYOUT_SLOTS[2] }, { fields: 3, slots: LAYOUT_SLOTS[3] }];
  var CYCLE_SECONDS = 3;
  // One alert of each kind shown on the home page, as the watch would raise it during the race
  var ALERTS = {
    stop: { kind: "stop", number: 200, extra: 1, gel: 0 },
    gel: { kind: "gel", number: 2 },
    last: { kind: "last", number: 1000, pace: 291, time: GOAL_S }
  };
  var M = window.PACEMAKER_METRICS || null;
  var Screen = window.PacemakerScreen;
  function labels() {
    var out = M ? M.labels : [];
    if (!M) { out[4] = tr("watch_pace", "PACE"); out[8] = tr("watch_finish", "FINISH"); }
    return out;
  }
  // The parts of the screen the home page's explanations point at
  var REGIONS = { 0: "top", 1: "top", 2: "pace", 3: "finish", 4: "remaining", 5: "delta" };

  // o: light, fields (the layout), and optionally shape ("round" or "rectangle"), width and height in pixels.
  function screen(id, o, v, slots) {
    var styles = null;
    if (o.box) {
      styles = {};
      slots.forEach(function (metric, slot) { if (BOXES.indexOf(metric) !== -1) { styles[slot] = { colour: Screen.FILL }; } });
    }
    return Screen.draw({ id: id, device: { shape: o.shape, width: o.width, height: o.height, amoled: true }, light: o.light,
      layout: o.fields, slots: slots, styles: styles, values: v, labels: labels(), typical: M && M.typical, regions: REGIONS,
      aria: tr("screen_label", "The Pacemaker data field during a 5K race") });
  }

  var watches = [];
  document.querySelectorAll("[data-watch]").forEach(function (el, i) {
    var o = {
      light: el.dataset.light === "true",
      miles: el.dataset.miles === "true",
      fields: Number(el.dataset.fields) || 6,
      box: "box" in el.dataset,
      alert: el.dataset.alert,
      cycle: "cycle" in el.dataset,
      shape: el.dataset.shape || "round"
    };
    var host = el.querySelector(".watch-bezel");
    watches.push({ el: el, host: host, o: o, id: "w" + i, slots: null, region: null });
  });

  var ticks = 0;
  function paint(w) {
    if (w.o.alert) {
      w.host.innerHTML = window.PacemakerAlerts.draw(ALERTS[w.o.alert], { id: w.id, device: { shape: w.o.shape, amoled: true },
        words: M.alerts, miles: false, light: false, aria: M.alerts.join(" ") });
      return;
    }
    if (w.o.cycle) {
      var turn = CYCLE[Math.floor(ticks / CYCLE_SECONDS) % CYCLE.length];
      w.o.fields = turn.fields; w.slots = turn.slots;
    }
    var slots = w.slots || LAYOUT_SLOTS[w.o.fields] || DEFAULT_SLOTS;
    w.el.classList.toggle("is-light", w.o.light);
    w.host.innerHTML = screen(w.id, w.o, values(w.o.miles), slots);
    if (w.region !== null) {
      w.host.querySelectorAll("[data-r]").forEach(function (g) { g.classList.toggle("is-on", g.getAttribute("data-r") === w.region); });
    }
  }
  function paintAll() { watches.forEach(paint); }

  var paused = reduceMotion;
  paintAll();
  setInterval(function () { if (!paused && !document.hidden) { step(1); ticks += 1; watches.forEach(function (w) { if (!w.o.alert) { paint(w); } }); } }, 1000);

  // ───────── Explore toggles ─────────
  var explore = document.querySelector(".explore");
  var main = watches.filter(function (w) { return w.el.classList.contains("watch--explore"); })[0];
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    var key = btn.dataset.toggle;
    var label = btn.querySelector(".toggle-v");
    function sync(on) {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      label.textContent = on ? label.dataset.on : label.dataset.off;
    }
    if (key === "paused") { sync(paused); }
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      sync(on);
      if (key === "paused") { paused = on; return; }
      if (!main) { return; }
      if (key === "light") { main.o.light = on; }
      if (key === "miles") { main.o.miles = on; }
      if (key === "fields") { main.o.fields = on ? 3 : 6; }
      paint(main);
    });
  });

  var items = document.querySelectorAll("[data-explore] button");
  function focus(region) {
    if (!main) { return; }
    main.el.classList.toggle("is-focus", !!region);
    main.region = region || null;
    main.host.querySelectorAll("[data-r]").forEach(function (g) {
      g.classList.toggle("is-on", g.getAttribute("data-r") === region);
    });
  }
  items.forEach(function (b) {
    b.addEventListener("click", function () {
      var was = b.classList.contains("is-active");
      items.forEach(function (x) { x.classList.remove("is-active"); });
      if (!was) {
        b.classList.add("is-active");
        // Every region exists in the 6-field layout, so switch back to it.
        if (main && main.o.fields !== 6) { main.o.fields = 6; paint(main); syncFields(); }
        focus(b.dataset.region);
      } else {
        focus(null);
      }
    });
  });
  function syncFields() {
    var btn = document.querySelector('[data-toggle="fields"]');
    if (btn) { btn.setAttribute("aria-pressed", "false"); btn.querySelector(".toggle-v").textContent = btn.querySelector(".toggle-v").dataset.off; }
  }
  if (explore) { explore.setAttribute("data-ready", ""); }

  // For the setup and code pages (setup.js, code.js)
  window.Pacemaker = { reduceMotion: reduceMotion, isPaused: function () { return paused; } };

  // ───────── Nav ─────────
  var nav = document.querySelector("[data-nav]");
  var menu = document.querySelector("[data-nav-menu]");
  function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 12 || document.body.classList.contains("sub")); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (menu) {
    menu.addEventListener("click", function () {
      var open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      menu.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () { nav.classList.remove("is-open"); menu.setAttribute("aria-expanded", "false"); });
    });
  }

  // ───────── Device search ─────────
  var search = document.querySelector("[data-device-search]");
  var devices = document.querySelector("[data-devices]");
  var empty = document.querySelector("[data-devices-empty]");
  var more = document.querySelector("[data-devices-more]");
  function norm(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  if (devices && more) {
    devices.classList.add("is-collapsed");
    more.addEventListener("click", function () { devices.classList.remove("is-collapsed"); });
  }
  if (search && devices) {
    search.addEventListener("input", function () {
      var q = norm(search.value), any = false;
      devices.classList.toggle("is-collapsed", !q && devices.dataset.expanded !== "true");
      if (q) { devices.classList.remove("is-collapsed"); }
      devices.querySelectorAll(".family").forEach(function (f) {
        var famMatch = q && norm(f.dataset.family).indexOf(q) === 0, shown = 0;
        f.querySelectorAll("li").forEach(function (li) {
          var hit = !q || famMatch || norm(f.dataset.family + " " + li.textContent).indexOf(q) !== -1 || norm(li.textContent).indexOf(q) !== -1;
          li.hidden = !hit;
          li.classList.toggle("is-match", !!q && hit);
          if (hit) { shown++; }
        });
        f.hidden = shown === 0;
        if (shown) { any = true; }
      });
      empty.hidden = any;
    });
  }

  // ───────── Setup guide: turn the README's per-model sections into tabs ─────────
  var guideSource = document.querySelector("[data-guide-source]");
  if (guideSource) {
    var groups = [], cur = null, pendingAnchors = [], tip = null;
    Array.prototype.slice.call(guideSource.children).forEach(function (el) {
      var anchors = Array.prototype.slice.call(el.querySelectorAll("a[name]"));
      if (el.tagName === "P" && anchors.length && !el.textContent.trim()) {
        anchors.forEach(function (a) { pendingAnchors.push(a.getAttribute("name")); });
        return;
      }
      if (el.tagName === "H4") {
        cur = { title: el.textContent.trim(), nodes: [el], anchors: pendingAnchors };
        pendingAnchors = [];
        groups.push(cur);
        return;
      }
      if (el.tagName === "BLOCKQUOTE") { tip = el; return; }
      if (cur) { cur.nodes.push(el); }
    });

    if (groups.length > 1) {
      var ui = document.createElement("div");
      ui.className = "guide-ui";
      var tabs = document.createElement("div");
      tabs.className = "guide-tabs";
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-orientation", "vertical");
      var panel = document.createElement("div");
      panel.className = "guide-panel";
      panel.setAttribute("role", "tabpanel");
      panel.id = "guide-panel";
      panel.tabIndex = 0;
      // Phones: a native picker in place of the tab list (CSS shows one or the other).
      var pick = document.createElement("div");
      pick.className = "guide-pick";
      var pickLabel = document.createElement("label");
      pickLabel.htmlFor = "guide-select";
      pickLabel.textContent = tr("your_watch", "Your watch");
      var pickSelect = document.createElement("select");
      pickSelect.id = "guide-select";
      pick.appendChild(pickLabel); pick.appendChild(pickSelect);
      pickSelect.addEventListener("change", function () { select(Number(pickSelect.value), false); });

      ui.appendChild(pick); ui.appendChild(tabs); ui.appendChild(panel);

      var tabEls = groups.map(function (g, i) {
        var t = document.createElement("button");
        t.type = "button";
        t.className = "guide-tab";
        t.id = "guide-tab-" + i;
        t.setAttribute("role", "tab");
        t.setAttribute("aria-controls", "guide-panel");
        var label = g.title.replace(/^Option [A-Z]:\s*/i, "").replace(/^Using the\s+/i, "");
        // The phone app method is the easiest; translations name it plainly.
        var rec = g.anchors.indexOf("install-phone-app") !== -1;
        label = label.replace(/\s*\(recommended\)/i, "");
        t.textContent = label;
        if (rec) { var r = document.createElement("span"); r.className = "rec"; r.textContent = tr("easiest", "Easiest"); t.appendChild(r); }
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = label;
        pickSelect.appendChild(opt);
        t.addEventListener("click", function () { select(i, true); });
        t.addEventListener("keydown", function (e) {
          var n = null;
          if (e.key === "ArrowDown" || e.key === "ArrowRight") { n = (i + 1) % groups.length; }
          if (e.key === "ArrowUp" || e.key === "ArrowLeft") { n = (i - 1 + groups.length) % groups.length; }
          if (n !== null) { e.preventDefault(); select(n, true); tabEls[n].focus(); }
        });
        tabs.appendChild(t);
        return t;
      });

      // Keep the README anchors (#install-va4, #othermodels…) alive as invisible targets.
      var anchorHost = document.createElement("div");
      groups.forEach(function (g) {
        g.anchors.forEach(function (name) { var a = document.createElement("a"); a.id = name; anchorHost.appendChild(a); });
      });

      var select = function (i, fromUser) {
        tabEls.forEach(function (t, j) {
          t.setAttribute("aria-selected", String(j === i));
          t.tabIndex = j === i ? 0 : -1;
        });
        panel.setAttribute("aria-labelledby", tabEls[i].id);
        pickSelect.value = String(i);
        panel.innerHTML = "";
        groups[i].nodes.forEach(function (n) { panel.appendChild(n.cloneNode(true)); });
        if (tip) { var tc = tip.cloneNode(true); tc.classList.add("guide-tip"); panel.appendChild(tc); }
        if (fromUser && window.matchMedia("(max-width: 860px)").matches) {
          panel.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        }
      };

      guideSource.innerHTML = "";
      guideSource.appendChild(anchorHost);
      guideSource.appendChild(ui);

      var fromHash = function () {
        var h = location.hash.slice(1);
        try { h = decodeURIComponent(h); } catch (e) { /* leave malformed fragments as-is */ }
        for (var i = 0; i < groups.length; i++) {
          if (groups[i].anchors.indexOf(h) !== -1) {
            select(i, false);
            document.querySelector("[data-guide]").scrollIntoView({ block: "start" });
            return true;
          }
        }
        return false;
      };
      if (!fromHash()) { select(0, false); }
      window.addEventListener("hashchange", fromHash);
    }
  }

  // ───────── Language menu: close on outside click or Escape ─────────
  var langMenu = document.querySelector("[data-lang-menu]");
  if (langMenu) {
    document.addEventListener("click", function (e) { if (langMenu.open && !langMenu.contains(e.target)) { langMenu.open = false; } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && langMenu.open) { langMenu.open = false; langMenu.querySelector("summary").focus(); } });
  }

  // ───────── Languages marquee ─────────
  var langs = document.querySelector("[data-langs-pause]");
  if (langs) {
    langs.addEventListener("click", function () {
      var p = langs.getAttribute("aria-pressed") !== "true";
      langs.setAttribute("aria-pressed", p ? "true" : "false");
      langs.textContent = p ? tr("play", "Play") : tr("pause", "Pause");
      langs.parentElement.classList.toggle("is-paused", p);
    });
  }
  // ───────── Privacy note: count my visits or not (the usage-analytics script's opt-out) ─────────
  var privacyToggle = document.querySelector("[data-privacy-toggle]");
  if (privacyToggle && window.usage) {
    var showPrivacyChoice = function () {
      privacyToggle.textContent = privacyToggle.getAttribute(window.usage.isOptedOut() ? "data-opt-in" : "data-opt-out");
    };
    privacyToggle.addEventListener("click", function () {
      if (window.usage.isOptedOut()) { window.usage.optIn(); } else { window.usage.optOut(); }
      showPrivacyChoice();
    });
    showPrivacyChoice();
    privacyToggle.hidden = false;
  }
})();
