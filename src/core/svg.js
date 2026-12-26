// Draws layout shapes as SVG, for the live preview.
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var CSS_WEIGHT = [100, 100, 200, 300, 300, 400, 500, 600, 600, 700, 800, 900, 900];
function f(n) { return Math.round(n * 100) / 100; }
module.exports = function (prims, st) {
  var L = st.line, op = L.opacity / 100;
  return prims.map(function (p) {
    if (p.t === 'line') return '<line x1="' + f(p.p.x) + '" y1="' + f(p.p.y) + '" x2="' + f(p.q.x) + '" y2="' + f(p.q.y) + '" stroke="' + L.color + '" stroke-opacity="' + op + '" stroke-width="' + L.thickness + '"' + (L.dashed && p.role === 'line' ? ' stroke-dasharray="' + L.dash + '"' : '') + '/>';
    if (p.t === 'poly') return '<polygon points="' + p.pts.map(function (q) { return f(q.x) + ',' + f(q.y); }).join(' ') + '" fill="' + L.color + '" fill-opacity="' + op + '"/>';
    if (p.t === 'dot') return '<circle cx="' + f(p.c.x) + '" cy="' + f(p.c.y) + '" r="' + p.r + '" fill="' + L.color + '" fill-opacity="' + op + '"/>';
    var tr = ' transform="rotate(' + f(p.angle) + ' ' + f(p.c.x) + ' ' + f(p.c.y) + ')"';
    if (p.t === 'rect') return '<rect x="' + f(p.c.x - p.w / 2) + '" y="' + f(p.c.y - p.h / 2) + '" width="' + f(p.w) + '" height="' + f(p.h) + '" fill="' + st.text.bgColor + '"' + tr + '/>';
    return '<text x="' + f(p.c.x) + '" y="' + f(p.c.y) + '" text-anchor="middle" dominant-baseline="central" font-family="' + esc(st.text.font) + '" font-size="' + st.text.size + '" font-weight="' + CSS_WEIGHT[st.text.weight] + '" fill="' + st.text.color + '"' + tr + '>' + esc(p.text) + '</text>';
  }).join('');
};
