// Entry point: menu commands, the window, and Sketch events.
var sketch = require('sketch'), Settings = require('sketch/settings'), UI = require('sketch/ui');
var makeDims = require('./dims');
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
    require('sketch-module-web-view/remote').sendToWebview(WINDOW, js);
  } catch (e) { env.log(e); }
}
function fonts() { var a = NSFontManager.sharedFontManager().availableFontFamilies(), r = []; for (var i = 0; i < a.count(); i++) r.push(String(a.objectAtIndex(i))); return r.filter(function (f) { return f[0] !== '.'; }); }

function openWindow(context) {
  var p = panel(); if (p) { p.makeKeyAndOrderFront(null); push(); return; }
  var BrowserWindow = require('sketch-module-web-view');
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
function onSelfTest(context) { require('./selftest')(env, makeDims, UI, { open: function () { var p = panel(); if (p) p.close(); heard = 0; openWindow(context); }, heard: function () { return heard; } }, require('timers').setTimeout); }
module.exports = { onCommand: onCommand, onSelection: onSelection, onSelfTest: onSelfTest };
