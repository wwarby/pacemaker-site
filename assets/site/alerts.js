/* Alerts as the watch draws them: a port of the app's source/AlertScreen.mc, in units of a screen 260 wide.
   Words come from the app's own translations, in AlertScreen.Word order. */
window.PacemakerAlerts = (function () {
  "use strict";

  var Screen = window.PacemakerScreen;
  var GLYPH = 0.355, MARGIN = 5;
  var MILE = 1609.344;
  var W = {
    WATER: 0, FOOD: 1, AND_GEL: 2, GEL: 3, TAKE_IT_NOW: 4, DRINK: 5, A_FEW_SIPS: 6, KM: 7, MI: 8, LAST_DISTANCE: 9, SO_FAR: 10,
    QUARTER_DONE: 11, THREE_QUARTERS_DONE: 12, HALFWAY: 13, LAST_MILE: 14, LAST_KM: 15, GO: 16, GIVE_IT_ALL: 17, PER_KM: 18,
    PER_MILE: 19, FOR_TIME: 20, TOO_FAST: 21, TOO_SLOW: 22, ON_PACE: 23, GOAL_SLIPPING: 24, HOLD: 25, EASE_OFF: 26,
    AHEAD: 27, BEHIND: 28, UNDER: 29, OVER: 30, HALF_MARATHON: 31, TEN_MILES: 32, MARATHON: 33
  };
  // Backgrounds: smooth colours, and the nearest of a MIP screen's 64
  var SMOOTH = { blue: "#0a63d6", orange: "#ff8a1f", yellow: "#ffd21f", red: "#ff4538", green: "#1eff4b", cyan: "#19d3ff", brand: "#ff5a36" };
  var MIP = { blue: "#0055aa", orange: "#ffaa00", yellow: "#ffff00", red: "#ff5555", green: "#00ff00", cyan: "#00aaff", brand: "#ff5500" };
  var GREY = "#aaaaaa", WHITE = "#ffffff", BLACK = "#000000";
  // Pictures on a 24 × 24 grid, as AlertScreen.paint draws them: [fill, ink polygons/circles, cut-outs in the background]
  var PICTURES = {
    drop: ["M12 1 18.6 11.5H5.4Z M4.4 15a7.6 7.6 0 1 1 15.2 0a7.6 7.6 0 1 1-15.2 0Z"],
    fork: ["M4 2H5.8V9H4Z M6.7 2H8.5V9H6.7Z M9.4 2H11.2V9H9.4Z M4 8.5H11.2L10 12 8.8 13V22H6.4V13L5.2 12Z M15 22V2L18.5 4 20 9.5 19.4 15 17.6 16V22Z"],
    sachet: ["M9 2H15L15.7 5.2 18 8.4V22H6V8.4L8.3 5.2Z", "M13.4 9.6 9 15.6H11.8L11 20 15.3 14H12.6Z"],
    pad: ["M2 3H22V18H13L8 22.5V18H2Z", "M6.5 7.5H17.5V9.5H6.5Z M6.5 11.5H13.5V13.5H6.5Z"],
    chequered: ["M4 2H6V22.5H4Z M6 3.5H20V15H6Z", "M6 5.5H10.7V9.3H6Z M15.4 5.5H20V9.3H15.4Z M10.7 9.3H15.4V13H10.7Z"],
    arrowDown: ["M12 21 3 11H8.5V3H15.5V11H21Z"],
    arrowUp: ["M12 3 21 13H15.5V21H8.5V13H3Z"],
    tick: ["M1.6 13.4 4.6 10.4 9 14.8 19.6 4.2 22.6 7.2 9 20.8Z"],
    heart: ["M1.4 8.5a5.6 5.6 0 1 1 11.2 0a5.6 5.6 0 1 1-11.2 0Z M11.4 8.5a5.6 5.6 0 1 1 11.2 0a5.6 5.6 0 1 1-11.2 0Z M2 11.2 12 6 22 11.2 12 21.8Z"],
    stopwatch: ["", "", true]
  };

  function seconds(ms) {
    var s = Math.max(0, Math.floor(ms)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    var two = function (x) { return String(x).padStart(2, "0"); };
    return (h ? h + ":" + two(m) : String(Math.floor(s / 60))) + ":" + two(s % 60);
  }
  function fill(text, value) {
    var at = text.indexOf("%");
    return at < 0 ? text + " " + value : text.slice(0, at) + value + text.slice(at + 1);
  }
  function wrap(text, length, rows) {
    var lines = [], line = "";
    text.split(" ").forEach(function (word) {
      if (!word) { return; }
      if (line && line.length + 1 + word.length > length && lines.length < rows - 1) { lines.push(line); line = word; } else { line = line ? line + " " + word : word; }
    });
    if (line) { lines.push(line); }
    return lines;
  }

  // o: id, device, words (the 34 alert words), miles, light (for the verdict colours), ahead, behind, aria
  function draw(alert, o) {
    var g = Screen.geometry(o.device);
    var t = Screen.theme({ device: o.device, ahead: o.ahead, behind: o.behind, light: o.light });
    var C = o.device && o.device.amoled === false ? MIP : SMOOTH;
    var word = function (k) { return o.words[W[k]]; };
    var bg = BLACK, shapes = "", lines = [], pictures = [];
    var line = function (text, y, cap, colour) { lines.push([text, "", y, cap, colour]); };
    var main = function (text, unit, y, cap, colour) { lines.push([text, unit, y, cap, colour]); };
    var picture = function (which, y, size, colour) { pictures.push([which, 0.5, y, size, colour]); };
    var band = function (top, height, colour) { shapes += '<rect y="' + (g.h * top).toFixed(1) + '" width="' + g.w + '" height="' + (g.h * height + 1).toFixed(1) + '" fill="' + colour + '"/>'; };
    var apart = function (gap, good, bad) {
      var s = Math.round(Math.abs(gap));
      return fill(word(gap <= 0 ? good : bad), s < 100 ? s + " s" : seconds(s));
    };
    var verdict = function (gap, good, bad) {
      if (gap === null || gap === undefined) { return; }
      band(0.69, 0.31, gap <= 0 ? t.ahead : t.behind);
      line(apart(gap, good, bad), 0.8, 0.095, BLACK);
    };
    var unit = word(o.miles ? "MI" : "KM");

    switch (alert.kind) {
      case "stop": {
        var food = alert.extra === 2, both = alert.extra === 3, ink = food ? BLACK : WHITE;
        bg = food ? C.orange : C.blue;
        if (both) { pictures.push(["drop", 0.39, 0.16, 0.19, ink], ["fork", 0.61, 0.16, 0.19, ink]); } else { picture(food ? "fork" : "drop", 0.155, 0.2, ink); }
        var name = both ? word("WATER") + " + " + word("FOOD") : word(food ? "FOOD" : "WATER");
        line(name, 0.345, 0.095, ink);
        main(String(alert.number), o.miles ? "yd" : "m", 0.565, 0.23, ink);
        if (alert.gel > 0) { line(word("AND_GEL") + " " + alert.gel, 0.805, 0.09, food ? BLACK : C.yellow); }
        break;
      }
      case "gel":
        bg = C.yellow;
        picture("sachet", 0.185, 0.25, BLACK);
        // Watches without scalable fonts put the number on a line of its own
        if (o.device && o.device.amoled === false) {
          line(word("GEL"), 0.4, 0.11, BLACK);
          main(String(alert.number), "", 0.57, 0.22, BLACK);
        } else {
          main(word("GEL") + " " + alert.number, "", 0.52, 0.25, BLACK);
        }
        line(word("TAKE_IT_NOW"), 0.785, 0.095, BLACK);
        break;
      case "drink":
        bg = C.cyan;
        picture("drop", 0.195, 0.27, BLACK);
        main(word("DRINK"), "", 0.54, 0.22, BLACK);
        line(word("A_FEW_SIPS"), 0.79, 0.095, BLACK);
        break;
      case "note": {
        bg = WHITE;
        picture("pad", 0.155, 0.175, BLACK);
        var rows = wrap(alert.text.toUpperCase(), 9, 3), count = rows.length, cap = count > 2 ? 0.125 : (count > 1 ? 0.155 : 0.19);
        rows.forEach(function (row, i) { line(row, 0.56 + (i - (count - 1) / 2) * cap * 1.4, cap, BLACK); });
        break;
      }
      case "split": {
        var big = alert.extra > 1;
        line(unit + " " + alert.number, 0.16, 0.11, WHITE);
        main(seconds(alert.time), "", big ? 0.41 : 0.44, big ? 0.24 : 0.27, WHITE);
        if (big) { line(fill(word("LAST_DISTANCE"), alert.extra + " " + unit), 0.62, 0.07, GREY); }
        verdict(alert.gap, "AHEAD", "BEHIND");
        break;
      }
      case "clock":
        picture("stopwatch", 0.14, 0.17, C.yellow);
        main(seconds(alert.time), "", 0.43, 0.25, WHITE);
        main((alert.number / (o.miles ? MILE : 1000)).toFixed(2), unit, 0.67, 0.13, C.yellow);
        line(word("SO_FAR"), 0.845, 0.075, GREY);
        break;
      case "quarter":
      case "half": {
        var width = Math.round(g.h * 0.05);
        if (g.round) {
          var r = g.r - width / 2, a = alert.number * Math.PI / 2;
          shapes += '<circle cx="130" cy="130" r="' + r + '" fill="none" stroke="#555" stroke-width="' + width + '"/>' +
            '<path d="M130 ' + (130 - r) + "A" + r + " " + r + " 0 " + (alert.number > 2 ? 1 : 0) + " 1 " + (130 + r * Math.sin(a)).toFixed(1) + " " + (130 - r * Math.cos(a)).toFixed(1) +
            '" fill="none" stroke="' + C.brand + '" stroke-width="' + width + '"/>';
        } else {
          shapes += '<rect width="' + g.w + '" height="' + width + '" fill="#555"/><rect width="' + g.w * alert.number / 4 + '" height="' + width + '" fill="' + C.brand + '"/>';
        }
        line(word(alert.number === 2 ? "HALFWAY" : (alert.number === 1 ? "QUARTER_DONE" : "THREE_QUARTERS_DONE")), 0.265, 0.11, WHITE);
        main(seconds(alert.time), "", 0.49, 0.22, WHITE);
        if (alert.gap !== null) { line(apart(alert.gap, "AHEAD", "BEHIND"), 0.72, 0.09, alert.gap <= 0 ? t.ahead : t.behind); }
        break;
      }
      case "pass":
        band(0, 0.32, C.brand);
        line([null, null, word("TEN_MILES"), word("HALF_MARATHON"), "30K", word("MARATHON")][alert.number] || ["5K", "10K"][alert.number], 0.19, 0.12, BLACK);
        main(seconds(alert.time), "", 0.49, 0.25, WHITE);
        verdict(alert.gap, "AHEAD", "BEHIND");
        break;
      case "last": {
        band(0, 0.33, WHITE);
        picture("chequered", 0.105, 0.135, BLACK);
        var mile = alert.number === 1609, close = alert.number < 1000;
        var title = word(mile ? "LAST_MILE" : "LAST_KM");
        if (!mile && alert.number !== 1000) { title = fill(word("LAST_DISTANCE"), close ? alert.number + " m" : (alert.number / 1000) + " " + word("KM")); }
        line(title, 0.25, 0.082, BLACK);
        if (close) {
          main(word("GO"), "", 0.53, 0.27, C.green);
          line(word("GIVE_IT_ALL"), 0.75, 0.085, GREY);
        } else {
          main(seconds(alert.pace), "", 0.515, 0.25, WHITE);
          line(word(o.miles ? "PER_MILE" : "PER_KM"), 0.73, 0.075, GREY);
          if (alert.time > 0) { line(fill(word("FOR_TIME"), seconds(alert.time)), 0.85, 0.07, WHITE); }
        }
        break;
      }
      case "fast":
      case "slow": {
        var fast = alert.kind === "fast";
        bg = fast ? C.yellow : C.red;
        picture(fast ? "arrowDown" : "arrowUp", 0.155, 0.21, BLACK);
        line(word(fast ? "TOO_FAST" : "TOO_SLOW"), 0.355, 0.11, BLACK);
        main(String(alert.number), "s", 0.57, 0.23, BLACK);
        line(word(o.miles ? "PER_MILE" : "PER_KM"), 0.805, 0.085, BLACK);
        break;
      }
      case "back":
        bg = C.green;
        picture("tick", 0.23, 0.3, BLACK);
        main(word("ON_PACE"), "", 0.55, 0.19, BLACK);
        main(seconds(alert.pace), "", 0.76, 0.13, BLACK);
        break;
      case "slip":
        band(0, 0.32, C.red);
        line(word("GOAL_SLIPPING"), 0.21, 0.095, BLACK);
        main("+" + seconds(alert.gap || 0), "", 0.5, 0.25, C.red);
        line(fill(word("HOLD"), seconds(alert.pace)), 0.755, 0.12, WHITE);
        break;
      case "hr":
        bg = C.red;
        picture("heart", 0.18, 0.24, BLACK);
        main(String(alert.number), "", 0.52, 0.29, BLACK);
        line(word("EASE_OFF"), 0.795, 0.1, BLACK);
        break;
      default: {
        var side = g.w / 10;
        for (var row = 0; row < 3; row++) {
          for (var column = row % 2; column < 10; column += 2) { shapes += '<rect x="' + column * side + '" y="' + row * side + '" width="' + side + '" height="' + side + '" fill="' + WHITE + '"/>'; }
        }
        main(seconds(alert.time), "", 0.49, 0.24, WHITE);
        verdict(alert.gap, "UNDER", "OVER");
      }
    }

    pictures.forEach(function (p) {
      var s = g.h * p[3] / 24, left = g.w * p[1] - s * 12, top = g.h * p[2] - s * 12, art = PICTURES[p[0]];
      var move = 'transform="translate(' + left.toFixed(1) + " " + top.toFixed(1) + ") scale(" + s.toFixed(3) + ')"';
      if (art[2]) {
        shapes += "<g " + move + ' fill="none" stroke="' + p[4] + '" stroke-width="2.6"><circle cx="12" cy="12" r="9.5"/><path d="M12 7V12.5L15.5 14.5"/></g>';
      } else {
        shapes += "<g " + move + '><path d="' + art[0] + '" fill="' + p[4] + '"/>' + (art[1] ? '<path d="' + art[1] + '" fill="' + bg + '"/>' : "") + "</g>";
      }
    });

    lines.forEach(function (l) {
      var text = l[0], u = l[1], middle = g.h * l[2], tallest = g.h * l[3];
      var size = Math.min(tallest / (GLYPH * 2), g.h * 0.38), small = 17, width = 0, space = 0;
      for (; size > 12; size *= 0.97) {
        var half = size * GLYPH;
        width = Screen.measure(text, size);
        if (u) {
          small = [31, 27, 23, 20, 17].filter(function (s) { return s * GLYPH <= half * 0.55; })[0] || 17;
          space = Screen.measure(u, small) + MARGIN;
        }
        if (width + space <= (g.halfChord(g.farEdge(middle, half)) - MARGIN * 2) * 2) { break; }
      }
      var left = g.cx - (width + space) / 2;
      shapes += '<text x="' + left.toFixed(1) + '" y="' + (middle + size * GLYPH).toFixed(1) + '" font-size="' + size.toFixed(1) + '" fill="' + l[4] + '">' + Screen.esc(text) + "</text>";
      if (u) { shapes += '<text x="' + (left + width + MARGIN).toFixed(1) + '" y="' + (middle + size * GLYPH).toFixed(1) + '" font-size="' + small + '" fill="' + l[4] + '">' + Screen.esc(u) + "</text>"; }
    });

    return Screen.frame({ id: o.id, aria: o.aria }, g, { background: bg }, '<g direction="ltr">' + shapes + "</g>", "screen--alert");
  }

  return { draw: draw, words: W, clock: seconds };
})();
