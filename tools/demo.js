// Makes the demo document and every picture in the README.
// node tools/demo.js            the document and the plan pictures
// PW=<folder> node tools/demo.js   also the window pictures (needs playwright-core and a Chromium headless shell)
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync, execFile } = require('child_process'), bundle = require('./bundle');
const root = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'hd-demo-')), R = (...f) => path.join(root, ...f), file = R('demo/Home Dimensions Demo.sketch'), docs = R('docs');
fs.mkdirSync(R('build'), { recursive: true });
fs.writeFileSync(R('build/entry-demo.js'), "module.exports = { dims: require('../src/sketch/dims.js'), geo: require('../src/core/geometry.js'), read: require('../src/sketch/read.js') };");
const lib = bundle(R('build/entry-demo.js')) + fs.readFileSync(R('test/engine-lib.js'), 'utf8').replace('__DIMS__', '__main.dims').replace('__GEO__', '__main.geo').replace('__READ__', '__main.read');
fs.writeFileSync(tmp + '/s.js', lib + 'doc = Object.create(doc, { centerOnLayer: { value: function () {} } });\n' + fs.readFileSync(R('demo/plan.js'), 'utf8') + fs.readFileSync(R('test/serve.js'), 'utf8').replace('__DIR__', tmp));
const host = spawn(R('tools/run-host.sh'), [tmp + '/s.js']); let log = '', ended = false; host.stdout.on('data', d => log += d); host.on('close', () => { ended = true; });
let n = 0, chain = Promise.resolve(); const sleep = t => new Promise(r => setTimeout(r, t));
const ask = m => chain = chain.then(async () => {
  const i = ++n; fs.writeFileSync(`${tmp}/t-${i}`, JSON.stringify(m)); fs.renameSync(`${tmp}/t-${i}`, `${tmp}/req-${i}.json`);
  while (!ended) { try { return JSON.parse(fs.readFileSync(`${tmp}/res-${i}.json`, 'utf8')).r; } catch (e) { await sleep(10); } } throw Error('engine stopped: ' + log); });
const ev = async s => { const r = await ask({ eval: s }); if (/^ERR/.test(r)) throw Error(r); return r; };

async function pictures(frames) { // Sketch's own exporter
  await Promise.all(Object.keys(frames).map(k => new Promise((res, rej) => {
    const out = R('build/shot', k); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
    execFile('/Applications/Sketch.app/Contents/MacOS/sketchtool', ['export', 'layers', file, '--item=' + frames[k], '--scales=2', '--output=' + out, '--overwriting'], { timeout: 60000 }, (e, so, se) => {
      const f = fs.readdirSync(out).find(x => /png$/.test(x)); if (!f) return rej(Error('no picture of ' + k + ': ' + so + se)); fs.copyFileSync(path.join(out, f), path.join(docs, 'demo-' + k + '.png')); res(); });
  })));
}
async function windows() {
  const { chromium } = require(path.join(process.env.PW, 'node_modules/playwright-core')), dir = path.join(os.homedir(), 'Library/Caches/ms-playwright'), sh = fs.readdirSync(dir).filter(f => /headless_shell/.test(f)).pop(), sub = path.join(dir, sh, fs.readdirSync(path.join(dir, sh)).find(f => /^chrome/.test(f)));
  const b = await chromium.launch({ executablePath: path.join(sub, fs.readdirSync(sub).find(f => f === 'chrome-headless-shell' || f === 'headless_shell')), args: ['--no-sandbox', '--single-process', '--no-zygote'] });
  const p = await b.newPage({ viewport: { width: 440, height: 800 }, deviceScaleFactor: 2 }); p.setDefaultTimeout(5000);
  await p.exposeFunction('__ask', a => ask({ args: a })); await p.addInitScript(() => { window.postMessage = (...a) => window.__ask(a).then(r => [JSON.stringify(r)]); });
  await p.goto('file://' + encodeURI(R('Home Dimensions.sketchplugin/Contents/Resources/panel.html'))); await p.waitForFunction(() => document.getElementById('sel').textContent !== 'Loading…');
  const pick = async s => { await ev(s); await p.evaluate(s => window.hdState(s), await ask({ args: ['state', false] })); await sleep(300); }, tab = async t => { await p.click(`[data-tab=${t}]`); await sleep(300); };
  const shot = async (name, h, from) => { await p.setViewportSize({ width: 440, height: h || 800 }); await sleep(100); if (from) await p.evaluate(q => { document.querySelector('main').scrollTop += document.querySelector(q).getBoundingClientRect().top - document.querySelector('main').getBoundingClientRect().top - 14; }, from); await p.mouse.move(2, 60); await sleep(150); await p.screenshot({ path: path.join(docs, 'window-' + name + '.png') }); };
  const open = t => p.click(`section:not([hidden]) summary:has-text("${t}")`);
  await pick('sel(a.sofa)'); await shot('measure', 1150);
  await pick("var one = dims().filter(function (g) { return H.data(g).kind === 'width'; })[0]; sel(one); H.act('lookCopy'); 1");
  await ev("var red = H.state().presets.Subtle; red.line.color = '#1f6f8b'; red.text.color = '#1f6f8b'; red.text.weight = 8; red.ends.type = 'dot'; red.ends.size = 4; red.text.size = 12; H.act('presetSave', { name: 'My blue look', style: red }); H.act('presetApply', { name: 'Subtle', to: 'new' }); 1"); await pick('1');
  await p.evaluate(() => document.querySelector('#quick').scrollIntoView()); await shot('looks', 800, '#measure h2:nth-of-type(2)');
  await tab('style'); await shot('style');
  for (const [t, k, q] of [['Number', 'number', '[data-num="text.size"]'], ['Line', 'line'], ['Ends', 'ends', '[data-num="ticks.length"]'], ['Guide', 'guide', '[data-num="ext.gap"]'], ['Position', 'position', '#style [data-num="place.distance"]']]) {
    await open(t); await sleep(100); await p.setViewportSize({ width: 440, height: 900 }); const d = p.locator('#style details[open]'); await d.scrollIntoViewIfNeeded(); await p.mouse.move(2, 60); if (q) await p.hover(q); await sleep(150); await p.screenshot({ path: path.join(docs, 'style-' + k + '.png') }); }
  await tab('units'); await shot('units', 1080); await tab('manage'); await shot('edit', 1080);
  await b.close();
}
(async () => {
  fs.mkdirSync(docs, { recursive: true }); const temp = tmp + '/demo.sketch', frames = JSON.parse(await ev('JSON.stringify(FRAMES)'));
  console.log(await ev(`saveTo(${JSON.stringify(temp)})`));
  // the engine does not know which app it runs in, so the file details are filled in here
  execFileSync('python3', ['-I', '-c', `
import json, plistlib, sys, zipfile
v = plistlib.load(open('/Applications/Sketch.app/Contents/Info.plist', 'rb')); src = zipfile.ZipFile(sys.argv[1])
with zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED) as out:
    for n in src.namelist():
        d = src.read(n)
        if n == 'meta.json':
            m = json.loads(d)
            for x in (m, m['created']): x.update(app='com.bohemiancoding.sketch3', appVersion=v['CFBundleShortVersionString'], build=int(v['CFBundleVersion']), variant='NONAPPSTORE')
            m['saveHistory'] = ['NONAPPSTORE.' + v['CFBundleVersion']]; d = json.dumps(m)
        out.writestr(n, d)`, temp, file]);
  const jobs = [pictures(frames)]; if (process.env.PW) jobs.push(windows()); else console.log('Window pictures skipped: PW is not set.');
  const r = await Promise.allSettled(jobs); fs.writeFileSync(`${tmp}/req-${n + 1}.json`, '{"quit":1}');
  r.filter(x => x.reason).forEach(x => { process.exitCode = 1; console.log('FAILED ' + x.reason.stack); }); if (!process.exitCode) console.log('Done.');
})().catch(e => { console.log(e.stack); process.exit(1); });
