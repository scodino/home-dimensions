// Draws the demo document. Runs on Sketch's document engine, after test/engine-lib.js.
var DARK = '#3a3733', FONT = 'Helvetica Neue';
function shape(parent, name, x, y, w, h, fill, line, o) {
  o = o || {}; var r = new sketch.ShapePath({ name: name, parent: parent, shapeType: o.oval ? 'Oval' : 'Rectangle', frame: { x: x, y: y, width: w, height: h } });
  r.style.fills = fill ? [{ color: fill, fillType: 'Color' }] : []; r.style.borders = line ? [{ color: line, thickness: o.t || 1, fillType: 'Color', position: 'Center' }] : [];
  if (o.rot) r.transform.rotation = o.rot; return r;
}
function draw(parent, name, d, line, t, fill) {
  var p = sketch.ShapePath.fromSVGPath(d); p.name = name; p.parent = parent; p.style.fills = fill ? [{ color: fill, fillType: 'Color' }] : [];
  p.style.borders = [{ color: line, thickness: t, fillType: 'Color', position: 'Center' }]; return p;
}
function write(parent, s, x, y, size, o) {
  o = o || {}; var t = new sketch.Text({ text: s, parent: parent, name: o.name || s.slice(0, 40), style: { fontFamily: FONT, fontWeight: o.bold ? 8 : 5, fontSize: size, textColor: o.color || '#3a3733', alignment: 'left', borders: [], fills: [] } });
  t.style.fontWeight = o.bold ? 8 : 5; t.fixedWidth = false; t.adjustToFit(); t.frame.x = x; t.frame.y = y; return t;
}
function frame(name, x, y, w, h) { var f = new sketch.Group.Frame({ name: name, parent: page, frame: { x: x, y: y, width: w, height: h } }); f.style.fills = [{ color: '#ffffff', fillType: 'Color' }]; return f; }
function must(a, p) { var r = H.act(a, p); if (!r.ok) throw new Error(a + ': ' + r.message); return r; }
function newPage(name) { native.addBlankPage(); page = doc.pages[doc.pages.length - 1]; page.name = name; picked = []; }

function apartment(f, X, Y) { // 760 x 540 cm, 1 point = 1 cm
  var L = {}, S = '#ffffff', E = '#8d857a';
  function s(k, name, x, y, w, h, fill, line, o) { return L[k] = shape(f, name, X + x, Y + y, w, h, fill, line, o); }
  s('living', 'Living room', 0, 0, 460, 540, '#f7f1e6', DARK, { t: 9 }); s('bed', 'Bedroom', 460, 0, 300, 330, '#eef1ea', DARK, { t: 9 }); s('bath', 'Bathroom', 460, 330, 300, 210, '#e8eff2', DARK, { t: 9 });
  // windows and doors sit on the walls
  [[90, -4.5, 180, 9], [540, -4.5, 140, 9], [755.5, 400, 9, 70]].forEach(function (w) { shape(f, 'Window', X + w[0], Y + w[1], w[2], w[3], '#ffffff', DARK, { t: 1 }); });
  shape(f, 'Bedroom doorway', X + 455.5, Y + 225, 9, 80, '#f7f1e6'); draw(f, 'Bedroom door', 'M' + (X + 460) + ' ' + (Y + 305) + 'L' + (X + 540) + ' ' + (Y + 305) + 'M' + (X + 540) + ' ' + (Y + 305) + 'C' + (X + 540) + ' ' + (Y + 261) + ' ' + (X + 504) + ' ' + (Y + 225) + ' ' + (X + 460) + ' ' + (Y + 225), E, 1);
  shape(f, 'Bathroom doorway', X + 455.5, Y + 350, 9, 70, '#f7f1e6'); draw(f, 'Bathroom door', 'M' + (X + 460) + ' ' + (Y + 350) + 'L' + (X + 530) + ' ' + (Y + 350) + 'M' + (X + 530) + ' ' + (Y + 350) + 'C' + (X + 530) + ' ' + (Y + 389) + ' ' + (X + 499) + ' ' + (Y + 420) + ' ' + (X + 460) + ' ' + (Y + 420), E, 1);
  shape(f, 'Front doorway', X + 330, Y + 535.5, 90, 9, '#f7f1e6'); draw(f, 'Front door', 'M' + (X + 330) + ' ' + (Y + 540) + 'L' + (X + 330) + ' ' + (Y + 450) + 'M' + (X + 330) + ' ' + (Y + 450) + 'C' + (X + 380) + ' ' + (Y + 450) + ' ' + (X + 420) + ' ' + (Y + 490) + ' ' + (X + 420) + ' ' + (Y + 540), E, 1);
  s('sofa', 'Sofa', 20, 120, 90, 220, S, E, {}); s('table', 'Coffee table', 190, 175, 60, 110, S, E); s('chair', 'Armchair', 320, 120, 80, 80, S, E, { rot: 25 }); s('dining', 'Dining table', 90, 410, 160, 90, S, E);
  s('double', 'Bed', 530, 20, 160, 200, S, E); shape(f, 'Pillow', X + 540, Y + 28, 65, 38, S, E); shape(f, 'Pillow', X + 615, Y + 28, 65, 38, S, E); 
  s('shower', 'Shower', 660, 440, 90, 90, S, E); shape(f, 'Drain', X + 700, Y + 480, 10, 10, null, E, { oval: true }); s('sink', 'Sink', 560, 485, 70, 45, S, E);
  // names are locked, so a click goes to the object behind them
  function tag(l, text, x, y, o) { var t = write(f, text, 0, 0, o && o.room ? 12 : 9, { bold: o && o.room, color: o && o.room ? '#5b554a' : '#8d857a', name: text + ' name' }); t.frame.x = x === undefined ? l.frame.x + (l.frame.width - t.frame.width) / 2 : X + x; t.frame.y = y === undefined ? l.frame.y + (l.frame.height - t.frame.height) / 2 : Y + y; if (o && o.rot) t.transform.rotation = o.rot; t.locked = true; }
  tag(L.living, 'Living room', 20, 20, { room: true }); tag(L.bed, 'Bedroom', 560, 275, { room: true }); tag(L.bath, 'Bathroom', 560, 350, { room: true });
  tag(L.sofa, 'Sofa'); tag(L.table, 'Coffee table'); tag(L.chair, 'Armchair', undefined, undefined, { rot: 25 }); tag(L.dining, 'Dining table'); tag(L.double, 'Bed'); tag(L.shower, 'Shower', 688, 508); tag(L.sink, 'Sink');
  return L;
}

// ---- page 1: the finished plan ----
page.name = '1 Finished plan';
var A = frame('Finished plan', 0, 0, 1060, 770), a = apartment(A, 150, 170);
write(A, 'Small apartment', 40, 30, 24, { bold: true }); write(A, 'All measurements were made with Home Dimensions. 1 point = 1 cm.', 40, 62, 13, { color: '#77706a' });
must('units', { scale: { value: 1, unit: 'cm' }, units: H.state().units });
function each(what, ls) { ls.forEach(function (l) { sel(l); must('measure', { what: what }); }); }
function towards(side, f) { var st = H.state().style, was = st.place.side; st.place.side = side; must('style', { style: st, to: 'new' }); f(); st.place.side = was; must('style', { style: st, to: 'new' }); }
towards('top', function () { sel(a.living, a.bed); must('chain', { axis: 'h' }); });
towards('right', function () { sel(a.bed, a.bath); must('chain', { axis: 'v' }); });
towards('right', function () { each('height', [a.sofa]); });
towards('bottom', function () { each('width', [a.sofa, a.double, a.dining, a.shower]); });
each('width', [a.chair]);
sel(a.sofa, a.table); must('gap');
[a.living, a.bed, a.bath].forEach(function (l) { sel(l); must('area'); });

// ---- page 2: the same plan to practise on ----
newPage('2 Try it yourself');
var B = frame('Try it yourself', 0, 0, 1460, 770); apartment(B, 150, 170);
write(B, 'Try it yourself', 40, 30, 24, { bold: true }); write(B, 'The same apartment, without measurements. 1 point = 1 cm.', 40, 62, 13, { color: '#77706a' });
[['1', 'Open the plugin', 'Press Ctrl Shift D.'], ['2', 'Measure a room', 'Click the living room and press Both.'], ['3', 'Measure furniture', 'Click the sofa and press Width.'],
  ['4', 'Measure a space', 'Select the sofa and the coffee table.\nPress Space between two objects.'], ['5', 'Measure a whole wall', 'Select the living room and the bedroom.\nPress A wall, piece by piece.'],
  ['6', 'Get the room area', 'Click the bathroom and press Room area.'], ['7', 'Change the look', 'Select a measurement and click a look.'], ['8', 'Change the plan', 'Make the sofa longer.\nThen press Ctrl Shift U to update.']
].forEach(function (s, i) { var y = 172 + i * 70; shape(B, 'Step ' + s[0], 1060, y, 28, 28, '#b4481e', null, { oval: true }); var t = write(B, s[0], 0, y + 5, 14, { bold: true, color: '#ffffff' }); t.frame.x = 1074 - t.frame.width / 2; write(B, s[1], 1102, y - 2, 15, { bold: true }); write(B, s[2], 1102, y + 19, 13, { color: '#77706a' }); });

// ---- page 3: one example of everything ----
newPage('3 Examples');
var C = frame('Every measurement', 0, 0, 1060, 720), D = '#e9e3d8', K = '#8d857a';
write(C, 'Every kind of measurement', 40, 30, 24, { bold: true });
function cell(f, i, title, y0) { var x = 40 + (i % 3) * 340, y = (y0 || 90) + Math.floor(i / 3) * 310; shape(f, 'Card', x, y, 300, 280, '#fbfaf7', '#e2ddd3'); write(f, title, x + 16, y + 14, 14, { bold: true }); return { x: x, y: y }; }
var c = cell(C, 0, 'Width and height'), o = shape(C, 'Cabinet', c.x + 85, c.y + 105, 160, 110, D, K); sel(o); must('measure', { what: 'both' });
c = cell(C, 1, 'Tilted object'); o = shape(C, 'Tilted table', c.x + 80, c.y + 115, 140, 80, D, K, { rot: 25 }); sel(o); must('measure', { what: 'both' });
c = cell(C, 2, 'Space between two objects'); o = shape(C, 'Left cabinet', c.x + 30, c.y + 110, 70, 90, D, K); var o2 = shape(C, 'Right cabinet', c.x + 200, c.y + 110, 70, 90, D, K); sel(o, o2); must('gap');
c = cell(C, 3, 'A wall, piece by piece'); o = [[30, 70, 'Wall'], [100, 80, 'Door'], [180, 90, 'Wall']].map(function (w) { return shape(C, w[2], c.x + w[0], c.y + 170, w[1], 14, w[2] === 'Door' ? '#ffffff' : '#6d665d', '#3a3733'); }); picked = o; must('chain', { axis: 'h' });
c = cell(C, 4, 'Room area'); o = draw(C, 'L-shaped room', 'M' + (c.x + 50) + ' ' + (c.y + 60) + 'h200v120h-90v60h-110z', DARK, 5, '#f7f1e6'); sel(o); must('area');
c = cell(C, 5, 'Between two points'); o = draw(C, 'Line', 'M' + (c.x + 60) + ' ' + (c.y + 220) + 'L' + (c.x + 240) + ' ' + (c.y + 90), DARK, 1); sel(o); must('convert', {});

var F = frame('Looks', 0, 780, 1060, 420); write(F, 'The three built-in looks', 40, 30, 24, { bold: true });
['Subtle', 'Technical', 'Bold'].forEach(function (n, i) { var c = cell(F, i, n), o = shape(F, 'Cabinet', c.x + 85, c.y + 105, 160, 110, D, K), had = dims().map(function (g) { return g.id; }); sel(o); must('measure', { what: 'both' }); picked = dims().filter(function (g) { return had.indexOf(g.id) < 0; }); must('presetApply', { name: n, to: 'selected' }); });
picked = []; page = doc.pages[0];
doc.pages.slice().forEach(function (p) { if (!p.layers.length) p.remove(); }); // the engine starts with a spare page
if (logs.length) throw new Error(logs.join('\n'));

var FRAMES = { plan: A.id, practice: B.id, examples: C.id, looks: F.id };
// Written by Sketch's own file writer, then read back and compared
function saveTo(file) {
  var url = NSURL.fileURLWithPath(file); native.setCurrentPageIndex(0);
  if (!Number(MSDocumentWriter.alloc().initWithFileURL(url).writeDocumentData_isAutosave_error(native.immutableModelObject(), false, null))) throw new Error('could not write ' + file);
  var back = sketch.fromNative(MSDocumentReader.readerForDocumentAtURL(url).readImmutableDataWithCorruptionDetected_error(null, null).newMutableCounterpart());
  var sum = function (d) { return JSON.stringify(d.pages.map(function (p) { return [p.name, H.dimsOn(p).map(function (g) { return [snapshot(g), H.data(g).kind]; })]; }).concat([H.docSettings(d)])); };
  var NUM = /-?\d+(\.\d+)?/g, x = sum(back), y = sum(doc), p = x.match(NUM), q = y.match(NUM); // sizes may differ by a rounding step
  if (x.replace(NUM, '#') !== y.replace(NUM, '#') || p.some(function (v, i) { return Math.abs(v - q[i]) > 0.21; })) throw new Error('the file does not read back the same');
  return 'saved, ' + H.allDims(back).length + ' measurements read back';
}
