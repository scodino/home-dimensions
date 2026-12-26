// Builds each engine test and runs them side by side. Exit code 1 on any failure.
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), bundle = require('./bundle');
const root = path.join(__dirname, '..'), tmp = process.env.TMPDIR || os.tmpdir();
fs.writeFileSync(path.join(root, 'build/entry.js'), "module.exports = { dims: require('../src/sketch/dims.js'), selftest: require('../src/sketch/selftest.js'), geo: require('../src/core/geometry.js'), read: require('../src/sketch/read.js') };");
const lib = bundle(path.join(root, 'build/entry.js')) + fs.readFileSync(path.join(root, 'test/engine-lib.js'), 'utf8').replace('__DIMS__', '__main.dims').replace('__GEO__', '__main.geo').replace('__READ__', '__main.read');
const names = (process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, 'test')).filter(f => /^engine-(?!lib)/.test(f)));
Promise.all(names.map(n => new Promise(res => {
  const f = path.join(tmp, 'hd-' + n); fs.writeFileSync(f, lib + 'try {\n' + fs.readFileSync(path.join(root, 'test', n), 'utf8') + '\n} catch (e) { fails++; out.push("CRASH " + e + " " + e.stack); done(); }');
  const t = Date.now(), p = spawn(path.join(__dirname, 'run-host.sh'), [f]); let o = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d);
  p.on('close', () => { const ok = /DONE \d+ passed, 0 failed/.test(o); console.log(`--- ${n} (${Date.now() - t} ms) ${ok ? 'PASS' : 'FAIL'}\n${o.trim() || '(no output: the host crashed or timed out)'}`); res(ok); });
}))).then(r => process.exit(r.every(Boolean) ? 0 : 1));
