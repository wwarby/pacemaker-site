/* Setup page: choose a watch, a layout, every field and your goal; get the setup code for Pacemaker's settings.
   The watch is drawn by pacemaker.js (window.Pacemaker); codes use window.PacemakerSetupCode, the same format as
   the app's source/SetupCode.mc and scripts/setup_code.py. */
(function () {
  "use strict";

  var P = window.Pacemaker, SetupCode = window.PacemakerSetupCode;
  var M = window.PACEMAKER_METRICS, SETUP = window.PACEMAKER_SETUP;
  var root = document.querySelector("[data-setup]");
  if (!P || !SetupCode || !M || !SETUP || !root) { return; }
  root.hidden = false;

  var S = M.settings, X = SETUP.text, esc = P.esc;
  var SLOT_KEYS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2"];
  var STATE_KEY = "pacemaker.setup", DEVICE_KEY = "pacemaker.device", DEFAULT_DEVICE = "fr265";
  var GROUP_ORDER = [7, 1, 0, 3, 2, 4, 5, 6];
  var devices = SETUP.devices;
  var $ = function (sel) { return root.querySelector(sel); };
  var all = function (sel, host) { return Array.prototype.slice.call((host || document).querySelectorAll(sel)); };

  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } }
  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

  // ───────── State: a code from the link, then the last visit, then the app's defaults ─────────
  var state;
  function defaults() { return JSON.parse(JSON.stringify(S.defaults)); }
  function load(values) {
    state = defaults();
    Object.keys(values || {}).forEach(function (k) { if (k in state) { state[k] = values[k]; } });
  }
  var params = new URLSearchParams(location.search);
  var fromLink = params.get("code") ? SetupCode.decode(params.get("code"), S.keys) : null;
  if (fromLink) { load(fromLink); } else {
    try { load(JSON.parse(stored(STATE_KEY) || "null")); } catch (e) { load(null); }
  }
  var preview = { light: false, miles: false };
  var device = null;
  function code() { return SetupCode.encode(state, S.keys); }

  // ───────── Watch picker, grouped by series ─────────
  var select = $("[data-device]");
  var series = function (name) { return name.split(" ")[0]; };
  var groups = [];
  devices.forEach(function (d) {
    var last = groups[groups.length - 1];
    if (!last || last.name !== series(d.name)) { groups.push(last = { name: series(d.name), list: [] }); }
    last.list.push(d);
  });
  groups.sort(function (a, b) { return a.name.localeCompare(b.name, "en", { sensitivity: "base" }); });
  select.innerHTML = groups.map(function (g) {
    var opts = g.list.map(function (d) { return '<option value="' + d.id + '">' + esc(d.name) + "</option>"; }).join("");
    return g.list.length > 1 ? '<optgroup label="' + esc(g.name) + '">' + opts + "</optgroup>" : opts;
  }).join("");
  function byId(id) { return devices.filter(function (d) { return d.id === id; })[0]; }
  function setDevice(id) {
    device = byId(id) || byId(DEFAULT_DEVICE) || devices[0];
    select.value = device.id;
    store(DEVICE_KEY, device.id);
    var bits = [X.pixels.replace("%size%", device.width + " × " + device.height), device.shape === "rectangle" ? X.rectangle : X.round];
    if (device.amoled) { bits.push(X.amoled); }
    $("[data-device-note]").textContent = bits.join(" · ");
    var watch = $("[data-setup-watch]");
    watch.classList.toggle("watch--rect", device.shape === "rectangle");
    // Bigger screens draw bigger, so a 454 pixel watch looks larger than a 240 pixel one
    watch.style.setProperty("--size", String(Math.round(device.width)));
    watch.style.setProperty("--ratio", String(device.width / device.height));
    paint();
    renderMap();
    renderMinis();
  }
  select.addEventListener("change", function () { setDevice(select.value); });

  // ───────── Slots: which ones the layout shows, and where they are ─────────
  function shown() { return P.active([0, 1, 2, 3, 4, 5], state.layout); }
  function visibleSlots() { return shown().filter(function (x) { return x >= 0; }); }
  function place(i) {
    var s = shown(), row = Math.floor(i / 2), pair = s[row * 2 + 1] >= 0 && state[SLOT_KEYS[row * 2 + 1]] >= 0;
    var names = [["top", "topLeft", "topRight"], ["middle", "middleLeft", "middleRight"], ["bottom", "bottomLeft", "bottomRight"]][row];
    // A right-hand field left empty still has its own place, the right of its row
    return X.places[pair || i % 2 === 1 ? names[1 + (i % 2)] : names[0]];
  }
  function icon(id) { return "/assets/site/img/metrics/" + id + "-dark.svg"; }

  var slotList = $("[data-slot-list]");
  function renderSlots() {
    slotList.innerHTML = visibleSlots().map(function (i) {
      var id = state[SLOT_KEYS[i]];
      var name = id >= 0 ? M.names[id] : M.none;
      var pic = id >= 0 ? '<img src="' + icon(id) + '" alt="" width="32" height="32">' : '<span class="slot-none" aria-hidden="true"></span>';
      // The visible text plus hidden punctuation and the action, so the accessible name starts with what is shown
      return '<li><button type="button" class="slot-button" data-slot-button="' + i + '">' +
        pic + '<span class="slot-text"><span class="slot-place">' + esc(place(i)) + '</span><span class="visually-hidden">: </span><span class="slot-name">' + esc(name) + '</span><span class="visually-hidden">. ' + esc(X.change) + "</span></span>" +
        '<svg class="slot-edit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></li>';
    }).join("");
  }
  slotList.addEventListener("click", function (e) {
    var b = e.target.closest("[data-slot-button]");
    if (b) { openPicker(Number(b.dataset.slotButton)); }
  });

  // ───────── The watch preview, with a target over each field ─────────
  var screenHost = $("[data-setup-screen]");
  function paint() {
    if (!device) { return; }
    var slots = SLOT_KEYS.map(function (k) { return state[k]; });
    var o = { light: preview.light, miles: preview.miles, fields: state.layout, shape: device.shape, width: device.width, height: device.height, hit: true };
    $("[data-setup-watch]").classList.toggle("is-light", preview.light);
    screenHost.innerHTML = P.screen("setup", o, P.values(preview.miles), slots);
    if (picking !== null) {
      var hit = screenHost.querySelector('[data-slot="' + picking + '"]');
      if (hit) { hit.classList.add("is-on"); }
    }
  }
  screenHost.addEventListener("click", function (e) {
    var hit = e.target.closest("[data-slot]");
    if (hit) { openPicker(Number(hit.getAttribute("data-slot"))); }
  });

  // ───────── Slot map (wide screens): each field's name beside the watch, joined by a line, as Walker Pro's ─────────
  var mapBox = $("[data-map]"), mapLines = $("[data-map-lines]");
  var mapSides = { left: $('[data-map-side="left"]'), right: $('[data-map-side="right"]') };
  var mapWide = window.matchMedia("(min-width: 1240px)");
  // A name may take two lines; longer (some translations) and the fields go back to the list in panel 3
  var MAP_NAME_MAX = 44;
  function mapOff() {
    root.classList.remove("map-on");
    mapSides.left.innerHTML = mapSides.right.innerHTML = mapLines.innerHTML = "";
  }
  function mapButton(i) {
    var id = state[SLOT_KEYS[i]];
    var pic = id >= 0 ? '<img src="' + icon(id) + '" alt="" width="22" height="22">' : '<span class="slot-none" aria-hidden="true"></span>';
    return '<button type="button" class="map-button' + (picking === i ? " is-on" : "") + '" data-map-slot="' + i + '" aria-label="' +
      esc(place(i) + ": " + (id >= 0 ? M.names[id] : M.none) + ". " + X.change) + '"><span class="place">' + esc(place(i)) +
      '</span><span class="name">' + pic + "<span>" + esc(id >= 0 ? M.names[id] : M.none) + "</span></span></button>";
  }
  // Where a slot's line ends: the middle of its target on the screen. A right-hand slot left empty has no target
  // of its own (its row's left field fills the row), so its line goes to the right of that row.
  function anchor(i) {
    var hit = screenHost.querySelector('[data-slot="' + i + '"]');
    if (hit) {
      var r = hit.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    var row = screenHost.querySelector('[data-slot="' + (i - 1) + '"]');
    if (!row) { return null; }
    var b = row.getBoundingClientRect();
    return { x: b.left + b.width * 0.78, y: b.top + b.height / 2 };
  }
  function renderMap() {
    if (!mapWide.matches || !device) { mapOff(); return; }
    root.classList.add("map-on");
    var watchBox = screenHost.getBoundingClientRect(), middle = watchBox.left + watchBox.width / 2;
    var spots = visibleSlots().map(function (i) { return { slot: i, at: anchor(i) }; }).filter(function (p) { return p.at; });
    var left = [], right = [], centre = [];
    spots.forEach(function (p) {
      (p.at.x < middle - watchBox.width * 0.08 ? left : p.at.x > middle + watchBox.width * 0.08 ? right : centre).push(p);
    });
    // Fields across the whole screen go to whichever side has room, top ones left first
    centre.sort(function (a, b) { return a.at.y - b.at.y; }).forEach(function (p) { (left.length <= right.length ? left : right).push(p); });
    var byY = function (a, b) { return a.at.y - b.at.y; };
    left.sort(byY);
    right.sort(byY);
    mapSides.left.innerHTML = left.map(function (p) { return mapButton(p.slot); }).join("");
    mapSides.right.innerHTML = right.map(function (p) { return mapButton(p.slot); }).join("");
    var tooLong = all(".map-button .name", mapBox).some(function (n) { return n.offsetHeight > MAP_NAME_MAX; });
    if (tooLong || mapBox.scrollWidth > mapBox.clientWidth + 1) { mapOff(); return; }
    // The buttons can move the watch: measure again
    var box = mapBox.getBoundingClientRect(), now = screenHost.getBoundingClientRect(), lines = [];
    function draw(p, side) {
      var at = anchor(p.slot), b = mapSides[side].querySelector('[data-map-slot="' + p.slot + '"]').getBoundingClientRect();
      var startX = (side === "left" ? b.right : b.left) - box.left, startY = b.top + b.height / 2 - box.top;
      var bendX = (side === "left" ? now.left - 16 : now.right + 16) - box.left;
      var on = picking === p.slot ? " is-on" : "";
      lines.push('<path class="map-line' + on + '" data-map-slot="' + p.slot + '" d="M' + startX.toFixed(1) + " " + startY.toFixed(1) +
        " H" + bendX.toFixed(1) + " L" + (at.x - box.left).toFixed(1) + " " + (at.y - box.top).toFixed(1) + '"/>');
      lines.push('<circle class="map-dot' + on + '" data-map-slot="' + p.slot + '" cx="' + (at.x - box.left).toFixed(1) + '" cy="' + (at.y - box.top).toFixed(1) + '" r="3.5"/>');
    }
    left.forEach(function (p) { draw(p, "left"); });
    right.forEach(function (p) { draw(p, "right"); });
    mapLines.setAttribute("viewBox", "0 0 " + box.width.toFixed(0) + " " + box.height.toFixed(0));
    mapLines.innerHTML = lines.join("");
  }
  // Hovering a name or its place on the screen lights up the line between them
  function hover(slot, on) { all('[data-map-slot="' + slot + '"]', mapBox).forEach(function (el) { el.classList.toggle("hover", on); }); }
  ["mouseover", "mouseout"].forEach(function (type) {
    mapBox.addEventListener(type, function (e) {
      var t = e.target.closest("[data-map-slot], [data-slot]");
      if (t) { hover(t.getAttribute("data-map-slot") || t.getAttribute("data-slot"), type === "mouseover"); }
    });
  });
  [mapSides.left, mapSides.right].forEach(function (side) {
    side.addEventListener("click", function (e) {
      var b = e.target.closest("[data-map-slot]");
      if (b) { openPicker(Number(b.getAttribute("data-map-slot"))); }
    });
  });
  var resizeTimer = null;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(renderMap, 80); });
  // Web fonts and the watch case can move things once they arrive
  window.addEventListener("load", function () { renderMap(); });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { renderMap(); }); }

  // ───────── Layout choices: a small copy of the screen in each ─────────
  var minis = all("[data-layout-mini]", root);
  function renderMinis() {
    if (!device) { return; }
    var slots = SLOT_KEYS.map(function (k) { return state[k]; });
    minis.forEach(function (el) {
      var fields = Number(el.getAttribute("data-layout-mini"));
      var o = { light: preview.light, miles: preview.miles, fields: fields, shape: device.shape, width: device.width, height: device.height };
      el.classList.toggle("is-rect", device.shape === "rectangle");
      el.classList.toggle("is-light", preview.light);
      el.innerHTML = P.screen("layout" + fields, o, P.values(preview.miles), slots);
    });
  }
  setInterval(function () { if (!P.isPaused() && !document.hidden) { paint(); } }, 1000);

  // ───────── Field picker ─────────
  var dialog = document.querySelector("[data-picker]");
  var search = dialog.querySelector("[data-picker-search]");
  var groupsHost = dialog.querySelector("[data-picker-groups]");
  var empty = dialog.querySelector("[data-picker-empty]");
  var picking = null;
  var norm = function (s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };

  function renderPicker() {
    var q = norm(search.value.trim()), any = false, current = state[SLOT_KEYS[picking]];
    var html = "";
    // Second fields of a row can be empty, which gives the first the whole row
    if (picking % 2 === 1 && (!q || norm(M.none).indexOf(q) !== -1)) {
      any = true;
      html += '<div class="picker-group"><ul><li><button type="button" class="field" data-pick="-1" aria-pressed="' + (current === -1) + '"><span class="slot-none" aria-hidden="true"></span><span class="field-name">' + esc(M.none) + "</span></button></li></ul></div>";
    }
    GROUP_ORDER.forEach(function (g) {
      var items = M.order.filter(function (id) {
        return M.groups[id] === g && (!q || norm(M.names[id] + " " + M.labels[id]).indexOf(q) !== -1);
      });
      if (!items.length) { return; }
      any = true;
      html += '<section class="picker-group field-group--' + ["time", "pace", "steps", "heart", "effort", "climb", "device", "goal"][g] + '"><h3>' + esc(M.groupNames[g]) + "</h3><ul>" +
        items.map(function (id) {
          return '<li><button type="button" class="field" data-pick="' + id + '" aria-pressed="' + (current === id) + '"><img src="' + icon(id) + '" alt="" width="36" height="36" loading="lazy"><span class="field-name">' + esc(M.names[id]) + '</span><span class="field-label">' + esc(M.labels[id]) + "</span></button></li>";
        }).join("") + "</ul></section>";
    });
    groupsHost.innerHTML = html;
    empty.hidden = any;
  }
  function headPicker() {
    var list = visibleSlots();
    dialog.querySelector("[data-picker-count]").textContent = X.count.replace("%n%", list.indexOf(picking) + 1).replace("%total%", list.length);
    dialog.querySelector("[data-picker-title]").textContent = place(picking);
  }
  function openPicker(i) {
    picking = i;
    search.value = "";
    headPicker();
    renderPicker();
    paint();
    renderMap();
    if (!dialog.open) { dialog.showModal(); }
    var on = groupsHost.querySelector('[aria-pressed="true"]');
    if (on) { on.scrollIntoView({ block: "center" }); }
    // Phones: don't pop the keyboard up over the list
    if (window.matchMedia("(pointer: fine)").matches) { search.focus(); } else if (on) { on.focus({ preventScroll: true }); }
  }
  function move(step) {
    var list = visibleSlots();
    openPicker(list[(list.indexOf(picking) + step + list.length) % list.length]);
  }
  search.addEventListener("input", renderPicker);
  groupsHost.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pick]");
    if (!b) { return; }
    state[SLOT_KEYS[picking]] = Number(b.dataset.pick);
    update(false);
    var list = visibleSlots();
    if (list.indexOf(picking) === list.length - 1) { dialog.close(); } else { move(1); }
  });
  dialog.querySelector("[data-picker-prev]").addEventListener("click", function () { move(-1); });
  dialog.querySelector("[data-picker-next]").addEventListener("click", function () { move(1); });
  dialog.querySelector("[data-picker-close]").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (e) { if (e.target === dialog) { dialog.close(); } });
  dialog.addEventListener("close", function () {
    var was = picking;
    picking = null;
    paint();
    renderMap();
    // The map was drawn again, so its button for this field is a new one; without the map, the list's
    var b = root.classList.contains("map-on") ? mapBox.querySelector('button[data-map-slot="' + was + '"]') : slotList.querySelector('[data-slot-button="' + was + '"]');
    if (b) { b.focus({ preventScroll: true }); }
  });

  // ───────── Goal and options, from the app's own settings and translations ─────────
  function control(prop) {
    var type = S.types[prop], text = M.settingText[prop], id = "set-" + prop;
    var html = '<label class="setting" data-setting="' + prop + '" for="' + id + '"><span>' + esc(text.title) + "</span>";
    if (type === "list") {
      html += '<select id="' + id + '">' + S.values[prop].map(function (v, i) { return '<option value="' + v + '">' + esc(text.options[i]) + "</option>"; }).join("") + "</select>";
    } else if (type === "boolean") {
      html += '<input id="' + id + '" type="checkbox">';
    } else if (type === "numeric") {
      html += '<input id="' + id + '" type="number" min="0" max="1000" step="any" inputmode="decimal" placeholder="' + esc(text.prompt) + '">';
    } else {
      html += '<input id="' + id + '" type="text" inputmode="numeric" autocomplete="off" placeholder="' + esc(text.prompt) + '">';
    }
    return html + "</label>";
  }
  ["goal", "options"].forEach(function (group) {
    root.querySelector('[data-settings="' + group + '"]').innerHTML = S[group].map(control).join("");
  });
  var inputs = {};
  S.goal.concat(S.options).forEach(function (prop) {
    var el = root.querySelector("#set-" + prop);
    inputs[prop] = el;
    el.addEventListener(el.type === "text" || el.type === "number" ? "input" : "change", function () {
      var type = S.types[prop];
      state[prop] = type === "boolean" ? el.checked : type === "list" ? Number(el.value)
        : type === "numeric" ? (Number(el.value) > 0 && Number(el.value) <= 1000 ? Number(el.value) : 0) : el.value;
      update(false);
    });
  });
  function syncInputs() {
    Object.keys(inputs).forEach(function (prop) {
      var el = inputs[prop], type = S.types[prop];
      if (type === "boolean") { el.checked = !!state[prop]; }
      else if (type === "numeric") { el.value = state[prop] ? String(state[prop]) : ""; }
      else { el.value = String(state[prop]); }
    });
  }

  // ───────── Layout ─────────
  var layoutButtons = all("[data-layout]", root);
  layoutButtons.forEach(function (b) {
    b.addEventListener("click", function () { state.layout = Number(b.dataset.layout); update(true); });
  });

  // ───────── Everything that follows a change ─────────
  function link() { return new URL(SETUP.codePage, location.href).href + "#c=" + encodeURIComponent(code()) + (device ? "&w=" + device.id : ""); }
  var qrHost = $("[data-qr]"), lastQr = "";
  function drawQr() {
    var text = link();
    if (text === lastQr || typeof window.qrcode !== "function") { return; }
    lastQr = text;
    var qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount(), quiet = 4, path = "";
    for (var y = 0; y < n; y++) { for (var x = 0; x < n; x++) { if (qr.isDark(y, x)) { path += "M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z"; } } }
    var size = n + quiet * 2;
    qrHost.innerHTML = '<svg viewBox="0 0 ' + size + " " + size + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(X.qr) + '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }

  function update(syncAll) {
    if (syncAll) { syncInputs(); }
    layoutButtons.forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.layout) === state.layout ? "true" : "false"); });
    root.querySelector('[data-setting="customDistance"]').hidden = state.goalRace !== 0;
    root.querySelector('[data-setting="goalTime"]').hidden = state.goalType !== 0;
    root.querySelector('[data-setting="goalPace"]').hidden = state.goalType !== 1;
    ["goalTime", "goalPace"].forEach(function (p) { inputs[p].classList.toggle("is-invalid", SetupCode.seconds(state[p]) === null); });
    renderSlots();
    paint();
    renderMap();
    renderMinis();
    var c = code();
    all("[data-code]", root).forEach(function (el) { el.textContent = c; });
    $("[data-use]").href = link();
    drawQr();
    if (dialog.open) { headPicker(); renderPicker(); }
    store(STATE_KEY, JSON.stringify(state));
  }

  // ───────── Copy, share, send to phone, start again, load a code ─────────
  var toastEl = document.querySelector("[data-toast]"), toastTimer = null;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-on"); }, 2200);
  }
  function copy(text, done) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(done); }, function () { window.prompt("", text); });
    } else { window.prompt("", text); }
  }
  all("[data-copy]", root).forEach(function (b) { b.addEventListener("click", function () { copy(code(), X.copied); }); });
  $("[data-copy-link]").addEventListener("click", function () { copy(link(), X.linkCopied); });
  var share = $("[data-share]");
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    share.hidden = false;
    share.addEventListener("click", function () { navigator.share({ title: "Pacemaker", url: link() }).catch(function () { /* cancelled */ }); });
  }
  $("[data-send]").addEventListener("click", function () {
    var panel = document.getElementById("send-phone");
    panel.scrollIntoView({ behavior: P.reduceMotion ? "auto" : "smooth", block: "center" });
    panel.classList.remove("is-flash");
    void panel.offsetWidth;
    panel.classList.add("is-flash");
  });
  $("[data-reset]").addEventListener("click", function () { load(null); update(true); });
  var result = $("[data-load-result]");
  $("[data-load]").addEventListener("click", function () {
    var loaded = SetupCode.decode($("[data-load-input]").value, S.keys);
    if (!loaded) { result.textContent = X.loadBad; return; }
    load(loaded);
    result.textContent = X.loadOk;
    update(true);
  });
  $("[data-load-input]").addEventListener("keydown", function (e) { if (e.key === "Enter") { $("[data-load]").click(); } });

  all("[data-preview]", root).forEach(function (b) {
    b.addEventListener("click", function () {
      var on = b.getAttribute("aria-pressed") !== "true", v = b.querySelector(".toggle-v");
      b.setAttribute("aria-pressed", on ? "true" : "false");
      v.textContent = on ? v.dataset.on : v.dataset.off;
      preview[b.dataset.preview] = on;
      paint();
      renderMinis();
    });
  });

  setDevice(params.get("w") || stored(DEVICE_KEY) || DEFAULT_DEVICE);
  update(true);
  if (fromLink) { history.replaceState(null, "", location.pathname); }
})();
