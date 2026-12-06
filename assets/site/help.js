/* Help page: pick your watch and see only the steps for it. Which steps each watch uses is in
   _data/watch_help.yml (families, checked against each watch's owner's manual) and which watches can edit data
   screens from the Garmin Connect app (phone). */
(function () {
  "use strict";

  var H = window.PACEMAKER_HELP;
  if (!H) { return; }
  var DEVICE_KEY = "pacemaker.device";
  var $ = function (sel) { return document.querySelector(sel); };
  var familyOf = {};
  Object.keys(H.families).forEach(function (f) { H.families[f].forEach(function (id) { familyOf[id] = f; }); });
  var phone = {};
  H.phone.forEach(function (id) { phone[id] = true; });

  var pick = $("[data-watch-pick]"), select = $("[data-help-device]"), result = $("[data-pick-result]");
  var phoneRoute = $("[data-phone-route]"), watchRoute = $("[data-watch-route]");
  var menus = Array.prototype.slice.call(document.querySelectorAll("[data-menus] details[data-family]"));
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };

  // Watches grouped by series ("fēnix 7 Pro" goes under fēnix)
  var groups = [];
  H.devices.forEach(function (d) {
    var key = d.name.split(" ")[0], last = groups[groups.length - 1];
    if (!last || last.name !== key) { groups.push(last = { name: key, list: [] }); }
    last.list.push(d);
  });
  groups.sort(function (a, b) { return a.name.localeCompare(b.name, "en", { sensitivity: "base" }); });
  select.insertAdjacentHTML("beforeend", groups.map(function (g) {
    var opts = g.list.map(function (d) { return '<option value="' + d.id + '">' + esc(d.name) + "</option>"; }).join("");
    return g.list.length > 1 ? '<optgroup label="' + esc(g.name) + '">' + opts + "</optgroup>" : opts;
  }).join(""));
  pick.hidden = false;

  function show(id) {
    var device = H.devices.filter(function (d) { return d.id === id; })[0];
    if (!device) {
      result.textContent = "";
      phoneRoute.hidden = false;
      watchRoute.classList.remove("is-only");
      menus.forEach(function (m) { m.hidden = false; m.open = false; });
      return;
    }
    try { localStorage.setItem(DEVICE_KEY, device.id); } catch (e) { /* private mode */ }
    var byPhone = !!phone[device.id], family = familyOf[device.id];
    result.textContent = (byPhone ? H.text.phone : H.text.watch).replace("%watch%", device.name);
    phoneRoute.hidden = !byPhone;
    watchRoute.classList.toggle("is-only", !byPhone);
    watchRoute.open = !byPhone;
    menus.forEach(function (m) {
      m.hidden = m.dataset.family !== family;
      m.open = m.dataset.family === family;
    });
  }
  select.addEventListener("change", function () { show(select.value); });
  var saved = null;
  try { saved = localStorage.getItem(DEVICE_KEY); } catch (e) { /* private mode */ }
  if (saved && familyOf[saved]) { select.value = saved; show(saved); }
})();
