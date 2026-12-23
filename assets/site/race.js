/* A made-up run of the runner's own race, and the alerts the watch would show during it: the rules of the app's
   source/AlertEngine.mc, applied to a runner who starts quickly, struggles on a hill two thirds of the way in and
   finishes strongly. Distances are in metres; times in seconds. */
window.PacemakerRace = (function () {
  "use strict";

  var MILE = 1609.344;
  // Metric.RACE_METRES, by race number
  var RACES = [0, MILE, 5000, 5 * MILE, 10000, 15000, 10 * MILE, 21097.5, 42195, 50000];
  var PASSES = [5000, 10000, 10 * MILE, 21097.5, 30000, 42195];
  var PAUSE = 3, LATE = 6, SAME_PLACE = 40, YARD = 0.9144;
  var KINDS = ["finish", "stop", "gel", "note", "last", "half", "quarter", "pass", "hr", "slow", "fast", "slip", "back", "drink", "split", "clock"];
  var MARKS = { last: 1, half: 1, quarter: 1, pass: 1 };
  var ROUTINE = { split: 1, clock: 1, drink: 1, back: 1 };

  var Codes = window.PacemakerSetupCode;

  // The distance and goal time a setup aims for, as Settings.mc reads them
  function goal(s) {
    var unit = s.goalUnits === 1 ? MILE : 1000;
    var metres = s.goalRace === 0 ? (s.customDistance > 0 ? s.customDistance * unit : null) : (RACES[s.goalRace] || null);
    var time = null, pace = null;
    if (s.goalType === 1) {
      var p = Codes.seconds(s.goalPace);
      if (p) { pace = p / unit; time = metres ? pace * metres : null; }
    } else {
      time = Codes.seconds(s.goalTime) || null;
      if (time && metres) { pace = time / metres; }
    }
    return { metres: metres, time: time, pace: pace };
  }

  function run(s) {
    var g = goal(s);
    var length = Math.min(g.metres || 10000, 200000);
    var pace = g.pace || 0.33;
    if (length * pace > 90000) { pace = 90000 / length; }
    var base = 1 / pace, D = [0], t = 0;
    while (D[t] < length) {
      var f = D[t] / length;
      var v = base * (f < 0.1 ? 1.06 : f < 0.64 ? 0.992 : f < 0.71 ? 0.89 : f < 0.86 ? 1.012 : 1.075);
      D.push(Math.min(length, D[t] + Math.max(v * 0.5, v + (Math.sin(t / 47) * 0.015 + Math.sin(t / 13) * 0.005) * v)));
      t++;
    }
    var END = D.length - 1;
    var r = { goal: g, length: length, END: END, D: D };
    r.distance = function (at) { return D[Math.max(0, Math.min(END, Math.floor(at)))]; };
    r.at = function (metres) { var lo = 0, hi = END; while (lo < hi) { var q = (lo + hi) >> 1; if (D[q] < metres) { lo = q + 1; } else { hi = q; } } return lo; };
    r.speed = function (at) {
      var to = Math.max(1, Math.min(END, Math.floor(at))), from = Math.max(0, to - 5);
      return (D[to] - D[from]) / (to - from) || base;
    };
    // Seconds behind an even goal pace (negative when ahead), or null with no goal
    r.gap = function (at) { return g.pace ? at - r.distance(at) * g.pace : null; };
    r.averageFinish = function (at) { return g.metres && r.distance(at) > 0 ? at / r.distance(at) * g.metres : null; };
    r.required = function (at, unit) {
      var left = g.metres ? g.metres - r.distance(at) : null;
      if (!g.pace) { return null; }
      if (left === null || !g.time) { return g.pace * unit; }
      return g.time > at && left > 1 ? (g.time - at) / left * unit : g.pace * unit;
    };
    r.hr = function (at) {
      var f = r.distance(at) / length;
      return Math.round(146 + 20 * Math.min(1, at / END) + (r.speed(at) / base - 1) * 45 + (f > 0.64 && f < 0.72 ? 12 : 0));
    };
    return r;
  }

  // The alerts in the order the watch would show them, and when gels and drinks fall due.
  function plan(s, r, unit) {
    var p = s.plan, miles = unit !== 1000;
    var on = function (kind) { return p.alerts.indexOf(kind) >= 0; };
    var g = r.goal, end = g.metres, L = r.length, raised = [], gels = [];
    var add = function (t, kind, o) {
      if (t > 0 && t <= r.END) { raised.push(Object.assign({ t: t, kind: kind, m: r.distance(t), time: t, gap: r.gap(t) }, o)); }
    };
    var within = function (m) { return end === null || m < end; };

    var stops = p.stops.filter(function (x) { return x[0] > 0 && within(x[0]) && x[0] < L; }).sort(function (a, b) { return a[0] - b[0]; });
    var stopGels = stops.map(function () { return 0; });
    var warning = p.warning * (miles ? YARD : 1);
    var stopAt = stops.map(function (x) { return Math.max(1, x[0] - warning); });

    // Gels: by time or distance, not in the last ten minutes, and waiting for a water stop close ahead
    if (p.gelOn) {
      for (var n = 1; n < 200; n++) {
        var t = p.gelBy === "dist" ? (p.gelMetres * n < L ? r.at(p.gelMetres * n) : r.END + 1) : p.gelMinutes * 60 * n;
        if (t > r.END - 600) { break; }
        var here = r.distance(t), waiting = -1;
        if (p.gelWaits && on("gel") && on("stop")) {
          for (var i = 0; i < stops.length; i++) {
            if (stopAt[i] > here && (stops[i][1] & 1) && !stopGels[i] && stops[i][0] - here < (miles ? 965.6 : 1000)) { waiting = i; break; }
          }
        }
        if (waiting >= 0) { stopGels[waiting] = n; gels.push(r.at(stopAt[waiting])); } else { gels.push(t); if (on("gel")) { add(t, "gel", { number: n }); } }
      }
    }
    if (on("stop")) { stops.forEach(function (x, i) { add(r.at(stopAt[i]), "stop", { number: p.warning, extra: x[1], gel: stopGels[i], at: x[0] }); }); }
    if (on("note")) { p.notes.forEach(function (x) { if (x[1].trim() && x[0] < L && within(x[0])) { add(r.at(x[0]), "note", { text: x[1] }); } }); }

    // Race moments, most important first, so that one in the same place as another is left out
    var marks = [];
    var marked = function (m) { return marks.some(function (x) { return Math.abs(x - m) < SAME_PLACE; }); };
    var mark = function (m, kind, o) { if (!marked(m) && m < L) { marks.push(m); add(r.at(m), kind, o); } };
    if (end && on("last")) {
      Codes.LASTS.forEach(function (choice) {
        var left = choice === "mile" ? MILE : choice;
        if (p.lasts.indexOf(choice) >= 0 && left < end * 0.6) { var at = r.at(end - left); mark(end - left, "last", { number: Math.round(left), pace: r.required(at, unit), time: g.time || 0 }); }
      });
    }
    if (end && on("half")) { mark(end / 2, "half", { number: 2 }); }
    if (end && on("quarter")) { mark(end / 4, "quarter", { number: 1 }); mark(end * 3 / 4, "quarter", { number: 3 }); }
    if (on("pass")) { PASSES.forEach(function (m, i) { if (end === null || m < end - 1000) { mark(m, "pass", { number: i }); } }); }

    // Splits: the longest chosen interval that divides this kilometre or mile, with its own time
    if (on("split")) {
      for (var k = 1; k * unit < L - 50; k++) {
        var longest = 0;
        Codes.SPLITS.forEach(function (every) { if (k % every === 0 && p.splits.indexOf(every) >= 0) { longest = every; } });
        if (longest && !marked(k * unit)) {
          var at = r.at(k * unit);
          add(at, "split", { number: k, extra: longest, time: at - (k > longest ? r.at((k - longest) * unit) : 0) });
        }
      }
    }
    var drink = p.drinkMinutes * 60;
    if (p.drinkOn && on("drink")) { for (var d = drink; d <= r.END - 300; d += drink) { add(d, "drink", {}); } }
    if (on("clock")) { for (var c = p.clock * 60; c < r.END; c += p.clock * 60) { add(c, "clock", { number: Math.round(r.distance(c)) }); } }

    pacing(r, unit, p, on, add);
    if (end && on("finish")) { add(r.END, "finish", { gap: g.time ? r.END - g.time : null }); }

    // One at a time: the oldest first, then the most important; a routine one that would be late is dropped
    raised.sort(function (a, b) { return a.t - b.t || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind); });
    var events = [], free = 0;
    raised.forEach(function (e) {
      var start = e.kind === "finish" ? e.t : Math.max(e.t, free);
      if (ROUTINE[e.kind] && start - e.t > LATE) { return; }
      e.born = e.t;
      e.t = Math.min(start, r.END);
      events.push(e);
      free = e.t + p.show + PAUSE;
    });
    return { events: events, gels: gels };
  }

  // Started too fast, dropping off the pace, back on it, the goal slipping, and a high heart rate
  function pacing(r, unit, p, on, add) {
    var g = r.goal, goalPace = g.pace;
    var from = g.metres ? Math.min(400, g.metres * 0.05) : 400, to = g.metres ? g.metres * 0.2 : 2000;
    var fastDone = false, slowFor = 0, goodFor = 0, slowArmed = true, slowAt = -1000, behind = false, slipFor = 0, slipArmed = true, highFor = 0, heartArmed = true, heartAt = -1000;
    for (var t = 1; t <= r.END; t++) {
      var d = r.distance(t);
      if (goalPace) {
        if (!fastDone && d >= from && d <= to) {
          var ahead = (goalPace - t / d) * unit;
          if (ahead > goalPace * unit * 0.04) { fastDone = true; if (on("fast")) { add(t, "fast", { number: Math.round(ahead) }); } }
        }
        var pace = unit / r.speed(t), needed = r.required(t, unit);
        slowFor = pace > needed * 1.04 ? slowFor + 1 : 0;
        goodFor = pace <= needed ? goodFor + 1 : 0;
        if (goodFor >= 30) { slowArmed = true; }
        if (slowArmed && slowFor >= 60 && t > 180 && t - slowAt >= 300) {
          slowArmed = false; slowAt = t; behind = true;
          if (on("slow")) { add(t, "slow", { number: Math.round(pace - needed) }); }
        }
        if (behind && goodFor >= 30) { behind = false; if (on("back")) { add(t, "back", { pace: pace }); } }
        var finish = r.averageFinish(t);
        if (finish !== null && g.time) {
          if (finish <= g.time) { slipArmed = true; slipFor = 0; } else {
            slipFor = finish > g.time + 5 && d > g.metres * 0.1 && d > 500 ? slipFor + 1 : 0;
            if (slipArmed && slipFor >= 30) { slipArmed = false; behind = true; if (on("slip")) { add(t, "slip", { gap: finish - g.time, pace: needed }); } }
          }
        }
      }
      var hr = r.hr(t);
      if (hr < p.hr - 5) { heartArmed = true; }
      highFor = hr >= p.hr ? highFor + 1 : 0;
      if (highFor >= 10 && heartArmed && t - heartAt >= 300) { heartArmed = false; heartAt = t; if (on("hr")) { add(t, "hr", { number: p.hr }); } }
    }
  }

  // An alert of a kind for the lists and thumbnails: the first of its kind in this race, or a likely one.
  function sample(kind, s, r, events, unit) {
    var found = events.filter(function (e) { return e.kind === kind; })[0];
    if (found) { return found; }
    var p = s.plan, L = r.length, at = function (f) { return r.at(L * f); }, t = at(0.4);
    var every = Math.min.apply(null, p.splits.concat([5])), k = Math.max(every, Math.floor(L * 0.4 / unit / every) * every);
    var o = {
      stop: { number: p.warning, extra: 1, gel: 0 }, gel: { number: 1 }, drink: {}, note: { text: "Hill, ease off" },
      split: { number: k, extra: every, time: r.at(k * unit) - r.at((k - every) * unit), gap: r.gap(r.at(k * unit)) },
      clock: { time: Math.min(p.clock * 60, r.END), number: r.distance(p.clock * 60) },
      quarter: { number: 1, time: at(0.25), gap: r.gap(at(0.25)) }, half: { number: 2, time: at(0.5), gap: r.gap(at(0.5)) },
      pass: { number: L > 12000 ? 1 : 0, time: t, gap: r.gap(t) },
      last: { number: 1000, pace: r.required(at(0.9), unit) || unit * 0.3, time: r.goal.time || 0 },
      finish: { time: r.END, gap: r.goal.time ? r.END - r.goal.time : null },
      fast: { number: 12 }, slow: { number: 15 }, back: { pace: unit / r.speed(at(0.75)) }, slip: { gap: 40, pace: r.required(at(0.7), unit) || unit * 0.29 }, hr: { number: p.hr }
    }[kind];
    return Object.assign({ kind: kind, time: t, gap: r.gap(t) }, o);
  }

  function clock(sec, signed) {
    var sign = "";
    if (signed) { sign = sec >= 1 ? "+" : sec <= -1 ? "-" : ""; sec = Math.abs(sec); }
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, two = function (x) { return String(x).padStart(2, "0"); };
    return sign + (h ? h + ":" + two(m) : Math.floor(sec / 60)) + ":" + two(sec % 60);
  }

  // Every metric at a moment, indexed by Metric.Id: [text, goal], goal null for plain values, true when on target.
  function values(t, s, r, raced, unit, now) {
    t = Math.max(1, Math.min(r.END, Math.floor(t)));
    var miles = unit !== 1000, feet = miles ? 3.28084 : 1, g = r.goal;
    var d = r.distance(t), v = Math.max(0.5, r.speed(t)), pace = unit / v;
    var k = Math.floor(d / unit), lt = k ? r.at(k * unit) : 0, pt = k > 1 ? r.at((k - 1) * unit) : 0, ld = d - k * unit;
    var left = g.metres ? Math.max(0, g.metres - d) : null;
    var need = r.required(t, unit), fin = left !== null ? t + left / v : null, avgFin = r.averageFinish(t);
    var gap = r.gap(t), ahead = g.pace ? d - t / g.pace : null, lapGap = g.pace ? (t - lt) - ld * g.pace : null;
    var h = r.hr(t), cad = Math.round(177 + (v * (g.pace || 0.33) - 1) * 30), watts = Math.round(v * 74);
    var climb = d / r.length > 0.64 && d / r.length < 0.71;
    var km = function (m) { return (m / unit).toFixed(2); };
    var round = function (x) { return String(Math.round(x)); };
    var none = ["--", null];
    var has = function (x, text, good) { return x === null ? none : [text(), good === undefined ? null : good]; };
    var time = function (sec) { var d0 = new Date((now || new Date()).getTime() + (sec - t) * 1000); return d0.getHours() + ":" + String(d0.getMinutes()).padStart(2, "0"); };
    var nextStop = s.plan.stops.map(function (x) { return x[0]; }).filter(function (m) { return m > d; }).sort(function (a, b) { return a - b; })[0];
    var nextGel = s.plan.gelOn ? (s.plan.gelBy === "dist" ? (Math.floor(d / s.plan.gelMetres) + 1) * s.plan.gelMetres : raced.gels.filter(function (x) { return x > t; })[0]) : undefined;
    var good = need === null ? null : pace <= need + 0.5;
    var P = function (x) { return clock(x); };
    var out = [
      [round(h), null], [round(cad), null], [round(watts), null], [round(t * 0.205), null],
      [P(pace), good], has(need, function () { return clock(pace - need, true); }, good), [km(d), null], has(left, function () { return km(left); }),
      has(fin, function () { return P(fin); }, g.time ? fin <= g.time : null), has(g.time && fin, function () { return clock(fin - g.time, true); }, fin <= g.time),
      [P(t), null], [P(unit * t / Math.max(d, 1)), null], [P(ld > 5 ? (t - lt) / ld * unit : pace), null], [P(t - lt), null], [km(ld), null],
      has(need, function () { return P(need); }), has(gap, function () { return clock(gap, true); }, gap <= 0),
      [(1 + (h - 108) / 16).toFixed(1), null], [time(t), null], [round((12 + d / 250) * feet), null], [round((climb ? 88 : 46) * feet), null], [round(Math.max(5, 96 - t / 420)), null],
      // 22 onwards
      [P(t + 12), null], [P(t), null], has(left, function () { return P(left / v); }), k ? [P(lt - pt), null] : none, [round(k + 1), null],
      k ? [P(lt - pt), null] : none, [P(unit / (v * 1.1)), null], [P(unit * t / Math.max(d, 1)), null], k ? [km(unit), null] : none,
      [(v * 3600 / unit).toFixed(1), null], [(d / Math.max(t, 1) * 3600 / unit).toFixed(1), null], [round(h - 6), null], [round(h + 7), null], [round(h - 1), null],
      [round(h / 1.9), null], [round(cad - 1), null], [round(cad + 11), null], [(v * 60 / cad * feet).toFixed(2), null],
      [round(watts - 4), null], [round(watts + 66), null], [round(watts + 2), null], ["756", null], [Math.min(4.6, 1 + t / 1500).toFixed(1), null],
      [round((9 + d / 300) * feet), null], [round(ld / 250 * feet), null],
      // 47 onwards
      has(avgFin, function () { return P(avgFin); }, g.time ? avgFin <= g.time : null), has(fin, function () { return time(fin); }),
      has(ahead, function () { return (ahead >= 0 ? "+" : "-") + km(Math.abs(ahead)); }, ahead >= 0), has(lapGap, function () { return clock(lapGap, true); }, lapGap <= 0),
      [P(pace + 1), null], [P(climb ? pace * 0.88 : pace), null], [((ld > 5 ? ld / Math.max(t - lt, 1) : v) * 3600 / unit).toFixed(1), null],
      [(v * 1.1 * 3600 / unit).toFixed(1), null], [round((h - 52) / 1.38), null], [P(t % 900), null], [round(cad), null], [(watts / 71).toFixed(1), null],
      [round(ld / 300 * feet), null], [climb ? "+4.2" : "+0.3", null], [climb ? "+" + round(160 * feet) : "+" + round(12 * feet), null], ["0:00", null],
      nextStop !== undefined && (g.metres === null || nextStop < g.metres) ? [km(nextStop - d), null] : none,
      nextGel === undefined || (s.plan.gelBy === "dist" && g.metres && nextGel >= g.metres) ? none : [s.plan.gelBy === "dist" ? km(nextGel - d) : P(nextGel - t), null]
    ];
    return out;
  }

  return { MILE: MILE, RACES: RACES, KINDS: KINDS, goal: goal, run: run, plan: plan, sample: sample, values: values, clock: clock };
})();
