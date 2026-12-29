var __defs = [
/* src/sketch/main.js */ function (module, exports) {
// Entry point: menu commands, the window, and Sketch events.
var sketch = require('sketch'), Settings = require('sketch/settings'), UI = require('sketch/ui');
var makeDims = __load(1);
var WINDOW = 'com.homedimensions.sketch.window2';

var env = {
  sketch: sketch, Settings: Settings,
  doc: function () { return sketch.getSelectedDocument(); },
  selection: function () { var d = sketch.getSelectedDocument(); return d ? d.selectedLayers.layers.slice() : []; },
  select: function (d, layers) { d.selectedLayers.layers = layers; },
  mouseDown: function () { return Number(NSEvent.pressedMouseButtons()) !== 0; },
  log: function (m) { console.error('Home Dimensions: ' + m); }
};
var H = makeDims(env), heard = 0; // heard: messages received from the window
function say(m) { var d = env.doc(); if (m) { if (d) UI.message(m, d); else UI.alert('Home Dimensions', m); } }
function panel() { return NSThread.mainThread().threadDictionary()[WINDOW]; }
function push() { // refresh the open window from a menu command or event
  if (!panel()) return;
  try {
    var js = 'window.hdState && window.hdState(' + JSON.stringify(H.state(false)).replace(/[\u2028\u2029]/g, ' ') + ')';
    __load(9).sendToWebview(WINDOW, js);
  } catch (e) { env.log(e); }
}
function fonts() { var a = NSFontManager.sharedFontManager().availableFontFamilies(), r = []; for (var i = 0; i < a.count(); i++) r.push(String(a.objectAtIndex(i))); return r.filter(function (f) { return f[0] !== '.'; }); }

function openWindow(context) {
  var p = panel(); if (p) { p.makeKeyAndOrderFront(null); push(); return; }
  var BrowserWindow = __load(10);
  var win = new BrowserWindow({ identifier: WINDOW, title: 'Home Dimensions', width: 440, height: 800, minWidth: 380, minHeight: 540, show: false, alwaysOnTop: true,
    acceptsFirstMouse: true, minimizable: false, maximizable: false, fullscreenable: false, remembersWindowFrame: true, webPreferences: { devTools: false } });
  var web = win.webContents;
  win.once('ready-to-show', function () { win.show(); });
  // Each message runs start to finish in one go, so Sketch records one undo step
  web.on('act', function (name, payload, full) {
    var r = H.act(String(name), payload ? JSON.parse(payload) : {});
    if (name === 'tick') { if (!r.message) return JSON.stringify({ idle: true }); }
    if (r.ok && r.message && env.doc()) say(r.message); // the window shows it too, so never a pop-up
    return JSON.stringify({ result: r, state: H.state(!!full) });
  });
  web.on('state', function (full) { heard++; return JSON.stringify(H.state(!!full)); });
  web.on('fonts', function () { return JSON.stringify(fonts()); });
  win.on('closed', function () { Settings.setSessionVariable('lineMode', null); });
  win.loadURL('file://' + String(context.plugin.urlForResourceNamed('panel.html').path()));
}

// menu command -> [action, payload]
var MENU = {
  width: ['measure', { what: 'width' }], height: ['measure', { what: 'height' }], both: ['measure', { what: 'both' }], length: ['length'], convert: ['convert', {}],
  gap: ['gap'], chain: ['chain', {}], area: ['area'],
  'update-selected': ['update', { scope: 'selected' }], 'update-all': ['update', { scope: 'document' }], 'select-all': ['select'],
  'show-all': ['show', { scope: 'document' }], 'hide-all': ['hide', { scope: 'document' }], 'lock-all': ['lock', { scope: 'document' }], 'unlock-all': ['unlock', { scope: 'document' }],
  'reset-selected': ['resetPosition', { scope: 'selected' }], 'remove-selected': ['remove', { scope: 'selected' }], 'remove-all': ['remove', { scope: 'document' }]
};
function ask(title, hint, value, then) { UI.getInputFromUser(title, { description: hint, initialValue: value || '' }, function (err, v) { if (!err) then(v); }); }
function finish(r) { say(r.message); push(); }

function onCommand(context) {
  var id = String(context.command.identifier());
  if (id === 'window') return openWindow(context);
  if (id === 'calibrate') return ask('How long is the selected line in real life?', 'For example 251, 2.51 m or 8\' 2 3/4".', '', function (v) { finish(H.act('calibrate', { text: v })); });
  if (id === 'label') return ask('Your own text', 'This replaces the size. Leave it empty to show the real size again.', '', function (v) { finish(H.act('label', { text: v })); });
  var m = MENU[id]; if (m) finish(H.act(m[0], m[1] || {}));
}
function onSelection() { if (panel()) push(); }
function onSelfTest(context) { __load(22)(env, makeDims, UI, { open: function () { var p = panel(); if (p) p.close(); heard = 0; openWindow(context); }, heard: function () { return heard; } }, require('timers').setTimeout); }
module.exports = { onCommand: onCommand, onSelection: onSelection, onSelfTest: onSelfTest };

},
/* src/sketch/dims.js */ function (module, exports) {
// Creates and maintains dimensions. A dimension is a plain Sketch group whose data sits in a layer setting.
var G = __load(2), L = __load(3), U = __load(4), Y = __load(5);
var R = __load(6), M = __load(7), makeDraw = __load(8);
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

},
/* src/core/geometry.js */ function (module, exports) {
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

},
/* src/core/layout.js */ function (module, exports) {
// Turns measurements into simple shapes (lines, polygons, dots, text). No Sketch calls.
// "hard" rectangles are the parts that must never cover anything: line, ends, ticks, label.
var G = __load(2);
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

},
/* src/core/units.js */ function (module, exports) {
// Units, number formatting and parsing. No Sketch calls here.
var MM = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };
var AREA = { 'mm2': 1, 'cm2': 100, 'm2': 1e6, 'in2': 645.16, 'ft2': 92903.04 };
var AREA_LABEL = { 'mm2': 'mm²', 'cm2': 'cm²', 'm2': 'm²', 'in2': 'in²', 'ft2': 'ft²' };

var DEFAULT_SCALE = { value: 1, unit: 'cm' };
var DEFAULT_UNITS = {
  unit: 'cm', decimals: 1, keepZeros: false, roundTo: 0, roundMode: 'nearest', showUnit: true,
  separator: '.', fraction: 8, dual: false, dualUnit: 'ftin', dualDecimals: 2, areaUnit: 'auto', areaDecimals: 2
};

function roundBy(v, mode) {
  // Guard against 2.4999999999 style float noise before rounding.
  var e = Math.max(1e-9, Math.abs(v) * 1e-10);
  if (mode === 'up') return Math.ceil(v - e);
  if (mode === 'down') return Math.floor(v + e);
  return Math.floor(v + 0.5 + e);
}

function formatNumber(v, decimals, u) {
  var step = Number(u.roundTo) || 0;
  if (step > 0) { v = roundBy(v / step, u.roundMode) * step; decimals = Math.max(decimals, Math.min(6, (String(step).split('.')[1] || '').length)); } // steps of 0.5 need their digit
  var p = Math.pow(10, decimals);
  v = roundBy(v * p, step > 0 ? 'nearest' : u.roundMode) / p;
  var s = v.toFixed(decimals);
  if (!u.keepZeros && s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return u.separator === ',' ? s.replace('.', ',') : s;
}

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

function formatFeetInches(mm, u) {
  var den = Number(u.fraction) || 8;
  var n = roundBy(mm / 25.4 * den, u.roundMode);       // whole number of 1/den inches
  var perFoot = 12 * den, ft = Math.floor(n / perFoot);
  n -= ft * perFoot;
  var inch = Math.floor(n / den), num = n - inch * den, frac = '';
  if (num) { var g = gcd(num, den); frac = (num / g) + '/' + (den / g); }
  var i = (inch || !frac ? String(inch) : '') + (inch && frac ? ' ' : '') + frac + '"';
  return ft ? ft + "' " + i : i;
}

function formatOne(mm, unit, decimals, u) {
  if (unit === 'ftin') return formatFeetInches(mm, u);
  return formatNumber(mm / MM[unit], decimals, u) + (u.showUnit ? ' ' + unit : '');
}

function pointsToMM(points, scale) { return points * scale.value * MM[scale.unit]; }

function formatLength(points, scale, u) {
  var mm = pointsToMM(points, scale), s = formatOne(mm, u.unit, u.decimals, u);
  // A step such as "nearest 5" is meant for the main unit only.
  if (u.dual) s += ' / ' + formatOne(mm, u.dualUnit, u.dualDecimals, Object.assign({}, u, { roundTo: 0 }));
  return s;
}

function areaUnitFor(u, unit) {
  if (u.areaUnit && u.areaUnit !== 'auto') return u.areaUnit;
  return /^(in|ft|ftin)$/.test(unit || u.unit) ? 'ft2' : 'm2';
}

function formatArea(points2, scale, u) {
  var k = scale.value * MM[scale.unit], mm2 = points2 * k * k;
  function one(a) {
    return formatNumber(mm2 / AREA[a], u.areaDecimals, Object.assign({}, u, { roundTo: 0 })) + (u.showUnit ? ' ' + AREA_LABEL[a] : '');
  }
  var a = areaUnitFor(u), s = one(a);
  if (u.dual) { var b = a === 'ft2' || a === 'in2' ? 'm2' : 'ft2'; s += ' / ' + one(b); }
  return s;
}

function parseNumber(s) {
  s = String(s === null || s === undefined ? '' : s).trim().replace(/[\s\u00a0\u202f]/g, '').replace(/[−–]/g, '-');
  if (!s) return NaN;
  var c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

// "3/4", "2 3/4", "2.75" -> number
function parseMixed(s) {
  s = s.trim();
  var m = /^(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (m) return Number(m[3]) ? Number(m[1] || 0) + Number(m[2]) / Number(m[3]) : NaN;
  return parseNumber(s);
}

// Returns millimetres, or null if the text is not a usable length.
function parseLength(text, defaultUnit) {
  var s = String(text || '').toLowerCase().trim()
    .replace(/[’′‘]/g, "'").replace(/[”″“]/g, '"').replace(/''/g, '"')
    .replace(/feet|foot/g, 'ft').replace(/inches|inch/g, 'in')
    .replace(/millimet(er|re)s?/g, 'mm').replace(/centimet(er|re)s?/g, 'cm').replace(/met(er|re)s?/g, 'm')
    .replace(/ft\.?/g, "'").replace(/in\.?(?=\s*$)/g, '"');
  if (!s) return null;
  var mm, m;
  if (s.indexOf("'") >= 0 || s.indexOf('"') >= 0) {
    m = /^(?:([^'"]+)')?\s*-?\s*(?:([^'"]+)"?)?$/.exec(s);
    if (!m || (!m[1] && !m[2])) return null;
    var f = m[1] ? parseMixed(m[1]) : 0, i = m[2] ? parseMixed(m[2]) : 0;
    mm = f * 304.8 + i * 25.4;
  } else {
    m = /^(.*?)(mm|cm|m)?$/.exec(s);
    var unit = m[2] || (defaultUnit === 'ftin' ? 'in' : defaultUnit);
    mm = parseMixed(m[1]) * MM[unit];
  }
  return isFinite(mm) && mm > 0 ? mm : null;
}

function calibrate(points, mm, unit) {
  if (!(points > 0) || !(mm > 0)) return null;
  return { value: Number((mm / points / MM[unit]).toPrecision(12)), unit: unit };
}

function num(v, min, max, name) {
  var n = typeof v === 'number' ? v : parseNumber(v);
  if (!isFinite(n)) throw new Error(name + ' must be a number.');
  if (n < min || n > max) throw new Error(name + ' must be between ' + min + ' and ' + max + '.');
  return n;
}
function oneOf(v, list, name) { if (list.indexOf(v) < 0) throw new Error(name + ' is not a valid choice.'); return v; }

function checkScale(s) {
  var v = typeof s.value === 'number' ? s.value : parseNumber(s.value);
  if (!isFinite(v) || v <= 0) throw new Error('The scale must be a number above 0.');
  return { value: v, unit: oneOf(s.unit, Object.keys(MM), 'Scale unit') };
}
function checkUnits(u) {
  u = Object.assign({}, DEFAULT_UNITS, u);
  var units = Object.keys(MM).concat('ftin');
  return {
    unit: oneOf(u.unit, units, 'Label unit'), decimals: Math.round(num(u.decimals, 0, 6, 'Decimals')), keepZeros: !!u.keepZeros,
    roundTo: num(u.roundTo || 0, 0, 1e6, 'Rounding'), roundMode: oneOf(u.roundMode, ['nearest', 'up', 'down'], 'Rounding'),
    showUnit: !!u.showUnit, separator: oneOf(u.separator, ['.', ','], 'Decimal sign'),
    fraction: oneOf(Number(u.fraction), [1, 2, 4, 8, 16, 32, 64], 'Fraction'), dual: !!u.dual,
    dualUnit: oneOf(u.dualUnit, units, 'Second unit'), dualDecimals: Math.round(num(u.dualDecimals, 0, 6, 'Second unit decimals')),
    areaUnit: oneOf(u.areaUnit, ['auto'].concat(Object.keys(AREA)), 'Area unit'), areaDecimals: Math.round(num(u.areaDecimals, 0, 6, 'Area decimals'))
  };
}

module.exports = { MM: MM, DEFAULT_SCALE: DEFAULT_SCALE, DEFAULT_UNITS: DEFAULT_UNITS, formatLength: formatLength, formatArea: formatArea,
  parseLength: parseLength, parseNumber: parseNumber, calibrate: calibrate, checkScale: checkScale, checkUnits: checkUnits, num: num, oneOf: oneOf, pointsToMM: pointsToMM };

},
/* src/core/style.js */ function (module, exports) {
// Style defaults, built-in presets and validation.
var U = __load(4);
function make(o) {
  var s = {
    text: { font: 'Helvetica Neue', weight: 5, size: 11, color: '#555555', bgOn: false, bgColor: '#ffffff', prefix: '', suffix: '', position: 'above' },
    line: { color: '#8a8a8a', opacity: 100, thickness: 0.5, dashed: false, dash: 4 },
    ends: { type: 'arrow', size: 6 },
    ticks: { on: true, length: 8 },
    ext: { on: true, gap: 3, over: 3, length: 0 },
    place: { side: 'auto', distance: 20, spacing: 6, rotated: 'true' }
  };
  Object.keys(o || {}).forEach(function (k) { Object.assign(s[k], o[k]); });
  return s;
}
var BUILTIN = {
  'Subtle': make(),
  'Technical': make({ text: { font: 'Helvetica Neue', size: 10, color: '#111111', position: 'above' }, line: { color: '#111111', thickness: 0.75 }, ends: { type: 'slash', size: 8 }, ticks: { on: false }, ext: { gap: 4, over: 5 }, place: { distance: 24 } }),
  'Bold': make({ text: { weight: 9, size: 14, color: '#d0342c', position: 'center' }, line: { color: '#d0342c', thickness: 1.5 }, ends: { type: 'arrow', size: 9 }, ticks: { on: true, length: 14 }, ext: { gap: 4, over: 6 }, place: { distance: 28 } })
};
function color(v, name) {
  var m = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(v).trim());
  if (!m) throw new Error(name + ' must be a color like #336699.');
  var h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h);
}
function check(i) {
  var s = make(), n = U.num, one = U.oneOf;
  Object.keys(s).forEach(function (k) { Object.assign(s[k], i && i[k]); });
  var font = String(s.text.font || '').trim();
  if (!font) throw new Error('Choose a font.');
  return {
    text: { font: font, weight: Math.round(n(s.text.weight, 0, 12, 'Font weight')), size: n(s.text.size, 1, 1000, 'Text size'), color: color(s.text.color, 'Text color'),
      bgOn: !!s.text.bgOn, bgColor: color(s.text.bgColor, 'Background color'), prefix: String(s.text.prefix || '').slice(0, 60), suffix: String(s.text.suffix || '').slice(0, 60), position: one(s.text.position, ['above', 'center', 'below'], 'Text position') },
    line: { color: color(s.line.color, 'Line color'), opacity: n(s.line.opacity, 0, 100, 'Strength'), thickness: n(s.line.thickness, 0.05, 100, 'Thickness'), dashed: !!s.line.dashed, dash: n(s.line.dash, 0.1, 500, 'Dash length') },
    ends: { type: one(s.ends.type, ['arrow', 'slash', 'dot', 'none'], 'Symbol'), size: n(s.ends.size, 0.5, 500, 'Symbol size') },
    ticks: { on: !!s.ticks.on, length: n(s.ticks.length, 0.5, 1000, 'Bar length') },
    ext: { on: !!s.ext.on, gap: n(s.ext.gap, 0, 1000, 'Space next to the wall'), over: n(s.ext.over, 0, 1000, 'Stick out past the line'), length: n(s.ext.length, 0, 100000, 'Guide line length') },
    place: { side: one(s.place.side, ['auto', 'top', 'bottom', 'left', 'right'], 'Side'), distance: n(s.place.distance, 0, 100000, 'Distance'), spacing: n(s.place.spacing, 0, 1000, 'Space between measurements'), rotated: one(s.place.rotated, ['true', 'box'], 'Rotated layers') }
  };
}
module.exports = { make: make, BUILTIN: BUILTIN, check: check };

},
/* src/sketch/read.js */ function (module, exports) {
// Reads layers into page coordinates. Only the public Sketch API, plus the same
// path call that the API itself uses, needed for combined (boolean) shapes.
var G = __load(2);
var P = G.P;

function parents(layer) { var r = [], p = layer.parent; while (p && p.type !== 'Page' && p.type !== 'Document') { r.push(p); p = p.parent; } return r; }
function pageOf(layer) { return layer.type === 'Page' ? layer : layer.getParentPage(); }
function ownMatrix(layer) { var t = layer.transform || {}; return G.layerMatrix(layer.frame, t.rotation, t.flippedHorizontally, t.flippedVertically); }
// matrix from the space a layer lives in (its parent) to the page
function parentMatrix(layer) { return parents(layer).reduce(function (m, p) { return G.mul(ownMatrix(p), m); }, [1, 0, 0, 1, 0, 0]); }
function spaceMatrix(container) { return container.type === 'Page' ? [1, 0, 0, 1, 0, 0] : G.mul(parentMatrix(container), ownMatrix(container)); }
function isContainer(l) { return l.type === 'Page' || l.type === 'Artboard' || l.type === 'SymbolMaster' || (l.type === 'Group' && !!l.isFrame && !l.isSection); }
function hasChildren(l) { return l.type === 'Page' || l.type === 'Artboard' || l.type === 'SymbolMaster' || l.type === 'Group'; }

function subpaths(layer) {
  if (layer.type === 'ShapePath') return G.parsePath(layer.getSVGPath());
  if (layer.type === 'Shape') return G.parsePath(String(layer.sketchObject.pathInFrameWithTransforms().sketchapiSVGPath()));
  return null;
}
function corners(layer, m) {
  var f = layer.frame, o = G.mul(m, ownMatrix(layer));
  return [P(0, 0), P(f.width, 0), P(f.width, f.height), P(0, f.height)].map(function (p) { return G.apply(o, p); });
}

// Everything needed to measure one layer.
function info(layer) {
  var m = parentMatrix(layer), subs = null, own = G.mul(m, ownMatrix(layer));
  try { subs = subpaths(layer); } catch (e) { subs = null; }
  if (subs && !subs.length) subs = null;
  if (subs) subs = G.mapPath(subs, m);
  var closed = subs ? subs.every(function (s) { return s.closed; }) : true;
  if (layer.type === 'ShapePath' && !layer.closed) closed = false;
  var polys = subs ? G.flatten(subs, 16) : [corners(layer, m)], pts = [].concat.apply([], subs ? G.flatten(subs, 64) : polys); // finer, so round shapes keep their exact size
  var straight = subs && subs.length === 1 && !closed && subs[0].segs.length === 1 && subs[0].segs[0].length === 2;
  var o = G.apply(own, P(0, 0));
  return { id: layer.id, name: layer.name, type: layer.type, layer: layer, subs: subs, polys: polys, pts: pts, closed: closed, box: G.bounds(pts),
    line: straight ? subs[0].segs[0] : null,
    verts: subs && subs.length === 1 ? subs[0].segs.map(function (s) { return s[0]; }).concat(closed ? [] : [subs[0].segs[subs[0].segs.length - 1].slice(-1)[0]]) : null,
    ax: G.unit(G.sub(G.apply(own, P(1, 0)), o)), ay: G.unit(G.sub(G.apply(own, P(0, 1)), o)) };
}

function alpha(c) { c = String(c || ''); return c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 1; }
function ink(layer) { // is a layer visible as a fill and/or an outline?
  var s = layer.style, r = { fill: false, line: 0 };
  if (!s) return r;
  if (s.opacity === 0) return r;
  (s.fills || []).forEach(function (f) { if (f.enabled !== false && (f.fillType !== 'Color' || alpha(f.color) > 0)) r.fill = true; });
  (s.borders || []).forEach(function (b) { if (b.enabled !== false && b.thickness > 0 && (b.fillType !== 'Color' || alpha(b.color) > 0)) r.line = Math.max(r.line, b.thickness * (b.position === 'Inside' ? 0.01 : b.position === 'Outside' ? 1 : 0.5)); });
  return r;
}

/* All visible things on a page or in a frame, as obstacles.
   skip(layer) leaves out dimensions. up = ids of the groups an item sits in. */
function obstacles(container, skip) {
  var out = [];
  function push(layer, m, up, polys, closed, solid, pad) {
    var pts = [].concat.apply([], polys); if (!pts.length) return;
    out.push({ id: layer.id, up: up, polys: polys, closed: closed, solid: solid, pad: pad, box: G.bounds(pts) });
  }
  function walk(layer, m, up) {
    if (layer.hidden || skip(layer)) return;
    var t = layer.type;
    if (t === 'Slice' || t === 'HotSpot') return;
    if (hasChildren(layer)) {
      if (layer.style && layer.style.opacity === 0) return;
      if (!layer.isSection && (t !== 'Group' || layer.isFrame)) { var k = ink(layer); if (k.fill || k.line) push(layer, m, up, [corners(layer, m)], true, k.fill, k.line); }
      var o = G.mul(m, ownMatrix(layer)), ids = up.concat(layer.id);
      layer.layers.forEach(function (c) { walk(c, o, ids); });
      return;
    }
    if (t === 'ShapePath' || t === 'Shape') {
      var i = ink(layer); if (!i.fill && !i.line) return;
      var subs = null; try { subs = subpaths(layer); } catch (e) { /* fall back to the box */ }
      if (subs && subs.length) {
        var closed = subs.every(function (s) { return s.closed; }) && (t !== 'ShapePath' || layer.closed);
        push(layer, m, up, G.flatten(G.mapPath(subs, m), 8), closed, i.fill && closed, i.line);
      } else push(layer, m, up, [corners(layer, m)], true, i.fill, i.line);
      return;
    }
    if (layer.style && layer.style.opacity === 0) return;
    push(layer, m, up, [corners(layer, m)], true, true, 0); // text, images, symbols
  }
  var m = spaceMatrix(container);
  container.layers.forEach(function (l) { walk(l, m, []); });
  return out;
}

function center(layer) { var f = layer.frame; return G.apply(G.mul(parentMatrix(layer), ownMatrix(layer)), P(f.width / 2, f.height / 2)); }

module.exports = { parents: parents, pageOf: pageOf, info: info, obstacles: obstacles, spaceMatrix: spaceMatrix, isContainer: isContainer, corners: corners, parentMatrix: parentMatrix, center: center };

},
/* src/sketch/measure.js */ function (module, exports) {
// Works out what to measure. Returns candidates: possible places for the dimension, best first.
var G = __load(2), L = __load(3);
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

},
/* src/sketch/draw.js */ function (module, exports) {
// Turns layout shapes into native, editable Sketch layers.
var G = __load(2);
function f(n) { return Math.round(n * 1e4) / 1e4; }

module.exports = function (sketch, Settings) {
  var cache = {};
  function textStyle(t) { return { fontFamily: t.font, fontWeight: t.weight, fontSize: t.size, textColor: t.color, alignment: 'left', verticalAlignment: 'top', borders: [], fills: [] }; }
  function textLayer(text, t) {
    var x = new sketch.Text({ text: text, style: textStyle(t) });
    x.style.fontWeight = t.weight; // again, once the family is in place
    x.fixedWidth = false; x.adjustToFit();
    return x;
  }
  function measure(text, t) {
    var k = [text, t.font, t.weight, t.size].join('|');
    if (!cache[k]) { var fr = textLayer(text, t).frame; cache[k] = { w: fr.width, h: fr.height }; }
    return cache[k];
  }
  function hexAlpha(c, op) { return c.slice(0, 7) + ('0' + Math.round((c.length === 9 ? parseInt(c.slice(7), 16) : 255) * op / 100).toString(16)).slice(-2); }

  // toLocal: page point -> group space; turn: rotation of that space
  function build(prims, st, toLocal, turn) {
    var L = st.line, col = hexAlpha(L.color, L.opacity);
    function path(d, name, filled, dash) {
      var s = sketch.ShapePath.fromSVGPath(d);
      s.name = name;
      s.style.fills = filled ? [{ fillType: 'Color', color: col, enabled: true }] : [];
      s.style.borders = filled ? [] : [{ fillType: 'Color', color: col, thickness: L.thickness, position: 'Center', enabled: true }];
      if (dash) s.style.borderOptions.dashPattern = [L.dash, L.dash];
      return s;
    }
    function xy(p) { p = toLocal(p); return f(p.x) + ' ' + f(p.y); }
    return prims.map(function (p) {
      if (p.t === 'line') return { prim: p, layer: path('M' + xy(p.p) + ' L' + xy(p.q), p.name, false, L.dashed && p.role === 'line') };
      if (p.t === 'poly') return { prim: p, layer: path('M' + p.pts.map(xy).join(' L') + ' Z', p.name, true) };
      var c = toLocal(p.c);
      if (p.t === 'dot') return { prim: p, layer: styled(new sketch.ShapePath({ name: p.name, shapeType: 'Oval', frame: { x: c.x - p.r, y: c.y - p.r, width: p.r * 2, height: p.r * 2 } }), col) };
      if (p.t === 'rect') { var r = styled(new sketch.ShapePath({ name: p.name, shapeType: 'Rectangle', frame: { x: c.x - p.w / 2, y: c.y - p.h / 2, width: p.w, height: p.h } }), st.text.bgColor); turnTo(r, p.angle - turn); return { prim: p, layer: r }; }
      var x = textLayer(p.text, st.text); x.name = p.name;
      x.frame.x = c.x - x.frame.width / 2; x.frame.y = c.y - x.frame.height / 2; turnTo(x, p.angle - turn);
      return { prim: p, layer: x };
    });
  }
  function turnTo(l, a) { a = Math.round(a * 1e4) / 1e4; if (a) l.transform.rotation = a; }
  function styled(l, c) { l.style.fills = [{ fillType: 'Color', color: c, enabled: true }]; l.style.borders = []; return l; }
  return { measure: measure, build: build };
};

},
/* vendor/sketch-module-web-view/remote.js */ function (module, exports) {
/* globals NSThread */
var threadDictionary = NSThread.mainThread().threadDictionary()

module.exports.getWebview = function (identifier) {
  return __load(10).fromId(identifier)
}

module.exports.isWebviewPresent = function isWebviewPresent(identifier) {
  return !!threadDictionary[identifier]
}

module.exports.sendToWebview = function sendToWebview(identifier, evalString) {
  if (!module.exports.isWebviewPresent(identifier)) {
    return
  }

  var panel = threadDictionary[identifier]
  var webview = null
  var subviews = panel.contentView().subviews()
  for (var i = 0; i < subviews.length; i += 1) {
    if (
      !webview &&
      !subviews[i].isKindOfClass(WKInspectorWKWebView) &&
      subviews[i].isKindOfClass(WKWebView)
    ) {
      webview = subviews[i]
    }
  }

  if (!webview || !webview.evaluateJavaScript_completionHandler) {
    throw new Error('Webview ' + identifier + ' not found')
  }

  webview.evaluateJavaScript_completionHandler(evalString, null)
}

},
/* vendor/sketch-module-web-view/lib/index.js */ function (module, exports) {
/* let's try to match the API from Electron's Browser window
(https://github.com/electron/electron/blob/master/docs/api/browser-window.md) */
var EventEmitter = require('events')
var buildBrowserAPI = __load(11)
var buildWebAPI = __load(12)
var fitSubviewToView = __load(15)
var dispatchFirstClick = __load(16)
var injectClientMessaging = __load(17)
var movableArea = __load(18)
var executeJavaScript = __load(13)
var setDelegates = __load(19)

function BrowserWindow(options) {
  options = options || {}

  var identifier = options.identifier || String(NSUUID.UUID().UUIDString())
  var threadDictionary = NSThread.mainThread().threadDictionary()

  var existingBrowserWindow = BrowserWindow.fromId(identifier)

  // if we already have a window opened, reuse it
  if (existingBrowserWindow) {
    return existingBrowserWindow
  }

  var browserWindow = new EventEmitter()
  browserWindow.id = identifier

  if (options.modal && !options.parent) {
    throw new Error('A modal needs to have a parent.')
  }

  // Long-running script
  var fiber = coscript.createFiber()

  // Window size
  var width = options.width || 800
  var height = options.height || 600
  var mainScreenRect = NSScreen.screens().firstObject().frame()
  var cocoaBounds = NSMakeRect(
    typeof options.x !== 'undefined'
      ? options.x
      : Math.round((NSWidth(mainScreenRect) - width) / 2),
    typeof options.y !== 'undefined'
      ? NSHeight(mainScreenRect) - options.y
      : Math.round((NSHeight(mainScreenRect) - height) / 2),
    width,
    height
  )

  if (options.titleBarStyle && options.titleBarStyle !== 'default') {
    options.frame = false
  }

  var useStandardWindow = options.windowType !== 'textured'
  var styleMask = NSTitledWindowMask

  // this is commented out because the toolbar doesn't appear otherwise :thinking-face:
  // if (!useStandardWindow || options.frame === false) {
  //   styleMask = NSFullSizeContentViewWindowMask
  // }
  if (options.minimizable !== false) {
    styleMask |= NSMiniaturizableWindowMask
  }
  if (options.closable !== false) {
    styleMask |= NSClosableWindowMask
  }
  if (options.resizable !== false) {
    styleMask |= NSResizableWindowMask
  }
  if (!useStandardWindow || options.transparent || options.frame === false) {
    styleMask |= NSTexturedBackgroundWindowMask
  }

  var panel = NSPanel.alloc().initWithContentRect_styleMask_backing_defer(
    cocoaBounds,
    styleMask,
    NSBackingStoreBuffered,
    true
  )

  // this would be nice but it's crashing on macOS 11.0
  // panel.releasedWhenClosed = true

  var wkwebviewConfig = WKWebViewConfiguration.alloc().init()
  var webView = WKWebView.alloc().initWithFrame_configuration(
    CGRectMake(0, 0, options.width || 800, options.height || 600),
    wkwebviewConfig
  )
  injectClientMessaging(webView)
  webView.setAutoresizingMask(NSViewWidthSizable | NSViewHeightSizable)

  buildBrowserAPI(browserWindow, panel, webView)
  buildWebAPI(browserWindow, panel, webView)
  setDelegates(browserWindow, panel, webView, options)

  if (options.windowType === 'desktop') {
    panel.setLevel(kCGDesktopWindowLevel - 1)
    // panel.setCanBecomeKeyWindow(false)
    panel.setCollectionBehavior(
      NSWindowCollectionBehaviorCanJoinAllSpaces |
        NSWindowCollectionBehaviorStationary |
        NSWindowCollectionBehaviorIgnoresCycle
    )
  }

  if (
    typeof options.minWidth !== 'undefined' ||
    typeof options.minHeight !== 'undefined'
  ) {
    browserWindow.setMinimumSize(options.minWidth || 0, options.minHeight || 0)
  }

  if (
    typeof options.maxWidth !== 'undefined' ||
    typeof options.maxHeight !== 'undefined'
  ) {
    browserWindow.setMaximumSize(
      options.maxWidth || 10000,
      options.maxHeight || 10000
    )
  }

  // if (options.focusable === false) {
  //   panel.setCanBecomeKeyWindow(false)
  // }

  if (options.transparent || options.frame === false) {
    panel.titlebarAppearsTransparent = true
    panel.titleVisibility = NSWindowTitleHidden
    panel.setOpaque(0)
    panel.isMovableByWindowBackground = true
    var toolbar2 = NSToolbar.alloc().initWithIdentifier(
      'titlebarStylingToolbar'
    )
    toolbar2.setShowsBaselineSeparator(false)
    panel.setToolbar(toolbar2)
  }

  if (options.titleBarStyle === 'hiddenInset') {
    var toolbar = NSToolbar.alloc().initWithIdentifier('titlebarStylingToolbar')
    toolbar.setShowsBaselineSeparator(false)
    panel.setToolbar(toolbar)
  }

  if (options.frame === false || !options.useContentSize) {
    browserWindow.setSize(width, height)
  }

  if (options.center) {
    browserWindow.center()
  }

  if (options.alwaysOnTop) {
    browserWindow.setAlwaysOnTop(true)
  }

  if (options.fullscreen) {
    browserWindow.setFullScreen(true)
  }
  browserWindow.setFullScreenable(!!options.fullscreenable)

  let title = options.title
  if (options.frame === false) {
    title = undefined
  } else if (
    typeof title === 'undefined' &&
    typeof __command !== 'undefined' &&
    __command.pluginBundle()
  ) {
    title = __command.pluginBundle().name()
  }

  if (title) {
    browserWindow.setTitle(title)
  }

  var backgroundColor = options.backgroundColor
  if (options.transparent) {
    backgroundColor = NSColor.clearColor()
  }
  if (!backgroundColor && options.frame === false && options.vibrancy) {
    backgroundColor = NSColor.clearColor()
  }

  browserWindow._setBackgroundColor(
    backgroundColor || NSColor.windowBackgroundColor()
  )

  if (options.hasShadow === false) {
    browserWindow.setHasShadow(false)
  }

  if (typeof options.opacity !== 'undefined') {
    browserWindow.setOpacity(options.opacity)
  }

  options.webPreferences = options.webPreferences || {}

  webView
    .configuration()
    .preferences()
    .setValue_forKey(
      options.webPreferences.devTools !== false,
      'developerExtrasEnabled'
    )
  webView
    .configuration()
    .preferences()
    .setValue_forKey(
      options.webPreferences.javascript !== false,
      'javaScriptEnabled'
    )
  webView
    .configuration()
    .preferences()
    .setValue_forKey(!!options.webPreferences.plugins, 'plugInsEnabled')
  webView
    .configuration()
    .preferences()
    .setValue_forKey(
      options.webPreferences.minimumFontSize || 0,
      'minimumFontSize'
    )

  if (options.webPreferences.zoomFactor) {
    webView.setMagnification(options.webPreferences.zoomFactor)
  }

  var contentView = panel.contentView()

  if (options.frame !== false) {
    webView.setFrame(contentView.bounds())
    contentView.addSubview(webView)
  } else {
    // In OSX 10.10, adding subviews to the root view for the NSView hierarchy
    // produces warnings. To eliminate the warnings, we resize the contentView
    // to fill the window, and add subviews to that.
    // http://crbug.com/380412
    contentView.setAutoresizingMask(NSViewWidthSizable | NSViewHeightSizable)
    fitSubviewToView(contentView, contentView.superview())

    webView.setFrame(contentView.bounds())
    contentView.addSubview(webView)

    // The fullscreen button should always be hidden for frameless window.
    if (panel.standardWindowButton(NSWindowFullScreenButton)) {
      panel.standardWindowButton(NSWindowFullScreenButton).setHidden(true)
    }

    if (!options.titleBarStyle || options.titleBarStyle === 'default') {
      // Hide the window buttons.
      panel.standardWindowButton(NSWindowZoomButton).setHidden(true)
      panel.standardWindowButton(NSWindowMiniaturizeButton).setHidden(true)
      panel.standardWindowButton(NSWindowCloseButton).setHidden(true)

      // Some third-party macOS utilities check the zoom button's enabled state to
      // determine whether to show custom UI on hover, so we disable it here to
      // prevent them from doing so in a frameless app window.
      panel.standardWindowButton(NSWindowZoomButton).setEnabled(false)
    }
  }

  if (options.vibrancy) {
    browserWindow.setVibrancy(options.vibrancy)
  }

  // Set maximizable state last to ensure zoom button does not get reset
  // by calls to other APIs.
  browserWindow.setMaximizable(options.maximizable !== false)

  panel.setHidesOnDeactivate(options.hidesOnDeactivate !== false)

  if (options.remembersWindowFrame) {
    panel.setFrameAutosaveName(identifier)
    panel.setFrameUsingName_force(panel.frameAutosaveName(), false)
  }

  if (options.acceptsFirstMouse) {
    browserWindow.on('focus', function (event) {
      if (event.type() === NSEventTypeLeftMouseDown) {
        browserWindow.webContents
          .executeJavaScript(dispatchFirstClick(webView, event))
          .catch(() => {})
      }
    })
  }

  executeJavaScript.injectScript(webView)
  movableArea.injectScript(webView)
  movableArea.setupHandler(browserWindow)

  if (options.show !== false) {
    browserWindow.show()
  }

  browserWindow.on('closed', function () {
    browserWindow._destroyed = true
    threadDictionary.removeObjectForKey(identifier)
    var observer = threadDictionary[identifier + '.themeObserver']
    if (observer) {
      NSApplication.sharedApplication().removeObserver_forKeyPath(
        observer,
        'effectiveAppearance'
      )
      threadDictionary.removeObjectForKey(identifier + '.themeObserver')
    }
    fiber.cleanup()
  })

  threadDictionary[identifier] = panel

  fiber.onCleanup(function () {
    if (!browserWindow._destroyed) {
      browserWindow.destroy()
    }
  })

  return browserWindow
}

BrowserWindow.fromId = function (identifier) {
  var threadDictionary = NSThread.mainThread().threadDictionary()

  if (threadDictionary[identifier]) {
    return BrowserWindow.fromPanel(threadDictionary[identifier], identifier)
  }

  return undefined
}

BrowserWindow.fromPanel = function (panel, identifier) {
  var browserWindow = new EventEmitter()
  browserWindow.id = identifier

  if (!panel || !panel.contentView) {
    throw new Error('needs to pass an NSPanel')
  }

  var webView = null
  var subviews = panel.contentView().subviews()
  for (var i = 0; i < subviews.length; i += 1) {
    if (
      !webView &&
      !subviews[i].isKindOfClass(WKInspectorWKWebView) &&
      subviews[i].isKindOfClass(WKWebView)
    ) {
      webView = subviews[i]
    }
  }

  if (!webView) {
    throw new Error('The panel needs to have a webview')
  }

  buildBrowserAPI(browserWindow, panel, webView)
  buildWebAPI(browserWindow, panel, webView)
  // FIXME: we should be able to provide the actual options here instead of
  // an empty object, but we can't persist them via NSThread.threadDictionary()
  // as it's not an Objective-C object
  setDelegates(browserWindow, panel, webView, {})

  return browserWindow
}

module.exports = BrowserWindow

},
/* vendor/sketch-module-web-view/lib/browser-api.js */ function (module, exports) {
function parseHexColor(color) {
  // Check the string for incorrect formatting.
  if (!color || color[0] !== '#') {
    if (
      color &&
      typeof color.isKindOfClass === 'function' &&
      color.isKindOfClass(NSColor)
    ) {
      return color
    }
    throw new Error(
      'Incorrect color formating. It should be an hex color: #RRGGBBAA'
    )
  }

  // append FF if alpha channel is not specified.
  var source = color.substr(1)
  if (source.length === 3) {
    source += 'F'
  } else if (source.length === 6) {
    source += 'FF'
  }
  // Convert the string from #FFF format to #FFFFFF format.
  var hex
  if (source.length === 4) {
    for (var i = 0; i < 4; i += 1) {
      hex += source[i]
      hex += source[i]
    }
  } else if (source.length === 8) {
    hex = source
  } else {
    return NSColor.whiteColor()
  }

  var r = parseInt(hex.slice(0, 2), 16) / 255
  var g = parseInt(hex.slice(2, 4), 16) / 255
  var b = parseInt(hex.slice(4, 6), 16) / 255
  var a = parseInt(hex.slice(6, 8), 16) / 255

  return NSColor.colorWithSRGBRed_green_blue_alpha(r, g, b, a)
}

module.exports = function (browserWindow, panel, webview) {
  // keep reference to the subviews
  browserWindow._panel = panel
  browserWindow._webview = webview
  browserWindow._destroyed = false

  browserWindow.destroy = function () {
    return panel.close()
  }

  browserWindow.close = function () {
    if (panel.delegate().utils && panel.delegate().utils.parentWindow) {
      var shouldClose = true
      browserWindow.emit('close', {
        get defaultPrevented() {
          return !shouldClose
        },
        preventDefault: function () {
          shouldClose = false
        },
      })
      if (shouldClose) {
        panel.delegate().utils.parentWindow.endSheet(panel)
      }
      return
    }

    if (!browserWindow.isClosable()) {
      return
    }

    panel.performClose(null)
  }

  function focus(focused) {
    if (!browserWindow.isVisible()) {
      return
    }
    if (focused) {
      NSApplication.sharedApplication().activateIgnoringOtherApps(true)
      panel.makeKeyAndOrderFront(null)
    } else {
      panel.orderBack(null)
      NSApp.mainWindow().makeKeyAndOrderFront(null)
    }
  }

  browserWindow.focus = focus.bind(this, true)
  browserWindow.blur = focus.bind(this, false)

  browserWindow.isFocused = function () {
    return panel.isKeyWindow()
  }

  browserWindow.isDestroyed = function () {
    return browserWindow._destroyed
  }

  browserWindow.show = function () {
    // This method is supposed to put focus on window, however if the app does not
    // have focus then "makeKeyAndOrderFront" will only show the window.
    NSApp.activateIgnoringOtherApps(true)

    if (panel.delegate().utils && panel.delegate().utils.parentWindow) {
      return panel.delegate().utils.parentWindow.beginSheet_completionHandler(
        panel,
        __mocha__.createBlock_function('v16@?0q8', function () {
          browserWindow.emit('closed')
        })
      )
    }

    return panel.makeKeyAndOrderFront(null)
  }

  browserWindow.showInactive = function () {
    return panel.orderFrontRegardless()
  }

  browserWindow.hide = function () {
    return panel.orderOut(null)
  }

  browserWindow.isVisible = function () {
    return panel.isVisible()
  }

  browserWindow.isModal = function () {
    return false
  }

  browserWindow.maximize = function () {
    if (!browserWindow.isMaximized()) {
      panel.zoom(null)
    }
  }
  browserWindow.unmaximize = function () {
    if (browserWindow.isMaximized()) {
      panel.zoom(null)
    }
  }

  browserWindow.isMaximized = function () {
    if ((panel.styleMask() & NSResizableWindowMask) !== 0) {
      return panel.isZoomed()
    }
    var rectScreen = NSScreen.mainScreen().visibleFrame()
    var rectWindow = panel.frame()
    return (
      rectScreen.origin.x == rectWindow.origin.x &&
      rectScreen.origin.y == rectWindow.origin.y &&
      rectScreen.size.width == rectWindow.size.width &&
      rectScreen.size.height == rectWindow.size.height
    )
  }

  browserWindow.minimize = function () {
    return panel.miniaturize(null)
  }

  browserWindow.restore = function () {
    return panel.deminiaturize(null)
  }

  browserWindow.isMinimized = function () {
    return panel.isMiniaturized()
  }

  browserWindow.setFullScreen = function (fullscreen) {
    if (fullscreen !== browserWindow.isFullscreen()) {
      panel.toggleFullScreen(null)
    }
  }

  browserWindow.isFullscreen = function () {
    return panel.styleMask() & NSFullScreenWindowMask
  }

  browserWindow.setAspectRatio = function (aspectRatio /* , extraSize */) {
    // Reset the behaviour to default if aspect_ratio is set to 0 or less.
    if (aspectRatio > 0.0) {
      panel.setAspectRatio(NSMakeSize(aspectRatio, 1.0))
    } else {
      panel.setResizeIncrements(NSMakeSize(1.0, 1.0))
    }
  }

  browserWindow.setBounds = function (bounds, animate) {
    if (!bounds) {
      return
    }

    // Do nothing if in fullscreen mode.
    if (browserWindow.isFullscreen()) {
      return
    }

    const newBounds = Object.assign(browserWindow.getBounds(), bounds)

    // TODO: Check size constraints since setFrame does not check it.
    // var size = bounds.size
    // size.SetToMax(GetMinimumSize());
    // gfx::Size max_size = GetMaximumSize();
    // if (!max_size.IsEmpty())
    //   size.SetToMin(max_size);

    var cocoaBounds = NSMakeRect(
      newBounds.x,
      0,
      newBounds.width,
      newBounds.height
    )
    // Flip Y coordinates based on the primary screen
    var screen = NSScreen.screens().firstObject()
    cocoaBounds.origin.y = NSHeight(screen.frame()) - newBounds.y

    panel.setFrame_display_animate(cocoaBounds, true, animate)
  }

  browserWindow.getBounds = function () {
    const cocoaBounds = panel.frame()
    var mainScreenRect = NSScreen.screens().firstObject().frame()
    return {
      x: cocoaBounds.origin.x,
      y: Math.round(NSHeight(mainScreenRect) - cocoaBounds.origin.y),
      width: cocoaBounds.size.width,
      height: cocoaBounds.size.height,
    }
  }

  browserWindow.setContentBounds = function (bounds, animate) {
    // TODO:
    browserWindow.setBounds(bounds, animate)
  }

  browserWindow.getContentBounds = function () {
    // TODO:
    return browserWindow.getBounds()
  }

  browserWindow.setSize = function (width, height, animate) {
    // TODO: handle resizing around center
    return browserWindow.setBounds({ width: width, height: height }, animate)
  }

  browserWindow.getSize = function () {
    var bounds = browserWindow.getBounds()
    return [bounds.width, bounds.height]
  }

  browserWindow.setContentSize = function (width, height, animate) {
    // TODO: handle resizing around center
    return browserWindow.setContentBounds(
      { width: width, height: height },
      animate
    )
  }

  browserWindow.getContentSize = function () {
    var bounds = browserWindow.getContentBounds()
    return [bounds.width, bounds.height]
  }

  browserWindow.setMinimumSize = function (width, height) {
    const minSize = CGSizeMake(width, height)
    panel.setContentMinSize(minSize)
  }

  browserWindow.getMinimumSize = function () {
    const size = panel.contentMinSize()
    return [size.width, size.height]
  }

  browserWindow.setMaximumSize = function (width, height) {
    const maxSize = CGSizeMake(width, height)
    panel.setContentMaxSize(maxSize)
  }

  browserWindow.getMaximumSize = function () {
    const size = panel.contentMaxSize()
    return [size.width, size.height]
  }

  browserWindow.setResizable = function (resizable) {
    return browserWindow._setStyleMask(resizable, NSResizableWindowMask)
  }

  browserWindow.isResizable = function () {
    return panel.styleMask() & NSResizableWindowMask
  }

  browserWindow.setMovable = function (movable) {
    return panel.setMovable(movable)
  }
  browserWindow.isMovable = function () {
    return panel.isMovable()
  }

  browserWindow.setMinimizable = function (minimizable) {
    return browserWindow._setStyleMask(minimizable, NSMiniaturizableWindowMask)
  }

  browserWindow.isMinimizable = function () {
    return panel.styleMask() & NSMiniaturizableWindowMask
  }

  browserWindow.setMaximizable = function (maximizable) {
    if (panel.standardWindowButton(NSWindowZoomButton)) {
      panel.standardWindowButton(NSWindowZoomButton).setEnabled(maximizable)
    }
  }

  browserWindow.isMaximizable = function () {
    return (
      panel.standardWindowButton(NSWindowZoomButton) &&
      panel.standardWindowButton(NSWindowZoomButton).isEnabled()
    )
  }

  browserWindow.setFullScreenable = function (fullscreenable) {
    browserWindow._setCollectionBehavior(
      fullscreenable,
      NSWindowCollectionBehaviorFullScreenPrimary
    )
    // On EL Capitan this flag is required to hide fullscreen button.
    browserWindow._setCollectionBehavior(
      !fullscreenable,
      NSWindowCollectionBehaviorFullScreenAuxiliary
    )
  }

  browserWindow.isFullScreenable = function () {
    var collectionBehavior = panel.collectionBehavior()
    return collectionBehavior & NSWindowCollectionBehaviorFullScreenPrimary
  }

  browserWindow.setClosable = function (closable) {
    browserWindow._setStyleMask(closable, NSClosableWindowMask)
  }

  browserWindow.isClosable = function () {
    return panel.styleMask() & NSClosableWindowMask
  }

  browserWindow.setAlwaysOnTop = function (top, level, relativeLevel) {
    var windowLevel = NSNormalWindowLevel
    var maxWindowLevel = CGWindowLevelForKey(kCGMaximumWindowLevelKey)
    var minWindowLevel = CGWindowLevelForKey(kCGMinimumWindowLevelKey)

    if (top) {
      if (level === 'normal') {
        windowLevel = NSNormalWindowLevel
      } else if (level === 'torn-off-menu') {
        windowLevel = NSTornOffMenuWindowLevel
      } else if (level === 'modal-panel') {
        windowLevel = NSModalPanelWindowLevel
      } else if (level === 'main-menu') {
        windowLevel = NSMainMenuWindowLevel
      } else if (level === 'status') {
        windowLevel = NSStatusWindowLevel
      } else if (level === 'pop-up-menu') {
        windowLevel = NSPopUpMenuWindowLevel
      } else if (level === 'screen-saver') {
        windowLevel = NSScreenSaverWindowLevel
      } else if (level === 'dock') {
        // Deprecated by macOS, but kept for backwards compatibility
        windowLevel = NSDockWindowLevel
      } else {
        windowLevel = NSFloatingWindowLevel
      }
    }

    var newLevel = windowLevel + (relativeLevel || 0)
    if (newLevel >= minWindowLevel && newLevel <= maxWindowLevel) {
      panel.setLevel(newLevel)
    } else {
      throw new Error(
        'relativeLevel must be between ' +
          minWindowLevel +
          ' and ' +
          maxWindowLevel
      )
    }
  }

  browserWindow.isAlwaysOnTop = function () {
    return panel.level() !== NSNormalWindowLevel
  }

  browserWindow.moveTop = function () {
    return panel.orderFrontRegardless()
  }

  browserWindow.center = function () {
    panel.center()
  }

  browserWindow.setPosition = function (x, y, animate) {
    return browserWindow.setBounds({ x: x, y: y }, animate)
  }

  browserWindow.getPosition = function () {
    var bounds = browserWindow.getBounds()
    return [bounds.x, bounds.y]
  }

  browserWindow.setTitle = function (title) {
    panel.setTitle(title)
  }

  browserWindow.getTitle = function () {
    return String(panel.title())
  }

  var attentionRequestId = 0
  browserWindow.flashFrame = function (flash) {
    if (flash) {
      attentionRequestId = NSApp.requestUserAttention(NSInformationalRequest)
    } else {
      NSApp.cancelUserAttentionRequest(attentionRequestId)
      attentionRequestId = 0
    }
  }

  browserWindow.getNativeWindowHandle = function () {
    return panel
  }

  browserWindow.getNativeWebViewHandle = function () {
    return webview
  }

  browserWindow.loadURL = function (url) {
    // When frameLocation is a file, prefix it with the Sketch Resources path
    if (/^(?!https?|file).*\.html?$/.test(url)) {
      if (typeof __command !== 'undefined' && __command.pluginBundle()) {
        url =
          'file://' + __command.pluginBundle().urlForResourceNamed(url).path()
      }
    }

    if (/^file:\/\/.*\.html?$/.test(url)) {
      // ensure URLs containing spaces are properly handled
      url = NSString.alloc().initWithString(url)
      url = url.stringByAddingPercentEncodingWithAllowedCharacters(
        NSCharacterSet.URLQueryAllowedCharacterSet()
      )
      webview.loadFileURL_allowingReadAccessToURL(
        NSURL.URLWithString(url),
        NSURL.URLWithString('file:///')
      )
      return
    }

    const properURL = NSURL.URLWithString(url)
    const urlRequest = NSURLRequest.requestWithURL(properURL)

    webview.loadRequest(urlRequest)
  }

  browserWindow.reload = function () {
    webview.reload()
  }

  browserWindow.setHasShadow = function (hasShadow) {
    return panel.setHasShadow(hasShadow)
  }

  browserWindow.hasShadow = function () {
    return panel.hasShadow()
  }

  browserWindow.setOpacity = function (opacity) {
    return panel.setAlphaValue(opacity)
  }

  browserWindow.getOpacity = function () {
    return panel.alphaValue()
  }

  browserWindow.setVisibleOnAllWorkspaces = function (visible) {
    return browserWindow._setCollectionBehavior(
      visible,
      NSWindowCollectionBehaviorCanJoinAllSpaces
    )
  }

  browserWindow.isVisibleOnAllWorkspaces = function () {
    var collectionBehavior = panel.collectionBehavior()
    return collectionBehavior & NSWindowCollectionBehaviorCanJoinAllSpaces
  }

  browserWindow.setIgnoreMouseEvents = function (ignore) {
    return panel.setIgnoresMouseEvents(ignore)
  }

  browserWindow.setContentProtection = function (enable) {
    panel.setSharingType(enable ? NSWindowSharingNone : NSWindowSharingReadOnly)
  }

  browserWindow.setAutoHideCursor = function (autoHide) {
    panel.setDisableAutoHideCursor(autoHide)
  }

  browserWindow.setVibrancy = function (type) {
    var effectView = browserWindow._vibrantView

    if (!type) {
      if (effectView == null) {
        return
      }

      effectView.removeFromSuperview()
      panel.setVibrantView(null)
      return
    }

    if (effectView == null) {
      var contentView = panel.contentView()
      effectView = NSVisualEffectView.alloc().initWithFrame(
        contentView.bounds()
      )
      browserWindow._vibrantView = effectView

      effectView.setAutoresizingMask(NSViewWidthSizable | NSViewHeightSizable)
      effectView.setBlendingMode(NSVisualEffectBlendingModeBehindWindow)
      effectView.setState(NSVisualEffectStateActive)
      effectView.setFrame(contentView.bounds())
      contentView.addSubview_positioned_relativeTo(
        effectView,
        NSWindowBelow,
        null
      )
    }

    var vibrancyType = NSVisualEffectMaterialLight

    if (type === 'appearance-based') {
      vibrancyType = NSVisualEffectMaterialAppearanceBased
    } else if (type === 'light') {
      vibrancyType = NSVisualEffectMaterialLight
    } else if (type === 'dark') {
      vibrancyType = NSVisualEffectMaterialDark
    } else if (type === 'titlebar') {
      vibrancyType = NSVisualEffectMaterialTitlebar
    } else if (type === 'selection') {
      vibrancyType = NSVisualEffectMaterialSelection
    } else if (type === 'menu') {
      vibrancyType = NSVisualEffectMaterialMenu
    } else if (type === 'popover') {
      vibrancyType = NSVisualEffectMaterialPopover
    } else if (type === 'sidebar') {
      vibrancyType = NSVisualEffectMaterialSidebar
    } else if (type === 'medium-light') {
      vibrancyType = NSVisualEffectMaterialMediumLight
    } else if (type === 'ultra-dark') {
      vibrancyType = NSVisualEffectMaterialUltraDark
    }

    effectView.setMaterial(vibrancyType)
  }

  browserWindow._setBackgroundColor = function (colorName) {
    var color = parseHexColor(colorName)
    webview.setValue_forKey(false, 'drawsBackground')
    panel.backgroundColor = color
  }

  browserWindow._invalidate = function () {
    panel.flushWindow()
    panel.contentView().setNeedsDisplay(true)
  }

  browserWindow._setStyleMask = function (on, flag) {
    var wasMaximizable = browserWindow.isMaximizable()
    if (on) {
      panel.setStyleMask(panel.styleMask() | flag)
    } else {
      panel.setStyleMask(panel.styleMask() & ~flag)
    }
    // Change style mask will make the zoom button revert to default, probably
    // a bug of Cocoa or macOS.
    browserWindow.setMaximizable(wasMaximizable)
  }

  browserWindow._setCollectionBehavior = function (on, flag) {
    var wasMaximizable = browserWindow.isMaximizable()
    if (on) {
      panel.setCollectionBehavior(panel.collectionBehavior() | flag)
    } else {
      panel.setCollectionBehavior(panel.collectionBehavior() & ~flag)
    }
    // Change collectionBehavior will make the zoom button revert to default,
    // probably a bug of Cocoa or macOS.
    browserWindow.setMaximizable(wasMaximizable)
  }

  browserWindow._showWindowButton = function (button) {
    var view = panel.standardWindowButton(button)
    view.superview().addSubview_positioned_relative(view, NSWindowAbove, null)
  }
}

},
/* vendor/sketch-module-web-view/lib/webview-api.js */ function (module, exports) {
var EventEmitter = require('events')
var executeJavaScript = __load(13)

// let's try to match https://github.com/electron/electron/blob/master/docs/api/web-contents.md
module.exports = function buildAPI(browserWindow, panel, webview) {
  var webContents = new EventEmitter()

  webContents.loadURL = browserWindow.loadURL

  webContents.loadFile = function (/* filePath */) {
    // TODO:
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }

  webContents.downloadURL = function (/* filePath */) {
    // TODO:
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }

  webContents.getURL = function () {
    return String(webview.URL())
  }

  webContents.getTitle = function () {
    return String(webview.title())
  }

  webContents.isDestroyed = function () {
    // TODO:
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }

  webContents.focus = browserWindow.focus
  webContents.isFocused = browserWindow.isFocused

  webContents.isLoading = function () {
    return !!webview.loading()
  }

  webContents.isLoadingMainFrame = function () {
    // TODO:
    return !!webview.loading()
  }

  webContents.isWaitingForResponse = function () {
    return !webview.loading()
  }

  webContents.stop = function () {
    webview.stopLoading()
  }
  webContents.reload = function () {
    webview.reload()
  }
  webContents.reloadIgnoringCache = function () {
    webview.reloadFromOrigin()
  }
  webContents.canGoBack = function () {
    return !!webview.canGoBack()
  }
  webContents.canGoForward = function () {
    return !!webview.canGoForward()
  }
  webContents.canGoToOffset = function (offset) {
    return !!webview.backForwardList().itemAtIndex(offset)
  }
  webContents.clearHistory = function () {
    // TODO:
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }
  webContents.goBack = function () {
    webview.goBack()
  }
  webContents.goForward = function () {
    webview.goForward()
  }
  webContents.goToIndex = function (index) {
    var backForwardList = webview.backForwardList()
    var backList = backForwardList.backList()
    var backListLength = backList.count()
    if (backListLength > index) {
      webview.loadRequest(NSURLRequest.requestWithURL(backList[index]))
      return
    }
    var forwardList = backForwardList.forwardList()
    if (forwardList.count() > index - backListLength) {
      webview.loadRequest(
        NSURLRequest.requestWithURL(forwardList[index - backListLength])
      )
      return
    }
    throw new Error('Cannot go to index ' + index)
  }
  webContents.goToOffset = function (offset) {
    if (!webContents.canGoToOffset(offset)) {
      throw new Error('Cannot go to offset ' + offset)
    }
    webview.loadRequest(
      NSURLRequest.requestWithURL(webview.backForwardList().itemAtIndex(offset))
    )
  }
  webContents.isCrashed = function () {
    // TODO:
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }
  webContents.setUserAgent = function (/* userAgent */) {
    // TODO:
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }
  webContents.getUserAgent = function () {
    const userAgent = webview.customUserAgent()
    return userAgent ? String(userAgent) : undefined
  }
  webContents.insertCSS = function (css) {
    var source =
      "var style = document.createElement('style'); style.innerHTML = " +
      css.replace(/"/, '\\"') +
      '; document.head.appendChild(style);'
    var script =
      WKUserScript.alloc().initWithSource_injectionTime_forMainFrameOnly(
        source,
        0,
        true
      )
    webview.configuration().userContentController().addUserScript(script)
  }
  webContents.insertJS = function (source) {
    var script =
      WKUserScript.alloc().initWithSource_injectionTime_forMainFrameOnly(
        source,
        0,
        true
      )
    webview.configuration().userContentController().addUserScript(script)
  }
  webContents.executeJavaScript = executeJavaScript(webview, browserWindow)
  webContents.setIgnoreMenuShortcuts = function () {
    // TODO:??
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }
  webContents.setAudioMuted = function (/* muted */) {
    // TODO:??
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }
  webContents.isAudioMuted = function () {
    // TODO:??
    console.warn(
      'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
    )
  }
  webContents.setZoomFactor = function (factor) {
    webview.setMagnification_centeredAtPoint(factor, CGPointMake(0, 0))
  }
  webContents.getZoomFactor = function (callback) {
    callback(Number(webview.magnification()))
  }
  webContents.setZoomLevel = function (level) {
    webContents.setZoomFactor(Math.pow(1.2, level))
  }
  webContents.getZoomLevel = function (callback) {
    callback(Math.log(Number(webview.magnification())) / Math.log(1.2))
  }
  webContents.setVisualZoomLevelLimits =
    function (/* minimumLevel, maximumLevel */) {
      // TODO:??
      console.warn(
        'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
      )
    }
  webContents.setLayoutZoomLevelLimits =
    function (/* minimumLevel, maximumLevel */) {
      // TODO:??
      console.warn(
        'Not implemented yet, please open a PR on https://github.com/skpm/sketch-module-web-view :)'
      )
    }

  // TODO:
  // webContents.undo = function() {
  //   webview.undoManager().undo()
  // }
  // webContents.redo = function() {
  //   webview.undoManager().redo()
  // }
  // webContents.cut = webview.cut
  // webContents.copy = webview.copy
  // webContents.paste = webview.paste
  // webContents.pasteAndMatchStyle = webview.pasteAsRichText
  // webContents.delete = webview.delete
  // webContents.replace = webview.replaceSelectionWithText

  webContents.send = function () {
    const script =
      'window.postMessage({' +
      'isSketchMessage: true,' +
      "origin: '" +
      String(__command.identifier()) +
      "'," +
      'args: ' +
      JSON.stringify([].slice.call(arguments)) +
      '}, "*")'
    webview.evaluateJavaScript_completionHandler(script, null)
  }

  webContents.getNativeWebview = function () {
    return webview
  }

  browserWindow.webContents = webContents
}

},
/* vendor/sketch-module-web-view/lib/execute-javascript.js */ function (module, exports) {
var CONSTANTS = __load(14)

module.exports = function (webview, browserWindow) {
  function executeJavaScript(script, userGesture, callback) {
    if (typeof userGesture === 'function') {
      callback = userGesture
      userGesture = false
    }
    var fiber = coscript.createFiber()

    // if the webview is not ready yet, defer the execution until it is
    if (
      webview.navigationDelegate().state &&
      webview.navigationDelegate().state.wasReady == 0
    ) {
      return new Promise(function (resolve, reject) {
        browserWindow.once('ready-to-show', function () {
          executeJavaScript(script, userGesture, callback)
            .then(resolve)
            .catch(reject)
          fiber.cleanup()
        })
      })
    }

    return new Promise(function (resolve, reject) {
      var requestId = Math.random()

      browserWindow.webContents.on(
        CONSTANTS.EXECUTE_JAVASCRIPT_SUCCESS + requestId,
        function (res) {
          try {
            if (callback) {
              callback(null, res)
            }
            resolve(res)
          } catch (err) {
            reject(err)
          }
          fiber.cleanup()
        }
      )
      browserWindow.webContents.on(
        CONSTANTS.EXECUTE_JAVASCRIPT_ERROR + requestId,
        function (err) {
          try {
            if (callback) {
              callback(err)
              resolve()
            } else {
              reject(err)
            }
          } catch (err2) {
            reject(err2)
          }
          fiber.cleanup()
        }
      )

      webview.evaluateJavaScript_completionHandler(
        module.exports.wrapScript(script, requestId),
        null
      )
    })
  }

  return executeJavaScript
}

module.exports.wrapScript = function (script, requestId) {
  return (
    'window.' +
    CONSTANTS.EXECUTE_JAVASCRIPT +
    '(' +
    requestId +
    ', ' +
    JSON.stringify(script) +
    ')'
  )
}

module.exports.injectScript = function (webView) {
  var source =
    'window.' +
    CONSTANTS.EXECUTE_JAVASCRIPT +
    ' = function(id, script) {' +
    '  try {' +
    '    var res = eval(script);' +
    '    if (res && typeof res.then === "function" && typeof res.catch === "function") {' +
    '      res.then(function (res2) {' +
    '        window.postMessage("' +
    CONSTANTS.EXECUTE_JAVASCRIPT_SUCCESS +
    '" + id, res2);' +
    '      })' +
    '      .catch(function (err) {' +
    '        window.postMessage("' +
    CONSTANTS.EXECUTE_JAVASCRIPT_ERROR +
    '" + id, err);' +
    '      })' +
    '    } else {' +
    '      window.postMessage("' +
    CONSTANTS.EXECUTE_JAVASCRIPT_SUCCESS +
    '" + id, res);' +
    '    }' +
    '  } catch (err) {' +
    '    window.postMessage("' +
    CONSTANTS.EXECUTE_JAVASCRIPT_ERROR +
    '" + id, err);' +
    '  }' +
    '}'
  var script =
    WKUserScript.alloc().initWithSource_injectionTime_forMainFrameOnly(
      source,
      0,
      true
    )
  webView.configuration().userContentController().addUserScript(script)
}

},
/* vendor/sketch-module-web-view/lib/constants.js */ function (module, exports) {
module.exports = {
  JS_BRIDGE: '__skpm_sketchBridge',
  JS_BRIDGE_RESULT_SUCCESS: '__skpm_sketchBridge_success',
  JS_BRIDGE_RESULT_ERROR: '__skpm_sketchBridge_error',
  START_MOVING_WINDOW: '__skpm_startMovingWindow',
  EXECUTE_JAVASCRIPT: '__skpm_executeJS',
  EXECUTE_JAVASCRIPT_SUCCESS: '__skpm_executeJS_success_',
  EXECUTE_JAVASCRIPT_ERROR: '__skpm_executeJS_error_',
}

},
/* vendor/sketch-module-web-view/lib/fitSubview.js */ function (module, exports) {
function addEdgeConstraint(edge, subview, view, constant) {
  view.addConstraint(
    NSLayoutConstraint.constraintWithItem_attribute_relatedBy_toItem_attribute_multiplier_constant(
      subview,
      edge,
      NSLayoutRelationEqual,
      view,
      edge,
      1,
      constant
    )
  )
}
module.exports = function fitSubviewToView(subview, view, constants) {
  constants = constants || []
  subview.setTranslatesAutoresizingMaskIntoConstraints(false)

  addEdgeConstraint(NSLayoutAttributeLeft, subview, view, constants[0] || 0)
  addEdgeConstraint(NSLayoutAttributeTop, subview, view, constants[1] || 0)
  addEdgeConstraint(NSLayoutAttributeRight, subview, view, constants[2] || 0)
  addEdgeConstraint(NSLayoutAttributeBottom, subview, view, constants[3] || 0)
}

},
/* vendor/sketch-module-web-view/lib/dispatch-first-click.js */ function (module, exports) {
var tagsToFocus =
  '["text", "textarea", "date", "datetime-local", "email", "number", "month", "password", "search", "tel", "time", "url", "week" ]'

module.exports = function (webView, event) {
  var point = webView.convertPoint_fromView(event.locationInWindow(), null)
  return (
    'var el = document.elementFromPoint(' + // get the DOM element that match the event
    point.x +
    ', ' +
    point.y +
    '); ' +
    'if (el && el.tagName === "SELECT") {' + // select needs special handling
    '  var event = document.createEvent("MouseEvents");' +
    '  event.initMouseEvent("mousedown", true, true, window);' +
    '  el.dispatchEvent(event);' +
    '} else if (el && ' + // some tags need to be focused instead of clicked
    tagsToFocus +
    '.indexOf(el.type) >= 0 && ' +
    'el.focus' +
    ') {' +
    'el.focus();' + // so focus them
    '} else if (el) {' +
    'el.dispatchEvent(new Event("click", {bubbles: true}))' + // click the others
    '}'
  )
}

},
/* vendor/sketch-module-web-view/lib/inject-client-messaging.js */ function (module, exports) {
var CONSTANTS = __load(14)

module.exports = function (webView) {
  var source =
    'window.originalPostMessage = window.postMessage;' +
    'window.postMessage = function(actionName) {' +
    '  if (!actionName) {' +
    "    throw new Error('missing action name')" +
    '  }' +
    '  var id = String(Math.random()).replace(".", "");' +
    '    var args = [].slice.call(arguments);' +
    '    args.unshift(id);' +
    '  return new Promise(function (resolve, reject) {' +
    '    window["' +
    CONSTANTS.JS_BRIDGE_RESULT_SUCCESS +
    '" + id] = resolve;' +
    '    window["' +
    CONSTANTS.JS_BRIDGE_RESULT_ERROR +
    '" + id] = reject;' +
    '    window.webkit.messageHandlers.' +
    CONSTANTS.JS_BRIDGE +
    '.postMessage(JSON.stringify(args));' +
    '  });' +
    '}'
  var script =
    WKUserScript.alloc().initWithSource_injectionTime_forMainFrameOnly(
      source,
      0,
      true
    )
  webView.configuration().userContentController().addUserScript(script)
}

},
/* vendor/sketch-module-web-view/lib/movable-area.js */ function (module, exports) {
var CONSTANTS = __load(14)

module.exports.injectScript = function (webView) {
  var source =
    '(function () {' +
    "document.addEventListener('mousedown', onMouseDown);" +
    '' +
    'function shouldDrag(target) {' +
    '  if (!target || (target.dataset || {}).appRegion === "no-drag") { return false }' +
    '  if ((target.dataset || {}).appRegion === "drag") { return true }' +
    '  return shouldDrag(target.parentElement)' +
    '};' +
    '' +
    'function onMouseDown(e) {' +
    '  if (e.button !== 0 || !shouldDrag(e.target)) { return }' +
    '  window.postMessage("' +
    CONSTANTS.START_MOVING_WINDOW +
    '");' +
    '};' +
    '})()'
  var script =
    WKUserScript.alloc().initWithSource_injectionTime_forMainFrameOnly(
      source,
      0,
      true
    )
  webView.configuration().userContentController().addUserScript(script)
}

module.exports.setupHandler = function (browserWindow) {
  var initialMouseLocation = null
  var initialWindowPosition = null
  var interval = null

  function moveWindow() {
    // if the user released the button, stop moving the window
    if (!initialWindowPosition || NSEvent.pressedMouseButtons() !== 1) {
      clearInterval(interval)
      initialMouseLocation = null
      initialWindowPosition = null
      return
    }

    var mouse = NSEvent.mouseLocation()
    browserWindow.setPosition(
      initialWindowPosition.x + (mouse.x - initialMouseLocation.x),
      initialWindowPosition.y + (initialMouseLocation.y - mouse.y), // y is inverted
      false
    )
  }

  browserWindow.webContents.on(CONSTANTS.START_MOVING_WINDOW, function () {
    initialMouseLocation = NSEvent.mouseLocation()
    var position = browserWindow.getPosition()
    initialWindowPosition = {
      x: position[0],
      y: position[1],
    }

    interval = setInterval(moveWindow, 1000 / 60) // 60 fps
  })
}

},
/* vendor/sketch-module-web-view/lib/set-delegates.js */ function (module, exports) {
var ObjCClass = __load(20)
var parseWebArguments = __load(21)
var CONSTANTS = __load(14)

// We create one ObjC class for ourselves here
var WindowDelegateClass
var NavigationDelegateClass
var WebScriptHandlerClass
var ThemeObserverClass

// TODO: events
// - 'page-favicon-updated'
// - 'new-window'
// - 'did-navigate-in-page'
// - 'will-prevent-unload'
// - 'crashed'
// - 'unresponsive'
// - 'responsive'
// - 'destroyed'
// - 'before-input-event'
// - 'certificate-error'
// - 'found-in-page'
// - 'media-started-playing'
// - 'media-paused'
// - 'did-change-theme-color'
// - 'update-target-url'
// - 'cursor-changed'
// - 'context-menu'
// - 'select-bluetooth-device'
// - 'paint'
// - 'console-message'

module.exports = function (browserWindow, panel, webview, options) {
  if (!ThemeObserverClass) {
    ThemeObserverClass = new ObjCClass({
      utils: null,

      'observeValueForKeyPath:ofObject:change:context:': function (
        keyPath,
        object,
        change
      ) {
        const newAppearance = change[NSKeyValueChangeNewKey]
        const isDark =
          String(
            newAppearance.bestMatchFromAppearancesWithNames([
              'NSAppearanceNameAqua',
              'NSAppearanceNameDarkAqua',
            ])
          ) === 'NSAppearanceNameDarkAqua'

        this.utils.executeJavaScript(
          "document.body.classList.remove('__skpm-" +
            (isDark ? 'light' : 'dark') +
            "'); document.body.classList.add('__skpm-" +
            (isDark ? 'dark' : 'light') +
            "')"
        )
      },
    })
  }

  if (!WindowDelegateClass) {
    WindowDelegateClass = new ObjCClass({
      utils: null,
      panel: null,

      'windowDidResize:': function () {
        this.utils.emit('resize')
      },

      'windowDidMiniaturize:': function () {
        this.utils.emit('minimize')
      },

      'windowDidDeminiaturize:': function () {
        this.utils.emit('restore')
      },

      'windowDidEnterFullScreen:': function () {
        this.utils.emit('enter-full-screen')
      },

      'windowDidExitFullScreen:': function () {
        this.utils.emit('leave-full-screen')
      },

      'windowDidMove:': function () {
        this.utils.emit('move')
        this.utils.emit('moved')
      },

      'windowShouldClose:': function () {
        var shouldClose = 1
        this.utils.emit('close', {
          get defaultPrevented() {
            return !shouldClose
          },
          preventDefault: function () {
            shouldClose = 0
          },
        })
        return shouldClose
      },

      'windowWillClose:': function () {
        this.utils.emit('closed')
      },

      'windowDidBecomeKey:': function () {
        this.utils.emit('focus', this.panel.currentEvent())
      },

      'windowDidResignKey:': function () {
        this.utils.emit('blur')
      },
    })
  }

  if (!NavigationDelegateClass) {
    NavigationDelegateClass = new ObjCClass({
      state: {
        wasReady: 0,
      },
      utils: null,

      // // Called when the web view begins to receive web content.
      'webView:didCommitNavigation:': function (webView) {
        this.utils.emit('will-navigate', {}, String(String(webView.URL())))
      },

      // // Called when web content begins to load in a web view.
      'webView:didStartProvisionalNavigation:': function () {
        this.utils.emit('did-start-navigation')
        this.utils.emit('did-start-loading')
      },

      // Called when a web view receives a server redirect.
      'webView:didReceiveServerRedirectForProvisionalNavigation:': function () {
        this.utils.emit('did-get-redirect-request')
      },

      // // Called when the web view needs to respond to an authentication challenge.
      // 'webView:didReceiveAuthenticationChallenge:completionHandler:': function(
      //   webView,
      //   challenge,
      //   completionHandler
      // ) {
      //   function callback(username, password) {
      //     completionHandler(
      //       0,
      //       NSURLCredential.credentialWithUser_password_persistence(
      //         username,
      //         password,
      //         1
      //       )
      //     )
      //   }
      //   var protectionSpace = challenge.protectionSpace()
      //   this.utils.emit(
      //     'login',
      //     {},
      //     {
      //       method: String(protectionSpace.authenticationMethod()),
      //       url: 'not implemented', // TODO:
      //       referrer: 'not implemented', // TODO:
      //     },
      //     {
      //       isProxy: !!protectionSpace.isProxy(),
      //       scheme: String(protectionSpace.protocol()),
      //       host: String(protectionSpace.host()),
      //       port: Number(protectionSpace.port()),
      //       realm: String(protectionSpace.realm()),
      //     },
      //     callback
      //   )
      // },

      // Called when an error occurs during navigation.
      // 'webView:didFailNavigation:withError:': function(
      //   webView,
      //   navigation,
      //   error
      // ) {},

      // Called when an error occurs while the web view is loading content.
      'webView:didFailProvisionalNavigation:withError:': function (
        webView,
        navigation,
        error
      ) {
        this.utils.emit('did-fail-load', error)
      },

      // Called when the navigation is complete.
      'webView:didFinishNavigation:': function () {
        if (this.state.wasReady == 0) {
          this.state.wasReady = 1
          this.utils.emitBrowserEvent('ready-to-show')
        }
        this.utils.emit('did-navigate')
        this.utils.emit('did-frame-navigate')
        this.utils.emit('did-stop-loading')
        this.utils.emit('did-finish-load')
        this.utils.emit('did-frame-finish-load')
      },

      // Called when the web view’s web content process is terminated.
      'webViewWebContentProcessDidTerminate:': function () {
        this.utils.emit('dom-ready')
      },

      // Decides whether to allow or cancel a navigation.
      // webView:decidePolicyForNavigationAction:decisionHandler:

      // Decides whether to allow or cancel a navigation after its response is known.
      // webView:decidePolicyForNavigationResponse:decisionHandler:
    })
  }

  if (!WebScriptHandlerClass) {
    WebScriptHandlerClass = new ObjCClass({
      utils: null,
      'userContentController:didReceiveScriptMessage:': function (_, message) {
        var args = this.utils.parseWebArguments(String(message.body()))
        if (!args) {
          return
        }
        if (!args[0] || typeof args[0] !== 'string') {
          return
        }
        args[0] = String(args[0])

        this.utils.emit.apply(this, args)
      },
    })
  }

  var themeObserver = ThemeObserverClass.new({
    utils: {
      executeJavaScript(script) {
        webview.evaluateJavaScript_completionHandler(script, null)
      },
    },
  })

  var script =
    WKUserScript.alloc().initWithSource_injectionTime_forMainFrameOnly(
      "document.addEventListener('DOMContentLoaded', function() { document.body.classList.add('__skpm-" +
        (typeof MSTheme !== 'undefined' && MSTheme.sharedTheme().isDark()
          ? 'dark'
          : 'light') +
        "') }, false)",
      0,
      true
    )
  webview.configuration().userContentController().addUserScript(script)

  NSApplication.sharedApplication().addObserver_forKeyPath_options_context(
    themeObserver,
    'effectiveAppearance',
    NSKeyValueObservingOptionNew,
    null
  )

  var threadDictionary = NSThread.mainThread().threadDictionary()
  threadDictionary[browserWindow.id + '.themeObserver'] = themeObserver

  var navigationDelegate = NavigationDelegateClass.new({
    utils: {
      setTitle: browserWindow.setTitle.bind(browserWindow),
      emitBrowserEvent() {
        try {
          browserWindow.emit.apply(browserWindow, arguments)
        } catch (err) {
          if (
            typeof process !== 'undefined' &&
            process.listenerCount &&
            process.listenerCount('uncaughtException')
          ) {
            process.emit('uncaughtException', err, 'uncaughtException')
          } else {
            console.error(err)
            throw err
          }
        }
      },
      emit() {
        try {
          browserWindow.webContents.emit.apply(
            browserWindow.webContents,
            arguments
          )
        } catch (err) {
          if (
            typeof process !== 'undefined' &&
            process.listenerCount &&
            process.listenerCount('uncaughtException')
          ) {
            process.emit('uncaughtException', err, 'uncaughtException')
          } else {
            console.error(err)
            throw err
          }
        }
      },
    },
    state: {
      wasReady: 0,
    },
  })

  webview.setNavigationDelegate(navigationDelegate)

  var webScriptHandler = WebScriptHandlerClass.new({
    utils: {
      emit(id, type) {
        if (!type) {
          webview.evaluateJavaScript_completionHandler(
            CONSTANTS.JS_BRIDGE_RESULT_SUCCESS + id + '()',
            null
          )
          return
        }

        var args = []
        for (var i = 2; i < arguments.length; i += 1) args.push(arguments[i])

        var listeners = browserWindow.webContents.listeners(type)

        Promise.all(
          listeners.map(function (l) {
            return Promise.resolve().then(function () {
              return l.apply(l, args)
            })
          })
        )
          .then(function (res) {
            webview.evaluateJavaScript_completionHandler(
              CONSTANTS.JS_BRIDGE_RESULT_SUCCESS +
                id +
                '(' +
                JSON.stringify(res) +
                ')',
              null
            )
          })
          .catch(function (err) {
            webview.evaluateJavaScript_completionHandler(
              CONSTANTS.JS_BRIDGE_RESULT_ERROR +
                id +
                '(' +
                JSON.stringify(err) +
                ')',
              null
            )
          })
      },
      parseWebArguments: parseWebArguments,
    },
  })

  webview
    .configuration()
    .userContentController()
    .addScriptMessageHandler_name(webScriptHandler, CONSTANTS.JS_BRIDGE)

  var utils = {
    emit() {
      try {
        browserWindow.emit.apply(browserWindow, arguments)
      } catch (err) {
        if (
          typeof process !== 'undefined' &&
          process.listenerCount &&
          process.listenerCount('uncaughtException')
        ) {
          process.emit('uncaughtException', err, 'uncaughtException')
        } else {
          console.error(err)
          throw err
        }
      }
    },
  }
  if (options.modal) {
    // find the window of the document
    var msdocument
    if (options.parent.type === 'Document') {
      msdocument = options.parent.sketchObject
    } else {
      msdocument = options.parent
    }
    if (msdocument && String(msdocument.class()) === 'MSDocumentData') {
      // we only have an MSDocumentData instead of a MSDocument
      // let's try to get back to the MSDocument
      msdocument = msdocument.delegate()
    }
    utils.parentWindow = msdocument.windowForSheet()
  }

  var windowDelegate = WindowDelegateClass.new({
    utils: utils,
    panel: panel,
  })

  panel.setDelegate(windowDelegate)
}

},
/* vendor/mocha-js-delegate/index.js */ function (module, exports) {
/* globals MOClassDescription, NSObject, NSSelectorFromString, NSClassFromString, MOPropertyDescription */

module.exports = function MochaDelegate(definition, superclass) {
  var uniqueClassName =
    'MochaJSDelegate_DynamicClass_' + NSUUID.UUID().UUIDString()

  var delegateClassDesc = MOClassDescription.allocateDescriptionForClassWithName_superclass_(
    uniqueClassName,
    superclass || NSObject
  )

  // Storage
  var handlers = {}
  var ivars = {}

  // Define an instance method
  function setHandlerForSelector(selectorString, func) {
    var handlerHasBeenSet = selectorString in handlers
    var selector = NSSelectorFromString(selectorString)

    handlers[selectorString] = func

    /*
      For some reason, Mocha acts weird about arguments: https://github.com/logancollins/Mocha/issues/28
      We have to basically create a dynamic handler with a likewise dynamic number of predefined arguments.
    */
    if (!handlerHasBeenSet) {
      var args = []
      var regex = /:/g
      while (regex.exec(selectorString)) {
        args.push('arg' + args.length)
      }

      // eslint-disable-next-line no-eval
      var dynamicFunction = eval(
        '(function (' +
          args.join(', ') +
          ') { return handlers[selectorString].apply(this, arguments); })'
      )

      delegateClassDesc.addInstanceMethodWithSelector_function(
        selector,
        dynamicFunction
      )
    }
  }

  // define a property
  function setIvar(key, value) {
    var ivarHasBeenSet = key in handlers

    ivars[key] = value

    if (!ivarHasBeenSet) {
      delegateClassDesc.addInstanceVariableWithName_typeEncoding(key, '@')
      var description = MOPropertyDescription.new()
      description.name = key
      description.typeEncoding = '@'
      description.weak = true
      description.ivarName = key
      delegateClassDesc.addProperty(description)
    }
  }

  this.getClass = function() {
    return NSClassFromString(uniqueClassName)
  }

  this.getClassInstance = function(instanceVariables) {
    var instance = NSClassFromString(uniqueClassName).new()
    Object.keys(ivars).forEach(function(key) {
      instance[key] = ivars[key]
    })
    Object.keys(instanceVariables || {}).forEach(function(key) {
      instance[key] = instanceVariables[key]
    })
    return instance
  }
  // alias
  this.new = this.getClassInstance

  // Convenience
  if (typeof definition === 'object') {
    Object.keys(definition).forEach(
      function(key) {
        if (typeof definition[key] === 'function') {
          setHandlerForSelector(key, definition[key])
        } else {
          setIvar(key, definition[key])
        }
      }
    )
  }

  delegateClassDesc.registerClass()
}

},
/* vendor/sketch-module-web-view/lib/parseWebArguments.js */ function (module, exports) {
module.exports = function (webArguments) {
  var args = null
  try {
    args = JSON.parse(webArguments)
  } catch (e) {
    // malformed arguments
  }

  if (
    !args ||
    !args.constructor ||
    args.constructor !== Array ||
    args.length == 0
  ) {
    return null
  }

  return args
}

},
/* src/sketch/selftest.js */ function (module, exports) {
// Checks the plugin inside the real app, in a new scratch document. Nothing of yours is touched.
var G = __load(2);
module.exports = function (env, makeDims, UI, win, timer) {
  var fiber = typeof coscript !== 'undefined' ? coscript.createFiber() : null; // keeps the script alive between the undo checks
  var sketch = env.sketch, S = env.Settings, res = [], doc = new sketch.Document(), page = doc.selectedPage || doc.pages[0], picked = [];
  var dir = String(NSHomeDirectory()) + '/Library/Caches/home-dimensions-selftest';
  var keep = { defaults: S.settingForKey('defaults'), presets: S.settingForKey('presets') };
  var H = makeDims(Object.assign({}, env, { doc: function () { return doc; }, selection: function () { return picked; }, select: function (d, l) { picked = l; } }));
  function t(name, f) { try { var r = f(); res.push({ name: name, ok: r === true, detail: r === true ? '' : JSON.stringify(r) }); } catch (e) { res.push({ name: name, ok: false, detail: String(e) + ' ' + String(e.stack || '').slice(0, 400) }); } }
  function rect(p, x, y, w, h, o) { var r = new sketch.ShapePath(Object.assign({ parent: p, frame: { x: x, y: y, width: w, height: h } }, o || {})); r.style.fills = [{ color: '#e8e4dc', fillType: 'Color' }]; r.style.borders = [{ color: '#444444', thickness: 2, fillType: 'Color' }]; return r; }
  function act(a, p, sel) { if (sel) picked = sel; var r = H.act(a, p || {}); if (!r.ok) throw new Error(a + ': ' + r.message); return r; }
  function labels() { return [].concat.apply([], H.dimsOn(page).map(function (d) { return d.layers.filter(function (l) { return l.type === 'Text'; }).map(function (l) { return l.text; }); })).sort(); }
  function has() { var l = labels(), want = [].slice.call(arguments); return want.every(function (w) { return l.indexOf(w) >= 0; }) || l; }
  function boxes() { return H.dimsOn(page).map(function (d) { var f = d.frame; return [f.x, f.y, f.width, f.height].map(function (n) { return Math.round(n * 2) / 2; }); }); }
  NSFileManager.defaultManager().createDirectoryAtPath_withIntermediateDirectories_attributes_error(dir, true, null, null);
  try {
    S.setSettingForKey('defaults', undefined);
    var plan = new sketch.Group.Frame({ name: 'Self-test plan', parent: page, frame: { x: 0, y: 0, width: 1000, height: 800 } });
    var room = rect(plan, 200, 200, 500, 400, { name: 'Room' }), sofa = rect(plan, 260, 260, 180, 80, { name: 'Sofa' }), table = rect(plan, 520, 420, 90, 90, { name: 'Table' });
    t('width and height', function () { act('measure', { what: 'both' }, [room]); return has('500 cm', '400 cm'); });
    t('gap', function () { act('gap', {}, [sofa, table]); return has('80 cm'); });
    t('area', function () { act('area', {}, [room]); return has('20 m²'); });
    t('line to dimension', function () { var l = sketch.ShapePath.fromSVGPath('M200 700 L500 700'); l.parent = plan; act('convert', {}, [l]); return has('300 cm'); });
    t('rotated layer', function () { var r = rect(plan, 760, 300, 150, 60); r.transform.rotation = 30; act('measure', { what: 'width' }, [r]); return has('150 cm'); });
    t('dimension groups fit their contents', function () { return H.dimsOn(page).every(function (d) { return d.frame.width < 700 && d.frame.height < 700 && d.frame.width > 1; }) || boxes(); });
    t('dimension line is where it should be', function () { var d = H.dimsOn(page)[0], l = d.layers.filter(function (x) { return x.name === 'Dimension line'; })[0], p = G.parsePath(l.getSVGPath())[0].start, y = p.y + d.frame.y, x = p.x + d.frame.x; return Math.abs(y - 180) < 1 || Math.abs(x - 180) < 1 || Math.abs(y - 620) < 1 || Math.abs(x - 720) < 1 || [x, y]; });
    t('update twice gives the same result', function () { act('update', { scope: 'document' }); var a = JSON.stringify(boxes()); act('update', { scope: 'document' }); return a === JSON.stringify(boxes()) || [a, boxes()]; });
    t('manual move survives', function () { var d = H.dimsOn(page)[0]; d.frame.x += 12; d.frame.y += 12; act('update', { scope: 'document' }); return !!H.data(d).manual || !!H.data(d).pts; });
    t('units change labels', function () { act('units', { scale: { value: 1, unit: 'cm' }, units: Object.assign({}, H.state().units, { unit: 'm', decimals: 2 }) }); return has('5 m', '4 m', '0.8 m'); });
    t('settings saved in document', function () { return S.documentSettingForKey(doc, 'settings').units.unit === 'm'; });
    t('deleted source', function () { table.remove(); return /source is gone/.test(act('update', { scope: 'document' }).message); });
    t('export', function () { sketch.export(plan, { formats: 'png', scales: '1', output: dir, filename: 'plan.png', overwriting: true }); return !!NSFileManager.defaultManager().fileExistsAtPath(dir + '/plan.png'); });
  } catch (e) { res.push({ name: 'setup', ok: false, detail: String(e) }); }
  finally { restore(); }
  function restore() { S.setSettingForKey('defaults', keep.defaults); S.setSettingForKey('presets', keep.presets); }

  // Undo can only be checked after each action has really ended, so these run one after another
  var um, before, steps = [], fresh;
  function snap() { return JSON.stringify([page.layers.length, H.dimsOn(page).length, labels(), H.state().scale]); }
  function undoStep(name, go) {
    steps.push(function () { before = snap(); try { go(); } catch (e) { res.push({ name: name, ok: false, detail: String(e) }); before = null; } });
    steps.push(function () { if (before !== null) { if (snap() === before) { res.push({ name: name, ok: false, detail: 'the action changed nothing' }); before = null; } else um.undo(); } });
    steps.push(function () { if (before !== null) t(name, function () { return snap() === before || ['expected', before, 'got', snap()]; }); });
  }
  steps.push(function () { um = doc.sketchObject.undoManager(); fresh = rect(page, 1200, 0, 300, 200, { name: 'Undo test' }); });
  undoStep('one undo removes width and height together', function () { act('measure', { what: 'both' }, [fresh]); });
  undoStep('one undo restores units and all labels', function () { var u = H.state().units; act('units', { scale: { value: 2, unit: 'cm' }, units: u }); });
  undoStep('one undo brings back removed dimensions', function () { act('remove', { scope: 'document' }); });
  steps.push(function () { win.open(); }, function () {}, function () {});
  steps.push(function () { t('window opens and talks to the plugin', function () { return win.heard() > 0 || 'no message from the window'; }); });
  (function next() { var f = steps.shift(); if (!f) return report(); try { f(); } catch (e) { res.push({ name: 'step', ok: false, detail: String(e) }); } timer(next, 500); })();

  function report() {
  restore();
  var bad = res.filter(function (r) { return !r.ok; }), text = JSON.stringify({ sketch: String(sketch.version.sketch), passed: res.length - bad.length, failed: bad.length, results: res }, null, 1);
  NSString.stringWithString(text).writeToFile_atomically_encoding_error(dir + '/results.json', false, 4, null);
  console.log(text);
  UI.message('Self-test: ' + (res.length - bad.length) + ' passed, ' + bad.length + ' failed.', doc);
  if (fiber) fiber.cleanup();
  }
};

}
], __cache = {};
function __load(i) { if (!__cache[i]) { var m = __cache[i] = { exports: {} }; __defs[i](m, m.exports); } return __cache[i].exports; }
var __main = __load(0);
function onCommand(context) { return __main.onCommand(context); }
function onSelection(context) { return __main.onSelection(context); }
function onSelfTest(context) { return __main.onSelfTest(context); }
