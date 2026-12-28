const t = require('node:test'), a = require('node:assert'); const G = require('../src/core/geometry'), L = require('../src/core/layout'), Y = require('../src/core/style');
const P = G.P, M = (s, x) => ({ w: s.length * x.size * .55, h: x.size * 1.2 });
const ob = (x, y, w, h, solid = true) => { const g = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)]; return { polys: [g], closed: true, solid, box: G.bounds(g), pad: 0 }; };
const top = (w, st, text, y = 0) => ({ n: P(0, -1), base: -y, draw: (l, o) => L.linear({ a: P(0, y), b: P(w, y), u: P(1, 0), n: P(0, -1), level: l, text }, st, M, o) });
const bot = (w, h, st, text) => ({ n: P(0, 1), base: h, draw: (l, o) => L.linear({ a: P(0, h), b: P(w, h), u: P(1, 0), n: P(0, 1), level: l, text }, st, M, o) });
// No label may touch any other hard part, for every style and span length
const selfClean = (cv, why) => { const labels = cv.prims.filter(p => p.t === 'text'), r = p => ({ c: p.c, w: p.w - .5, h: p.h - .5, angle: p.angle });
  const others = cv.hard.filter(h => !labels.some(l => l.c === h.c)); labels.forEach((l, i) => { a.ok(!L.touches(r(l), others, 0), why + ' label ' + l.text + ' overlaps line work'); labels.slice(i + 1).forEach(m => a.ok(!L.touches(r(l), [r(m)], 0), why + ' labels overlap')); }); };
const styles = []; for (const b of Object.keys(Y.BUILTIN)) for (const position of ['above', 'center', 'below']) for (const type of ['arrow', 'slash', 'dot', 'none']) for (const bgOn of [false, true]) styles.push([[b, position, type, bgOn].join('/'), Y.make(Object.fromEntries(Object.entries(Y.BUILTIN[b]).map(([k, v]) => [k, Object.assign({}, v, k === 'text' ? { position, bgOn } : k === 'ends' ? { type } : {})])))]);
t('no self overlap at any span', () => { for (const [n, st] of styles) for (const w of [1, 5, 10, 18, 25, 32, 40, 48, 55, 70, 100, 251]) { const p = L.place([top(w, st, w + ' cm')], 20, [], null); selfClean(p.cv, n + ' w=' + w); a.ok(L.hardBox(p.cv.hard).y1 <= -L.CLEAR + 1e-6, 'covers source'); } });
t('chains never overlap', () => { for (const [n, st] of styles) for (const v of [[0, 100, 200], [0, 5, 100, 105, 110, 300], [0, 10, 20, 30, 40, 50, 60], [0, 90, 92, 251], [0, 3, 6]]) for (const N of [P(0, -1), P(0, 1)]) { const cv = L.chain({ stops: v.map(x => P(x, 0)), u: P(1, 0), n: N, level: 30, texts: v.slice(1).map((x, i) => (x - v[i]) + ' cm'), total: v[v.length - 1] + ' cm' }, st, M, []); a.equal(cv.prims.filter(p => p.t === 'text').length, v.length); selfClean(cv, n + ' ' + v); } });
t('placement', () => { const st = Y.make();
  const free = L.place([top(200, st, 'x')], 20, [], null); a.equal(free.level, 20);
  a.equal(L.place([top(200, st, 'x')], 20, [ob(500, -60, 50, 50), ob(0, 40, 200, 50)], null).level, 20, 'unrelated layers ignored');
  const O = [ob(50, -40, 50, 30)], p = L.place([top(200, st, 'x')], 20, O, null); a.ok(p.level > 40 && p.level < 52, 'just past the obstacle: ' + p.level); a.ok(!L.blocked(p.cv.hard, P(0, 0), O));
  const q = L.place([top(200, st, 'x'), bot(200, 80, st, 'x')], 20, O, null); a.equal(q.n.y, 1, 'auto picks the free side');
  const wall = [ob(-300, -300, 800, 600, false)]; a.equal(L.place([top(200, st, 'x')], 20, wall, null).level, 20, 'inside a room is fine');
  a.equal(L.place([top(200, st, 'x'), bot(200, 80, st, 'x')], 20, [], { x0: -50, y0: -5, x1: 250, y1: 400 }).n.y, 1, 'stays in the frame');
  const d1 = L.place([top(200, st, '200 cm')], 20, [], null), d2 = L.place([top(120, st, '120 cm')], 20, d1.cv.hard.map(L.asObstacle), null); a.ok(!L.blocked(d2.cv.hard, P(0, 0), d1.cv.hard.map(L.asObstacle)));
  const ext = p.cv.prims.filter(x => x.role === 'ext'); a.equal(ext.length, 2);
  const e2 = L.place([top(200, st, 'x')], 20, [ob(-5, -40, 30, 30)], null).cv.prims.filter(x => x.role === 'ext'); a.ok(Math.max(e2[0].p.y, e2[0].q.y) < -40, 'extension line starts past the obstacle');
});
t('readable', () => { for (let i = 0; i < 360; i += 7.5) { const r = L.readable(P(Math.cos(i * Math.PI / 180), Math.sin(i * Math.PI / 180))); a.ok(r >= -90 && r < 90); } a.equal(L.readable(P(0, 1)), -90); a.equal(L.readable(P(0, -1)), -90); a.equal(L.readable(P(-1, 0)), 0); });
t('area label', () => { const st = Y.make(), room = [[P(0, 0), P(300, 0), P(300, 100), P(100, 100), P(100, 300), P(0, 300)]];
  const c = L.areaLabel(room, '5 m²', st, M, []).prims[0].c; a.ok(G.inPolygons(c, room)); const O = [ob(0, 0, 300, 90), ob(5, 100, 90, 100)]; const cv = L.areaLabel(room, '5 m²', st, M, O); a.ok(!L.blocked(cv.hard, P(0, 0), O)); a.ok(G.inPolygons(cv.prims[0].c, room));
  const full = [ob(0, 0, 300, 300)], o = L.areaLabel(room, '5 m²', st, M, full); a.ok(!L.blocked(o.hard, P(0, 0), full)); });
t('style check', () => { a.throws(() => Y.check({ text: { size: 'x' } }), /Text size/); a.throws(() => Y.check({ line: { color: 'red' } }), /color/); a.equal(Y.check({ line: { thickness: '0,5' } }).line.thickness, .5); });
t('guide lines match at both ends next to another measurement', () => { // the 84 cm above 251.4 cm case
  const st = Y.check({ ext: { on: true, gap: 6, over: 3, length: 0 }, ends: { type: 'arrow', size: 6 }, place: { distance: 6, spacing: 6 } });
  const near = L.linear({ a: P(0, 0), b: P(530, 0), u: P(1, 0), n: P(0, -1), level: 8, text: '251.4 cm' }, st, M, []).hard.map(h => Object.assign(L.asObstacle(h), { pad: 4, extPad: 0 }));
  const ext = (x0, x1, level, obs) => L.linear({ a: P(x0, 0), b: P(x1, 0), u: P(1, 0), n: P(0, -1), level, text: '84 cm' }, st, M, obs).prims.filter(p => p.role === 'ext').map(p => [Math.min(p.p.y, p.q.y), Math.max(p.p.y, p.q.y)]);
  for (const [x0, x1, level] of [[5, 182, 31], [182, 529.5, 53], [1, 300, 40], [100, 300, 40]]) {
    const e = ext(x0, x1, level, near); a.equal(e.length, 2); a.deepEqual(e[0], e[1], 'ends differ at ' + x0); a.ok(e[0][1] - e[0][0] > level - 8 - 8, 'too short at ' + x0);
  }
  const step = L.linear({ a: P(0, 0), b: P(100, 30), u: P(1, 0), n: P(0, -1), level: 40, text: 'x' }, st, M, []).prims.filter(p => p.role === 'ext').map(p => Math.max(p.p.y, p.q.y));
  a.deepEqual(step, [-6, 24], 'with nothing in the way each end still reaches its own wall');
});
