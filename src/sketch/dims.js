// Creates and maintains dimensions. A dimension is a plain Sketch group whose data sits in a layer setting.
var G = require('../core/geometry'), L = require('../core/layout'), U = require('../core/units'), Y = require('../core/style');
var R = require('./read'), M = require('./measure'), makeDraw = require('./draw');
var P = G.P, add = G.add, sub = G.sub, dot = G.dot, KEY = 'dimension';

function UserError(m) { this.message = m; this.user = true; }
UserError.prototype = Object.create(Error.prototype);
function fail(m) { throw new UserError(m); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
// One "," or "." before three digits, where the other sign is the decimal one: 1,250 could be 1250 or 1.25
function unclear(text, separator) {
  var m = /^\D*?([1-9]\d{0,2})([.,])(\d{3})(?![\d.,])/.exec(String(text || '')); if (!m || m[2] === separator || String(text).indexOf(separator) >= 0) return null;
  return 'It is not clear if “' + m[0].trim() + '” means ' + m[1] + m[3] + ' or ' + m[1] + separator + m[3] + '. Type it that way.';
}
var PARTS = /^(Dimension line|Extension line|Tick|Label|Label background)$/; // names used before parts were marked
var SIDES = { top: P(0, -1), bottom: P(0, 1), left: P(-1, 0), right: P(1, 0) };
function short(s) { s = String(s); return s.length > 32 ? s.slice(0, 30) + '…' : s; }

module.exports = function (env) {
  var sketch = env.sketch, S = env.Settings, D = makeDraw(sketch, S);

  // ---- saved settings ----
  function global() { return S.settingForKey('defaults') || {}; }
  function setGlobal(o) { S.setSettingForKey('defaults', Object.assign(global(), o)); }
  function currentStyle() { try { return Y.check(global().style); } catch (e) { return Y.make(); } }
  function docSettings(doc) {
    var d = S.documentSettingForKey(doc, 'settings') || {}, g = global(), r = {};
    try { r.scale = U.checkScale(d.scale || g.scale || U.DEFAULT_SCALE); } catch (e) { r.scale = clone(U.DEFAULT_SCALE); }
    try { r.units = U.checkUnits(d.units || g.units || {}); } catch (e) { r.units = clone(U.DEFAULT_UNITS); }
    return r;
  }
  // The first measurement fixes the real size and units in the document, so later defaults or another Mac can't change it
  function pin(doc, set) { var d = S.documentSettingForKey(doc, 'settings') || {}; if (!d.scale || !d.units) S.setDocumentSettingForKey(doc, 'settings', { scale: set.scale, units: set.units }); }

  // ---- finding things ----
  function data(layer) {
    if (!layer || layer.type !== 'Group') return null;
    var d = S.layerSettingForKey(layer, KEY); if (!d || !d.v || !d.kind || !d.style || !d.geo) return null;
    // damaged details are dropped, so one bad measurement can't stop the others
    if (d.last && !(d.last.anchor && isFinite(d.last.anchor.x) && isFinite(d.last.anchor.y))) d.last = null;
    if (!Array.isArray(d.hard) || !d.hard.every(function (h) { return Array.isArray(h) && h.length === 5; })) d.hard = null;
    if (!d.texts || typeof d.texts !== 'object') d.texts = {};
    return d;
  }
  function dimOf(layer) { for (var l = layer; l && l.type !== 'Page' && l.type !== 'Document'; l = l.parent) if (data(l)) return l; return null; }
  function dimsOn(page) {
    var out = [];
    (function walk(l) { (l.layers || []).forEach(function (c) { if (c.type === 'Shape' || c.type === 'SymbolInstance') return; if (data(c)) out.push(c); else if (c.layers) walk(c); }); })(page);
    return out;
  }
  function allDims(doc) { return [].concat.apply([], doc.pages.map(dimsOn)); }
  function isPartOfDim(layer) { return !!data(layer); }

  function sources() {
    var sel = env.selection(), r = sel.filter(function (l) { return !dimOf(l); });
    if (!sel.length) fail('Nothing is selected. Click something in your drawing first.');
    if (!r.length) fail('You selected a measurement. Select something in your drawing instead.');
    if (r.some(function (l) { return l.type === 'Page' || l.type === 'Slice' || l.type === 'HotSpot'; })) fail('Slices and hotspots can’t be measured.');
    return r;
  }
  function selectedDims() {
    var seen = {}, r = [];
    env.selection().forEach(function (l) { var d = dimOf(l); if (d && !seen[d.id]) { seen[d.id] = 1; r.push(d); } });
    return r;
  }

  // ---- text ----
  function decorate(t, st) { return st.text.prefix + t + st.text.suffix; }
  function labelText(d, key, points, set) {
    if (d.over && d.over[key] !== undefined) return d.over[key];
    return decorate(d.kind === 'area' ? U.formatArea(points, set.scale, set.units) : U.formatLength(points, set.scale, set.units), d.style);
  }

  // Makes one candidate drawable at any level
  function drawable(c, d, set) {
    var st = d.style;
    return Object.assign({}, c, {
      draw: function (level, obs, shift) {
        var s = { u: c.u, n: c.n, level: level, shift: shift || 0, noExt: c.noExt };
        if (c.kind === 'linear') return L.linear(Object.assign(s, { a: c.a, b: c.b, labelEnd: c.labelEnd, text: labelText(d, 'main', M.spanOf(c), set) }), st, D.measure, obs);
        s.stops = c.stops;
        s.texts = c.stops.slice(1).map(function (p, i) { return labelText(d, 's' + i, dot(sub(p, c.stops[i]), c.u), set); });
        s.total = c.stops.length > 2 ? labelText(d, 'total', dot(sub(c.stops[c.stops.length - 1], c.stops[0]), c.u), set) : null;
        return L.chain(s, st, D.measure, obs);
      }
    });
  }

  // Inside a gap: keep to the free strip between the two layers, if everything fits.
  function placeBetween(c, obs) {
    var n = c.n, step = Math.max(2, c.half / 12);
    for (var k = 0; k <= c.half; k += step) for (var s = 1; s >= -1; s -= 2) {
      var level = c.base + s * k, cv = c.draw(level, []), lo = dot(c.a, c.u), hi = dot(c.b, c.u);
      var fits = cv.hard.every(function (h) { return G.rectAt(h.c, h.w, h.h, h.angle).every(function (p) { var v = dot(p, c.u); return v > lo - 1.5 && v < hi + 1.5; }); });
      if (!fits) return null;
      if (!L.blocked(cv.hard, P(0, 0), obs)) return { level: level, base: c.base, cv: cv, candidate: c };
      if (!k) break;
    }
    return null;
  }

  // ---- context for one run: obstacles are read once per container ----
  function Run(doc) {
    this.doc = doc; this.set = docSettings(doc); this.cache = {}; this.taken = {}; this.clipped = 0; this.problems = 0; this.dropped = 0;
  }
  Run.prototype.drawing = function (container) {
    if (!this.cache[container.id]) this.cache[container.id] = R.obstacles(container, isPartOfDim);
    return this.cache[container.id];
  };
  Run.prototype.dims = function (page) { // what other dimensions occupy
    var self = this;
    if (!this.taken[page.id]) {
      this.taken[page.id] = {};
      dimsOn(page).forEach(function (g) { var d = data(g); if (d.hard) self.taken[page.id][g.id] = shifted(d.hard, moved(g, d)); });
    }
    return this.taken[page.id];
  };
  function shifted(hard, v) { return hard.map(function (h) { return { c: P(h[0] + v.x, h[1] + v.y), w: h[2], h: h[3], angle: h[4] }; }); }
  function moved(g, d) { // how far the user moved the group since it was drawn
    var a = d.last && g.layers.filter(function (l) { return l.id === d.last.anchorId; })[0];
    if (!a && d.last && d.gid !== g.id) a = g.layers[d.last.anchorIndex]; // a pasted copy has new ids
    if (!a) return P(0, 0);
    var v = sub(R.center(a), d.last.anchor);
    return G.len(v) < 0.05 ? P(0, 0) : v;
  }
  // Obstacles for one dimension: the drawing without its own source, plus other dimensions
  Run.prototype.obstacles = function (container, page, infos, selfId) {
    var ids = {}, box = infos.length ? G.bounds([].concat.apply([], infos.map(function (i) { return i.pts; }))) : null, above = {}, self = this;
    infos.forEach(function (i) { ids[i.id] = 1; R.parents(i.layer).forEach(function (p) { above[p.id] = 1; }); });
    var out = this.drawing(container).filter(function (o) { return !ids[o.id] && !o.up.some(function (u) { return ids[u]; }); }).map(function (o) {
      // a floor or frame that holds the source is a background: only its outline counts
      return o.solid && (above[o.id] || (box && G.boxContains(o.box, box, 0.5))) ? Object.assign({}, o, { solid: false }) : o;
    });
    var dims = this.dims(page);
    Object.keys(dims).forEach(function (id) { if (id !== selfId) dims[id].forEach(function (h) { var o = L.asObstacle(h); o.pad = Math.max(0, self.spacing - L.CLEAR); o.extPad = 0; out.push(o); }); });
    return out;
  };

  function containerFor(layers) { // nearest frame, component or page that holds every source
    var lists = layers.map(function (l) { return R.parents(l).filter(R.isContainer).map(function (p) { return p.id; }); });
    var c = R.parents(layers[0]).filter(R.isContainer).filter(function (p) { return lists.every(function (x) { return x.indexOf(p.id) >= 0; }); })[0];
    return c || R.pageOf(layers[0]);
  }
  function clipOf(container) { return container.type !== 'Page' && container.clipsContents ? G.bounds(R.corners(container, R.parentMatrix(container))) : null; }
  function home(g) { var c = R.parents(g).filter(R.isContainer)[0]; return c || R.pageOf(g); }

  // Finds a place. Returns {cv, geo, ...}
  function solve(run, d, infos, container, page, selfId) {
    var st = d.style, set = run.set; run.spacing = st.place.spacing;
    if (d.kind === 'area') {
      var i = infos[0], value = i.subs ? G.pathArea(i.subs) : Math.abs(G.signedArea(i.polys[0]));
      var text = labelText(d, 'main', value, set), obs = d.manual ? [] : run.obstacles(container, page, infos, selfId);
      var mid = P((i.box.x0 + i.box.x1) / 2, (i.box.y0 + i.box.y1) / 2);
      var cv = L.areaLabel(i.polys, text, st, D.measure, obs, d.manual ? add(mid, d.manual) : null);
      var at = cv.prims[cv.prims.length - 1].c;
      return { cv: cv, geo: { kind: 'area', at: at, value: value }, clipped: isClipped(cv, container) };
    }
    var cands = M.candidates(d, infos, d.side || st.place.side);
    if (!cands) return { problem: 'overlap' };
    cands.forEach(function (c, k) { c.index = k; });
    if (d.kind === 'chain' ? cands[0].stops.length < 2 : M.spanOf(cands[0]) < M.MIN) return { problem: 'zero' };
    var best = null;
    if (d.manual && cands[d.manual.index]) {
      var c = drawable(cands[d.manual.index], d, set), lv = c.base + d.manual.d;
      best = { level: lv, base: c.base, candidate: c, cv: c.draw(lv, run.obstacles(container, page, infos, selfId), d.manual.t), shift: d.manual.t };
    } else {
      var obstacles = run.obstacles(container, page, infos, selfId), ready = cands.filter(function (c) { return c.ok; }).map(function (c) { return drawable(c, d, set); });
      var between = ready.filter(function (c) { return c.between; })[0], fixed = ready.filter(function (c) { return c.fixed; });
      if (between) best = placeBetween(between, obstacles);
      if (!best && fixed.length) { // the user drew this line here, so it stays here; only the label may switch ends
        var draws = fixed.map(function (c) { return { level: c.base, base: c.base, candidate: c, cv: c.draw(c.base, obstacles) }; });
        best = draws.filter(function (x) { return !L.blocked(x.cv.hard, P(0, 0), obstacles); })[0] || draws[0];
      }
      if (!best) best = L.place(ready.filter(function (c) { return !c.between; }), st.place.distance, obstacles, clipOf(container));
    }
    var k = best.candidate, geo = { kind: k.kind, u: k.u, n: k.n, base: best.base, level: best.level, shift: best.shift || 0, noExt: !!k.noExt, index: k.index, labelEnd: k.labelEnd };
    if (k.kind === 'chain') geo.stops = k.stops; else { geo.a = k.a; geo.b = k.b; }
    return { cv: best.cv, geo: geo, clipped: isClipped(best.cv, container) };
  }
  function isClipped(cv, container) { var c = clipOf(container); return !!c && !G.boxContains(c, L.hardBox(cv.hard), 0.5); }

  // Source gone (or a pasted copy): keep the last geometry, moved along with the group
  function redrawOld(run, d, v, container, page, selfId) {
    var g = clone(d.geo), dn, st = d.style;
    if (g.kind === 'area') { g.at = add(g.at, v); var cv = L.areaLabel([], labelText(d, 'main', g.value, run.set), st, D.measure, [], g.at); return { cv: cv, geo: g }; }
    if (g.stops) g.stops = g.stops.map(function (p) { return add(p, v); }); else { g.a = add(g.a, v); g.b = add(g.b, v); }
    dn = dot(v, g.n); g.base += dn; g.level += dn;
    var c = drawable(g, d, run.set);
    return { cv: c.draw(g.level, [], g.shift), geo: g };
  }

  // Which object each piece of a wall belongs to. -1: a space between objects, or a side of one shape
  function piecesOf(d, infos) {
    var c = M.chainCandidates(infos, d.axis, 'auto')[0], u = c.u;
    return c.stops.slice(1).map(function (p, i) {
      var m = (dot(p, u) + dot(c.stops[i], u)) / 2, hit = -1;
      if (infos.length > 1) infos.forEach(function (x, k) { var v = x.pts.map(function (q) { return dot(q, u); }); if (hit < 0 && Math.min.apply(null, v) < m && Math.max.apply(null, v) > m) hit = k; });
      return hit;
    });
  }
  // Your own text on a piece follows its object when the pieces change places
  function followPieces(run, d, infos) {
    var now = piecesOf(d, infos), was = d.pieces, over = {};
    if (was && d.over) {
      Object.keys(d.over).forEach(function (k) {
        if (k === 'total') { over[k] = d.over[k]; return; }
        var i = Number(k.slice(1)), at = was[i] >= 0 ? now.indexOf(was[i]) : now.length === was.length && now[i] === was[i] ? i : -1;
        if (at >= 0) over['s' + at] = d.over[k]; else run.dropped++;
      });
      d.over = over;
    }
    d.pieces = now;
  }

  // ---- writing layers ----
  function render(run, group, d, res, container) {
    var st = d.style, sm = R.spaceMatrix(group ? group.parent : container), inv = G.invert(sm), turn = Math.atan2(sm[1], sm[0]) * 180 / Math.PI, old = [], ox = 0, oy = 0;
    if (group) { if (group.transform.rotation) group.transform.rotation = 0; ox = group.frame.x; oy = group.frame.y; old = group.layers.filter(function (l) { return S.layerSettingForKey(l, 'part') || S.layerSettingForKey(l, 'label') || (!d.marked && PARTS.test(l.name)); }); } // anything you added yourself stays
    var made = D.build(res.cv.prims, st, function (p) { var q = G.apply(inv, p); return P(q.x - ox, q.y - oy); }, turn);
    var layers = made.map(function (m) { return m.layer; }), name;
    var texts = {}, parts = made.filter(function (m) { return m.prim.t === 'text'; });
    parts.forEach(function (m) { texts[m.prim.key] = m.prim.text; });
    var flag = d.over && Object.keys(d.over).length ? ' (manual label)' : '';
    name = (d.kind === 'area' ? 'Area ' : 'Dimension ') + (texts.total || texts.main || parts.map(function (m) { return m.prim.text; }).join(' + ')) + flag;
    pin(run.doc, run.set);
    if (!group) {
      group = new sketch.Group({ name: name, parent: container, layers: layers });
      if (container.stackLayout) group.ignoresStackLayout = true;
    } else {
      layers.forEach(function (l) { l.parent = group; });
      old.forEach(function (l) { l.remove(); });
      if (group.name === d.name) group.name = name;
    }
    group.adjustToFit();
    made.forEach(function (m) { S.setLayerSettingForKey(m.layer, 'part', 1); });
    parts.forEach(function (m) { S.setLayerSettingForKey(m.layer, 'label', m.prim.key); });
    var pick = made.filter(function (m) { return m.prim.role === 'line'; })[0] || parts[0] || made[0];
    d.v = 1; d.marked = 1; d.gid = group.id; d.texts = texts; d.geo = res.geo;
    d.name = group.name === name ? name : d.name;
    d.hard = res.cv.hard.map(function (h) { return [h.c.x, h.c.y, h.w, h.h, h.angle].map(function (x) { return Math.round(x * 1e3) / 1e3; }); });
    d.last = { anchorId: pick.layer.id, anchorIndex: group.layers.map(function (l) { return l.id; }).indexOf(pick.layer.id), anchor: R.center(pick.layer), ref: res.ref || null, home: homeOf(container) };
    S.setLayerSettingForKey(group, KEY, d);
    run.dims(R.pageOf(group))[group.id] = res.cv.hard;
    if (res.clipped) run.clipped++;
    return group;
  }
  function homeOf(container) { return { id: container.id, at: G.apply(R.spaceMatrix(container), P(0, 0)) }; }
  function refPoint(infos) { var b = G.bounds([].concat.apply([], infos.map(function (i) { return i.pts; }))); return P((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); }

  var WHY = { overlap: 'These two objects overlap or touch, so there is no space between them.', zero: 'That object has no size in this direction, so there is nothing to measure.' };
  function create(run, d, layers, container) {
    var infos = layers.map(R.info), page = R.pageOf(layers[0]);
    container = container || containerFor(layers);
    d.src = layers.map(function (l) { return l.id; });
    if (d.kind === 'chain') d.pieces = piecesOf(d, infos);
    var res = solve(run, d, infos, container, page, null);
    if (res.problem) fail(WHY[res.problem]);
    res.ref = refPoint(infos);
    d.seq = 1 + dimsOn(page).reduce(function (m, g) { return Math.max(m, data(g).seq || 0); }, 0);
    return render(run, null, d, res, container);
  }

  // Text typed straight onto the canvas becomes a manual label
  function adoptEdits(g, d) {
    g.layers.forEach(function (l) {
      if (l.type !== 'Text') return;
      var k = S.layerSettingForKey(l, 'label');
      if (k && d.texts && d.texts[k] !== undefined && l.text !== d.texts[k]) { d.over = d.over || {}; d.over[k] = l.text; }
    });
  }
  function lookup(doc, d, page) {
    var r = (d.src || []).map(function (id) { return doc.getLayerWithID(id); });
    return r.every(function (l) { return l && l.type !== 'Page' && R.pageOf(l) && R.pageOf(l).id === page.id; }) ? r : null;
  }
  function status(doc, g, d) {
    var s = [];
    if (d.kind !== 'free' && (d.copy || d.gid !== g.id)) s.push('copy');
    else if (d.kind !== 'free' && !lookup(doc, d, R.pageOf(g))) s.push('missing');
    if (d.over && Object.keys(d.over).length) s.push('manual');
    if (d.manual) s.push('moved');
    if (d.problem) s.push('stale');
    if (g.hidden) s.push('hidden'); if (g.locked) s.push('locked');
    return s;
  }

  function updateOne(run, g, d) {
    var page = R.pageOf(g), container = home(g), v = moved(g, d), res, copy = d.copy || d.gid !== g.id, reset = d.reset; delete d.reset;
    adoptEdits(g, d);
    if (copy && d.kind !== 'free') d.copy = true;
    if (d.kind === 'free') {
      // the measured points move along with their frame, and with a copy; the rest is moved by hand
      var h = homeOf(container), was0 = d.last && d.last.home, s = d.gid !== g.id ? v : was0 && was0.id === h.id && G.len(v) ? sub(h.at, was0.at) : P(0, 0), hand = sub(v, s);
      if (G.len(hand) < 0.05) hand = P(0, 0);
      if (!d.beside && !reset) { s = v; hand = P(0, 0); }
      if (G.len(s)) d.pts = d.pts.map(function (p) { return add(p, s); });
      if (d.beside && !reset && G.len(hand)) d.manual = { index: d.geo.index, d: d.geo.level - d.geo.base + dot(hand, d.geo.n), t: (d.geo.shift || 0) + dot(hand, d.geo.u) };
      var pts = d.pts; res = solve(run, d, [{ id: 'none', pts: pts, layer: g, box: G.bounds(pts) }], container, page, g.id);
    } else {
      var layers = copy ? null : lookup(run.doc, d, page);
      if (layers) {
        var infos = layers.map(R.info), ref = refPoint(infos), was = d.last && d.last.ref;
        if (!reset && G.len(v) && was) { // moved by hand, over and above any move of the source
          var m = sub(v, sub(ref, was));
          if (G.len(m) > 0.5) {
            if (d.kind === 'area') d.manual = sub(add(d.geo.at, v), ref);
            else d.manual = { index: d.geo.index, d: d.geo.level - d.geo.base + dot(m, d.geo.n), t: (d.geo.shift || 0) + dot(m, d.geo.u) };
          }
        }
        if (d.kind === 'chain') followPieces(run, d, infos);
        if (d.kind === 'length' && !infos[0].line) res = { problem: 'zero' };
        else if (d.kind === 'area' && !infos[0].closed) res = { problem: 'open' };
        else res = solve(run, d, infos, container, page, g.id);
        res.ref = ref;
      }
    }
    d.problem = !res ? null : res.problem || null;
    if (!res || res.problem) { var r0 = res && res.ref; res = redrawOld(run, d, v, container, page, g.id); res.ref = r0 || (d.last && d.last.ref ? add(d.last.ref, v) : null); run.problems++; }
    render(run, g, d, res, container);
  }

  // Hand-placed dimensions first, then the rest in the order they were made, so repeating it changes nothing
  function update(doc, groups, change) {
    var run = new Run(doc), pages = {}, failed = 0;
    var list = groups.map(function (g) { var d = data(g); if (change) change(d, g); return { g: g, d: d, page: R.pageOf(g) }; });
    list.forEach(function (x) { run.dims(x.page); x.fixed = !!x.d.manual || (!x.d.reset && G.len(moved(x.g, x.d)) > 0) || (x.d.kind === 'free' && !x.d.beside); });
    list.forEach(function (x) { delete run.dims(x.page)[x.g.id]; });
    list.sort(function (a, b) { return (b.fixed - a.fixed) || (a.d.seq - b.d.seq) || (a.g.id < b.g.id ? -1 : 1); });
    list.forEach(function (x) { try { updateOne(run, x.g, x.d); } catch (e) { failed++; env.log('update failed: ' + e + ' ' + (e.stack || '')); } });
    return { count: list.length - failed, failed: failed, problems: run.problems, clipped: run.clipped, dropped: run.dropped };
  }
  function note(r) {
    return (r.dropped ? ' Your own text was taken off ' + plural(r.dropped, 'piece') + ', because the pieces changed.' : '') +
      (r.problems ? ' ' + plural(r.problems, 'measurement') + ' kept the last size because the source is gone or no longer fits. The Edit tab shows which.' : '') +
      (r.failed ? ' ' + plural(r.failed, 'measurement') + ' could not be updated.' : '') + clipNote(r);
  }
  function clipNote(r) { return r.clipped ? ' Part of it falls outside the frame and is cut off. Make the frame bigger or choose another side.' : ''; }

  // ---- actions ----
  function doc() { var d = env.doc(); if (!d) fail('Open a Sketch document first.'); return d; }
  function fresh(kind, o) { return Object.assign({ v: 1, kind: kind, style: currentStyle() }, o || {}); }
  function many(list, make) {
    var run = new Run(doc()), errors = [], ok = 0;
    list.forEach(function (l) { try { ok += make(run, l) || 1; } catch (e) { if (!e.user) throw e; errors.push(e.message); } });
    if (!ok) fail(errors[0]);
    return { ok: ok, tail: (errors.length ? ' ' + plural(errors.length, 'object') + ' skipped: ' + errors[0] : '') + clipNote(run) };
  }
  function lineLayers(what) {
    var all = sources(), r = all.filter(function (l) { return l.type === 'ShapePath' && R.info(l).line; });
    if (!r.length) fail('Select a straight line first. ' + what);
    return { lines: r, skipped: all.length - r.length };
  }
  function toDimension(run, layer, o) {
    var i = R.info(layer), container = containerFor([layer]), page = R.pageOf(layer);
    var d = fresh('free', { pts: [i.line[0], i.line[1]].map(function (p) { return P(p.x, p.y); }), beside: !!(o && o.beside), src: [] });
    var res = solve(run, d, [{ id: layer.id, pts: d.pts, layer: layer, box: i.box }], container, page, null);
    if (res.problem) fail(WHY[res.problem]);
    d.seq = 1 + dimsOn(page).reduce(function (m, g) { return Math.max(m, data(g).seq || 0); }, 0);
    var g = render(run, null, d, res, container);
    layer.remove();
    return g;
  }
  function selectedLook() { var t = selectedDims(); if (t.length !== 1) fail('Select exactly one measurement first.'); return Y.check(data(t[0]).style); }
  function putBack(d) { d.manual = null; d.reset = true; }
  // Why a measurement can't go to a side. null: it can
  function stuck(g, side) {
    var d = data(g), s = status(doc(), g, d);
    if (s.indexOf('copy') >= 0 || s.indexOf('missing') >= 0) return 'This measurement follows no object. Drag it where you want it.';
    if (side === 'auto') return null;
    if (d.kind === 'area') return 'A room area sits inside the room. Drag it where you want it.';
    if (d.kind === 'free' && !d.beside) return 'This measurement sits on the line you drew. Drag it where you want it.';
    if (Math.abs(dot(d.geo.n, SIDES[side])) > 0.5) return null;
    return Math.abs(d.geo.n.y) > 0.5 ? 'This one measures from left to right, so it can only go to the top or bottom.' : 'This one measures from top to bottom, so it can only go to the left or right.';
  }
  function targets(scope) {
    var r = scope === 'selected' ? selectedDims() : scope === 'page' ? dimsOn(doc().selectedPage) : allDims(doc());
    if (!r.length) fail(scope === 'selected' ? 'Select one or more measurements first.' : scope === 'page' ? 'There are no measurements on this page.' : 'There are no measurements in this document yet.');
    return r;
  }

  var A = {
    measure: function (o) {
      var kinds = o.what === 'both' ? ['width', 'height'] : [o.what];
      var r = many(sources(), function (run, l) {
        var n = 0, err = null;
        kinds.forEach(function (k) { try { create(run, fresh(k), [l]); n++; } catch (e) { if (!e.user) throw e; err = e; } });
        if (!n) throw err;
        return n;
      });
      return 'Added ' + plural(r.ok, 'measurement') + '.' + r.tail;
    },
    length: function () {
      var s = lineLayers('For anything else use Width or Height.');
      var r = many(s.lines, function (run, l) { create(run, fresh('length'), [l]); });
      return 'Added ' + plural(r.ok, 'measurement') + '.' + r.tail;
    },
    convert: function (o) {
      var s = lineLayers('Press L in Sketch and draw one where you want the measurement.');
      var r = many(s.lines, function (run, l) { toDimension(run, l, o); });
      return 'Turned ' + plural(r.ok, 'line') + ' into measurements.' + r.tail;
    },
    gap: function () {
      var s = sources(); if (s.length !== 2) fail('Select exactly 2 objects to measure the space between them. You selected ' + s.length + '.');
      if (R.parents(s[0]).concat(R.parents(s[1])).some(function (p) { return p.id === s[0].id || p.id === s[1].id; })) fail('One of these objects is inside the other’s group. Select the two objects themselves.');
      var g = M.gaps(R.info(s[0]), R.info(s[1])); if (!g.length) fail(WHY.overlap);
      var run = new Run(doc()); g.forEach(function (x) { create(run, fresh('gap', { axis: x.axis }), s); });
      return 'Added ' + plural(g.length, 'measurement') + '.' + clipNote(run);
    },
    chain: function (o) {
      var s = sources();
      if (s.length === 1 && s[0].type === 'Group' && !s[0].isFrame) s = s[0].layers.filter(function (l) { return !l.hidden && !dimOf(l); });
      if (!s.length) fail('That group is empty.');
      var infos = s.map(R.info), axis = o && (o.axis === 'h' || o.axis === 'v') ? o.axis : M.chainAxis(infos);
      if (M.chainCandidates(infos, axis, 'auto')[0].stops.length < 3) fail('This needs at least 2 pieces. Select several objects along the wall, or one shape with corners along it.');
      var run = new Run(doc()); create(run, fresh('chain', { axis: axis }), s);
      return 'Added the size of each piece and the total.' + clipNote(run);
    },
    area: function () {
      var r = many(sources(), function (run, l) {
        if (l.type === 'Group' && !l.isFrame) fail('“' + short(l.name) + '” is a group. Double-click it and select the room shape inside.');
        if (l.type === 'Text') fail('Text has no floor area. Select the room shape.');
        var i = R.info(l); if (!i.closed) fail('“' + short(l.name) + '” is an open path. Close the shape to get its area.');
        if ((i.subs ? G.pathArea(i.subs) : Math.abs(G.signedArea(i.polys[0]))) < 0.01) fail('“' + short(l.name) + '” has no area.');
        create(run, fresh('area'), [l]);
      });
      return 'Added ' + plural(r.ok, 'area label') + '.' + r.tail;
    },
    calibrate: function (o) {
      var sel = env.selection(), dims = selectedDims(), pts = 0;
      if (sel.length !== 1) fail('Select exactly one line, then type its real length.');
      if (dims.length) { var g = data(dims[0]).geo; if (!g || !g.a) fail('Select a line, or a measurement with just one number.'); pts = M.spanOf(g); }
      else { var i = R.info(sel[0]); if (!i.line) fail('That is not a straight line. Draw one over a wall you know, select it, and try again.'); pts = G.dist(i.line[0], i.line[1]); }
      var set = docSettings(doc()), mm; if (o.units) set.units = U.checkUnits(o.units); // the window sends what it shows
      if (o.unit) U.oneOf(o.unit, Object.keys(U.MM), 'Scale unit');
      var doubt = unclear(o.text, set.units.separator); if (doubt) fail(doubt);
      mm = U.parseLength(o.text, set.units.unit);
      if (mm === null) fail('Type a length above 0, such as 251, 2.51 m or 8\' 2 3/4".');
      var scale = U.calibrate(pts, mm, o.unit || set.scale.unit); if (!scale) fail('That line is too short. Draw a longer one.');
      return 'Scale set: 1 pt = ' + Number(scale.value.toPrecision(6)) + ' ' + scale.unit + '.' + saveUnits(scale, set.units);
    },
    units: function (o) { return 'Saved in this document.' + saveUnits(U.checkScale(o.scale), U.checkUnits(o.units)); },
    unitsDefault: function (o) { var d = env.doc(); if (d && allDims(d).length) pin(d, docSettings(d)); setGlobal({ scale: U.checkScale(o.scale), units: U.checkUnits(o.units) }); return 'New documents will start with this scale and these units.'; },

    style: function (o) {
      var st = Y.check(o.style), to = o.to;
      function on(old) { var s = clone(st); if (o.keepSide) { s.place.side = old.place.side; s.place.rotated = old.place.rotated; } return s; } // a copied look must not move things to another side
      if (to === 'new') { setGlobal({ style: on(currentStyle()), preset: o.preset || null }); return 'Saved. New measurements will look like this.'; }
      var list = targets(to === 'selected' ? 'selected' : 'document');
      if (to === 'all') setGlobal({ style: on(currentStyle()), preset: o.preset || null });
      var r = update(doc(), list, function (d) { var s = on(d.style); if (s.place.side !== d.style.place.side) d.side = null; d.style = s; }); // a newly chosen side wins over “Move it to”
      return 'Style applied to ' + plural(r.count, 'measurement') + '.' + note(r);
    },
    presetSave: function (o) {
      var n = name(o.name), p = userPresets(), had = !!p[n]; if (had && o.isNew) fail('There is already a look called “' + n + '”. Choose another name.');
      p[n] = Y.check(o.fromSelected ? selectedLook() : o.style); S.setSettingForKey('presets', p); if (!o.fromSelected) setGlobal({ preset: n, style: p[n] });
      return (had ? 'Updated' : 'Saved') + ' the look “' + n + '”.';
    },
    presetRename: function (o) {
      var p = userPresets(), n = name(o.name); if (!p[o.from]) fail('The built-in looks can’t be renamed. Save a copy under a new name instead.');
      if (n !== o.from && p[n]) fail('There is already a look called “' + n + '”.');
      var v = p[o.from]; delete p[o.from]; p[n] = v; S.setSettingForKey('presets', p); if (global().preset === o.from) setGlobal({ preset: n });
      return 'Renamed to “' + n + '”.';
    },
    presetDelete: function (o) {
      var p = userPresets(); if (!p[o.name]) fail('The built-in looks can’t be deleted.');
      delete p[o.name]; S.setSettingForKey('presets', p); if (global().preset === o.name) setGlobal({ preset: null });
      return 'Deleted the look “' + o.name + '”. Measurements that use it keep their look.';
    },
    presetApply: function (o) {
      var st = o.copied ? S.sessionVariable('look') : Y.BUILTIN[o.name] || userPresets()[o.name]; if (!st) fail(o.copied ? 'Copy a look first.' : 'That look no longer exists.');
      return A.style({ style: st, to: o.to, preset: o.copied ? null : o.name, keepSide: o.keepSide });
    },
    lookCopy: function () { S.setSessionVariable('look', selectedLook()); return 'Copied. Now select other measurements and click “Copied look”.'; },

    update: function (o) { var r = update(doc(), targets(o.scope)); return 'Updated ' + plural(r.count, 'measurement') + '.' + note(r); },
    select: function () {
      var d = doc(), list = targets('page'), sel = list.filter(function (g) { return !g.hidden; });
      if (!sel.length) fail('All measurements on this page are hidden. Show them first.');
      env.select(d, sel); return 'Selected ' + plural(sel.length, 'measurement') + ' on this page.' + (sel.length < list.length ? ' Hidden ones were left out.' : '');
    },
    show: function (o) { return flag(o.scope, 'hidden', false, 'Showing'); }, hide: function (o) { return flag(o.scope, 'hidden', true, 'Hid'); },
    lock: function (o) { return flag(o.scope, 'locked', true, 'Locked'); }, unlock: function (o) { return flag(o.scope, 'locked', false, 'Unlocked'); },
    remove: function (o) { var t = targets(o.scope); t.forEach(function (g) { g.remove(); }); return 'Removed ' + plural(t.length, 'measurement') + '. Undo brings them back.'; },
    resetPosition: function (o) { var r = update(doc(), targets(o.scope), function (d) { putBack(d); d.side = null; }); return 'Put ' + plural(r.count, 'measurement') + ' back in the automatic position.' + note(r); },
    side: function (o) {
      var to = U.oneOf(o.side, ['auto', 'top', 'bottom', 'left', 'right'], 'Side'), list = targets('selected'), why = list.map(function (g) { return stuck(g, to); }), can = list.filter(function (g, i) { return !why[i]; }), no = why.filter(Boolean);
      if (!can.length) fail(no[0]);
      var r = update(doc(), can, function (d) { d.side = to === 'auto' ? null : to; putBack(d); });
      return 'Moved ' + plural(r.count, 'measurement') + '.' + (no.length ? ' ' + plural(no.length, 'other') + ' can’t go there.' : '') + note(r);
    },
    label: function (o) {
      var t = o.id ? targets('document').filter(function (g) { return g.id === o.id; }) : targets('selected'); if (t.length !== 1) fail('Select exactly one measurement to change its text.');
      var text = String(o.text === undefined || o.text === null ? '' : o.text).trim(), key = o.key || defaultKey(data(t[0]));
      update(doc(), t, function (d, g) { adoptEdits(g, d); d.over = d.over || {}; if (text) d.over[key] = text; else delete d.over[key]; if (!text) forget(g, key); });
      return text ? 'Your text is in place. It will not change with the drawing.' : 'It shows the real size again.';
    },
    focus: function (o) { var d = doc(), g = targets('page').filter(function (x) { return x.id === o.id; })[0]; if (!g) fail('That measurement is no longer on this page.'); env.select(d, [g]); d.centerOnLayer(g); return null; },
    lineMode: function (o) { // remembers lines that already exist so only new ones are converted
      if (!o.on) { S.setSessionVariable('lineMode', null); return 'Lines you draw stay lines now.'; }
      S.setSessionVariable('lineMode', { known: knownLines(doc()), doc: doc().id, beside: !!o.beside }); return 'On. Press L and draw a line. It turns into a measurement.';
    },
    tick: function () { // polled while auto-convert is on
      var m = S.sessionVariable('lineMode'); if (!m || !env.doc() || env.mouseDown()) return null;
      if (m.doc !== doc().id) { m.doc = doc().id; m.known = Object.assign(knownLines(doc()), m.known); S.setSessionVariable('lineMode', m); return null; } // other document: keep its old lines
      var sel = env.selection(); if (sel.length !== 1 || sel[0].type !== 'ShapePath' || m.known[sel[0].id] || dimOf(sel[0])) return null;
      var l = sel[0], i = R.info(l); if (!i.line || G.dist(i.line[0], i.line[1]) < 1 || /^path\b/i.test(l.name)) return null;
      m.known[l.id] = 1; S.setSessionVariable('lineMode', m); // undo must not trigger it again
      toDimension(new Run(doc()), l, m); return 'Line turned into a measurement.';
    }
  };
  function knownLines(d) { var k = {}; d.pages.forEach(function walk(l) { (l.layers || []).forEach(function (c) { if (c.type === 'ShapePath') k[c.id] = 1; else if (c.layers) walk(c); }); }); return k; }
  function forget(g, key) { g.layers.forEach(function (l) { if (l.type === 'Text' && S.layerSettingForKey(l, 'label') === key) S.setLayerSettingForKey(l, 'label', undefined); }); }
  function defaultKey(d) { return d.texts && d.texts.total !== undefined ? 'total' : d.kind === 'chain' ? 's0' : 'main'; }
  function flag(scope, prop, v, word) { var t = targets(scope); t.forEach(function (g) { g[prop] = v; }); return word + ' ' + plural(t.length, 'measurement') + '.'; }
  function saveUnits(scale, units) {
    var d = doc(), list; S.setDocumentSettingForKey(d, 'settings', { scale: scale, units: units });
    list = allDims(d); if (!list.length) return '';
    var r = update(d, list); return ' Updated ' + plural(r.count, 'measurement') + '.' + note(r);
  }
  function userPresets() { var p = S.settingForKey('presets') || {}, r = {}; Object.keys(p).forEach(function (k) { try { r[k] = Y.check(p[k]); } catch (e) { /* skip damaged */ } }); return r; }
  function name(n) { n = String(n || '').trim().slice(0, 60); if (!n) fail('Give your look a name.'); if (Object.keys(Y.BUILTIN).some(function (b) { return b.toLowerCase() === n.toLowerCase(); })) fail('“' + n + '” is a built-in look. Choose another name.'); return n; }

  function describe(dc, g) {
    var d = data(g), keys = Object.keys(d.texts || {}), out = { id: g.id, kind: d.kind, name: g.name, texts: d.texts, over: d.over || {}, flags: status(dc, g, d), side: d.side || 'auto', key: defaultKey(d), keys: keys };
    g.layers.forEach(function (l) { var k = l.type === 'Text' && S.layerSettingForKey(l, 'label'); if (k && l.text !== d.texts[k] && out.flags.indexOf('manual') < 0) out.flags.push('manual'); });
    return out;
  }
  function state(full) {
    var d = env.doc(), g = global(), r = { doc: !!d, docId: d ? d.id : null, style: currentStyle(), preset: g.preset === undefined ? 'Subtle' : g.preset, builtin: Object.keys(Y.BUILTIN), presets: Object.assign({}, clone(Y.BUILTIN), userPresets()), copied: S.sessionVariable('look') || null, lineMode: !!S.sessionVariable('lineMode') };
    if (!d) return r;
    Object.assign(r, docSettings(d));
    var sel = env.selection(), dims = selectedDims(), src = sel.filter(function (l) { return !dimOf(l); });
    r.selection = { layers: src.length, names: src.slice(0, 3).map(function (l) { return short(l.name); }), dims: dims.slice(0, 50).map(function (x) { return describe(d, x); }), dimCount: dims.length, style: dims.length ? data(dims[0]).style : null };
    if (src.length === 1 && !dims.length) { try { var i = R.info(src[0]); r.selection.line = i.line ? G.dist(i.line[0], i.line[1]) : 0; } catch (e) { /* not measurable */ } }
    if (full) { var list = dimsOn(d.selectedPage); r.dims = list.slice(0, 300).map(function (x) { return describe(d, x); }); r.dimTotal = list.length; }
    return r;
  }

  // Every button and menu item goes through here. Never throws.
  function act(nameOf, payload) {
    try {
      if (!Object.prototype.hasOwnProperty.call(A, nameOf)) fail('Unknown action.');
      if (payload && payload.doc && env.doc() && env.doc().id !== payload.doc) fail('You switched to another document. Check the settings below, then try again.');
      return { ok: true, message: A[nameOf](payload || {}) };
    } catch (e) {
      if (!e.user && !/must be|valid choice|Choose a font/.test(e.message)) { env.log(nameOf + ': ' + e + ' ' + (e.stack || '')); return { ok: false, message: 'Something went wrong: ' + (e.message || e) + '. Press Undo if the drawing changed.' }; }
      return { ok: false, message: e.message };
    }
  }
  return { act: act, state: state, data: data, dimsOn: dimsOn, allDims: allDims, docSettings: docSettings };
};
