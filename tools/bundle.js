// Tiny bundler: wraps CommonJS files so one script holds everything.
const fs = require('fs'), path = require('path');
module.exports = function bundle(entry) {
  const ids = new Map(), out = [];
  function add(file) {
    if (ids.has(file)) return ids.get(file);
    const id = ids.size; ids.set(file, id);
    const src = fs.readFileSync(file, 'utf8').replace(/require\(['"](\.[^'"]*|mocha-js-delegate|sketch-module-web-view(?:\/remote)?)['"]\)/g, (m, r) => {
      let f = r[0] === '.' ? path.resolve(path.dirname(file), r) : path.join(__dirname, '../vendor', r.replace('sketch-module-web-view/remote', 'sketch-module-web-view/remote.js'));
      for (const c of [f, f + '.js', path.join(f, 'index.js'), path.join(f, 'lib/index.js')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return '__load(' + add(c) + ')';
      throw new Error('missing ' + r + ' in ' + file);
    });
    out[id] = `/* ${path.relative(path.join(__dirname, '..'), file)} */ function (module, exports) {\n${src}\n}`;
    return id;
  }
  const e = add(path.resolve(entry));
  return `var __defs = [\n${out.join(',\n')}\n], __cache = {};\nfunction __load(i) { if (!__cache[i]) { var m = __cache[i] = { exports: {} }; __defs[i](m, m.exports); } return __cache[i].exports; }\nvar __main = __load(${e});\n`;
};
