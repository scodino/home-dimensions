// Builds "Home Dimensions.sketchplugin". No packages needed: node tools/build.js
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), bundle = require('./bundle');
const root = path.join(__dirname, '..'), out = path.join(root, 'Home Dimensions.sketchplugin/Contents');
const C = (identifier, name, shortcut) => Object.assign({ identifier, name, script: 'plugin.js', handler: 'onCommand' }, shortcut ? { shortcut: 'ctrl shift ' + shortcut } : {});
const commands = [
  C('window', 'Open Home Dimensions', 'd'),
  C('width', 'Width', 'w'), C('height', 'Height', 'h'), C('both', 'Width and Height', 'b'), C('length', 'Length of Line'), C('convert', 'Turn Lines into Measurements', 'l'),
  C('gap', 'Space Between 2 Objects', 'g'), C('chain', 'Wall, Piece by Piece', 'c'), C('area', 'Room Area', 'a'),
  C('calibrate', 'Set Real Size from a Line…'), C('label', 'Write Your Own Text…'),
  C('update-selected', 'Update Selected'), C('update-all', 'Update All', 'u'), C('select-all', 'Select All on This Page'),
  C('show-all', 'Show All'), C('hide-all', 'Hide All'), C('lock-all', 'Lock All'), C('unlock-all', 'Unlock All'),
  C('reset-selected', 'Put Selected Back in Place'), C('remove-selected', 'Remove Selected'), C('remove-all', 'Remove All'),
  { identifier: 'self-test', name: 'Run Self-Test', script: 'plugin.js', handler: 'onSelfTest' },
  { identifier: 'selection-changed', name: 'Selection Changed', script: 'plugin.js', handlers: { actions: { 'SelectionChanged.finish': 'onSelection' } } }
];
const manifest = {
  name: 'Home Dimensions', identifier: 'com.homedimensions.sketch', version: '1.0.0', description: 'Measurements for floor plans: walls, furniture, spaces between them and room areas.', author: 'Eduardo Scodino',
  homepage: 'https://github.com/scodino/home-dimensions', appcast: 'https://github.com/scodino/home-dimensions/releases/latest/download/appcast.json',
  compatibleVersion: '2025.1', bundleVersion: 1, disableCocoaScriptPreprocessor: true, scope: 'application', icon: 'icon.png', commands,
  menu: { title: 'Home Dimensions', items: ['window', '-', 'width', 'height', 'both', 'length', 'convert', 'gap', 'chain', 'area', '-', 'calibrate', 'label', '-', 'update-selected', 'update-all', 'select-all',
    { title: 'Show, Hide and Lock', items: ['show-all', 'hide-all', '-', 'lock-all', 'unlock-all'] }, 'reset-selected', '-', 'remove-selected', 'remove-all', '-', 'self-test'] }
};
// Shortcuts must be unique and free in the installed Sketch
const keys = commands.filter(c => c.shortcut).map(c => c.shortcut);
if (new Set(keys).size !== keys.length) throw new Error('duplicate shortcut');
const nib = '/Applications/Sketch.app/Contents/Resources/Base.lproj/MainMenu.nib';
if (fs.existsSync(nib)) {
  const used = execFileSync('python3', ['-I', path.join(__dirname, 'sketch-shortcuts.py'), nib], { encoding: 'utf8' }).split('\n').map(l => l.split(' | ')[0]).map(k => { // an upper-case letter means shift
    const p = k.split(' '), c = p.pop(); return (p.join(' ') + (/^[A-Z]$/.test(c) && !p.includes('shift') ? ' shift' : '') + ' ' + c.toLowerCase()).trim(); });
  const clash = keys.filter(k => used.includes(k)); if (clash.length) throw new Error('clashes with Sketch: ' + clash);
  if (used.length < 100) throw new Error('could not read Sketch shortcuts');
}
fs.rmSync(path.join(root, 'Home Dimensions.sketchplugin'), { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'Sketch'), { recursive: true }); fs.mkdirSync(path.join(out, 'Resources'), { recursive: true });
fs.writeFileSync(path.join(out, 'Sketch/manifest.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(out, 'Sketch/plugin.js'), bundle(path.join(root, 'src/sketch/main.js')) + ['onCommand', 'onSelection', 'onSelfTest'].map(h => `function ${h}(context) { return __main.${h}(context); }\n`).join(''));
fs.mkdirSync(path.join(root, 'build'), { recursive: true });
fs.writeFileSync(path.join(root, 'build/core.js'), "module.exports = { units: require('../src/core/units'), layout: require('../src/core/layout'), style: require('../src/core/style'), geometry: require('../src/core/geometry'), svg: require('../src/core/svg') };");
const core = '(function () {' + bundle(path.join(root, 'build/core.js')) + 'window.HD = __main; })();';
fs.writeFileSync(path.join(out, 'Resources/panel.html'), fs.readFileSync(path.join(root, 'src/ui/panel.html'), 'utf8').replace('/*CORE*/', () => core));
for (const m of ['sketch-module-web-view', 'mocha-js-delegate']) fs.copyFileSync(path.join(root, 'vendor', m, 'LICENSE'), path.join(out, 'Resources', m + '-LICENSE.txt'));
execFileSync('python3', ['-I', path.join(__dirname, 'icon.py'), path.join(out, 'Resources/icon.png')]);
console.log('Built. Shortcuts checked: ' + keys.join(', '));
