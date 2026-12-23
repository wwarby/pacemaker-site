/* Code page: the setup code from the address (#c=CODE&w=WATCH), drawn on the watch, with a Copy button. A setup
   with several screens cycles through them here as it does on the watch. */
(function () {
  "use strict";

  var Screen = window.PacemakerScreen, Race = window.PacemakerRace, SetupCode = window.PacemakerSetupCode;
  var M = window.PACEMAKER_METRICS, SETUP = window.PACEMAKER_SETUP;
  if (!Screen || !Race || !SetupCode || !M || !SETUP) { return; }
  var SLOT_KEYS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2", "middleMetric3"];
  var $ = function (sel) { return document.querySelector(sel); };

  function read() {
    var raw = location.hash.replace(/^#/, "");
    if (!raw) { return { code: "", watch: "" }; }
    if (raw.indexOf("=") === -1) { return { code: decodeURIComponent(raw), watch: "" }; }
    var params = new URLSearchParams(raw);
    return { code: params.get("c") || "", watch: params.get("w") || "" };
  }

  var current = null;
  function show() {
    var link = read();
    var settings = link.code ? SetupCode.decode(link.code, M.settings.keys) : null;
    $("[data-code-missing]").hidden = !!settings;
    $("[data-code-card]").hidden = !settings;
    $("[data-code-watch]").hidden = !settings;
    current = settings ? link : null;
    if (!settings) { return; }
    var state = JSON.parse(JSON.stringify(M.settings.defaults));
    state.plan = SetupCode.defaultPlan();
    state.moreScreens = [];
    state.screenSeconds = 10;
    Object.keys(settings).forEach(function (k) { state[k] = settings[k]; });
    var stored = null;
    try { stored = localStorage.getItem("pacemaker.device"); } catch (e) { /* private mode */ }
    var find = function (id) { return SETUP.devices.filter(function (d) { return d.id === id; })[0]; };
    var device = find(link.watch) || find(stored) || find("fr265") || SETUP.devices[0];
    current.device = device;
    current.state = state;
    current.race = Race.run(state);
    current.ticks = 0;
    var watch = $("[data-code-watch]");
    watch.classList.toggle("watch--rect", device.shape === "rectangle");
    watch.style.setProperty("--ratio", String(device.width / device.height));
    $("[data-code]").textContent = link.code.replace(/\s+/g, "");
    $("[data-edit]").href = SETUP.setupPage + "?code=" + encodeURIComponent(link.code) + "&w=" + device.id;
    paint();
  }
  function paint() {
    if (!current) { return; }
    var state = current.state, race = current.race, unit = state.units === 2 ? Race.MILE : 1000;
    var screens = [{ layout: state.layout, slots: SLOT_KEYS.map(function (k) { return state[k]; }) }].concat(state.moreScreens);
    var screen = screens[Math.floor(current.ticks / state.screenSeconds) % screens.length];
    var values = Race.values(race.END * 0.62 + current.ticks, state, race, Race.plan(state, race, unit), unit);
    $("[data-code-screen]").innerHTML = Screen.draw({ id: "code", device: current.device, layout: screen.layout, slots: screen.slots,
      values: values, labels: M.labels, typical: M.typical, words: state.titles === 1, ahead: state.aheadColour,
      behind: state.behindColour, whiteLines: state.whiteLines, plain: !state.colourByTarget });
  }
  setInterval(function () {
    if (!current || document.hidden || (window.Pacemaker && window.Pacemaker.isPaused())) { return; }
    current.ticks += 1;
    paint();
  }, 1000);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { Screen.forget(); paint(); }); }

  var toastEl = $("[data-toast]");
  $("[data-copy]").addEventListener("click", function () {
    var box = $("[data-code]"), note = $("[data-copied]");
    var selectIt = function () {
      var range = document.createRange();
      range.selectNodeContents(box);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      note.textContent = SETUP.text.selected;
    };
    if (!navigator.clipboard || !window.isSecureContext) { selectIt(); return; }
    navigator.clipboard.writeText(box.textContent).then(function () {
      note.textContent = SETUP.text.copied;
      toastEl.textContent = SETUP.text.copied;
      toastEl.classList.add("is-on");
      setTimeout(function () { toastEl.classList.remove("is-on"); }, 2200);
    }, selectIt);
  });
  window.addEventListener("hashchange", show);
  show();
})();
