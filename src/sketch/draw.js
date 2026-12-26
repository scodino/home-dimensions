// Turns layout shapes into native, editable Sketch layers.
var G = require('../core/geometry');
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
