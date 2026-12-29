const t = require('node:test'), a = require('node:assert'); const U = require('../src/core/units'), G = require('../src/core/geometry');
const S = { value: 1, unit: 'cm' }, u = (o) => Object.assign({}, U.DEFAULT_UNITS, o);
t('formats', () => {
  a.equal(U.formatLength(251, S, u()), '251 cm'); a.equal(U.formatLength(250.55, S, u({ separator: ',' })), '250,6 cm');
  a.equal(U.formatLength(251, S, u({ unit: 'm', decimals: 2 })), '2.51 m'); a.equal(U.formatLength(250, S, u({ unit: 'm', decimals: 2, keepZeros: true })), '2.50 m');
  a.equal(U.formatLength(251, S, u({ unit: 'ftin', fraction: 4 })), '8\' 2 3/4"'); a.equal(U.formatLength(251, S, u({ dual: true })), '251 cm / 8\' 2 7/8"');
  a.equal(U.formatLength(251, S, u({ showUnit: false })), '251'); a.equal(U.formatLength(253, S, u({ roundTo: 5 })), '255 cm'); a.equal(U.formatLength(253, S, u({ roundTo: 5, roundMode: 'down' })), '250 cm'); a.equal(U.formatLength(2.4, S, u({ roundTo: 0.5, decimals: 0 })), '2.5 cm');
  a.equal(U.formatLength(251.2, S, u({ decimals: 0, roundMode: 'up' })), '252 cm'); a.equal(U.formatLength(251, S, u({ decimals: 0, roundMode: 'up' })), '251 cm');
  a.equal(U.formatLength(11.99, { value: 1, unit: 'in' }, u({ unit: 'ftin' })), '1\' 0"'); a.equal(U.formatLength(95.999, { value: 1, unit: 'in' }, u({ unit: 'ftin' })), '8\' 0"');
  a.equal(U.formatLength(9.5, { value: 1, unit: 'in' }, u({ unit: 'ftin' })), '9 1/2"'); a.equal(U.formatLength(0.5, { value: 1, unit: 'in' }, u({ unit: 'ftin' })), '1/2"'); a.equal(U.formatLength(1.005, { value: 1, unit: 'm' }, u({ unit: 'm', decimals: 2 })), '1.01 m');
  a.equal(U.formatArea(400 * 300, S, u()), '12 m²'); a.equal(U.formatArea(10, { value: 1, unit: 'ft' }, u({ unit: 'ftin' })), '10 ft²'); a.equal(U.formatArea(120000, S, u({ dual: true })), '12 m² / 129.17 ft²');
});
t('parses', () => {
  const near = (s, v, d) => a.ok(Math.abs(U.parseLength(s, d || 'cm') - v) < 1e-6, s + ' ' + U.parseLength(s, d || 'cm'));
  near('251', 2510); near('2,51 m', 2510); near('2.51m', 2510); near('8\' 2 3/4"', 98.75 * 25.4); near('8’2”', 98 * 25.4); near('8 ft 2 in', 98 * 25.4); near('8ft', 96 * 25.4); near('30 in', 762); near('3/4"', 19.05); near('1,234.5 mm', 1234.5); near('5', 127, 'ftin'); near('2 metres', 2000);
  ['', 'abc', '-5', '0', '5 kg', '1/0"', '1.2.3'].forEach(s => a.equal(U.parseLength(s, 'cm'), null, s));
  a.deepEqual(U.calibrate(125.5, 2510, 'cm'), { value: 2, unit: 'cm' }); a.throws(() => U.checkScale({ value: 'x', unit: 'cm' })); a.throws(() => U.checkScale({ value: 0, unit: 'cm' })); a.equal(U.checkScale({ value: '0,5', unit: 'm' }).value, .5);
});
t('geometry', () => {
  const k = .5522847498, c = `M100 0 C100 ${100 * k} ${100 * k} 100 0 100 C${-100 * k} 100 -100 ${100 * k} -100 0 C-100 ${-100 * k} ${-100 * k} -100 0 -100 C${100 * k} -100 100 ${-100 * k} 100 0Z`;
  a.ok(Math.abs(G.pathArea(G.parsePath(c)) / (Math.PI * 1e4) - 1) < 5e-4);
  a.equal(G.pathArea(G.parsePath('M0 0H400V300H200V100H0Z')), 400 * 300 - 200 * 200); a.equal(G.pathArea(G.parsePath('M0,0h10v10h-10z M2,2h2v2h-2z')), 96); a.equal(G.pathArea(G.parsePath('M0,0h10v10h-10z M2,2v2h2v-2z M20,0h5v5h-5z')), 121);
  const m = G.layerMatrix({ x: 10, y: 20, width: 100, height: 40 }, 30, true, false), p = G.apply(m, { x: 0, y: 0 }); a.ok(Math.abs(p.x - 93.3012702) < 1e-6 && Math.abs(p.y + 2.32050808) < 1e-6);
  const q = G.apply(G.invert(m), p); a.ok(Math.abs(q.x) < 1e-9 && Math.abs(q.y) < 1e-9);
  const R = G.rectAt({ x: 0, y: 0 }, 10, 10, 0); a.ok(G.segmentHitsConvex({ x: -20, y: 0 }, { x: 20, y: 0 }, R)); a.ok(!G.segmentHitsConvex({ x: -20, y: 6 }, { x: 20, y: 6 }, R)); a.ok(!G.segmentHitsConvex({ x: 20, y: -20 }, { x: 20, y: 20 }, R)); a.ok(G.segmentHitsConvex({ x: 1, y: 1 }, { x: 2, y: 2 }, R));
});
