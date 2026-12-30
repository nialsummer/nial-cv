const topo = require('topojson-client');
const w = require('world-atlas/land-110m.json');
const land = topo.feature(w, w.objects.land);
const P = { lon0: -135, lat0: 62, k: 6 }, LON1 = 33, LAT1 = -40;
const W = (LON1 - P.lon0) * P.k, H = (P.lat0 - LAT1) * P.k, M = 8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function dp(pts, tol) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  let [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], md = 0, mi = 0;
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / L;
    if (d > md) { md = d; mi = i; }
  }
  if (md <= tol) return [pts[0], pts[pts.length - 1]];
  return dp(pts.slice(0, mi + 1), tol).slice(0, -1).concat(dp(pts.slice(mi), tol));
}
let d = '', n = 0, rings = 0;
const polys = land.features ? land.features.flatMap(f => f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]) : land.geometry.coordinates;
for (const poly of polys) for (const ring of poly) {
  if (!ring.some(([lon, lat]) => lon > P.lon0 && lon < LON1 && lat < P.lat0 && lat > LAT1)) continue; // no vertex inside the window
  let pts = ring.map(([lon, lat]) => [
    (clamp(lon, P.lon0 - M, LON1 + M) - P.lon0) * P.k,
    (P.lat0 - clamp(lat, LAT1 - M, P.lat0 + M)) * P.k]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) continue;         // outside the window
  if ((x1 - x0) < 5 && (y1 - y0) < 5) continue;                // specks
  const half = Math.floor(pts.length / 2);                      // closed ring: simplify in two halves
  pts = dp(pts.slice(0, half + 1), 0.7).slice(0, -1).concat(dp(pts.slice(half), 0.7));
  pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  if (pts.length < 4) continue;
  d += 'M' + pts.slice(0, -1).map(p => Math.round(p[0]) + ' ' + Math.round(p[1])).join('L') + 'Z';
  n += pts.length; rings++;
}
require('fs').writeFileSync('land.json', JSON.stringify({ projection: Object.assign({ type: 'equirectangular' }, P), size: [W, H], land: d }));
console.log({ W, H, rings, n, bytes: d.length });
