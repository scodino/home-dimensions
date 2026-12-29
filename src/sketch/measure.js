// Works out what to measure. Returns candidates: possible places for the dimension, best first.
var G = require('../core/geometry'), L = require('../core/layout');
var P = G.P, dot = G.dot;
var SIDES = { top: P(0, -1), bottom: P(0, 1), left: P(-1, 0), right: P(1, 0) };
var MIN = 0.01;

function perps(u) { // the upper (or left) side first
  var n = P(-u.y, u.x);
  if (n.y > 1e-6 || (Math.abs(n.y) <= 1e-6 && n.x > 0)) n = P(-n.x, -n.y);
  return [n, P(-n.x, -n.y)];
}
function forward(u) { return u.x < -1e-6 || (Math.abs(u.x) <= 1e-6 && u.y < 0) ? P(-u.x, -u.y) : u; }
function wanted(n, side) { return side === 'auto' || !SIDES[side] ? true : dot(n, SIDES[side]) > 0.5; }
// does the chosen side make sense for this direction at all?
function pick(cands, side) { var some = cands.some(function (c) { return wanted(c.n, side); }); return cands.map(function (c) { return Object.assign(c, { ok: !some || wanted(c.n, side) }); }); }

function extremes(pts, u, n) {
  var lo = Infinity, hi = -Infinity, a, b;
  pts.forEach(function (p) { var v = dot(p, u); lo = Math.min(lo, v); hi = Math.max(hi, v); });
  pts.forEach(function (p) {
    if (dot(p, u) < lo + MIN && (!a || dot(p, n) > dot(a, n))) a = p;
    if (dot(p, u) > hi - MIN && (!b || dot(p, n) > dot(b, n))) b = p;
  });
  return { a: a, b: b, base: Math.max.apply(null, pts.map(function (p) { return dot(p, n); })) };
}
function linearSides(pts, u, side) {
  u = forward(u); var list = [];
  perps(u).forEach(function (n) { var e = extremes(pts, u, n); ['b', 'a'].forEach(function (end) { list.push({ kind: 'linear', a: e.a, b: e.b, u: u, n: n, base: e.base, labelEnd: end, penalty: end === 'a' ? 1 : 0 }); }); });
  return pick(list, side);
}
function boxAxis(axis) { return axis === 'v' ? P(0, 1) : P(1, 0); }

// Walls around a box that sits inside a shape. Follows the outline, so an L-shaped room gives its nearest wall.
function wallsAround(o, i) {
  var r = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
  (o.polys || [G.boxPoints(o.box)]).forEach(function (g) {
    var open = o.closed === false;
    g.forEach(function (p, k) {
      if (open && k === g.length - 1) return;
      var q = g[(k + 1) % g.length];
      [['x', 'y', 'x0', 'x1', i.y0, i.y1], ['y', 'x', 'y0', 'y1', i.x0, i.x1]].forEach(function (a) {
        var lo = Math.max(Math.min(p[a[1]], q[a[1]]), a[4]), hi = Math.min(Math.max(p[a[1]], q[a[1]]), a[5]); if (hi - lo <= MIN) return; // not beside the box
        [lo, hi].forEach(function (t) {
          var v = p[a[0]] + (q[a[0]] - p[a[0]]) * (t - p[a[1]]) / (q[a[1]] - p[a[1]]);
          if (v <= i[a[2]] + MIN) r[a[2]] = Math.max(r[a[2]], v); else if (v >= i[a[3]] - MIN) r[a[3]] = Math.min(r[a[3]], v);
        });
      });
    });
  });
  Object.keys(r).forEach(function (k) { if (!isFinite(r[k])) r[k] = o.box[k]; });
  return r;
}
// One entry per real gap between two boxes. inner = one layer sits inside the other.
function gaps(A, B) {
  var r = [], a = A.box, b = B.box;
  function ax(lo0, hi0, lo1, hi1, c0, c1, d0, d1, axis) {
    var x = null;
    if (hi0 <= lo1 + MIN) x = [hi0, lo1]; else if (hi1 <= lo0 + MIN) x = [hi1, lo0];
    return x && x[1] - x[0] > MIN ? { axis: axis, from: x[0], to: x[1], band: [Math.max(c0, d0), Math.min(c1, d1)] } : null;
  }
  var h = ax(a.x0, a.x1, b.x0, b.x1, a.y0, a.y1, b.y0, b.y1, 'h'), v = ax(a.y0, a.y1, b.y0, b.y1, a.x0, a.x1, b.x0, b.x1, 'v');
  if (h) r.push(h); if (v) r.push(v);
  if (r.length) return r;
  var out = G.boxContains(a, b, MIN) ? [wallsAround(A, b), b] : G.boxContains(b, a, MIN) ? [wallsAround(B, a), a] : null;
  if (!out) return r;
  var o = out[0], i = out[1], l = i.x0 - o.x0, q = o.x1 - i.x1, t = i.y0 - o.y0, w = o.y1 - i.y1;
  if (Math.max(l, q) > MIN) r.push((l > MIN && (l <= q || q <= MIN)) ? { axis: 'h', from: o.x0, to: i.x0, band: [i.y0, i.y1], inner: true } : { axis: 'h', from: i.x1, to: o.x1, band: [i.y0, i.y1], inner: true });
  if (Math.max(t, w) > MIN) r.push((t > MIN && (t <= w || w <= MIN)) ? { axis: 'v', from: o.y0, to: i.y0, band: [i.x0, i.x1], inner: true } : { axis: 'v', from: i.y1, to: o.y1, band: [i.x0, i.x1], inner: true });
  return r;
}

function onAxis(axis, along, across) { return axis === 'v' ? P(across, along) : P(along, across); }

function gapCandidates(g, infos, side) {
  var u = boxAxis(g.axis), list = [], ns = perps(u), m = (g.band[0] + g.band[1]) / 2;
  if (g.band[1] - g.band[0] > MIN) list.push({ kind: 'linear', between: true, noExt: true, a: onAxis(g.axis, g.from, m), b: onAxis(g.axis, g.to, m), u: u, n: ns[1], base: dot(onAxis(g.axis, g.from, m), ns[1]), half: (g.band[1] - g.band[0]) / 2, labelEnd: 'b', ok: side === 'auto' });
  var smaller = infos[0].box, sizes = infos.map(function (i) { return (i.box.x1 - i.box.x0) * (i.box.y1 - i.box.y0); });
  if (sizes[1] < sizes[0]) smaller = infos[1].box;
  var boxes = g.inner ? [smaller] : infos.map(function (i) { return i.box; }), pts = [].concat.apply([], boxes.map(G.boxPoints));
  var outs = [];
  ns.forEach(function (n) {
    var base = Math.max.apply(null, pts.map(function (p) { return dot(p, n); }));
    function anchor(v) { // the outermost corner lying on that edge
      var best = null; pts.forEach(function (p) { if (Math.abs(dot(p, u) - v) < MIN * 2 && (best === null || dot(p, n) > best)) best = dot(p, n); });
      return G.add(P(u.x * v, u.y * v), n, best === null ? base : best);
    }
    ['b', 'a'].forEach(function (end) { outs.push({ kind: 'linear', a: anchor(g.from), b: anchor(g.to), u: u, n: n, base: base, labelEnd: end, penalty: 2 + (end === 'a' ? 1 : 0) }); });
  });
  return list.concat(pick(outs, side));
}

function chainCandidates(infos, axis, side) {
  var u = boxAxis(axis);
  return pick(perps(u).map(function (n) {
    var stops = [], base = -Infinity;
    function put(p) {
      var v = dot(p, u), k = dot(p, n); base = Math.max(base, k);
      var s = stops.filter(function (q) { return Math.abs(dot(q, u) - v) < 0.05; })[0];
      if (!s) stops.push(p); else if (k > dot(s, n)) stops[stops.indexOf(s)] = P(s.x + n.x * (k - dot(s, n)), s.y + n.y * (k - dot(s, n)));
    }
    infos.forEach(function (i) {
      if (infos.length === 1 && i.verts && i.verts.length > 2) i.verts.forEach(put);
      else { var e = extremes(i.pts, u, n); put(e.a); put(e.b); base = Math.max(base, e.base); }
    });
    // extension lines start where they leave the measured shapes, so they never run through them
    stops = stops.map(function (s) {
      var v = dot(s, u), top = dot(s, n);
      infos.forEach(function (i) {
        (i.polys && i.polys.length ? i.polys : [i.pts]).forEach(function (g) {
          g.forEach(function (a, j) {
            var b = g[(j + 1) % g.length], x = dot(a, u) - v, y = dot(b, u) - v;
            if (x * y < 0) top = Math.max(top, dot(a, n) + (dot(b, n) - dot(a, n)) * x / (x - y));
            else if (Math.abs(x) < 0.05) top = Math.max(top, dot(a, n));
          });
        });
      });
      return G.add(s, n, top - dot(s, n));
    });
    stops.sort(function (p, q) { return dot(p, u) - dot(q, u); });
    return { kind: 'chain', stops: stops, u: u, n: n, base: base };
  }), side);
}
function chainAxis(infos) {
  var b = G.bounds([].concat.apply([], infos.map(function (i) { return i.pts; })));
  return b.y1 - b.y0 > b.x1 - b.x0 ? 'v' : 'h';
}

// d: stored dimension data, infos: its source layers
function candidates(d, infos, side) {
  var i = infos[0], K = d.kind;
  if (K === 'width' || K === 'height') {
    var w = K === 'width', flat = d.style.place.rotated === 'box' || i.line;
    return linearSides(i.pts, flat ? (w ? P(1, 0) : P(0, 1)) : (w ? i.ax : i.ay), side);
  }
  if (K === 'length') return linearSides(i.line, G.unit(G.sub(i.line[1], i.line[0])), side);
  if (K === 'free') {
    var u = forward(G.unit(G.sub(d.pts[1], d.pts[0]))), beside = d.beside;
    if (beside) return linearSides(d.pts, u, side);
    var pts = dot(d.pts[0], u) <= dot(d.pts[1], u) ? d.pts : [d.pts[1], d.pts[0]], n = perps(u)[1];
    return ['b', 'a'].map(function (e) { return { kind: 'linear', fixed: true, noExt: true, a: pts[0], b: pts[1], u: u, n: n, base: dot(pts[0], n), labelEnd: e, ok: true }; });
  }
  if (K === 'gap') { var g = gaps(infos[0], infos[1]).filter(function (x) { return x.axis === d.axis; })[0]; return g ? gapCandidates(g, infos, side) : null; }
  if (K === 'chain') return chainCandidates(infos, d.axis, side);
  return null;
}
function spanOf(c) { return dot(G.sub(c.b, c.a), c.u); }

module.exports = { candidates: candidates, gaps: gaps, chainAxis: chainAxis, chainCandidates: chainCandidates, spanOf: spanOf, MIN: MIN };
