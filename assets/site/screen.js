/* The data field as the watch draws it: a port of the app's source/Layout.mc, Theme.mc and the drawing in
   PacemakerView.mc, in units of a screen 260 wide. Used by every watch picture on the site. */
window.PacemakerScreen = (function () {
  "use strict";

  var W = 260;
  var ICONS = "/assets/site/img/metrics/";
  var FAMILY = '"Roboto Condensed", "Arial Narrow", Arial, sans-serif';
  // Theme.COLOURS: green, red, blue, orange, yellow, pink, purple, cyan; each on black, then on white
  var SMOOTH = ["#1eff4b", "#008c2a", "#ff4538", "#e00019", "#38b6ff", "#0062d6", "#ff9500", "#c24a00", "#ffe600", "#8a6a00", "#ff5fd2", "#c4008f", "#b46cff", "#7a2bd6", "#2ee6e6", "#007a85",
    "#9dff8a", "#3fa435", "#12b83a", "#006b20", "#2ef2b8", "#008f6b", "#14c4b8", "#00706a", "#ff7a70", "#f0453a", "#d61f26", "#a80012", "#ff6a1f", "#d84400"];
  var MIP = ["#00ff00", "#00aa00", "#ff5555", "#ff0000", "#00aaff", "#0055aa", "#ffaa00", "#ff5500", "#ffff00", "#aa5500", "#ff55ff", "#aa00aa", "#aa55ff", "#5500aa", "#00ffff", "#005555",
    "#55ff55", "#55aa00", "#00aa00", "#005500", "#00ffaa", "#00aa55", "#00aaaa", "#005555", "#ffaaaa", "#ff5555", "#ff0000", "#aa0000", "#ff5500", "#aa5500"];
  // Layout.mc
  var EDGE_SHARES = [0.5, 0.335, 0.335, 0.355];
  var DIGITS_TWO = 0.225, DIGITS_CENTRE = 0.2, DIGITS_THIRD = 0.1, DIGITS_EDGE = 0.158, LABEL_HEIGHT = 0.3;
  // Half the height of a line of digits, and a font's ascent, as shares of its size
  var GLYPH = 0.355, ASCENT = 0.93;
  var GAP = 9, MARGIN = 5, AIR = 7, APART = 6, ICON = 27, LARGE_ICON = 34;
  // The sizes of the watch's text fonts on a screen 260 wide, smallest first; and of the scalable value fonts
  var TEXT_SIZES = [17, 20, 23, 27, 31], LABEL_SIZES = [17, 20];
  var FULL = 0, LEFT = 1, RIGHT = 2, CENTER = 3;
  // FieldStyle.Show: what goes with a value (0 as the place has it)
  var ICON_ONLY = 1, LABEL_ONLY = 2, BOTH = 3;

  var canvas = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  var measured = {};
  // Width of a line of text in the watch's bold condensed face
  function measure(text, size, weight) {
    var key = (weight || 700) + " " + text;
    var w = measured[key];
    if (w === undefined) {
      if (canvas) {
        canvas.font = (weight || 700) + " 100px " + FAMILY;
        w = canvas.measureText(text).width / 100;
      } else { w = text.length * 0.5; }
      measured[key] = w;
    }
    return w * size;
  }
  // Fonts arriving change every width
  function forget() { measured = {}; }
  if (typeof document !== "undefined" && document.fonts && document.fonts.ready) { document.fonts.ready.then(forget); }

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function n(v) { return +v.toFixed(1); }

  function geometry(device) {
    var round = !device || device.shape !== "rectangle";
    var h = round ? W : Math.round(W * (device.height || 360) / (device.width || 320));
    var g = { w: W, h: h, round: round, cx: W / 2, cy: h / 2, r: W / 2 };
    g.halfChord = function (y) {
      if (!round) { return W / 2; }
      var dy = Math.abs(y - h / 2);
      return dy >= g.r ? 0 : Math.sqrt(g.r * g.r - dy * dy);
    };
    g.farEdge = function (y, half) { return y < h / 2 ? y - half : y + half; };
    g.visibleLeft = function (y, half) { return g.cx - g.halfChord(g.farEdge(y, half)) + MARGIN / 2; };
    g.reach = function (half, extra) {
      if (!round) { return half <= W / 2 ? h : -1; }
      return half >= g.r ? -1 : Math.sqrt(g.r * g.r - half * half) - extra;
    };
    return g;
  }

  // Every size of the value font, largest first: 38% of the screen's height down to 7%, in steps of 5%
  function valueSizes(g) {
    var sizes = [];
    for (var s = g.h * 0.38; s >= g.h * 0.07; s *= 0.95) { sizes.push(Math.floor(s)); }
    return sizes;
  }

  // ───────── Which slots a layout shows (Layout.activeSlots, slotsUsed) ─────────
  function slotsUsed(layout) {
    return { 2: [0, 4], 3: [0, 2, 4], 4: [0, 2, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 6, 4, 5] }[layout];
  }
  function active(layout, slots) {
    var a = slots.slice();
    while (a.length < 7) { a.push(-1); }
    if (layout < 5) { a[1] = -1; a[5] = -1; }
    if (layout === 2) { a[2] = -1; }
    if (layout < 4 || layout === 5) { a[3] = -1; }
    if (layout !== 7 || a[3] === -1) { a[6] = -1; }
    return a;
  }

  function buildCells(g, layout, slots) {
    var a = active(layout, slots);
    var across = a[2] === -1 ? 0 : (a[3] === -1 ? 1 : (a[6] === -1 ? 2 : 3));
    var edge = Math.round(g.h * EDGE_SHARES[across]);
    var ys = [0, edge, g.h - edge, g.h];
    var cells = [];
    var cell = function (metric, row, side, slot) {
      cells.push({ metric: metric, slot: slot, row: row, side: side, top: ys[row], bottom: ys[row + 1], compact: side !== FULL && row !== 1, divider: 0 });
      return cells[cells.length - 1];
    };
    for (var row = 0; row < 3; row++) {
      var left = a[row * 2], right = a[row * 2 + 1], rightSlot = row * 2 + 1;
      if (left === -1) { continue; }
      if (right === -1) { cell(left, row, FULL, row * 2); continue; }
      cell(left, row, LEFT, row * 2);
      if (row === 1 && across === 3) {
        cell(right, row, CENTER, rightSlot);
        right = a[6];
        rightSlot = 6;
      }
      cell(right, row, RIGHT, rightSlot).divider = g.cx;
    }
    cells.forEach(function (c) {
      var share = across === 0 ? DIGITS_TWO : (c.row === 1 && across !== 2 ? (across === 1 ? DIGITS_CENTRE : DIGITS_THIRD) : DIGITS_EDGE);
      c.tallest = share * g.h;
    });
    return { cells: cells, ys: ys };
  }

  function canHaveWords(cells, i) {
    var c = cells[i];
    if (c.row !== 1) { return c.side === FULL; }
    return c.side === CENTER || (c.side === LEFT && !!cells[i + 1] && cells[i + 1].side === CENTER) || (c.side === RIGHT && !!cells[i - 1] && cells[i - 1].side === CENTER);
  }

  // What goes with a stacked value: the icon, its label, or both side by side, as chosen where they fit
  // (Layout.chooseMark)
  function chooseMark(g, c, iconSize) {
    var beside = c.show === BOTH ? iconSize + MARGIN / 2 : 0;
    c.words = false;
    c.ownIcon = iconSize;
    c.markHeight = iconSize;
    c.markHalf = iconSize / 2;
    if (c.show === LABEL_ONLY || c.show === BOTH) {
      var split = c.side !== FULL, two = c.bottom - c.top > g.h * 0.4;
      for (var i = two ? 2 : 1; i >= 0 && !c.words; i--) {
        var size = TEXT_SIZES[i], outer = size * GLYPH * 2 + MARGIN;
        var y = c.row === 0 ? c.top + g.h * 0.045 + outer : c.bottom - g.h * 0.045 - outer;
        var edge = g.halfChord(c.row === 0 ? y - outer + MARGIN : y + outer - MARGIN);
        var room = split ? edge - GAP - MARGIN : (edge - MARGIN) * 2;
        var width = measure(c.label, size, 400) + beside;
        if (width <= room) {
          c.words = true;
          c.labelSize = size;
          c.markHalf = width / 2;
          c.markHeight = beside > 0 && iconSize > size * GLYPH * 2 ? iconSize : size * GLYPH * 2;
        }
      }
    }
    c.icon = !c.words || beside > 0;
  }

  function placeStacked(g, c, size, valueWidth, mark, markHalf, iconsAbove) {
    var split = c.side !== FULL, top = c.row === 0;
    var digits = size * GLYPH * 2;
    var a = (top ? g.cy - c.bottom : c.top - g.cy) + AIR;
    var limit = (top ? g.cy - c.top : c.bottom - g.cy) - MARGIN;
    limit = Math.min(g.reach(split ? GAP + markHalf * 2 : markHalf, MARGIN), limit);
    var spare = limit - a - digits - APART - mark;
    var reach = g.reach(split ? valueWidth + GAP + MARGIN : valueWidth / 2 + MARGIN, digits);
    if (spare < 0 || reach < a) { return false; }
    var start = Math.max(a, Math.min(a + spare * 0.36, reach - 1));
    var middle = start + digits + APART + (spare - start + a) * 0.55 + mark / 2;
    if (!top && iconsAbove) {
      middle = a + spare * 0.3 + mark / 2;
      start = a + mark + APART + spare * 0.64;
    }
    var y = Math.round(top ? g.cy - start - digits / 2 : g.cy + start + digits / 2);
    var inner = split ? g.cx - GAP : g.cx;
    var outer = g.cx - g.halfChord(top ? y - digits / 2 : y + digits / 2) + MARGIN;
    var room = (inner - outer) * (split ? 1 : 2);
    if (valueWidth > room) { return false; }
    c.size = size; c.room = room; c.valueY = y; c.valueX = split ? (outer + inner) / 2 : inner; c.stacked = true;
    c.labelY = Math.round(top ? g.cy - middle : g.cy + middle);
    c.labelX = split ? g.cx - GAP - markHalf : g.cx;
    c.iconSize = mark;
    return true;
  }

  function settle(g, c, reach, extra) {
    if (reach < 0) { return null; }
    var pad = (MARGIN * 3 + 3) / 4;
    var lo = Math.max(c.top + pad + extra, g.cy - reach), hi = Math.min(c.bottom - pad - extra, g.cy + reach);
    if (lo > hi) { return null; }
    return Math.round(Math.min(Math.max((c.top + c.bottom) / 2, lo), hi));
  }

  function placeValue(g, c, size, valueWidth, iconSize) {
    var split = c.side !== FULL;
    var iconSpace = iconSize > 0 ? iconSize + MARGIN / 2 : 0;
    var group = valueWidth + iconSpace;
    var half = split ? group + GAP + MARGIN / 2 : group / 2 + MARGIN / 2;
    var extra = Math.max(size * GLYPH, iconSize / 2);
    var y = settle(g, c, g.reach(half, extra), extra);
    if (y === null) { return false; }
    var chord = g.halfChord(y < g.cy ? y - extra : y + extra);
    var room, x;
    if (split) {
      var outer = g.cx - chord + MARGIN / 2, inner = g.cx - GAP;
      room = inner - outer - iconSpace; x = (outer + inner) / 2;
    } else {
      room = (chord - MARGIN / 2) * 2 - iconSpace; x = g.cx;
    }
    if (valueWidth > room) { return false; }
    c.size = size; c.room = room; c.valueY = y; c.valueX = x; c.stacked = false; c.icon = iconSize > 0; c.words = false; c.iconSize = iconSize;
    return true;
  }

  function mirror(g, a, b) {
    ["size", "valueY", "room", "icon", "stacked", "words", "iconSize", "labelSize", "labelY", "labelled"].forEach(function (k) { b[k] = a[k]; });
    b.valueX = g.w - a.valueX;
    b.labelX = g.w - a.labelX;
    b.labelMin = g.w - a.labelMax;
    b.labelMax = g.w - a.labelMin;
  }

  function placeEdge(g, a, b, iconSize, stacked, iconsAbove) {
    var first = a.typical, second = b.typical;
    var sizes = valueSizes(g);
    var mark = iconSize, markHalf = iconSize / 2;
    if (stacked) {
      chooseMark(g, a, iconSize);
      if (b !== a) { chooseMark(g, b, iconSize); }
      mark = Math.max(a.markHeight, b.markHeight);
      markHalf = Math.max(a.markHalf, b.markHalf);
    }
    var fitted = false;
    for (var pass = iconSize > 0 ? 0 : 1; pass < 2 && !fitted; pass++) {
      for (var i = 0; i < sizes.length && !fitted; i++) {
        if (sizes[i] * GLYPH * 2 > a.tallest * 1.06) { continue; }
        var width = Math.max(measure(first, sizes[i]), measure(second, sizes[i]));
        fitted = pass === 0 && stacked
          ? placeStacked(g, a, sizes[i], width, mark, markHalf, iconsAbove)
          : placeValue(g, a, sizes[i], width, pass === 0 ? iconSize : 0);
      }
    }
    if (!fitted) {
      a.size = 14; a.icon = false; a.words = false; a.stacked = false; a.iconSize = 0; a.valueY = (a.top + a.bottom) / 2;
      a.valueX = a.side === FULL ? g.cx : g.cx - g.halfChord(a.valueY) / 2; a.room = g.halfChord(a.valueY);
    }
    if (b !== a) {
      var own = { icon: b.icon, words: b.words, labelSize: b.labelSize, markHalf: b.markHalf };
      mirror(g, a, b);
      if (a.stacked) {
        // Each side keeps its own icon or label, close to the centre line
        b.icon = own.icon; b.words = own.words; b.labelSize = own.labelSize; b.markHalf = own.markHalf;
        b.labelX = g.cx + GAP + own.markHalf;
      }
    }
    if (a.stacked && a.side !== FULL) { a.labelX = g.cx - GAP - a.markHalf; }
  }

  function longer(a, b) { return measure(a, 17) >= measure(b, 17) ? a : b; }

  function placeMiddle(g, a, b, iconSize) {
    var h = a.bottom - a.top, split = a.side !== FULL;
    a.labelled = true; a.icon = false;
    var template = longer(a.typical, b.typical);
    var sizes = valueSizes(g);
    var inner = split ? g.cx - GAP : 0;
    a.size = sizes[sizes.length - 1];
    var line = Math.max(iconSize, LABEL_SIZES[LABEL_SIZES.length - 1] * ASCENT * GLYPH * 2);
    for (var i = 0; i < sizes.length; i++) {
      var half = sizes[i] * GLYPH, spare = h - line - half * 2;
      if (half * 2 > a.tallest * 1.06 || (spare < AIR * 2 && i + 1 < sizes.length)) { continue; }
      a.labelY = Math.round(a.top + spare * 0.32 + line / 2);
      a.valueY = Math.round(a.bottom - spare * 0.36 - half);
      var width = split ? inner - g.visibleLeft(a.valueY, half) : (g.halfChord(g.farEdge(a.valueY, half)) - MARGIN / 2) * 2;
      if (measure(template, sizes[i]) <= width) { a.size = sizes[i]; break; }
    }
    var digit = a.size * GLYPH;
    if (split) {
      var outer = g.visibleLeft(a.valueY, digit);
      a.valueX = (outer + inner) / 2; a.room = inner - outer;
    } else {
      a.valueX = g.cx; a.room = (g.halfChord(g.farEdge(a.valueY, digit)) - MARGIN / 2) * 2;
    }
    a.labelX = a.valueX;
    a.labelSize = LABEL_SIZES[0];
    var text = longer(a.label, b.label);
    for (var j = LABEL_SIZES.length - 1; j >= 0; j--) {
      var ascent = LABEL_SIZES[j] * ASCENT;
      var min = g.visibleLeft(a.labelY, ascent * GLYPH), max = split ? inner : g.w - min;
      if (ascent <= h * LABEL_HEIGHT && measure(text, LABEL_SIZES[j], 400) + iconSize + MARGIN / 2 <= max - min) { a.labelSize = LABEL_SIZES[j]; break; }
    }
    a.labelMin = g.visibleLeft(a.labelY, a.labelSize * GLYPH);
    a.labelMax = split ? inner : g.w - a.labelMin;
    a.iconSize = iconSize;
    var fits = iconSize > 0 && a.labelY - iconSize / 2 >= a.top && a.labelY + iconSize / 2 <= a.valueY - digit;
    a.icon = fits && a.show !== LABEL_ONLY;
    a.words = a.show !== ICON_ONLY || !fits;
    if (b !== a) {
      mirror(g, a, b);
      b.icon = fits && b.show !== LABEL_ONLY;
      b.words = b.show !== ICON_ONLY || !fits;
    }
  }

  function placeThirds(g, cells, first, iconSize) {
    var left = cells[first], h = left.bottom - left.top;
    var three = [cells[first], cells[first + 1], cells[first + 2]];
    var column = (g.halfChord((left.top + left.bottom) / 2) - MARGIN) * 2 / 3;
    var sizes = valueSizes(g);
    // A label where one is chosen and fits its column, else the icon
    var mark = 0;
    three.forEach(function (c) {
      c.words = (c.show === LABEL_ONLY || c.show === BOTH) && iconSize * 2 <= h && measure(c.label, LABEL_SIZES[0], 400) <= column - MARGIN * 2;
      mark = Math.max(mark, c.words ? LABEL_SIZES[0] * GLYPH * 2 : (iconSize * 2 <= h ? iconSize : 0));
    });
    var size = sizes[sizes.length - 1], y = (left.top + left.bottom) / 2, markY = y;
    var widest = function (s) { return Math.max.apply(null, three.map(function (c) { return measure(c.typical, s); })); };
    for (var i = 0; i < sizes.length; i++) {
      var digits = sizes[i] * GLYPH * 2, spare = h - mark - digits;
      if (digits > left.tallest * 1.06 || spare < AIR * 2 + APART / 2) { continue; }
      size = sizes[i];
      y = Math.round(left.bottom - spare * 0.36 - digits / 2);
      markY = Math.round(left.top + spare * 0.34 + mark / 2);
      column = (g.halfChord(g.farEdge(y, digits / 2)) - MARGIN) * 2 / 3;
      if (widest(size) <= column - MARGIN * 2) { break; }
    }
    three.forEach(function (c, k) {
      c.compact = true; c.size = size; c.valueY = y; c.valueX = g.cx + (k - 1) * column;
      c.room = column > MARGIN * 2 ? column - MARGIN * 2 : 0;
      c.stacked = true; c.labelSize = LABEL_SIZES[0]; c.labelX = c.valueX; c.labelY = markY;
      c.icon = !c.words && iconSize * 2 <= h; c.iconSize = c.icon ? iconSize : mark;
      c.divider = k > 0 ? g.cx + (k * 2 - 3) * column / 2 : 0;
    });
  }

  // Half-width cells and thirds drop the seconds of an hour or more, as the watch does
  function short(text) { return /^[+-]?\d+:\d\d:\d\d$/.test(text) ? text.slice(0, -3) : text; }
  function shrink(text, size, room) {
    var w = measure(text, size);
    return w > room && room > 0 ? size * room / w : size;
  }

  // ───────── Drawing ─────────
  // A field's colour that fills its box with the target colour (FieldStyle.COLOUR_FILL)
  var FILL = 10;
  // Black or white, whichever reads better on a box filled with `fill`, as Theme.inkOn() decides
  function inkOn(fill) {
    var v = parseInt(fill.slice(1), 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    return 2126 * r * r + 7152 * g * g + 722 * b * b > 195075000 ? "#000" : "#fff";
  }
  // ink: "black" or "white" for a goal field's one-colour icon on a filled box
  function image(id, light, x, y, size, ink) {
    return '<image href="' + ICONS + id + (ink ? "-" + ink : light ? "-light" : "-dark") + '.svg" x="' + n(x) + '" y="' + n(y) + '" width="' + n(size) + '" height="' + n(size) + '"/>';
  }
  function words(text, x, y, size, fill, anchor, weight) {
    return '<text x="' + n(x) + '" y="' + n(y + size * GLYPH) + '" font-size="' + n(size) + '" fill="' + fill + '" text-anchor="' + (anchor || "middle") + '"' + (weight ? ' font-weight="' + weight + '"' : "") + ">" + esc(text) + "</text>";
  }

  function theme(o) {
    var colours = o.device && o.device.amoled === false ? MIP : SMOOTH, shade = o.light ? 1 : 0;
    var value = o.light ? "#000" : "#fff";
    return {
      background: o.light ? "#fff" : "#000", value: value,
      divider: o.whiteLines ? value : (o.light ? "#555" : "#aaa"),
      ahead: colours[(o.ahead === undefined ? 0 : o.ahead) * 2 + shade],
      behind: colours[(o.behind === undefined ? 1 : o.behind) * 2 + shade],
      // A field's own colour: 1 the text colour, then green to cyan
      field: function (choice) { return choice < 2 ? value : colours[(choice - 2) * 2 + shade]; },
      // An ahead or behind colour by its number
      goal: function (colour) { return colours[colour * 2 + shade]; }
    };
  }

  // o: id (unique on the page), device {shape, width, height, amoled}, light, layout, slots (seven metric ids, -1 none),
  // styles (by slot: {show, colour}), report (filled in: by slot, whether its icon and its label are drawn),
  // values (by metric id: [text, goal], goal null, true on target or false), labels and typical (by metric id), words
  // (icons or words), ahead, behind (colour numbers), whiteLines, plain (no goal colours), hit (a target over each
  // field, data-slot), regions (slot → data-r, for the home page), aria.
  function draw(o) {
    var g = geometry(o.device), t = theme(o), built = buildCells(g, o.layout, o.slots), cells = built.cells, ys = built.ys;
    var iconsAbove = !g.round;
    cells.forEach(function (c, i) {
      var v = o.values[c.metric] || ["--", null];
      c.label = o.labels ? o.labels[c.metric] : "";
      c.typical = (o.typical && o.typical[c.metric]) || String(v[0]).replace(/\d/g, "8");
      var style = (o.styles && o.styles[c.slot]) || {};
      c.show = style.show || (o.words && canHaveWords(cells, i) ? LABEL_ONLY : 0);
      c.colour = style.colour || 0;
    });
    var i = 0;
    while (i < cells.length) {
      var c = cells[i], pair = c.side === LEFT && i + 1 < cells.length;
      if (pair && cells[i + 1].side === CENTER) { placeThirds(g, cells, i, ICON); i += 3; continue; }
      var tall = c.bottom - c.top >= ICON * 2.6, b = pair ? cells[i + 1] : c;
      if (tall && c.row === 1) { placeMiddle(g, c, b, ICON); } else { placeEdge(g, c, b, tall && !pair ? LARGE_ICON : ICON, tall, iconsAbove); }
      i += pair ? 2 : 1;
    }

    var lines = '<line x1="0" y1="' + ys[1] + '" x2="' + g.w + '" y2="' + ys[1] + '"/><line x1="0" y1="' + ys[2] + '" x2="' + g.w + '" y2="' + ys[2] + '"/>';
    var body = "", hits = "";
    cells.forEach(function (c, k) {
      var v = o.values[c.metric] || ["--", null];
      var text = c.compact ? short(String(v[0])) : String(v[0]);
      var target = v[1] === null || o.plain ? null : (v[1] ? t.ahead : t.behind);
      var box = c.colour === FILL ? target : null, ink = box ? inkOn(box) : null, mono = ink && (ink === "#000" ? "black" : "white");
      var colour = ink || (c.colour && c.colour !== FILL ? t.field(c.colour) : target || t.value);
      var label0 = ink || t.value;
      if (o.report) { o.report[c.slot] = { icon: !!c.icon, words: !!(c.labelled ? c.words : c.stacked && c.words) }; }
      var x0 = c.side === LEFT || c.side === FULL ? 0 : (c.divider || g.cx);
      var next = cells[k + 1];
      var x1 = next && next.row === c.row ? (next.divider || g.cx) : g.w;
      var part = box ? '<rect x="' + n(x0) + '" y="' + c.top + '" width="' + n(x1 - x0) + '" height="' + (c.bottom - c.top) + '" fill="' + box + '"/>' : "";
      if (c.divider) { lines += '<line x1="' + n(c.divider) + '" y1="' + c.top + '" x2="' + n(c.divider) + '" y2="' + c.bottom + '"/>'; }
      if (c.labelled) {
        var room = c.labelMax - c.labelMin;
        var label = c.words ? c.label : "";
        var size = shrink(label, c.labelSize, room), labelWidth = c.words ? measure(label, size, 400) : 0;
        var iconSpace = c.icon ? c.iconSize + (c.words ? MARGIN / 2 : 0) : 0;
        var showIcon = c.icon && (!c.words || iconSpace + labelWidth <= room);
        if (!showIcon) { iconSpace = 0; }
        var total = iconSpace + labelWidth, left = c.labelX - total / 2;
        left = left < c.labelMin ? c.labelMin : (left + total > c.labelMax ? c.labelMax - total : left);
        if (showIcon) { part += image(c.metric, o.light, left, c.labelY - c.iconSize / 2, c.iconSize, mono); }
        if (c.words) { part += words(label, left + iconSpace, c.labelY, size, label0, "start", 400); }
        part += words(text, c.valueX, c.valueY, shrink(text, c.size, c.room), colour);
      } else if (c.stacked) {
        if (c.icon && c.words) {
          // The icon, then the word
          var from = c.labelX - c.markHalf;
          part += image(c.metric, o.light, from, c.labelY - c.ownIcon / 2, c.ownIcon, mono) + words(c.label, from + c.ownIcon + MARGIN / 2, c.labelY, c.labelSize, label0, "start", 400);
        } else if (c.icon) {
          part += image(c.metric, o.light, c.labelX - c.iconSize / 2, c.labelY - c.iconSize / 2, c.iconSize, mono);
        } else if (c.words) { part += words(c.label, c.labelX, c.labelY, c.labelSize, label0, "middle", 400); }
        part += words(text, c.valueX, c.valueY, shrink(text, c.size, c.room), colour);
      } else {
        var fontSize = shrink(text, c.size, c.room), width = measure(text, fontSize);
        if (c.icon) {
          var both = c.iconSize + MARGIN / 2 + width, from = c.valueX - both / 2;
          part += image(c.metric, o.light, from, c.valueY - c.iconSize / 2, c.iconSize, mono) + words(text, from + both - width, c.valueY, fontSize, colour, "start");
        } else { part += words(text, c.valueX, c.valueY, fontSize, colour); }
      }
      body += o.regions && o.regions[c.slot] ? '<g data-r="' + o.regions[c.slot] + '">' + part + "</g>" : "<g>" + part + "</g>";
      if (o.hit) {
        hits += '<rect class="s-hit' + (box ? " s-hit--box" : "") + '" data-slot="' + c.slot + '" x="' + n(x0) + '" y="' + c.top + '" width="' + n(x1 - x0) + '" height="' + (c.bottom - c.top) + '"/>';
      }
    });
    return frame(o, g, t, '<g direction="ltr">' + body + "</g>" + '<g class="s-lines" stroke="' + t.divider + '" stroke-width="1.2">' + lines + "</g>" + hits);
  }

  // The screen's outline and background around a drawing
  function frame(o, g, t, inside, extra) {
    var clip = g.round ? '<circle cx="130" cy="130" r="130"/>' : '<rect width="' + g.w + '" height="' + g.h + '" rx="' + Math.round(g.w * 0.09) + '"/>';
    return '<svg class="screen' + (extra ? " " + extra : "") + '" viewBox="0 0 ' + g.w + " " + g.h + '" font-family=\'' + FAMILY + "' font-weight=\"700\"" +
      (o.aria ? ' role="img" aria-label="' + esc(o.aria) + '"' : ' aria-hidden="true"') + '><defs><clipPath id="clip-' + o.id + '">' + clip + "</clipPath></defs>" +
      '<g clip-path="url(#clip-' + o.id + ')"><rect width="' + g.w + '" height="' + g.h + '" fill="' + t.background + '"/>' + inside + "</g></svg>";
  }

  return { draw: draw, FILL: FILL, active: active, slotsUsed: slotsUsed, geometry: geometry, theme: theme, frame: frame, measure: measure, forget: forget, esc: esc };
})();
