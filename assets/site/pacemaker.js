/* Pacemaker website: watch mock-ups, a simulated 5K race, and small UI helpers. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ICONS = "/assets/site/img/icons/";
  // Page text in the page language (set by _includes/home.html), English fallback.
  var T = window.PACEMAKER_TEXT || {};
  function tr(key, fallback) { return T[key] || fallback; }
  var GOAL_M = 5000;
  var GOAL_S = 25 * 60;
  var MILE = 1609.344;

  // ───────── Race simulation ─────────
  // A runner chasing a 25:00 5K, pace drifting a little either side of target.
  var race = { t: 312, d: 1090, speed: 3.33, hr: 152, cad: 178 };

  function step(dt) {
    race.t += dt;
    var wobble = Math.sin(race.t / 47) * 0.16 + Math.sin(race.t / 13) * 0.05;
    race.speed = 3.36 + wobble;
    race.d += race.speed * dt;
    race.hr = Math.round(150 + wobble * 30 + Math.min(race.t / 120, 8));
    race.cad = Math.round(177 + wobble * 12);
    if (race.d >= GOAL_M) { race.t = 0; race.d = 0; }
  }

  function clock(sec, signed) {
    var sign = "";
    if (signed) { sign = sec >= 1 ? "+" : sec <= -1 ? "-" : ""; sec = Math.abs(sec); }
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    var mm = h ? String(m).padStart(2, "0") : String(Math.floor(sec / 60));
    return sign + (h ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0");
  }

  function values(miles) {
    var unit = miles ? MILE : 1000;
    var remaining = Math.max(0, GOAL_M - race.d);
    var predicted = race.t + remaining / race.speed;
    var pace = unit / race.speed;
    var left = GOAL_S - race.t;
    var required = left > 0 && remaining > 0 ? unit / (remaining / left) : pace;
    var delta = predicted - GOAL_S;
    return {
      hr: String(race.hr),
      cad: String(race.cad),
      pace: clock(pace),
      finish: clock(predicted),
      finishDelta: clock(delta, true),
      remaining: (remaining / unit).toFixed(2),
      paceDelta: clock(pace - required, true),
      onTarget: delta <= 0
    };
  }

  // ───────── Watch rendering ─────────
  // Positions mirror what the on-watch layout engine produces on a 260px round screen.
  function img(name, light, x, y, size) {
    return '<image href="' + ICONS + name + (light ? "-light" : "-dark") + '.svg" x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '"/>';
  }
  function text(cls, x, y, size, anchor, key, content) {
    return '<text class="' + cls + '" x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor + '" data-v="' + key + '">' + content + "</text>";
  }

  function screen(id, o, v) {
    var L = o.light, goal = v.onTarget ? "s-go" : "s-stop";
    var g = [];
    g.push('<rect class="s-bg" width="260" height="260"/>');
    if (o.fields === 6) {
      g.push('<g class="s-lines"><line x1="0" y1="86.5" x2="260" y2="86.5"/><line x1="0" y1="173.5" x2="260" y2="173.5"/>' +
        '<line x1="130" y1="0" x2="130" y2="86.5"/><line x1="130" y1="86.5" x2="130" y2="173.5"/><line x1="130" y1="173.5" x2="130" y2="260"/></g>');
      g.push('<g data-r="top">' + img("heart-rate", L, 98, 18, 24) + img("cadence", L, 138, 18, 24) +
        text("s-t", 122, 76, 31, "end", "hr", v.hr) + text("s-t", 138, 76, 31, "start", "cad", v.cad) + "</g>");
      g.push('<g data-r="pace">' + text("s-l", 70, 106, 13, "middle", "", tr("watch_pace", "PACE")) + text("s-t " + goal, 70, 152, 40, "middle", "pace", v.pace) + "</g>");
      g.push('<g data-r="finish">' + text("s-l", 190, 106, 13, "middle", "", tr("watch_finish", "FINISH")) + text("s-t " + goal, 190, 152, 40, "middle", "finish", v.finish) + "</g>");
      g.push('<g data-r="remaining">' + text("s-t", 122, 208, 31, "end", "remaining", v.remaining) + img("finish", L, 98, 216, 24) + "</g>");
      g.push('<g data-r="delta">' + text("s-t " + goal, 138, 208, 31, "start", "paceDelta", v.paceDelta) + img("pace", L, 138, 216, 24) + "</g>");
    } else {
      g.push('<g class="s-lines"><line x1="0" y1="86.5" x2="260" y2="86.5"/><line x1="0" y1="173.5" x2="260" y2="173.5"/></g>');
      g.push('<g data-r="top">' + img("heart-rate", L, 70, 46, 24) + img("heart-rate", L, 166, 46, 24) + text("s-t", 130, 70, 34, "middle", "hr", v.hr) + "</g>");
      g.push('<g data-r="pace">' + text("s-l", 130, 106, 13, "middle", "", tr("watch_pace", "PACE")) + text("s-t " + goal, 130, 160, 56, "middle", "pace", v.pace) + "</g>");
      g.push('<g data-r="finish">' + img("finish-reverse", L, 52, 194, 24) + img("finish", L, 184, 194, 24) + text("s-t " + goal, 130, 218, 34, "middle", "finishDelta", v.finishDelta) + "</g>");
    }
    return '<svg class="screen" viewBox="0 0 260 260" role="img" aria-label="' + tr("screen_label", "The Pacemaker data field during a 5K race").replace(/"/g, "&quot;") + '">' +
      '<defs><clipPath id="clip-' + id + '"><circle cx="130" cy="130" r="130"/></clipPath></defs>' +
      '<g clip-path="url(#clip-' + id + ')">' + g.join("") + "</g></svg>";
  }

  var watches = [];
  document.querySelectorAll("[data-watch]").forEach(function (el, i) {
    var o = {
      light: el.dataset.light === "true",
      miles: el.dataset.miles === "true",
      fields: el.dataset.fields === "3" ? 3 : 6
    };
    var host = el.querySelector(".watch-bezel");
    watches.push({ el: el, host: host, o: o, id: "w" + i, fields: 0 });
  });

  function paint(w) {
    var v = values(w.o.miles);
    w.el.classList.toggle("is-light", w.o.light);
    if (w.fields !== w.o.fields || w.light !== w.o.light) {
      // Structure changed: rebuild the SVG.
      w.host.innerHTML = screen(w.id, w.o, v);
      w.fields = w.o.fields;
      w.light = w.o.light;
      return;
    }
    w.host.querySelectorAll("[data-v]").forEach(function (t) {
      var key = t.getAttribute("data-v");
      if (key && v[key] !== undefined) { t.textContent = v[key]; }
      if (t.classList.contains("s-go") || t.classList.contains("s-stop")) {
        t.classList.toggle("s-go", v.onTarget);
        t.classList.toggle("s-stop", !v.onTarget);
      }
    });
  }
  function paintAll() { watches.forEach(paint); }

  var paused = reduceMotion;
  paintAll();
  setInterval(function () { if (!paused && !document.hidden) { step(1); paintAll(); } }, 1000);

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

  // ───────── Nav ─────────
  var nav = document.querySelector("[data-nav]");
  var menu = document.querySelector("[data-nav-menu]");
  function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 12); }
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
})();
