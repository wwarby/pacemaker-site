// The watch picker: a searchable list no wider than its box, in place of the browser's own menu, which grows to the
// longest name and the whole list of watches. The <select> stays underneath and holds the value, so forms and `change`
// listeners work as before. Code that sets `select.value` calls `sync()` afterwards.
// The select carries the texts (data-search, data-search-label, data-none); an option with data-always is never
// filtered out.
(function () {
  "use strict";
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  // "fēnix" is found by "fenix"
  var norm = function (s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
  var count = 0;

  // Adds the watches to the select, grouped by series ("fēnix 7 Pro" goes under fēnix)
  function fill(select, devices, valueKey) {
    var series = {};
    devices.forEach(function (d) {
      var name = d.name.split(" ")[0];
      (series[name] = series[name] || []).push(d);
    });
    var html = Object.keys(series).sort(function (a, b) { return a.localeCompare(b, "en", { sensitivity: "base" }); }).map(function (name) {
      return '<optgroup label="' + esc(name) + '">' + series[name].map(function (d) {
        return '<option value="' + esc(d[valueKey]) + '" data-id="' + d.id + '">' + esc(d.name) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
    var first = select.options[0];
    if (first && !first.value) { first.insertAdjacentHTML("afterend", html); } else { select.insertAdjacentHTML("beforeend", html); }
  }

  window.PacemakerWatchPicker = function (select, devices, valueKey) {
    fill(select, devices, valueKey);
    var id = "wp" + (++count);
    var touch = window.matchMedia("(pointer: coarse)").matches;
    var row = function (option, series) {
      var i = option.index;
      return '<div class="wp-option" role="option" id="' + id + "-" + i + '" data-i="' + i + '" data-find="' + esc(norm(series + " " + option.textContent)) + '"' +
        (option.value ? "" : " data-none") + (option.hasAttribute("data-always") ? " data-always" : "") + "><bdi>" + esc(option.textContent) + "</bdi></div>";
    };
    var rows = Array.prototype.map.call(select.children, function (node, g) {
      if (node.tagName !== "OPTGROUP") { return row(node, ""); }
      return '<div class="wp-group" role="group" aria-labelledby="' + id + "-g" + g + '"><div class="wp-series" role="presentation" id="' + id + "-g" + g + '">' + esc(node.label) + "</div>" +
        Array.prototype.map.call(node.children, function (o) { return row(o, node.label); }).join("") + "</div>";
    }).join("");

    var box = document.createElement("div");
    box.className = "wp";
    box.innerHTML = '<button type="button" class="wp-button" id="' + id + '-button" aria-haspopup="listbox" aria-expanded="false"><span class="wp-value" id="' + id + '-value"></span></button>' +
      '<div class="wp-pop" hidden>' +
      '<input type="search" class="wp-search" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="' + id + '-list" autocomplete="off" spellcheck="false" enterkeyhint="done"' +
      ' placeholder="' + esc(select.dataset.search) + '" aria-label="' + esc(select.dataset.searchLabel) + '">' +
      '<div class="wp-list" role="listbox" tabindex="-1" id="' + id + '-list" aria-label="' + esc(select.dataset.searchLabel) + '">' + rows + "</div>" +
      '<p class="wp-empty" role="status" hidden>' + esc(select.dataset.none) + "</p></div>";
    select.parentNode.insertBefore(box, select.nextSibling);
    select.hidden = true;

    var button = box.querySelector(".wp-button"), value = box.querySelector(".wp-value"), pop = box.querySelector(".wp-pop");
    var input = box.querySelector(".wp-search"), list = box.querySelector(".wp-list"), empty = box.querySelector(".wp-empty");
    var options = Array.prototype.slice.call(list.querySelectorAll(".wp-option"));
    var active = null;

    var label = select.id && document.querySelector('label[for="' + select.id + '"]');
    var named = select.getAttribute("aria-labelledby");
    if (label) { label.id = label.id || id + "-label"; label.htmlFor = button.id; named = label.id; }
    if (named) { button.setAttribute("aria-labelledby", named + " " + value.id); }

    function sync() {
      var chosen = select.options[select.selectedIndex];
      value.textContent = button.title = chosen ? chosen.textContent : "";
      options.forEach(function (o) { o.setAttribute("aria-selected", Number(o.dataset.i) === select.selectedIndex ? "true" : "false"); });
    }

    function setActive(option, scroll) {
      if (active) { active.classList.remove("is-active"); }
      active = option || null;
      [input, list].forEach(function (el) {
        if (active) { el.setAttribute("aria-activedescendant", active.id); } else { el.removeAttribute("aria-activedescendant"); }
      });
      if (!active) { return; }
      active.classList.add("is-active");
      if (scroll === "middle") { list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2; }
      // Room above for the series heading that sticks to the top
      else if (scroll && active.offsetTop - 32 < list.scrollTop) { list.scrollTop = active.offsetTop - 32; }
      else if (scroll && active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight) { list.scrollTop = active.offsetTop + active.offsetHeight - list.clientHeight; }
    }

    function shown() { return options.filter(function (o) { return !o.hidden; }); }

    function filter() {
      var query = norm(input.value), words = query.split(" "), tight = query.replace(/ /g, ""), found = 0, first = null;
      options.forEach(function (o) {
        var find = o.dataset.find;
        var hit = !o.hasAttribute("data-none") && (words.every(function (w) { return find.indexOf(w) !== -1; }) || find.replace(/ /g, "").indexOf(tight) !== -1);
        o.hidden = !!query && !hit && !o.hasAttribute("data-always");
        if (query && hit) { found++; first = first || o; }
      });
      list.querySelectorAll(".wp-group").forEach(function (g) { g.hidden = !g.querySelector(".wp-option:not([hidden])"); });
      empty.hidden = !query || found > 0;
      list.scrollTop = 0;
      setActive(query ? first || shown()[0] : options.filter(function (o) { return o.getAttribute("aria-selected") === "true"; })[0], query ? null : "middle");
    }

    function open() {
      pop.hidden = false;
      button.setAttribute("aria-expanded", "true");
      input.value = "";
      filter();
      // No keyboard over the list on a phone until the search box is tapped
      (touch ? list : input).focus({ preventScroll: true });
      pop.scrollIntoView({ block: "nearest" });
    }

    function close(refocus) {
      if (pop.hidden) { return; }
      pop.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (refocus) { button.focus({ preventScroll: true }); }
    }

    function choose(option) {
      var changed = select.selectedIndex !== Number(option.dataset.i);
      select.selectedIndex = Number(option.dataset.i);
      close(true);
      if (changed) { select.dispatchEvent(new Event("change", { bubbles: true })); }
    }

    button.addEventListener("click", function () { if (pop.hidden) { open(); } else { close(true); } });
    input.addEventListener("input", filter);
    // The search box keeps the focus while the list is clicked or dragged by its scrollbar
    list.addEventListener("mousedown", function (ev) { ev.preventDefault(); });
    list.addEventListener("click", function (ev) {
      var option = ev.target.closest(".wp-option");
      if (option) { choose(option); }
    });
    list.addEventListener("pointermove", function (ev) {
      var option = ev.target.closest(".wp-option");
      if (option && option !== active && ev.pointerType === "mouse") { setActive(option); }
    });
    box.addEventListener("keydown", function (ev) {
      if (pop.hidden) {
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); open(); }
        return;
      }
      var all = shown(), at = all.indexOf(active);
      var to = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + 8, PageUp: at - 8 }[ev.key];
      if (to !== undefined) {
        ev.preventDefault();
        setActive(all[Math.max(0, Math.min(all.length - 1, to))], true);
      } else if (ev.key === "Enter" && ev.target !== button) {
        ev.preventDefault();
        if (active && !active.hidden) { choose(active); }
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        close(true);
      } else if (ev.key === "Tab") {
        close(ev.shiftKey && ev.target !== button);
      }
    });
    document.addEventListener("pointerdown", function (ev) { if (!box.contains(ev.target)) { close(); } });
    box.addEventListener("focusout", function (ev) { if (ev.relatedTarget && !box.contains(ev.relatedTarget)) { close(); } });
    select.addEventListener("change", sync);
    if (select.form) { select.form.addEventListener("reset", function () { setTimeout(sync); }); }
    sync();
    return { sync: sync };
  };
})();
