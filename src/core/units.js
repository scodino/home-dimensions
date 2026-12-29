// Units, number formatting and parsing. No Sketch calls here.
var MM = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };
var AREA = { 'mm2': 1, 'cm2': 100, 'm2': 1e6, 'in2': 645.16, 'ft2': 92903.04 };
var AREA_LABEL = { 'mm2': 'mm²', 'cm2': 'cm²', 'm2': 'm²', 'in2': 'in²', 'ft2': 'ft²' };

var DEFAULT_SCALE = { value: 1, unit: 'cm' };
var DEFAULT_UNITS = {
  unit: 'cm', decimals: 1, keepZeros: false, roundTo: 0, roundMode: 'nearest', showUnit: true,
  separator: '.', fraction: 8, dual: false, dualUnit: 'ftin', dualDecimals: 2, areaUnit: 'auto', areaDecimals: 2
};

function roundBy(v, mode) {
  // Guard against 2.4999999999 style float noise before rounding.
  var e = Math.max(1e-9, Math.abs(v) * 1e-10);
  if (mode === 'up') return Math.ceil(v - e);
  if (mode === 'down') return Math.floor(v + e);
  return Math.floor(v + 0.5 + e);
}

function formatNumber(v, decimals, u) {
  var step = Number(u.roundTo) || 0;
  if (step > 0) { v = roundBy(v / step, u.roundMode) * step; decimals = Math.max(decimals, Math.min(6, (String(step).split('.')[1] || '').length)); } // steps of 0.5 need their digit
  var p = Math.pow(10, decimals);
  v = roundBy(v * p, step > 0 ? 'nearest' : u.roundMode) / p;
  var s = v.toFixed(decimals);
  if (!u.keepZeros && s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return u.separator === ',' ? s.replace('.', ',') : s;
}

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

function formatFeetInches(mm, u) {
  var den = Number(u.fraction) || 8;
  var n = roundBy(mm / 25.4 * den, u.roundMode);       // whole number of 1/den inches
  var perFoot = 12 * den, ft = Math.floor(n / perFoot);
  n -= ft * perFoot;
  var inch = Math.floor(n / den), num = n - inch * den, frac = '';
  if (num) { var g = gcd(num, den); frac = (num / g) + '/' + (den / g); }
  var i = (inch || !frac ? String(inch) : '') + (inch && frac ? ' ' : '') + frac + '"';
  return ft ? ft + "' " + i : i;
}

function formatOne(mm, unit, decimals, u) {
  if (unit === 'ftin') return formatFeetInches(mm, u);
  return formatNumber(mm / MM[unit], decimals, u) + (u.showUnit ? ' ' + unit : '');
}

function pointsToMM(points, scale) { return points * scale.value * MM[scale.unit]; }

function formatLength(points, scale, u) {
  var mm = pointsToMM(points, scale), s = formatOne(mm, u.unit, u.decimals, u);
  // A step such as "nearest 5" is meant for the main unit only.
  if (u.dual) s += ' / ' + formatOne(mm, u.dualUnit, u.dualDecimals, Object.assign({}, u, { roundTo: 0 }));
  return s;
}

function areaUnitFor(u, unit) {
  if (u.areaUnit && u.areaUnit !== 'auto') return u.areaUnit;
  return /^(in|ft|ftin)$/.test(unit || u.unit) ? 'ft2' : 'm2';
}

function formatArea(points2, scale, u) {
  var k = scale.value * MM[scale.unit], mm2 = points2 * k * k;
  function one(a) {
    return formatNumber(mm2 / AREA[a], u.areaDecimals, Object.assign({}, u, { roundTo: 0 })) + (u.showUnit ? ' ' + AREA_LABEL[a] : '');
  }
  var a = areaUnitFor(u), s = one(a);
  if (u.dual) { var b = a === 'ft2' || a === 'in2' ? 'm2' : 'ft2'; s += ' / ' + one(b); }
  return s;
}

function parseNumber(s) {
  s = String(s === null || s === undefined ? '' : s).trim().replace(/[\s\u00a0\u202f]/g, '').replace(/[−–]/g, '-');
  if (!s) return NaN;
  var c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

// "3/4", "2 3/4", "2.75" -> number
function parseMixed(s) {
  s = s.trim();
  var m = /^(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (m) return Number(m[3]) ? Number(m[1] || 0) + Number(m[2]) / Number(m[3]) : NaN;
  return parseNumber(s);
}

// Returns millimetres, or null if the text is not a usable length.
function parseLength(text, defaultUnit) {
  var s = String(text || '').toLowerCase().trim()
    .replace(/[’′‘]/g, "'").replace(/[”″“]/g, '"').replace(/''/g, '"')
    .replace(/feet|foot/g, 'ft').replace(/inches|inch/g, 'in')
    .replace(/millimet(er|re)s?/g, 'mm').replace(/centimet(er|re)s?/g, 'cm').replace(/met(er|re)s?/g, 'm')
    .replace(/ft\.?/g, "'").replace(/in\.?(?=\s*$)/g, '"');
  if (!s) return null;
  var mm, m;
  if (s.indexOf("'") >= 0 || s.indexOf('"') >= 0) {
    m = /^(?:([^'"]+)')?\s*-?\s*(?:([^'"]+)"?)?$/.exec(s);
    if (!m || (!m[1] && !m[2])) return null;
    var f = m[1] ? parseMixed(m[1]) : 0, i = m[2] ? parseMixed(m[2]) : 0;
    mm = f * 304.8 + i * 25.4;
  } else {
    m = /^(.*?)(mm|cm|m)?$/.exec(s);
    var unit = m[2] || (defaultUnit === 'ftin' ? 'in' : defaultUnit);
    mm = parseMixed(m[1]) * MM[unit];
  }
  return isFinite(mm) && mm > 0 ? mm : null;
}

function calibrate(points, mm, unit) {
  if (!(points > 0) || !(mm > 0)) return null;
  return { value: Number((mm / points / MM[unit]).toPrecision(12)), unit: unit };
}

function num(v, min, max, name) {
  var n = typeof v === 'number' ? v : parseNumber(v);
  if (!isFinite(n)) throw new Error(name + ' must be a number.');
  if (n < min || n > max) throw new Error(name + ' must be between ' + min + ' and ' + max + '.');
  return n;
}
function oneOf(v, list, name) { if (list.indexOf(v) < 0) throw new Error(name + ' is not a valid choice.'); return v; }

function checkScale(s) {
  var v = typeof s.value === 'number' ? s.value : parseNumber(s.value);
  if (!isFinite(v) || v <= 0) throw new Error('The scale must be a number above 0.');
  return { value: v, unit: oneOf(s.unit, Object.keys(MM), 'Scale unit') };
}
function checkUnits(u) {
  u = Object.assign({}, DEFAULT_UNITS, u);
  var units = Object.keys(MM).concat('ftin');
  return {
    unit: oneOf(u.unit, units, 'Label unit'), decimals: Math.round(num(u.decimals, 0, 6, 'Decimals')), keepZeros: !!u.keepZeros,
    roundTo: num(u.roundTo || 0, 0, 1e6, 'Rounding'), roundMode: oneOf(u.roundMode, ['nearest', 'up', 'down'], 'Rounding'),
    showUnit: !!u.showUnit, separator: oneOf(u.separator, ['.', ','], 'Decimal sign'),
    fraction: oneOf(Number(u.fraction), [1, 2, 4, 8, 16, 32, 64], 'Fraction'), dual: !!u.dual,
    dualUnit: oneOf(u.dualUnit, units, 'Second unit'), dualDecimals: Math.round(num(u.dualDecimals, 0, 6, 'Second unit decimals')),
    areaUnit: oneOf(u.areaUnit, ['auto'].concat(Object.keys(AREA)), 'Area unit'), areaDecimals: Math.round(num(u.areaDecimals, 0, 6, 'Area decimals'))
  };
}

module.exports = { MM: MM, DEFAULT_SCALE: DEFAULT_SCALE, DEFAULT_UNITS: DEFAULT_UNITS, formatLength: formatLength, formatArea: formatArea,
  parseLength: parseLength, parseNumber: parseNumber, calibrate: calibrate, checkScale: checkScale, checkUnits: checkUnits, num: num, oneOf: oneOf, pointsToMM: pointsToMM };
