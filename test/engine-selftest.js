// Dry run of the in-app self-test. Undo, export and the window need the real app, so those are expected to fail here.
var said = '', queue = [], realDoc = doc; clear();
var sk = Object.create(sketch); sk.Document = function () { return realDoc; };
var later = function (f) { queue.push(f); }, oldLog = console.log; console.log = function () {};
var um = { undo: function () {} }; realDoc = Object.create(doc, { selectedPage: { value: page }, sketchObject: { value: { undoManager: function () { return um; } } } });
var S2 = require('sketch/settings');
__main.selftest({ sketch: sk, Settings: S2, mouseDown: function () { return false; }, log: function (m) { logs.push(m); } }, __main.dims, { message: function (m) { said = m; } }, { open: function () {}, heard: function () { return 1; } }, later);
for (var qi = 0; queue.length && qi < 100; qi++) queue.shift()();
console.log = oldLog;
var rep = JSON.parse(__read(String(NSHomeDirectory()) + '/Library/Caches/home-dimensions-selftest/results.json'));
rep.results.forEach(function (r) { var needsApp = /undo|export/.test(r.name); ok(r.ok || needsApp, 'self-test: ' + r.name + ' ' + r.detail); });
ok(rep.results.length === 17, 'self-test runs every check: ' + rep.results.length); ok(/Self-test/.test(said), 'self-test reports');
done();
