// Settings go through Sketch's real command object, with a fixed plugin id.
var __cmdN = __command, __PID = 'com.homedimensions.sketch';
__command = {
  pluginBundle: function () { return null; }, identifier: function () { return 'test'; },
  valueForKey_onLayer: function (k, l) { return __cmdN.valueForKey_onLayer_forPluginIdentifier(k, l, __PID); },
  setValue_forKey_onLayer: function (v, k, l) { __cmdN.setValue_forKey_onLayer_forPluginIdentifier(v, k, l, __PID); },
  valueForKey_onDocument: function (k, d) { return __cmdN.valueForKey_onDocument_forPluginIdentifier(k, d, __PID); },
  setValue_forKey_onDocument: function (v, k, d) { __cmdN.setValue_forKey_onDocument_forPluginIdentifier(v, k, d, __PID); }
};
var __R = '/Applications/Sketch.app/Contents/Resources/';
var __mods = {};
function __read(p) { return String(NSString.stringWithContentsOfFile_encoding_error(p, 4, null)); }
function require(n) {
  if (__mods[n]) return __mods[n].exports;
  var p = { 'sketch': 'SketchAPI.js', 'sketch/dom': 'SketchAPI_dom.js', 'sketch/settings': 'SketchAPI_settings.js', 'sketch/ui': 'SketchAPI_ui.js', 'sketch/async': 'SketchAPI_async.js', 'sketch/data-supplier': 'SketchAPI_data-supplier.js' }[n];
  var f = p ? __R + p : (n[0] === '/' ? n : __R + 'core-modules/@skpm/' + n + '/index.js');
  var m = __mods[n] = { exports: {} };
  var dir = f.replace(/[^/]*$/, '');
  var req = function (x) { if (x[0] === '.') x = dir + x.replace(/^\.\//, '') + (/\.js$/.test(x) ? '' : '.js'); return require(x); };
  new Function('module', 'exports', 'require', __read(f))(m, m.exports, req);
  return m.exports;
}
if (typeof console === 'undefined') { var __log = []; var console = { log: function () { __log.push([].slice.call(arguments).join(' ')); }, warn: function () { __log.push('W ' + [].slice.call(arguments).join(' ')); }, error: function () { __log.push('E ' + [].slice.call(arguments).join(' ')); } }; }

// Sketch refits plain groups to their children; the app does this, so the host does too.
require('sketch').Group.prototype.adjustToFit = require('sketch/dom').Group.prototype.adjustToFit = function () {
  if (this.isFrame || this.type === 'Page') return this;
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ls = this.layers;
  ls.forEach(function (l) { var f = l.frame, r = (l.type === 'ShapePath' && l.points.length === 2 ? 0 : l.transform.rotation || 0) * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    var w = (f.width * c + f.height * s) / 2, h = (f.width * s + f.height * c) / 2, cx = f.x + f.width / 2, cy = f.y + f.height / 2;
    x0 = Math.min(x0, cx - w); x1 = Math.max(x1, cx + w); y0 = Math.min(y0, cy - h); y1 = Math.max(y1, cy + h); });
  if (!ls.length) return this;
  var keep = ls.map(function (l) { var f = l.frame; return { x: f.x - x0, y: f.y - y0, width: f.width, height: f.height }; });
  var g = this.frame;
  this._object.frame().setRect(NSMakeRect(g.x + x0, g.y + y0, x1 - x0, y1 - y0)); // the engine stretches children here...
  ls.forEach(function (l, i) { l.frame = keep[i]; });                             // ...so put them back
  return this;
};
