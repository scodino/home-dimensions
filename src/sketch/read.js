// Reads layers into page coordinates. Only the public Sketch API, plus the same
// path call that the API itself uses, needed for combined (boolean) shapes.
var G = require('../core/geometry');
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
