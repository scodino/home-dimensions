// Plane geometry. Points are {x, y}, y grows downwards, matrices are [a,b,c,d,e,f].
function P(x, y) { return { x: x, y: y }; }
function add(p, v, k) { k = k === undefined ? 1 : k; return P(p.x + v.x * k, p.y + v.y * k); }
function sub(p, q) { return P(p.x - q.x, p.y - q.y); }
function dot(p, q) { return p.x * q.x + p.y * q.y; }
function len(v) { return Math.sqrt(v.x * v.x + v.y * v.y); }
function dist(p, q) { return len(sub(p, q)); }
function unit(v) { var l = len(v); return l ? P(v.x / l, v.y / l) : P(1, 0); }
function mid(p, q) { return P((p.x + q.x) / 2, (p.y + q.y) / 2); }

function mul(m, n) { // apply n first, then m
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}
function apply(m, p) { return P(m[0] * p.x + m[2] * p.y + m[4], m[1] * p.x + m[3] * p.y + m[5]); }
function invert(m) {
  var d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
}
// Local layer coordinates -> parent. Sketch rotates first and flips afterwards, around the centre.
function layerMatrix(f, rotation, flipH, flipV) {
  var t = (rotation || 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), h = flipH ? -1 : 1, v = flipV ? -1 : 1;
  var m = [h * c, v * s, -h * s, v * c, f.x + f.width / 2, f.y + f.height / 2];
  return mul(m, [1, 0, 0, 1, -f.width / 2, -f.height / 2]);
}

function bounds(pts) {
  var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  pts.forEach(function (p) { b.x0 = Math.min(b.x0, p.x); b.y0 = Math.min(b.y0, p.y); b.x1 = Math.max(b.x1, p.x); b.y1 = Math.max(b.y1, p.y); });
  return b;
}
function grow(b, k) { return { x0: b.x0 - k, y0: b.y0 - k, x1: b.x1 + k, y1: b.y1 + k }; }
function boxesTouch(a, b) { return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1; }
function boxContains(a, b, tol) { tol = tol || 0; return a.x0 <= b.x0 + tol && a.y0 <= b.y0 + tol && a.x1 >= b.x1 - tol && a.y1 >= b.y1 - tol; }
function boxPoints(b) { return [P(b.x0, b.y0), P(b.x1, b.y0), P(b.x1, b.y1), P(b.x0, b.y1)]; }

function rectAt(c, w, h, angle) { // rotated rectangle around its centre
  var t = angle * Math.PI / 180, u = P(Math.cos(t), Math.sin(t)), v = P(-Math.sin(t), Math.cos(t));
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { return add(add(c, u, k[0] * w / 2), v, k[1] * h / 2); });
}
function thick(p, q, w) { // a line as a thin rectangle
  var u = unit(sub(q, p)), l = dist(p, q);
  return rectAt(mid(p, q), l + w, w, Math.atan2(u.y, u.x) * 180 / Math.PI);
}

function inPolygons(p, polys) { // even-odd, so holes work
  var inside = false;
  polys.forEach(function (g) {
    for (var i = 0, j = g.length - 1; i < g.length; j = i++) {
      var a = g[i], b = g[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
  });
  return inside;
}
function segmentHitsConvex(p, q, poly) { // Cyrus-Beck clip
  var area = signedArea(poly), t0 = 0, t1 = 1, d = sub(q, p), s = area >= 0 ? 1 : -1;
  for (var i = 0; i < poly.length; i++) {
    var a = poly[i], b = poly[(i + 1) % poly.length], n = P((b.y - a.y) * s, -(b.x - a.x) * s); // outward
    var den = dot(n, d), num = dot(n, sub(a, p));
    if (Math.abs(den) < 1e-12) { if (num < 0) return false; } else if (den > 0) t1 = Math.min(t1, num / den); else t0 = Math.max(t0, num / den);
    if (t0 > t1) return false;
  }
  return true;
}
function signedArea(g) { var s = 0; for (var i = 0, j = g.length - 1; i < g.length; j = i++) s += g[j].x * g[i].y - g[i].x * g[j].y; return s / 2; }

// obstacle: {polys, solid, closed, box, pad}
function hits(convex, box, o) {
  if (!boxesTouch(box, o.box)) return false;
  for (var k = 0; k < o.polys.length; k++) {
    var g = o.polys[k], n = o.closed ? g.length : g.length - 1;
    for (var i = 0; i < n; i++) if (segmentHitsConvex(g[i], g[(i + 1) % g.length], convex)) return true;
    if (g.length === 1 && segmentHitsConvex(g[0], g[0], convex)) return true;
  }
  return !!o.solid && inPolygons(convex[0], o.polys);
}

// ---- SVG paths ----
function parsePath(d) {
  var tk = String(d).match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [], i = 0, c = '', cur = P(0, 0), start = P(0, 0), last = null, out = [], sp = null;
  function n() { return Number(tk[i++]); }
  function pt(rel) { var x = n(), y = n(); return rel ? P(cur.x + x, cur.y + y) : P(x, y); }
  function ensure() { if (!sp) { sp = { start: cur, segs: [], closed: false }; out.push(sp); start = cur; } }
  function line(q) { ensure(); sp.segs.push([cur, q]); cur = q; last = null; }
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) c = tk[i++];
    var r = c === c.toLowerCase(), C = c.toUpperCase(), a, b, e;
    if (C === 'Z') { if (sp) { sp.closed = true; cur = start; } sp = null; continue; }
    if (i >= tk.length) break;
    if (C === 'M') { cur = pt(r); start = cur; sp = { start: cur, segs: [], closed: false }; out.push(sp); c = r ? 'l' : 'L'; last = null; }
    else if (C === 'L') line(pt(r));
    else if (C === 'H') { a = n(); line(P(r ? cur.x + a : a, cur.y)); }
    else if (C === 'V') { a = n(); line(P(cur.x, r ? cur.y + a : a)); }
    else if (C === 'C' || C === 'S') { ensure(); a = C === 'C' ? pt(r) : (last ? P(2 * cur.x - last.x, 2 * cur.y - last.y) : cur); b = pt(r); e = pt(r); sp.segs.push([cur, a, b, e]); cur = e; last = b; }
    else if (C === 'Q') { ensure(); a = pt(r); e = pt(r); sp.segs.push([cur, add(cur, sub(a, cur), 2 / 3), add(e, sub(a, e), 2 / 3), e]); cur = e; last = null; }
    else if (C === 'A') { i += 5; line(pt(r)); }
    else throw new Error('Unknown path command ' + c);
  }
  return out.filter(function (s) { return s.segs.length; });
}
function mapPath(subs, m) {
  return subs.map(function (s) { return { start: apply(m, s.start), closed: s.closed, segs: s.segs.map(function (g) { return g.map(function (p) { return apply(m, p); }); }) }; });
}
function flatten(subs, steps) {
  steps = steps || 16;
  return subs.map(function (s) {
    var pts = [s.segs[0][0]];
    s.segs.forEach(function (g) {
      if (g.length === 2) { if (dist(g[1], pts[pts.length - 1]) > 1e-9) pts.push(g[1]); return; }
      for (var k = 1; k <= steps; k++) {
        var t = k / steps, v = 1 - t, a = v * v * v, b = 3 * v * v * t, c = 3 * v * t * t, d = t * t * t;
        pts.push(P(a * g[0].x + b * g[1].x + c * g[2].x + d * g[3].x, a * g[0].y + b * g[1].y + c * g[2].y + d * g[3].y));
      }
    });
    if (pts.length > 2 && dist(pts[0], pts[pts.length - 1]) < 1e-6) pts.pop();
    return pts;
  });
}
// Exact area, curves included. Sub-paths inside others count as holes.
function pathArea(subs) {
  function cross(p, q) { return p.x * q.y - q.x * p.y; }
  var flat = flatten(subs, 24);
  return Math.abs(subs.reduce(function (sum, s, i) {
    var a = 0, end = s.start;
    s.segs.forEach(function (g) {
      if (g.length === 2) a += cross(g[0], g[1]) / 2;
      else a += (6 * cross(g[0], g[1]) + 3 * cross(g[0], g[2]) + cross(g[0], g[3]) + 3 * cross(g[1], g[2]) + 3 * cross(g[1], g[3]) + 6 * cross(g[2], g[3])) / 20;
      end = g[g.length - 1];
    });
    a += cross(end, s.start) / 2;
    var probe = innerPoint(flat[i]), depth = 0;
    flat.forEach(function (o, j) { if (j !== i && Math.abs(signedArea(o)) > Math.abs(signedArea(flat[i])) && inPolygons(probe, [o])) depth++; });
    return sum + (depth % 2 ? -1 : 1) * Math.abs(a);
  }, 0));
}
function innerPoint(g) { // a point just inside the outline
  for (var i = 0; i < g.length; i++) {
    var a = g[i], b = g[(i + 1) % g.length], u = unit(sub(b, a)), m = mid(a, b), e = Math.min(0.01, dist(a, b) / 10);
    if (e > 0) { var p = P(m.x - u.y * e, m.y + u.x * e), q = P(m.x + u.y * e, m.y - u.x * e); if (inPolygons(p, [g])) return p; if (inPolygons(q, [g])) return q; }
  }
  return g[0];
}

module.exports = { P: P, add: add, sub: sub, dot: dot, len: len, dist: dist, unit: unit, mid: mid, mul: mul, apply: apply, invert: invert, layerMatrix: layerMatrix,
  bounds: bounds, grow: grow, boxesTouch: boxesTouch, boxContains: boxContains, boxPoints: boxPoints, rectAt: rectAt, thick: thick, inPolygons: inPolygons,
  segmentHitsConvex: segmentHitsConvex, signedArea: signedArea, hits: hits, parsePath: parsePath, mapPath: mapPath, flatten: flatten, pathArea: pathArea };
