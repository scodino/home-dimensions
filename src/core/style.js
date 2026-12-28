// Style defaults, built-in presets and validation.
var U = require('./units');
function make(o) {
  var s = {
    text: { font: 'Helvetica Neue', weight: 5, size: 11, color: '#555555', bgOn: false, bgColor: '#ffffff', prefix: '', suffix: '', position: 'above' },
    line: { color: '#8a8a8a', opacity: 100, thickness: 0.5, dashed: false, dash: 4 },
    ends: { type: 'arrow', size: 6 },
    ticks: { on: true, length: 8 },
    ext: { on: true, gap: 3, over: 3, length: 0 },
    place: { side: 'auto', distance: 20, spacing: 6, rotated: 'true' }
  };
  Object.keys(o || {}).forEach(function (k) { Object.assign(s[k], o[k]); });
  return s;
}
var BUILTIN = {
  'Subtle': make(),
  'Technical': make({ text: { font: 'Helvetica Neue', size: 10, color: '#111111', position: 'above' }, line: { color: '#111111', thickness: 0.75 }, ends: { type: 'slash', size: 8 }, ticks: { on: false }, ext: { gap: 4, over: 5 }, place: { distance: 24 } }),
  'Bold': make({ text: { weight: 9, size: 14, color: '#d0342c', position: 'center' }, line: { color: '#d0342c', thickness: 1.5 }, ends: { type: 'arrow', size: 9 }, ticks: { on: true, length: 14 }, ext: { gap: 4, over: 6 }, place: { distance: 28 } })
};
function color(v, name) {
  var m = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(v).trim());
  if (!m) throw new Error(name + ' must be a color like #336699.');
  var h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h);
}
function check(i) {
  var s = make(), n = U.num, one = U.oneOf;
  Object.keys(s).forEach(function (k) { Object.assign(s[k], i && i[k]); });
  var font = String(s.text.font || '').trim();
  if (!font) throw new Error('Choose a font.');
  return {
    text: { font: font, weight: Math.round(n(s.text.weight, 0, 12, 'Font weight')), size: n(s.text.size, 1, 1000, 'Text size'), color: color(s.text.color, 'Text color'),
      bgOn: !!s.text.bgOn, bgColor: color(s.text.bgColor, 'Background color'), prefix: String(s.text.prefix || '').slice(0, 60), suffix: String(s.text.suffix || '').slice(0, 60), position: one(s.text.position, ['above', 'center', 'below'], 'Text position') },
    line: { color: color(s.line.color, 'Line color'), opacity: n(s.line.opacity, 0, 100, 'Strength'), thickness: n(s.line.thickness, 0.05, 100, 'Thickness'), dashed: !!s.line.dashed, dash: n(s.line.dash, 0.1, 500, 'Dash length') },
    ends: { type: one(s.ends.type, ['arrow', 'slash', 'dot', 'none'], 'Symbol'), size: n(s.ends.size, 0.5, 500, 'Symbol size') },
    ticks: { on: !!s.ticks.on, length: n(s.ticks.length, 0.5, 1000, 'Bar length') },
    ext: { on: !!s.ext.on, gap: n(s.ext.gap, 0, 1000, 'Space next to the wall'), over: n(s.ext.over, 0, 1000, 'Stick out past the line'), length: n(s.ext.length, 0, 100000, 'Guide line length') },
    place: { side: one(s.place.side, ['auto', 'top', 'bottom', 'left', 'right'], 'Side'), distance: n(s.place.distance, 0, 100000, 'Distance'), spacing: n(s.place.spacing, 0, 1000, 'Space between measurements'), rotated: one(s.place.rotated, ['true', 'box'], 'Rotated layers') }
  };
}
module.exports = { make: make, BUILTIN: BUILTIN, check: check };
