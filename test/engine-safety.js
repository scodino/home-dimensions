// Things that must never go wrong: your own layers, saved sizes, copies, damaged files.
function line(g) { return boxOf(g.layers.filter(function (l) { return l.name === 'Dimension line'; })[0]); }
var un = H.state().units, cm = { value: 1, unit: 'cm' }, A, B, d, r, own, x;
// the first measurement saves the real size in the document
Settings.setDocumentSettingForKey(doc, 'settings', undefined); clear(); A = rect(page, 0, 0, 400, 100); sel(A); good('measure', { what: 'width' });
good('unitsDefault', { scale: { value: 5, unit: 'cm' }, units: un }); good('update', { scope: 'document' }); eq(labels(last()), ['400 cm'], 'new defaults leave old measurements alone'); Settings.setSettingForKey('defaults', undefined);
// your own layers inside a measurement group
own = rect(last(), 5, 5, 20, 10, { name: 'My note' }); good('update', { scope: 'document' }); good('update', { scope: 'document' }); ok(last().layers.some(function (l) { return l.name === 'My note'; }), 'update keeps your own layer'); eq(labels(last()).length, 1, 'and does not double its own parts');
d = H.data(last()); delete d.marked; Settings.setLayerSettingForKey(last(), 'dimension', d); last().layers.forEach(function (l) { Settings.setLayerSettingForKey(l, 'part', undefined); }); good('update', { scope: 'document' }); ok(last().layers.some(function (l) { return l.name === 'My note'; }) && labels(last()).length === 1, 'the same for measurements from before');
// damaged data stops nothing else
clear(); A = rect(page, 0, 0, 200, 100); B = rect(page, 0, 400, 300, 100); sel(A); good('measure', { what: 'width' }); x = last(); sel(B); good('measure', { what: 'width' }); d = H.data(x); d.last = { anchor: 'x' }; d.hard = [1, null]; Settings.setLayerSettingForKey(x, 'dimension', d); B.frame.width = 320; r = good('update', { scope: 'document' }); ok(/Updated 2/.test(r.message), 'damaged details are repaired'); eq(labels(last()), ['320 cm'], 'the others still update');
Settings.setLayerSettingForKey(x, 'dimension', { v: 1 }); sel(x); ok(H.state(true).doc && dims().length === 1, 'an empty record is ignored');
// nearest wall in an L-shaped room: the corner cut-out starts at x 300
clear(); A = path(page, 'M0 0 L600 0 L600 200 L300 200 L300 500 L0 500 Z', 'L room', true); B = rect(page, 160, 300, 120, 80, { name: 'Sofa' }); sel(A, B); good('gap', {}); eq(dims().map(function (g) { return labels(g)[0]; }).sort(), ['120 cm', '20 cm'], 'gap to the real wall of an L-shaped room');
clear(); A = rect(page, 0, 0, 500, 400, { fill: false, border: 2 }); B = rect(page, 0, 100, 100, 100); sel(A, B); good('gap', {}); eq(dims().map(function (g) { return labels(g)[0]; }).sort(), ['100 cm', '400 cm'], 'touching a wall gives the other side');
// copies and deleted objects stay where they are
clear(); A = rect(page, 0, 0, 200, 100); sel(A); good('measure', { what: 'width' }); d = last(); var cp = d.duplicate(); cp.frame.y += 300; var y = boxOf(cp).y0; sel(cp); good('resetPosition', { scope: 'selected' }); near(boxOf(cp).y0, y, 'put back leaves a copy in place'); bad('side', { side: 'bottom' }, /follows no object/); near(boxOf(cp).y0, y, 'so does move it to');
// sides that make no sense are refused, and say why
sel(d); bad('side', { side: 'left' }, /top or bottom/); good('side', { side: 'bottom' }); ok(line(d).y0 > 100, 'moved below'); good('resetPosition', { scope: 'selected' }); ok(line(d).y0 < 0, 'put back in place forgets the chosen side');
good('side', { side: 'bottom' }); x = JSON.parse(JSON.stringify(H.data(d).style)); x.place.side = 'top'; good('style', { style: x, to: 'selected' }); ok(line(d).y0 < 0, 'a side chosen in the Style tab wins');
sel(A); good('area', {}); sel(last()); bad('side', { side: 'top' }, /inside the room/);
// a line measured beside itself, in a frame that moves
clear(); var fr = new sketch.Group.Frame({ parent: page, frame: { x: 0, y: 0, width: 600, height: 400 } }), li = path(fr, 'M100 200 L300 200'); sel(li); good('convert', { beside: true }); d = last(); var b0 = boxOf(d); fr.frame.x = 300; fr.frame.y = 200; good('update', { scope: 'document' }); var b1 = boxOf(d); near(b1.x0 - b0.x0, 300, 'moves with the frame', .3); near(b1.y1 - b1.y0, b0.y1 - b0.y0, 'guide lines keep their length', .3); eq(H.data(d).manual || null, null, 'not taken for a move by hand');
d.frame.y -= 25; var up = boxOf(d).y0; good('update', { scope: 'document' }); near(line(d).y0, b1.y0 + (line(d).y0 - b1.y0), 'still there'); ok(H.data(d).manual, 'a real move by hand is kept'); good('resetPosition', { scope: 'document' }); near(boxOf(d).y0, b1.y0, 'and can be put back', .3);
// your own text follows its piece
clear(); A = rect(page, 0, 0, 100, 20, { name: 'Wall' }); B = rect(page, 100, 0, 80, 20, { name: 'Door' }); var C = rect(page, 180, 0, 120, 20); sel(A, B, C); good('chain', {}); sel(last()); good('label', { text: 'DOOR', key: 's1' }); B.frame.x = 0; A.frame.x = 80; good('update', { scope: 'document' }); eq(labels(last()).sort(), ['100 cm', '120 cm', '300 cm', 'DOOR'], 'own text moved along with the door'); eq(H.data(last()).over, { s0: 'DOOR' }, 'now the first piece');
// real length: the window's own units, and unclear numbers
clear(); li = path(page, 'M0 0 L250 0'); sel(li); good('calibrate', { text: '2500', unit: 'cm', units: Object.assign({}, un, { unit: 'mm' }) }); eq([H.docSettings(doc).scale, H.docSettings(doc).units.unit], [cm, 'mm'], 'uses the unit on screen');
bad('calibrate', { text: '2,500' }, /2500 or 2\.500/); good('calibrate', { text: '2,51 m' }); good('calibrate', { text: '2.500 m' });
// another document
bad('units', { scale: cm, units: un, doc: 'other' }, /another document/); good('units', { scale: cm, units: un, doc: doc.id });
// round shapes measured straight across
clear(); var ov = new sketch.ShapePath({ parent: page, shapeType: 'Oval', frame: { x: 0, y: 0, width: 500, height: 500 } }); ov.transform.rotation = 30; x = H.state().style; x.place.rotated = 'box'; good('style', { style: x, to: 'new' }); sel(ov); good('measure', { what: 'width' }); near(parseFloat(labels(last())[0]), 500, 'a turned circle keeps its size', .2); // Sketch's own circle curves bulge by 0.1
done();
