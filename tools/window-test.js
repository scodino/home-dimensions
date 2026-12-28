// Opens the real window and uses the real message bridge. Needs a screen; does not start Sketch.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process'), root = path.join(__dirname, '..');
const f = path.join(process.env.TMPDIR || os.tmpdir(), 'hd-window.js');
fs.writeFileSync(f, fs.readFileSync(path.join(root, 'Home Dimensions.sketchplugin/Contents/Sketch/plugin.js'), 'utf8') + fs.readFileSync(path.join(root, 'test/window.js'), 'utf8').replace('__ROOT__', root));
const r = spawnSync(path.join(__dirname, 'run-host.sh'), [f], { encoding: 'utf8', env: Object.assign({}, process.env, { HD_STEPS: path.join(root, 'test/window-steps.txt'), HD_SNAP: path.join(root, 'build/window-real.png') }) }), t = r.stdout || '';
// remove only what this test wrote
for (const [d, k] of [['plugin.sketch.com.sketchapp.temporary-script', 'defaults'], ['plugin.sketch.com.sketchapp.temporary-script', 'presets'], ['hd-host', 'NSWindow Frame com.homedimensions.sketch.window2']]) spawnSync('defaults', ['delete', d, k]);
const ok = [/sel: Open a document/, /Nothing is selected/, /Saved the look/, /Deleted the look/, /CLOSED 1/].map(x => x.test(t)); console.log(ok.every(Boolean) ? 'window: 5 passed' : 'window FAILED\n' + t.slice(-2500)); process.exit(ok.every(Boolean) ? 0 : 1);
