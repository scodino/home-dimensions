clear(); var wall = rect(page, 100, 100, 251, 120, { name: 'Wall' });
sel(wall); good('measure', { what: 'width' }); var g = last(); eq(labels(g), ['251 cm'], 'width label'); eq(g.name, 'Dimension 251 cm', 'name'); ok(boxOf(g).y1 < 100, 'sits above'); ok(!covers(g, [wall]), 'does not cover the wall');
var ln = g.layers.filter(function (l) { return l.name === 'Dimension line'; })[0], b = boxOf(ln); near(b.y0 + (b.y1 - b.y0) / 2, 80, 'line 20 pt above'); ok(g.layers.every(function (l) { return l.type === 'Text' || l.type === 'ShapePath'; }), 'native layers');
good('measure', { what: 'height' }); eq(labels(last()), ['120 cm'], 'height label'); ok(boxOf(last()).x1 < 100, 'sits left');
clear(); wall = rect(page, 0, 0, 200, 100); sel(wall); good('measure', { what: 'both' }); eq(dims().length, 2, 'both makes 2');
// rotated
clear(); var rt = rect(page, 100, 100, 200, 80, { rot: 30 }); sel(rt); good('measure', { what: 'width' }); eq(labels(last()), ['200 cm'], 'rotated true length');
var st = H.state().style; st.place.rotated = 'box'; good('style', { style: st, to: 'new' }); good('measure', { what: 'width' }); eq(labels(last()), [String(Math.round((200 * Math.cos(Math.PI / 6) + 80 * .5) * 10) / 10) + ' cm'], 'rotated bounding box'); st.place.rotated = 'true'; good('style', { style: st, to: 'new' });
// nested: rotated group inside a frame, layer inside
clear(); var fr = new sketch.Group.Frame({ name: 'Plan', parent: page, frame: { x: 500, y: 300, width: 900, height: 700 } }); var gr = new sketch.Group({ name: 'Room', parent: fr, frame: { x: 200, y: 200, width: 300, height: 200 } }); var inner = rect(gr, 0, 0, 300, 200);
gr.transform.rotation = 20; sel(inner); good('measure', { what: 'both' }, 'nested'); dims().forEach(function (d) { eq(d.parent.id, fr.id, 'goes in the frame, not the group'); }); eq(dims().map(function (d) { return labels(d)[0]; }).sort(), ['200 cm', '300 cm'], 'nested true sizes'); near(gr.frame.width, 300, 'group untouched');
var t = dims()[0].layers.filter(function (l) { return l.type === 'Text'; })[0]; ok(Math.abs(t.transform.rotation - 20) < .1 || Math.abs(t.transform.rotation + 70) < .1, 'label follows the angle, readable ' + t.transform.rotation);
sel(fr); good('measure', { what: 'width' }, 'frame itself'); var fd = dims().filter(function (d) { return d.parent.id === page.id; }); eq(fd.length, 1, 'frame dimension sits on the page'); eq(labels(fd[0]), ['900 cm'], 'frame width');
// lines and any angle
clear(); var li = path(page, 'M100 100 L400 500'); sel(li); good('length', {}); eq(labels(last()), ['500 cm'], 'length keeps line'); ok(doc.getLayerWithID(li.id), 'line kept');
clear(); li = path(page, 'M100 100 L400 100'); var li2 = path(page, 'M100 300 L130 340'); sel(li, li2); good('convert', {}); eq(dims().length, 2, 'two lines converted'); eq(page.layers.length, 2, 'lines removed'); eq(dims().map(function (d) { return labels(d)[0]; }).sort(), ['300 cm', '50 cm'], 'converted sizes');
var c = dims().filter(function (d) { return labels(d)[0] === '300 cm'; })[0]; near((boxOf(c.layers.filter(function (l) { return l.name === 'Dimension line'; })[0]).y0 + boxOf(c.layers.filter(function (l) { return l.name === 'Dimension line'; })[0]).y1) / 2, 100, 'stays where drawn');
// gaps
clear(); var A = rect(page, 0, 0, 100, 100), B = rect(page, 180, 20, 100, 60); sel(A, B); good('gap', {}); eq(labels(last()), ['80 cm'], 'gap'); ok(!covers(last(), [A, B]), 'gap does not cover layers'); var gb = boxOf(last()); ok(gb.x0 >= 97 && gb.x1 <= 183 && gb.y0 > 0 && gb.y1 < 100, 'gap sits between them');
clear(); A = rect(page, 0, 0, 100, 100); B = rect(page, 110, 0, 100, 100); sel(A, B); good('gap', {}, 'narrow gap'); eq(labels(last()), ['10 cm'], 'narrow gap value'); ok(!covers(last(), [A, B]), 'narrow gap goes outside');
clear(); A = rect(page, 0, 0, 400, 300, { fill: false, border: 4, name: 'Room' }); B = rect(page, 60, 50, 100, 80, { name: 'Sofa' }); sel(A, B); good('gap', {}, 'inside gap'); eq(dims().map(function (d) { return labels(d)[0]; }).sort(), ['50 cm', '60 cm'], 'distance to nearest walls'); dims().forEach(function (d) { ok(!covers(d, [B]), 'does not cover sofa'); });
clear(); A = rect(page, 0, 0, 100, 100); B = rect(page, 50, 50, 100, 100); sel(A, B); bad('gap', {}, /overlap/); sel(A); bad('gap', {}, /exactly 2/);
// chain
clear(); A = rect(page, 0, 0, 100, 20); B = rect(page, 100, 0, 80, 20); var C = rect(page, 190, 0, 120, 20); sel(A, B, C); good('chain', {}); var ch = last(); eq(labels(ch).sort(), ['10 cm', '100 cm', '120 cm', '310 cm', '80 cm'], 'chain labels'); eq(dims().length, 1, 'one group'); ok(!covers(ch, [A, B, C]), 'chain covers nothing');
clear(); var L1 = path(page, 'M0 0 L300 0 L300 100 L100 100 L100 300 L0 300 Z', 'Lroom', true); sel(L1); good('chain', { axis: 'h' }, 'corners chain'); eq(labels(last()).sort(), ['100 cm', '200 cm', '300 cm'], 'corners of one shape');
clear(); A = rect(page, 0, 0, 100, 20); sel(A); bad('chain', {}, /at least 2/);
// areas
clear(); L1 = path(page, 'M0 0 L300 0 L300 100 L100 100 L100 300 L0 300 Z', 'Lroom', true); sel(L1); good('area', {}); eq(labels(last()), ['5 m²'], 'L-room area'); var ac = R.center(last().layers[0]); ok(G.inPolygons(ac, R.info(L1).polys), 'label inside the room');
clear(); var ov = new sketch.ShapePath({ parent: page, shapeType: 'Oval', frame: { x: 0, y: 0, width: 200, height: 200 } }); sel(ov); good('area', {}); eq(labels(last()), ['3.14 m²'], 'round room');
clear(); var outer = rect(null, 0, 0, 400, 300), hole = rect(null, 100, 100, 100, 100); var sh = new sketch.Shape({ name: 'Combined', parent: page, layers: [outer, hole] }); hole.sketchObject.setBooleanOperation(1); sel(sh); var ar = run('area', {}); eq(ar.ok && labels(last()), ['11 m²'], 'subtracted shape');
clear(); var op = path(page, 'M0 0 L100 0 L100 100', 'Open'); sel(op); bad('area', {}, /open path/); rect(page, 0, 0, 10, 10); sel(new sketch.Text({ text: 'x', parent: page })); bad('area', {}, /Text has no/);
// wrong selections
sel(); bad('measure', { what: 'width' }, /Nothing is selected/); clear(); A = rect(page, 0, 0, 100, 100); sel(A); run('measure', { what: 'width' }); sel(last()); bad('measure', { what: 'width' }, /selected a measurement/); sel(A); bad('convert', {}, /straight line/); bad('remove', { scope: 'selected' }, /Select one or more/);
clear(); li = path(page, 'M0 0 L100 0'); sel(li); bad('measure', { what: 'height' }, /no size/); bad('nope', {}, /Unknown/);
// chain extension lines must not run through the shapes they measure
function extThrough(g, polys) { return g.layers.filter(function (l) { return l.name === 'Extension line'; }).filter(function (l) { var b = boxOf(l), c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; return [0.02, 0.25, 0.5, 0.75, 0.98].some(function (t) { return G.inPolygons({ x: b.x0 + (b.x1 - b.x0) * t, y: b.y0 + (b.y1 - b.y0) * t }, polys); }); }).length; }
var LP = [[{ x: 160, y: 140 }, { x: 700, y: 140 }, { x: 700, y: 380 }, { x: 500, y: 380 }, { x: 500, y: 620 }, { x: 160, y: 620 }]];
['h', 'v'].forEach(function (ax) { ['top', 'bottom', 'left', 'right'].forEach(function (side) { clear(); var r = path(page, 'M160 140 L700 140 L700 380 L500 380 L500 620 L160 620 Z', 'L room', true); sel(r); good('chain', { axis: ax }); sel(last()); H.act('side', { side: side }); ok(extThrough(last(), LP) === 0, 'chain ' + ax + ' ' + side + ' stays out of the room'); }); });
done();
