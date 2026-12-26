// Checks the plugin inside the real app, in a new scratch document. Nothing of yours is touched.
var G = require('../core/geometry');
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
