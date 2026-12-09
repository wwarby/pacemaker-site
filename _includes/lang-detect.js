/* Language choice. A language picked in the picker is saved in localStorage.lang and always wins. On a first visit
   to an English page, the best match from navigator.languages is used instead. Crawlers and Lighthouse are never
   redirected, so every language is indexed at its own URL. Tested by scripts/lang_detect.test.mjs. */
(function (root) {
  var ALIASES = { "zh-tw": "zh-hant", "zh-hk": "zh-hant", "zh-mo": "zh-hant", "zh": "zh-hans", "zh-cn": "zh-hans",
    "zh-sg": "zh-hans", "no": "nb", "nn": "nb", "iw": "he", "in": "id" };

  function pick(preferred, codes) {
    for (var i = 0; i < preferred.length; i++) {
      var tag = String(preferred[i] || "").toLowerCase().replace(/_/g, "-");
      if (!tag) { continue; }
      var parts = tag.split("-");
      var script = parts.indexOf("hant") > 0 ? "zh-hant" : parts.indexOf("hans") > 0 ? "zh-hans" : null;
      var tries = [tag, parts[0] === "zh" && script ? script : null, ALIASES[tag], ALIASES[parts[0]], parts[0]];
      for (var j = 0; j < tries.length; j++) {
        if (tries[j] && codes.indexOf(tries[j]) >= 0) { return tries[j]; }
      }
    }
    return null;
  }

  function isBot(nav) {
    return !!nav.webdriver || /bot|crawl|spider|slurp|lighthouse|pagespeed|headless|bingpreview|facebookexternalhit/i.test(nav.userAgent || "");
  }

  // The language of a site path ("/de/setup/" -> "de"; "/setup/" -> "en")
  function langOfPath(path, codes) {
    var first = (path.split("/")[1] || "").toLowerCase();
    return codes.indexOf(first) >= 0 && first !== "en" ? first : "en";
  }

  // Where an English page should send this visitor, or null to stay
  function target(o) {
    if (o.pageLang !== "en") { return null; }
    var lang = o.stored && o.codes.indexOf(o.stored) >= 0 ? o.stored : (o.bot ? null : pick(o.preferred, o.codes));
    if (!lang || lang === "en") { return null; }
    return "/" + lang + o.path + (o.search || "") + (o.hash || "");
  }

  var api = { pick: pick, isBot: isBot, langOfPath: langOfPath, target: target };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var codes = root.PACEMAKER_LANGS || [], stored = null;
  try { stored = root.localStorage.getItem("lang"); } catch (e) { /* private mode */ }
  var loc = root.location, nav = root.navigator;
  var to = target({ pageLang: langOfPath(loc.pathname, codes), codes: codes, stored: stored, bot: isBot(nav),
    preferred: nav.languages && nav.languages.length ? nav.languages : [nav.language], path: loc.pathname,
    search: loc.search, hash: loc.hash });
  if (to) { loc.replace(to); return; }

  // Remember a language picked from the picker or the language list
  root.document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[hreflang]");
    if (!a || !a.closest("[data-lang-menu], .langs")) { return; }
    try { root.localStorage.setItem("lang", langOfPath(new URL(a.href, loc.href).pathname, codes)); } catch (err) { /* private mode */ }
  });
})(this);
