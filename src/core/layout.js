// Turns measurements into simple shapes (lines, polygons, dots, text). No Sketch calls.
// "hard" rectangles are the parts that must never cover anything: line, ends, ticks, label.
var G = require('./geometry');
var P = G.P, add = G.add, sub = G.sub, dot = G.dot;
var CLEAR = 2; // free space kept around drawing

function readable(u) { // text angle in [-90, 90)
  var a = Math.atan2(u.y, u.x) * 180 / Math.PI;
  a = Math.round(a * 1e6) / 1e6;
  while (a >= 90) a -= 180;
  while (a < -90) a += 180;
  return a;
}
function deg(u) { return Math.atan2(u.y, u.x) * 180 / Math.PI; }

function Canvas(st, measure) {
  this.st = st; this.measure = measure; this.prims = []; this.hard = [];
}
Canvas.prototype = {
  rect: function (c, w, h, angle) { this.hard.push({ c: c, w: w, h: h, angle: angle }); },
  line: function (p, q, role, name, hard) {
    if (G.dist(p, q) < 0.01) return;
    this.prims.push({ t: 'line', p: p, q: q, role: role, name: name });
    if (hard) this.rect(G.mid(p, q), G.dist(p, q), this.st.line.thickness, deg(sub(q, p)));
  },
  tick: function (at, n, length, name) { this.line(add(at, n, -length / 2), add(at, n, length / 2), 'tick', name, true); },
  // dir points from the span outwards; an "inside" arrow has its body inside the span
  end: function (at, dir, outside, name) {
    var e = this.st.ends, s = e.size, m = P(-dir.y, dir.x);
    if (e.type === 'arrow') {
      var back = add(at, dir, outside ? s : -s);
      this.prims.push({ t: 'poly', pts: [at, add(back, m, s * 0.32), add(back, m, -s * 0.32)], name: name });
      this.rect(G.mid(at, back), s, s * 0.64, deg(dir));
    } else if (e.type === 'slash') {
      var a = readable(dir) * Math.PI / 180, d = P(Math.cos(a - Math.PI / 4), Math.sin(a - Math.PI / 4));
      this.line(add(at, d, -s / 2), add(at, d, s / 2), 'end', name, true);
    } else if (e.type === 'dot') {
      this.prims.push({ t: 'dot', c: at, r: s / 2, name: name });
      this.rect(at, s, s, 0);
    }
  },
  label: function (c, angle, text, size, key) {
    var pad = this.pad();
    if (this.st.text.bgOn) this.prims.push({ t: 'rect', c: c, w: size.w + pad * 2, h: size.h + pad * 0.5, angle: angle, name: 'Label background' });
    this.prims.push({ t: 'text', c: c, w: size.w, h: size.h, angle: angle, text: text, key: key, name: 'Label' });
    this.rect(c, size.w + (this.st.text.bgOn ? pad * 2 : 0), size.h + (this.st.text.bgOn ? pad * 0.5 : 0), angle);
  },
  pad: function () { return Math.max(2, this.st.text.size * 0.3); },
  // Offset of the label centre from the line, along the text's own "up" direction
  rise: function (size) { return (this.st.line.thickness + size.h) / 2 + this.pad() * 0.4; }
};
function endLength(st) { return st.ends.type === 'arrow' ? st.ends.size : st.ends.type === 'none' ? 0 : st.ends.size / 2; }
function upOf(angle) { var t = angle * Math.PI / 180; return P(Math.sin(t), -Math.cos(t)); }

// Draws one measured span A-B. Returns what could not be placed inside.
function span(cv, A, B, u, text, key, opt) {
  var st = cv.st, L = dot(sub(B, A), u), size = cv.measure(text, st.text), pad = cv.pad(), el = endLength(st), arrow = st.ends.type === 'arrow';
  var centered = st.text.position === 'center', angle = readable(u);
  var endsIn = !arrow || L >= 2 * el + 3, fits;
  if (centered) {
    fits = L >= size.w + 2 * pad + (endsIn ? 2 * el : 0) + 4;
    if (!fits && arrow && L >= size.w + 2 * pad && !opt.chain) { fits = true; endsIn = false; }
    if (!fits && arrow && opt.chain && L >= size.w + 2 * pad) { fits = true; endsIn = false; }
  } else fits = L >= size.w + 4 + (st.ends.type === 'slash' ? st.ends.size * 0.7 : 0);
  var c = G.mid(A, B), drawEnds = !(opt.chain && arrow && !endsIn);
  // the dimension line itself, stopping at the arrow bases
  var trim = arrow && endsIn ? el * 0.9 : 0, a = add(A, u, trim), b = add(B, u, -trim);
  if (centered && fits) {
    cv.line(a, add(c, u, -(size.w / 2 + pad)), 'line', 'Dimension line', true);
    cv.line(add(c, u, size.w / 2 + pad), b, 'line', 'Dimension line', true);
  } else cv.line(a, b, 'line', 'Dimension line', true);
  if (drawEnds && !opt.sharedEnds) {
    cv.end(A, P(-u.x, -u.y), !endsIn, 'Start end'); cv.end(B, u, !endsIn, 'End end');
    if (!endsIn) { cv.line(add(A, u, -el * 0.9), add(A, u, -2 * el), 'line', 'Dimension line', true); cv.line(add(B, u, el * 0.9), add(B, u, 2 * el), 'line', 'Dimension line', true); }
  }
  if (fits) {
    // a label nearly as wide as the span also has to clear the arrows or dots at the ends
    var e = st.ends, tight = L < size.w + 2 * el + 6, tall = !tight ? 0 : e.type === 'arrow' ? e.size * 0.32 : e.type === 'slash' ? e.size * 0.36 : e.type === 'dot' ? e.size / 2 : 0;
    var up = upOf(angle), k = centered ? 0 : (st.text.position === 'above' ? 1 : -1) * (cv.rise(size) + tall);
    cv.label(add(c, up, k), angle, text, size, key);
  } else if (!opt.chain) {
    var d = opt.labelEnd === 'a' ? P(-u.x, -u.y) : u, from = opt.labelEnd === 'a' ? A : B;
    var start = !endsIn ? 2 * el : Math.max(el, st.ticks.on ? 1 : 0), off = Math.max(start, el + 4) + pad;
    cv.line(add(from, d, !endsIn ? 2 * el : (arrow ? 0 : 0)), add(from, d, off - pad * 0.5), 'line', 'Dimension line', true);
    cv.label(add(from, d, off + size.w / 2), angle, text, size, key);
  }
  return { fits: fits, arrows: drawEnds && endsIn, size: size, angle: angle };
}

// Where may an extension line start so it does not run over anything? Returns null if there is no room.
function extStart(p, u, n, from, to, obstacles) {
  var last = -Infinity, x = dot(p, u), W = 0.75;
  obstacles.forEach(function (o) {
    var pad = (o.extPad === undefined ? o.pad : o.extPad) || 0; // guide lines may pass closer to other measurements
    o.polys.forEach(function (g) {
      var m = o.closed ? g.length : g.length - 1;
      for (var i = 0; i < m; i++) {
        var a = g[i], b = g[(i + 1) % g.length], ax = dot(a, u) - x, bx = dot(b, u) - x, t0 = 0, t1 = 1, w = W + pad;
        if (Math.abs(bx - ax) < 1e-9) { if (Math.abs(ax) > w) continue; } else {
          var q = (-w - ax) / (bx - ax), r = (w - ax) / (bx - ax); t0 = Math.max(0, Math.min(q, r)); t1 = Math.min(1, Math.max(q, r)); if (t0 > t1) continue;
        }
        var ys = [t0, t1].map(function (t) { return dot(a, n) + t * dot(sub(b, a), n); });
        if (Math.min(ys[0], ys[1]) - pad > to) continue; // further out than the dimension: not in the way
        ys.forEach(function (y) { y = Math.min(y, to); if (y > from + 0.01) last = Math.max(last, y + pad); });
        if (Math.min(dot(a, n), dot(b, n)) < from && Math.max(dot(a, n), dot(b, n)) > from) last = Math.max(last, from);
      }
    });
  });
  var s = last > -Infinity ? Math.max(from, last + CLEAR) : from;
  return s < to - 0.5 ? s : null;
}
// Draws the guide lines of one measurement. ends: [{p: measured point, at: its place on the line}]
// When something is in the way of one, all of them stop at the same height, so the ends match.
function extensions(cv, ends, u, n, level, obstacles) {
  var e = cv.st.ext, stop = {};
  var list = ends.map(function (d) {
    var pn = dot(d.p, n), sg = level >= pn ? 1 : -1, N = P(n.x * sg, n.y * sg), lv = level * sg, from = pn * sg + e.gap;
    if (lv - pn * sg < 0.5) return null;
    if (e.length > 0) from = Math.max(from, lv - e.length);
    if (from < lv) {
      var s = extStart(d.at, u, N, from, lv, obstacles); if (s === null) s = lv;
      if (s > from + 0.01) stop[sg] = Math.max(stop[sg] === undefined ? -Infinity : stop[sg], s);
    }
    return { base: add(d.at, n, -level), N: N, lv: lv, from: Math.min(from, lv), sg: sg };
  });
  list.forEach(function (g) {
    if (!g) return;
    var s = stop[g.sg] === undefined ? g.from : Math.max(g.from, stop[g.sg]);
    cv.line(add(g.base, g.N, s), add(g.base, g.N, g.lv + e.over), 'ext', 'Extension line', false);
    if (e.over > 0) cv.rect(add(g.base, g.N, g.lv + e.over / 2), e.over, cv.st.line.thickness, deg(n));
  });
}

// spec: {a, b, u, n, base, level, shift, text, noExt, labelEnd}
function linear(spec, st, measure, obstacles) {
  var cv = new Canvas(st, measure), u = spec.u, n = spec.n, sh = spec.shift || 0;
  var a = add(spec.a, u, sh), b = add(spec.b, u, sh);
  var A = add(a, n, spec.level - dot(a, n)), B = add(b, n, spec.level - dot(b, n));
  if (st.ext.on && !spec.noExt) extensions(cv, [{ p: a, at: A }, { p: b, at: B }], u, n, spec.level, obstacles || []);
  if (st.ticks.on) { cv.tick(A, n, st.ticks.length, 'Tick'); cv.tick(B, n, st.ticks.length, 'Tick'); }
  span(cv, A, B, u, spec.text, 'main', { labelEnd: spec.labelEnd });
  return cv;
}

function touches(r, list, pad) {
  var q = G.rectAt(r.c, r.w + 2 * pad, r.h + 2 * pad, r.angle), box = G.bounds(q);
  return list.some(function (o) { var g = G.rectAt(o.c, o.w, o.h, o.angle); return G.hits(q, box, { polys: [g], closed: true, solid: true, box: G.bounds(g) }); });
}

// spec: {stops:[{p}], u, n, level, shift, texts:[], total: text|null}
function chain(spec, st, measure, obstacles) {
  var cv = new Canvas(st, measure), u = spec.u, n = spec.n, lv = spec.level, sh = spec.shift || 0, S = spec.stops;
  var src = S.map(function (s) { return add(s, u, sh); });
  var at = src.map(function (p) { return add(p, n, lv - dot(p, n)); });
  var shared = st.ends.type === 'slash' || st.ends.type === 'dot', res = [], i;
  for (i = 0; i < S.length - 1; i++) res.push(span(cv, at[i], at[i + 1], u, spec.texts[i], 's' + i, { chain: true, sharedEnds: shared }));
  at.forEach(function (p, j) {
    if (shared) cv.end(p, u, false, 'End');
    var bare = st.ends.type === 'arrow' && ((j > 0 && !res[j - 1].arrows) || (j < res.length && !res[j].arrows));
    if (st.ticks.on || bare) cv.tick(p, n, Math.max(st.ticks.on ? st.ticks.length : 0, bare ? st.ends.size : 0), 'Tick');
  });
  if (st.ext.on && !spec.noExt) extensions(cv, at.map(function (p, j) { return { p: src[j], at: p }; }), u, n, lv, obstacles || []);
  // labels that do not fit move outwards (and sideways if needed), with a small leader line
  res.forEach(function (r, j) {
    if (r.fits) return;
    var c = G.mid(at[j], at[j + 1]), w = r.size.w, h = r.size.h, tries = [], done = false;
    var k = Math.max(st.ticks.on || st.ends.type === 'arrow' ? Math.max(st.ticks.on ? st.ticks.length : 0, st.ends.size) / 2 : 0, st.ends.size / 2, st.ext.on ? st.ext.over : 0) + 4;
    var body = cv.hard.filter(function (q) { return Math.abs(dot(q.c, n) - lv) > st.line.thickness + 0.01; });
    for (var g = 0; g < 24; g++) for (var x = -40; x <= 40; x++) tries.push([g * h / 3, x * Math.max(4, w / 6)]);
    tries.sort(function (p, q) { return (p[0] + Math.abs(p[1]) * 0.8) - (q[0] + Math.abs(q[1]) * 0.8); });
    tries.some(function (t) {
      var lc = add(add(c, n, k + t[0] + h / 2), u, t[1]), p0 = add(c, n, st.line.thickness), p1 = add(add(c, n, k + t[0] - 1), u, t[1]);
      if (touches({ c: lc, w: w, h: h, angle: r.angle }, cv.hard, 1.5)) return false;
      if (touches({ c: G.mid(p0, p1), w: G.dist(p0, p1), h: st.line.thickness, angle: deg(sub(p1, p0)) }, body, 0.3)) return false;
      cv.line(p0, p1, 'leader', 'Leader line', true); cv.label(lc, r.angle, spec.texts[j], r.size, 's' + j);
      return (done = true);
    });
    if (!done) { var top = extent(cv.hard, n)[1]; cv.label(add(c, n, top - lv + 2 + h / 2), r.angle, spec.texts[j], r.size, 's' + j); }
  });
  if (spec.total !== null && spec.total !== undefined) {
    var row = cv.hard.slice(), out = extent(row, n), z = S.length - 1;
    var probe = new Canvas(st, measure); drawTotal(probe, 0);
    var inner = -Math.min.apply(null, probe.hard.map(function (h) { return proj(h, n)[0]; }).concat(0));
    var tl = out[1] + Math.max(st.place.spacing, CLEAR) + inner, rects = row.map(asObstacle);
    drawTotal(cv, tl);
    if (st.ext.on && !spec.noExt) [0, z].forEach(function (j) {
      var from = lv + st.ext.over, s = extStart(at[j], u, n, from, tl, rects.filter(function (o) { return G.bounds(o.polys[0].map(function (p) { return P(dot(p, n), 0); })).x1 > from + 0.5; }));
      var base = add(at[j], n, -lv); cv.line(add(base, n, s === null ? tl : s), add(base, n, tl + st.ext.over), 'ext', 'Extension line', false);
      if (st.ext.over) cv.rect(add(base, n, tl + st.ext.over / 2), st.ext.over, st.line.thickness, deg(n));
    });
  }
  function drawTotal(c, level) {
    var A = add(at[0], n, level - lv), B = add(at[S.length - 1], n, level - lv);
    if (level === 0) { A = add(at[0], n, -lv); B = add(at[S.length - 1], n, -lv); }
    if (st.ticks.on) { c.tick(A, n, st.ticks.length, 'Tick'); c.tick(B, n, st.ticks.length, 'Tick'); }
    span(c, A, B, u, spec.total, 'total', {});
  }
  return cv;
}
function proj(h, n) { var v = G.rectAt(h.c, h.w, h.h, h.angle).map(function (p) { return dot(p, n); }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; }
function extent(hard, n) { var a = Infinity, b = -Infinity; hard.forEach(function (h) { var p = proj(h, n); a = Math.min(a, p[0]); b = Math.max(b, p[1]); }); return [a, b]; }
function asObstacle(h) { var g = G.rectAt(h.c, h.w, h.h, h.angle); return { polys: [g], closed: true, solid: true, box: G.bounds(g), pad: 0 }; }

function blocked(hard, shift, obstacles) {
  return obstacles.some(function (o) {
    return hard.some(function (h) {
      var k = CLEAR + (o.pad || 0), q = G.rectAt(add(h.c, shift), h.w + 2 * k, h.h + 2 * k, h.angle);
      return G.hits(q, G.bounds(q), o);
    });
  });
}
function hardBox(hard) { var pts = []; hard.forEach(function (h) { pts = pts.concat(G.rectAt(h.c, h.w, h.h, h.angle)); }); return G.bounds(pts); }

// Move outwards from the wanted distance until nothing is covered.
function findLevel(draw, n, base, distance, obstacles) {
  var level = base + distance, cv = draw(level), low = extent(cv.hard, n)[0];
  if (low < base + CLEAR) level += base + CLEAR - low;
  cv = draw(level);
  var b = hardBox(cv.hard), far = 1e5, sweep = G.bounds(G.boxPoints(b).concat(G.boxPoints(b).map(function (p) { return add(p, n, far); })));
  var near = obstacles.filter(function (o) { return G.boxesTouch(G.grow(sweep, CLEAR + (o.pad || 0)), o.box); });
  var k = 0, limit = 0, own = extent(cv.hard, n);
  near.forEach(function (o) { G.boxPoints(o.box).forEach(function (p) { limit = Math.max(limit, dot(p, n) + (o.pad || 0) + CLEAR * 2 - own[0]); }); });
  for (var i = 0; k < limit; i++) { if (!blocked(cv.hard, P(n.x * k, n.y * k), near)) return level + k; k += i < 400 ? 1 : 5; }
  return level + Math.max(0, limit);
}

/* candidates: [{n, base, draw(level, obstacles)}] in order of preference.
   clip: visible area of the frame, or null. Returns the cheapest free position. */
function place(candidates, distance, obstacles, clip) {
  var best = null;
  candidates.forEach(function (c, i) {
    var level = findLevel(function (l) { return c.draw(l, []); }, c.n, c.base, c.distance === undefined ? distance : c.distance, obstacles);
    var cv = c.draw(level, obstacles), out = clip && !G.boxContains(clip, hardBox(cv.hard), 0.5);
    var cost = (level - c.base) + i * 0.5 + (out ? 1e6 : 0) + (c.penalty || 0);
    if (!best || cost < best.cost - 1e-6) best = { cost: cost, level: level, base: c.base, n: c.n, cv: cv, clipped: !!out, candidate: c };
  });
  return best;
}

// Room label: the free spot nearest the middle, else just outside the shape.
function areaLabel(polys, text, st, measure, obstacles, at) {
  var size = measure(text, st.text), all = [], cv;
  function draw(c) { cv = new Canvas(st, measure); cv.label(c, 0, text, size, 'main'); return cv; }
  if (at) return draw(at);
  polys.forEach(function (g) { all = all.concat(g); });
  var b = G.bounds(all), edge = [{ polys: polys, closed: true, solid: false, box: b, pad: 0 }].concat(obstacles);
  var mid = P((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), N = 40, list = [mid];
  for (var i = 1; i < N; i++) for (var j = 1; j < N; j++) list.push(P(b.x0 + (b.x1 - b.x0) * i / N, b.y0 + (b.y1 - b.y0) * j / N));
  list.sort(function (p, q) { return G.dist(p, mid) - G.dist(q, mid); });
  for (i = 0; i < list.length; i++) if (G.inPolygons(list[i], polys) && !blocked(draw(list[i]).hard, P(0, 0), edge)) return draw(list[i]);
  var best = place([P(0, -1), P(0, 1), P(1, 0), P(-1, 0)].map(function (n) {
    var base = Math.max.apply(null, all.map(function (p) { return dot(p, n); }));
    return { n: n, base: base, draw: function (l) { return draw(add(mid, n, l - dot(mid, n))); } };
  }), CLEAR, obstacles, null);
  return best.cv;
}

module.exports = { linear: linear, chain: chain, place: place, areaLabel: areaLabel, asObstacle: asObstacle, hardBox: hardBox, blocked: blocked, readable: readable, touches: touches, CLEAR: CLEAR };
