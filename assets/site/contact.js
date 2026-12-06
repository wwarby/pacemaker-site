/* Help page contact form. It posts to the contact Worker (contact-worker/ in this repo), which checks the
   Cloudflare Turnstile token and emails the message and attachments to pacemaker@wwarby.com. Turnstile runs
   invisibly: it is rendered with execution "execute" and only runs when the visitor presses Send. */
(function () {
  "use strict";

  var ENDPOINT = "https://pacemaker-api.wwarby.com/contact";
  // Turnstile widget "Pacemaker contact form" (invisible, pacemaker.wwarby.com) in the Cloudflare account
  var SITE_KEY = "0x4AAAAAAGjOMi-RoyLT9Gg6";
  // Cloudflare's test key, which always passes, for previews on this computer (the real key only works on the site)
  var TEST_SITE_KEY = "1x00000000000000000000AA";
  var LOCAL = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1;
  var MAX_FILES = 5;
  var MAX_BYTES = 10 * 1024 * 1024;
  var EXTENSIONS = /\.(jpe?g|png|gif|webp|heic|heif|bmp|tiff?|mp4|mov|m4v|webm|pdf|txt|log|csv|json|fit|gpx|tcx|zip)$/i;
  var DEVICE_KEY = "pacemaker.device";
  var H = window.PACEMAKER_HELP;

  var form = document.querySelector("[data-contact-form]");
  if (!form || !H) { return; }
  var sent = document.querySelector("[data-contact-sent]");
  var errorBox = document.querySelector("[data-contact-error]");
  var sendButton = document.querySelector("[data-contact-send]");
  var fileInput = document.querySelector("#contact-files");
  var fileList = document.querySelector("[data-file-list]");
  var drop = form.querySelector(".drop");
  var watchSelect = document.querySelector("#contact-watch");
  var say = function (key) { return H.form[key] || key; };
  var files = [];
  var widgetId = null;
  var pendingToken = null;

  // Watches, grouped by series; the one picked above (or on the setup page) is preselected
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var groups = [];
  H.devices.forEach(function (d) {
    var key = d.name.split(" ")[0], last = groups[groups.length - 1];
    if (!last || last.name !== key) { groups.push(last = { name: key, list: [] }); }
    last.list.push(d);
  });
  groups.sort(function (a, b) { return a.name.localeCompare(b.name, "en", { sensitivity: "base" }); });
  var option = function (d) { return '<option value="' + esc(d.name) + '" data-id="' + d.id + '">' + esc(d.name) + "</option>"; };
  watchSelect.options[0].insertAdjacentHTML("afterend", groups.map(function (g) {
    return g.list.length > 1 ? '<optgroup label="' + esc(g.name) + '">' + g.list.map(option).join("") + "</optgroup>" : option(g.list[0]);
  }).join(""));
  function preselect(id) {
    var match = id && watchSelect.querySelector('option[data-id="' + id.replace(/[^\w]/g, "") + '"]');
    if (match && !watchSelect.dataset.touched) { watchSelect.value = match.value; }
  }
  try { preselect(localStorage.getItem(DEVICE_KEY)); } catch (e) { /* private mode */ }
  watchSelect.addEventListener("change", function () { watchSelect.dataset.touched = "1"; });
  var helpDevice = document.querySelector("[data-help-device]");
  if (helpDevice) { helpDevice.addEventListener("change", function () { preselect(helpDevice.value); }); }

  // Attachments: chosen with the button or dropped on it, listed with a Remove button each
  function formatSize(bytes) {
    return bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / 1024 / 1024).toFixed(1) + " MB";
  }
  function renderFiles() {
    fileList.innerHTML = "";
    files.forEach(function (file, index) {
      var li = document.createElement("li");
      var name = document.createElement("span");
      name.className = "name";
      name.textContent = file.name;
      var size = document.createElement("span");
      size.className = "size";
      size.textContent = formatSize(file.size);
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove";
      remove.setAttribute("aria-label", say("remove") + " " + file.name);
      remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      remove.addEventListener("click", function () {
        files.splice(index, 1);
        renderFiles();
        fileInput.focus();
      });
      li.append(name, size, remove);
      fileList.append(li);
    });
    fileList.hidden = files.length === 0;
  }
  function addFiles(list) {
    var incoming = Array.prototype.filter.call(list, function (f) { return !files.some(function (g) { return g.name === f.name && g.size === f.size; }); });
    if (incoming.some(function (f) { return !EXTENSIONS.test(f.name); })) { return showError("type"); }
    var next = files.concat(incoming);
    if (next.length > MAX_FILES || next.reduce(function (sum, f) { return sum + f.size; }, 0) > MAX_BYTES) { return showError("too_big"); }
    hideError();
    files = next;
    renderFiles();
  }
  fileInput.addEventListener("change", function () { addFiles(fileInput.files); fileInput.value = ""; });
  ["dragenter", "dragover"].forEach(function (type) {
    drop.addEventListener(type, function (event) { event.preventDefault(); drop.classList.add("over"); });
  });
  ["dragleave", "drop"].forEach(function (type) { drop.addEventListener(type, function () { drop.classList.remove("over"); }); });
  drop.addEventListener("drop", function (event) { event.preventDefault(); addFiles(event.dataTransfer.files); });

  // A field marked as missing is cleared as soon as it's filled in
  form.addEventListener("input", function (event) {
    if (event.target.hasAttribute("aria-invalid") && event.target.value.trim()) { event.target.removeAttribute("aria-invalid"); }
  });

  function showError(key) { errorBox.textContent = say(key); errorBox.hidden = false; }
  function hideError() { errorBox.hidden = true; }

  // Turnstile: the script loads when the visitor first reaches or touches the form, so the rest of the page
  // doesn't wait for it
  var turnstileReady = null;
  function loadTurnstile() {
    if (!turnstileReady) {
      turnstileReady = new Promise(function (resolve, reject) {
        window.onPacemakerTurnstile = resolve;
        var script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onPacemakerTurnstile";
        script.async = true;
        script.onerror = function () { turnstileReady = null; reject(new Error("turnstile")); };
        document.head.append(script);
      }).then(function () {
        widgetId = window.turnstile.render("#contact-turnstile", {
          sitekey: LOCAL ? TEST_SITE_KEY : SITE_KEY,
          action: "contact",
          execution: "execute",
          appearance: "interaction-only",
          language: document.documentElement.lang || "auto",
          callback: function (token) { if (pendingToken) { pendingToken.resolve(token); } },
          "error-callback": function () { if (pendingToken) { pendingToken.reject(new Error("captcha")); } return true; },
          "expired-callback": function () { window.turnstile.reset(widgetId); }
        });
      });
    }
    return turnstileReady;
  }
  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { loadTurnstile().catch(function () {}); observer.disconnect(); }
    }, { rootMargin: "400px" });
    observer.observe(form);
  }
  form.addEventListener("focusin", function () { loadTurnstile().catch(function () {}); }, { once: true });

  function getToken() {
    return loadTurnstile().then(function () {
      var existing = window.turnstile.getResponse(widgetId);
      if (existing && !window.turnstile.isExpired(widgetId)) { return existing; }
      return new Promise(function (resolve, reject) {
        pendingToken = { resolve: resolve, reject: reject };
        window.turnstile.execute("#contact-turnstile");
      }).finally(function () { pendingToken = null; });
    });
  }

  var label = sendButton.querySelector("span").textContent;
  function setBusy(busy) {
    sendButton.disabled = busy;
    sendButton.classList.toggle("is-busy", busy);
    sendButton.querySelector("span").textContent = busy ? say("sending") : label;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    hideError();
    var data = new FormData(form);
    var name = String(data.get("name") || "").trim();
    var email = String(data.get("email") || "").trim();
    var message = String(data.get("message") || "").trim();
    Array.prototype.forEach.call(form.querySelectorAll("[required]"), function (field) { field.toggleAttribute("aria-invalid", !field.value.trim()); });
    if (!name || !email || !message) {
      showError("required");
      form.querySelector("[aria-invalid]").focus();
      return;
    }
    var emailField = form.querySelector("#contact-email");
    if (!emailField.checkValidity()) {
      emailField.setAttribute("aria-invalid", "true");
      showError("email");
      emailField.focus();
      return;
    }
    setBusy(true);
    getToken().then(function (token) {
      data.set("cf-turnstile-response", token);
      data.set("page", location.href);
      files.forEach(function (file) { data.append("attachment", file, file.name); });
      return fetch(ENDPOINT, { method: "POST", body: data }).then(function (response) {
        return response.json().catch(function () { return { ok: false, error: "failed" }; });
      }, function () { return { ok: false, error: "offline" }; });
    }, function () { return { ok: false, error: "captcha" }; }).then(function (result) {
      if (!result.ok) {
        var known = ["captcha", "too_big", "rate", "offline"].indexOf(result.error) !== -1;
        showError(result.error === "invalid" ? "required" : known ? result.error : "failed");
        return;
      }
      form.reset();
      files = [];
      renderFiles();
      form.hidden = true;
      sent.hidden = false;
      sent.focus();
    }).finally(function () {
      setBusy(false);
      if (widgetId !== null && window.turnstile) { window.turnstile.reset(widgetId); }
    });
  });

  document.querySelector("[data-contact-again]").addEventListener("click", function () {
    sent.hidden = true;
    form.hidden = false;
    form.querySelector("#contact-message").focus();
  });
  renderFiles();
})();
