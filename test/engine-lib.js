// Shared set-up for tests that run inside Sketch's own document engine.
var sketch = require('sketch'), Settings = require('sketch/settings');
var makeDims = __DIMS__, G = __GEO__, R = __READ__;
var out = [], fails = 0;
function ok(c, n) { if (!c) { fails++; out.push('FAIL ' + n); } else out.push('ok ' + n); }
function eq(a, b, n) { ok(JSON.stringify(a) === JSON.stringify(b), n + (JSON.stringify(a) === JSON.stringify(b) ? '' : ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b))); }
function near(a, b, n, t) { ok(Math.abs(a - b) < (t || 0.02), n + ' (' + a + ' vs ' + b + ')'); }
var native = MSDocumentData.alloc().init(); native.addBlankPage();
var doc = sketch.fromNative(native), page = doc.pages[0], picked = [], logs = [];
Object.defineProperty(doc, 'selectedPage', { get: function () { return page; } });
var env = { sketch: sketch, Settings: Settings, doc: function () { return doc; }, selection: function () { return picked; }, select: function (d, l) { picked = l; }, mouseDown: function () { return false; }, log: function (m) { logs.push(m); } };
['defaults', 'presets'].forEach(function (k) { Settings.setSettingForKey(k, undefined); });
var H = makeDims(env);
function sel() { picked = [].slice.call(arguments); }
function run(a, p) { var r = H.act(a, p); if (!r.ok) out.push('  (' + a + ': ' + r.message + ')'); return r; }
function good(a, p, n) { var r = H.act(a, p); ok(r.ok, (n || a) + (r.ok ? '' : ' -> ' + r.message)); return r; }
function bad(a, p, re, n) { var r = H.act(a, p); ok(!r.ok && re.test(r.message), (n || a) + ' refused' + (r.ok || !re.test(r.message) ? ' got: ' + r.message : '')); }
function rect(parent, x, y, w, h, o) { o = o || {}; var r = new sketch.ShapePath({ name: o.name || 'Rect', parent: parent, frame: { x: x, y: y, width: w, height: h } }); r.style.fills = o.fill === false ? [] : [{ color: '#dddddd', fillType: 'Color' }]; r.style.borders = o.border ? [{ color: '#000000', thickness: o.border, fillType: 'Color' }] : []; if (o.rot) r.transform.rotation = o.rot; return r; }
function path(parent, d, name, closedFill) { var p = sketch.ShapePath.fromSVGPath(d); p.name = name || 'Line'; p.parent = parent; p.style.fills = closedFill ? [{ color: '#eeeeee', fillType: 'Color' }] : []; p.style.borders = [{ color: '#333333', thickness: 1, fillType: 'Color' }]; return p; }
function dims() { return H.dimsOn(page); }
function last() { var d = dims(); return d.sort(function (a, b) { return H.data(b).seq - H.data(a).seq; })[0]; }
function labels(g) { return g.layers.filter(function (l) { return l.type === 'Text'; }).map(function (l) { return l.text; }); }
function clear() { picked = []; page.layers.slice().forEach(function (l) { l.remove(); }); }
function boxOf(l) { if (l.type === 'ShapePath') return R.info(l).box; return G.bounds(R.corners(l, R.parentMatrix(l))); }
// where every part of a dimension really is on the page, read back from the document
function snapshot(g) { return g.layers.map(function (l) { var c = R.center(l), f = l.frame; return [l.name, Math.round(c.x * 5 + .07) / 5, Math.round(c.y * 5 + .07) / 5, Math.round(f.width * 5) / 5, Math.round(f.height * 5) / 5, Math.round(l.transform.rotation * 10) / 10, l.type === 'Text' ? l.text : ''].join(','); }).sort(); }
function covers(g, others) { // do real layers of the dimension overlap other layers?
  return g.layers.some(function (l) { if (/Extension/.test(l.name)) return false; var a = boxOf(l); return others.some(function (o) { var b = boxOf(o); return a.x0 < b.x1 - .1 && b.x0 < a.x1 - .1 && a.y0 < b.y1 - .1 && b.y0 < a.y1 - .1; }); });
}
function done() { return out.filter(function (l) { return !/^ok/.test(l); }).concat(logs.map(function (l) { return 'LOG ' + l; }), ['DONE ' + (out.filter(function (l) { return /^ok/.test(l); }).length) + ' passed, ' + fails + ' failed']).join('\n'); }
