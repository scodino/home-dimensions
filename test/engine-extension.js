// Extension lines must reach from the layer to the dimension line, also inside a room.
function extents(g, axis) { return g.layers.filter(function (l) { return l.name === 'Extension line'; }).map(function (l) { var b = boxOf(l); return axis === 'x' ? b.x1 - b.x0 : b.y1 - b.y0; }); }
function long(g, axis, count) { var e = extents(g, axis); return e.length === count && e.every(function (v) { return v > 12; }) || JSON.stringify(e); }
function wall() { clear(); return rect(page, 0, 0, 600, 500, { name: 'Room', border: 6 }); }
wall(); var sofa = rect(page, 200, 200, 180, 80); sel(sofa); good('measure', { what: 'width' }); var r = long(last(), 'y', 2); ok(r === true, 'width inside a room ' + r);
sel(sofa); good('measure', { what: 'height' }); r = long(last(), 'x', 2); ok(r === true, 'height inside a room ' + r);
wall(); var a = rect(page, 100, 200, 80, 40), b = rect(page, 180, 200, 60, 40), c = rect(page, 240, 200, 90, 40); sel(a, b, c); good('chain', { axis: 'h' }); r = extents(last(), 'y').filter(function (v) { return v > 12; }).length; ok(r >= 4, 'chain inside a room ' + r);
clear(); a = rect(page, 0, 200, 100, 40); rect(page, 0, 0, 100, 40, { name: 'far away' }); sel(a); good('measure', { what: 'width' }); H.act('side', { side: 'top' }); r = long(last(), 'y', 2); ok(r === true, 'shape further out is ignored ' + r);
// auto-convert: undo and older lines elsewhere
clear(); var l1 = path(page, 'M0 0 L100 0', 'Line'); sel(); good('lineMode', { on: true }); sel(l1); H.act('tick'); ok(dims().length === 0, 'an older line stays a line');
var l2 = path(page, 'M0 50 L100 50', 'Line'), copyId = l2.id; sel(l2); H.act('tick'); ok(dims().length === 1, 'a new line converts');
var m = require('sketch/settings').sessionVariable('lineMode'); ok(m.known[copyId] === 1, 'undo cannot trigger it again: the line is remembered');
H.act('lineMode', { on: false }); done();
