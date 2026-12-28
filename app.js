import * as THREE from './three.module.min.js';

// ---------- physical data ----------
const C = 299792.458;                     // km/s
const AU = 149597870.7;                   // km
const D2R = Math.PI / 180;
const EPS = 23.4392911 * D2R;             // obliquity of the ecliptic, J2000
const BODY = {                            // equatorial radius (km), flattening, obliquity (deg) for the drawing
  sun:     { name: 'Sun',     r: 695700,   f: 0,       tilt: 7.25,  tex: 'sun.jpg',     star: true },
  mercury: { name: 'Mercury', r: 2439.7,   f: 0.0009,  tilt: 0.03,  tex: 'mercury.jpg' },
  venus:   { name: 'Venus',   r: 6051.8,   f: 0,       tilt: 177.4, tex: 'venus.jpg' },
  earth:   { name: 'Earth',   r: 6378.137, f: 0.003353, tilt: 23.44, tex: 'earth.jpg', clouds: true },
  moon:    { name: 'Moon',    r: 1738.1,   f: 0.0012,  tilt: 6.68,  tex: 'moon.jpg' },
  mars:    { name: 'Mars',    r: 3396.2,   f: 0.00589, tilt: 25.19, tex: 'mars.jpg' },
  jupiter: { name: 'Jupiter', r: 71492,    f: 0.06487, tilt: 3.13,  tex: 'jupiter.jpg' },
  saturn:  { name: 'Saturn',  r: 60268,    f: 0.09796, tilt: 26.73, tex: 'saturn.jpg', rings: true },
  uranus:  { name: 'Uranus',  r: 25559,    f: 0.02293, tilt: 97.77, tex: 'uranus.jpg' },
  neptune: { name: 'Neptune', r: 24764,    f: 0.01708, tilt: 28.32, tex: 'neptune.jpg' },
  pluto:   { name: 'Pluto',   r: 1188.3,   f: 0,       tilt: 122.5, tex: 'pluto.jpg' },
};
// Moons: precessing mean ellipses fitted to JPL Horizons vectors over 1950-2050 (start values: JPL Planetary Satellite
// Mean Elements). Angles referred to a reference plane (pole RA, Dec, ICRF) at epoch J2000 (JD 2451545.0 TDB).
// [key, name, parent, radius km, a km, e, w, M, i, node (deg), P (d), d(peri long)/dt, d(node)/dt (deg/day), pole RA, Dec, colour,
//  libration of mean longitude: amplitude (deg), period (d), phase (rad) -- Mimas and Tethys only]
const MOON_EL = [
  ['io', 'Io', 'jupiter', 1821.6, 421484, 0.00212, 156.986, 337.023, 0.0278, 245.895, 1.7691378, 0.7050355, 0.0283215, 268.050, 64.497, '#e6d27a'],
  ['europa', 'Europa', 'jupiter', 1560.8, 668726, 0.00410, 50.164, 340.978, 0.4636, 183.192, 3.5511821, 0.7064603, -0.0327568, 268.108, 64.498, '#dccbb0'],
  ['ganymede', 'Ganymede', 'jupiter', 2634.1, 1070472, 0.00137, 238.171, 288.985, 0.1815, 54.525, 7.1545530, 0.0047942, -0.0074873, 268.170, 64.542, '#ab9f90'],
  ['callisto', 'Callisto', 'jupiter', 2410.3, 1882686, 0.00738, 61.128, 86.016, 0.1840, 293.306, 16.6890177, 0.0018247, -0.0028737, 268.626, 64.751, '#86796d'],
  ['mimas', 'Mimas', 'saturn', 198.2, 186090, 0.01475, 336.598, 10.457, 1.5715, 173.059, 0.9424221, 1.8544393, -0.9995091, 40.771, 83.521, '#c9c9c9', 43.757, 25618.0, 2.4543],
  ['enceladus', 'Enceladus', 'saturn', 252.1, 238023, 0.00451, 40.092, 11.532, 0.1332, 131.639, 1.3702181, 0.3374161, -0.0001141, 39.653, 83.445, '#f2f5f8'],
  ['tethys', 'Tethys', 'saturn', 531.1, 294678, 0.00015, 50.899, 237.665, 1.0910, 259.839, 1.8878025, 4.9348965, -0.1978431, 40.572, 83.538, '#e0e0e0', 2.095, 25689.9, -0.6919],
  ['dione', 'Dione', 'saturn', 561.4, 377409, 0.00230, 42.345, 323.418, 1.7074, 173.122, 2.7369156, 0.0842603, 0.0000354, 38.597, 81.841, '#d2d2d2'],
  ['rhea', 'Rhea', 'saturn', 763.8, 527081, 0.00105, 216.361, 204.656, 0.3315, 351.387, 4.5175028, 0.0014400, -0.0274448, 40.360, 83.555, '#c8c8c8'],
  ['titan', 'Titan', 'saturn', 2574.7, 1221861, 0.02869, 184.359, 163.468, 0.6608, 25.164, 15.9454476, 0.0014096, -0.0006908, 35.124, 84.299, '#e2a94c'],
  ['iapetus', 'Iapetus', 'saturn', 734.5, 3561158, 0.02833, 274.450, 208.321, 155.0050, 160.926, 79.3343122, 0.0001132, -0.0001024, 170.394, -53.510, '#b9a48a'],
  ['miranda', 'Miranda', 'uranus', 235.8, 129856, 0.00135, 27.319, 200.322, 4.4482, 100.292, 1.4134794, 0.7557298, -0.0554616, 77.272, 15.230, '#bdbdbd'],
  ['ariel', 'Ariel', 'uranus', 578.9, 190948, 0.00151, 269.603, 143.433, 179.9794, 29.877, 2.5204327, 0.0132785, -0.0015212, 257.322, -15.194, '#cbcbcb'],
  ['umbriel', 'Umbriel', 'uranus', 584.7, 265984, 0.00402, 319.599, 267.040, 179.9072, 155.406, 4.1436718, 0.0183392, 0.0052997, 257.338, -15.146, '#8f8f8f'],
  ['titania', 'Titania', 'uranus', 788.9, 436295, 0.00223, 127.608, 62.073, 179.9455, 88.098, 8.7030551, 0.0156787, 0.0066846, 257.346, -15.078, '#bab2aa'],
  ['oberon', 'Oberon', 'uranus', 761.4, 583442, 0.00062, 134.474, 153.376, 176.9572, 116.018, 13.4633065, -0.0185576, -0.0000678, 260.262, -13.716, '#a99d95'],
  ['triton', 'Triton', 'neptune', 1353.4, 354759, 0.00013, 77.072, 341.425, 156.9616, 177.744, 5.8765776, 0.0041484, 0.0014422, 299.406, 43.325, '#d9c5ba'],
];
function poleBasis(raDeg, decDeg) {       // reference plane pole -> (e1 = its ascending node on the ICRF equator, e2, pole), in ecliptic coordinates
  const ra = raDeg * D2R, de = decDeg * D2R;
  const P = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)];
  const n = Math.hypot(P[0], P[1]), e1 = [-P[1] / n, P[0] / n, 0];
  const e2 = [P[1] * e1[2] - P[2] * e1[1], P[2] * e1[0] - P[0] * e1[2], P[0] * e1[1] - P[1] * e1[0]];
  const ecl = v => [v[0], v[1] * Math.cos(EPS) + v[2] * Math.sin(EPS), -v[1] * Math.sin(EPS) + v[2] * Math.cos(EPS)];
  return [ecl(e1), ecl(e2), ecl(P)];
}
for (const [key, name, parent, r, a, e, w, M, i, node, P, wd, Od, ra, dec, color, LA = 0, LP = 1, LF = 0] of MOON_EL) {
  BODY[key] = { name, r, f: 0, tilt: 0, parent, color, el: { a, e, w, M, i, node, P, wd, Od, LA, LP, LF, basis: poleBasis(ra, dec) } };
}
const SATURN_RING_BASIS = poleBasis(40.589, 83.537);
const DOT = { sun: '#ffd27a', mercury: '#bdbdbd', venus: '#f2d29b', earth: '#5f9dff', moon: '#d8d8d8', mars: '#e2583c',
  jupiter: '#e0b98f', saturn: '#e8d6a8', uranus: '#9fdbe6', neptune: '#5b8cff', pluto: '#e0c2b4' };
const NAME_COL = { sun: '#ffc85a', mercury: '#d4d4d4', venus: '#f0a43a', earth: '#93bf6a', moon: '#cfcfcf', mars: '#e2583c',
  jupiter: '#dcae86', saturn: '#dccaa0', uranus: '#86cbd8', neptune: '#4a86e8', pluto: '#dcb4aa' };   // label colours of the planet animations
const DOT_R = { sun: 6, mercury: 2.4, venus: 3, earth: 3.2, moon: 1.6, mars: 2.8, jupiter: 4.6, saturn: 4.2, uranus: 3.6, neptune: 3.6, pluto: 2.2 };
for (const [key] of MOON_EL) { DOT[key] = BODY[key].color; DOT_R[key] = BODY[key].r > 1300 ? 2 : 1.5; }
const PLANETS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
const ORDER = [...PLANETS, ...MOON_EL.map(m => m[0])];
const isMoon = k => !!BODY[k].parent;
const RING_IN = 74000 / 60268, RING_OUT = 137300 / 60268;

// JPL Keplerian elements, 1800-2050 (Standish): a (au), e, I, L, long. perihelion, long. node (deg); then rates per century
const EL = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593],
            [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus:   [[0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255],
            [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
  emb:     [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0],
            [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0]],
  mars:    [[1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
            [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
            [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn:  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
            [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uranus:  [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503],
            [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptune: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
            [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
  pluto:   [[39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684],
            [-0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482]],
};
function solveE(M, e) { let E = M + e * Math.sin(M); for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
function kepler(key, T) {
  const [e0, r0] = EL[key];
  const [a, e, I, L, wb, O] = e0.map((x, i) => x + r0[i] * T);
  const w = (wb - O) * D2R, Om = O * D2R, inc = I * D2R;
  const E = solveE(((((L - wb) % 360) + 540) % 360 - 180) * D2R, e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(inc), sI = Math.sin(inc);
  return [((cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp) * AU,
          ((cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp) * AU,
          ((sw * sI) * xp + (cw * sI) * yp) * AU];
}
function orbitFn(key, T) {                // the orbit as an ellipse: eccentric anomaly -> ecliptic x, y (km), for drawing
  const [e0, r0] = EL[key];
  const [a, e, I, , wb, O] = e0.map((x, i) => x + r0[i] * T);
  const w = (wb - O) * D2R, Om = O * D2R, inc = I * D2R;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(inc);
  return E => {
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    return [((cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp) * AU, ((cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp) * AU];
  };
}
function strokeCurve(fn, n) {              // a closed curve fn(E), finer where it crosses the screen (long chords show as stray lines when zoomed)
  const pad = 40, step = 2 * Math.PI / n;
  let prev = L.toPx(fn(0));
  ctx.beginPath(); ctx.moveTo(prev[0], prev[1]);
  for (let i = 1; i <= n; i++) {
    const cur = L.toPx(fn(i * step)), len = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]), sag = len * len / 8 / Math.max(1, len * n / (2 * Math.PI)) + 2;
    const off = Math.max(prev[0], cur[0]) < -pad - sag || Math.min(prev[0], cur[0]) > W + pad + sag || Math.max(prev[1], cur[1]) < -pad - sag || Math.min(prev[1], cur[1]) > H + pad + sag;
    if (off) ctx.moveTo(cur[0], cur[1]);
    else if (len < 10) ctx.lineTo(cur[0], cur[1]);
    else {
      const m = Math.min(4000, Math.ceil(len / 6)), E0 = (i - 1) * step;
      let q0 = prev;
      for (let j = 1; j <= m; j++) {
        const q = L.toPx(fn(E0 + step * j / m));
        if (Math.abs(q[0] - W / 2) > W + 2000 && Math.abs(q0[0] - W / 2) > W + 2000 || Math.abs(q[1] - H / 2) > H + 2000 && Math.abs(q0[1] - H / 2) > H + 2000) ctx.moveTo(q[0], q[1]);
        else ctx.lineTo(q[0], q[1]);
        q0 = q;
      }
    }
    prev = cur;
  }
  ctx.stroke();
}
// Moon about its planet (km, ecliptic J2000), from the mean elements with apsidal and nodal precession
function moonElements(m, jd) {
  const t = jd - 2451545;
  const node = m.node + m.Od * t, wbar = m.node + m.w + m.wd * t;
  const lam = m.node + m.w + m.M + 360 / m.P * t + m.LA * Math.sin(2 * Math.PI * t / m.LP + m.LF);
  return { node, w: wbar - node, M: lam - wbar };
}
function orbitPoint(m, node, w, E) {
  const xp = m.a * (Math.cos(E) - m.e), yp = m.a * Math.sqrt(1 - m.e * m.e) * Math.sin(E);
  const r = Math.hypot(xp, yp), u = w * D2R + Math.atan2(yp, xp), O = node * D2R, i = m.i * D2R;
  const x = r * (Math.cos(O) * Math.cos(u) - Math.sin(O) * Math.sin(u) * Math.cos(i));
  const y = r * (Math.sin(O) * Math.cos(u) + Math.cos(O) * Math.sin(u) * Math.cos(i));
  const z = r * Math.sin(u) * Math.sin(i);
  const [e1, e2, p] = m.basis;
  return [x * e1[0] + y * e2[0] + z * p[0], x * e1[1] + y * e2[1] + z * p[1], x * e1[2] + y * e2[2] + z * p[2]];
}
function moonOffset(key, jd) {
  const m = BODY[key].el, q = moonElements(m, jd);
  return orbitPoint(m, q.node, q.w, solveE((((q.M % 360) + 540) % 360 - 180) * D2R, m.e));
}
function moonOrbit(key, jd, n = 120) {
  const m = BODY[key].el, q = moonElements(m, jd), pts = [];
  for (let i = 0; i <= n; i++) pts.push(orbitPoint(m, q.node, q.w, 2 * Math.PI * i / n));
  return pts;
}
// Geocentric Moon, Astronomical Almanac low-precision formulae, referred to the J2000 ecliptic (km)
function moonGeo(T) {
  const s = d => Math.sin(d * D2R), c = d => Math.cos(d * D2R);
  const lam = 218.32 + 481267.881 * T + 6.29 * s(135.0 + 477198.87 * T) - 1.27 * s(259.3 - 413335.36 * T)
    + 0.66 * s(235.7 + 890534.22 * T) + 0.21 * s(269.9 + 954397.74 * T) - 0.19 * s(357.5 + 35999.05 * T)
    - 0.11 * s(186.5 + 966404.03 * T) - 1.397 * T;
  const bet = 5.13 * s(93.3 + 483202.02 * T) + 0.28 * s(228.2 + 960400.89 * T) - 0.28 * s(318.3 + 6003.15 * T)
    - 0.17 * s(217.6 - 407332.21 * T);
  const par = 0.9508 + 0.0518 * c(135.0 + 477198.87 * T) + 0.0095 * c(259.3 - 413335.38 * T)
    + 0.0078 * c(235.7 + 890534.22 * T) + 0.0028 * c(269.9 + 954397.70 * T);
  const r = 6378.14 / Math.sin(par * D2R);
  return [r * c(bet) * c(lam), r * c(bet) * s(lam), r * s(bet)];
}
const MU_MOON = 1 / (1 + 81.30056);
let posJd = NaN, posCache = {};
function position(key, jd) {
  if (jd !== posJd) { posJd = jd; posCache = {}; }
  if (posCache[key]) return posCache[key];
  const T = (jd - 2451545) / 36525;
  let p;
  if (key === 'sun') p = [0, 0, 0];
  else if (key === 'earth' || key === 'moon') {
    const b = kepler('emb', T), m = moonGeo(T);
    const e = [b[0] - MU_MOON * m[0], b[1] - MU_MOON * m[1], b[2] - MU_MOON * m[2]];
    p = key === 'earth' ? e : [e[0] + m[0], e[1] + m[1], e[2] + m[2]];
  } else if (isMoon(key)) {
    const q = position(BODY[key].parent, jd), o = moonOffset(key, jd);
    p = [q[0] + o[0], q[1] + o[1], q[2] + o[2]];
  } else p = kepler(key, T);
  return (posCache[key] = p);
}
const isEarthMoon = (a, b) => (a === 'earth' && b === 'moon') || (a === 'moon' && b === 'earth');
const parentPair = (a, b) => BODY[a].parent === b ? a : BODY[b].parent === a ? b : null;   // the moon, if one orbits the other
const sameSystem = (a, b) => isMoon(a) && isMoon(b) && BODY[a].parent === BODY[b].parent;
function distance(a, b, jd) {
  if (isEarthMoon(a, b)) { const m = moonGeo((jd - 2451545) / 36525); return Math.hypot(...m); }
  if (parentPair(a, b)) return Math.hypot(...moonOffset(parentPair(a, b), jd));
  if (sameSystem(a, b)) { const p = moonOffset(a, jd), q = moonOffset(b, jd); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
  const p = position(a, jd), q = position(b, jd);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
const JD0 = 2433282.5, JD1 = 2470171.5;   // 1950-01-01 .. 2050-12-31 (inside the JPL elements' 1800-2050 range)
const scanCache = new Map();
function scan(a, b) {
  const key = [a, b].sort().join('-');
  if (scanCache.has(key)) return scanCache.get(key);
  const step = sameSystem(a, b) ? Math.min(BODY[a].el.P, BODY[b].el.P) / 40 : 1;
  let mn = Infinity, mx = -Infinity, jmn = 0, jmx = 0, sum = 0, n = 0;
  for (let jd = JD0; jd <= JD1; jd += step) {
    const d = distance(a, b, jd); sum += d; n++;
    if (d < mn) { mn = d; jmn = jd; }
    if (d > mx) { mx = d; jmx = jd; }
  }
  const refine = (jc, sign) => {
    let best = jc, bd = distance(a, b, jc);
    for (let jd = jc - 1.5 * step; jd <= jc + 1.5 * step; jd += step / 72) { const d = distance(a, b, jd); if (sign * d < sign * bd) { bd = d; best = jd; } }
    return [bd, best];
  };
  [mn, jmn] = refine(jmn, 1); [mx, jmx] = refine(jmx, -1);
  const res = { min: mn, jmin: jmn, max: mx, jmax: jmx, mean: sum / n };
  scanCache.set(key, res);
  return res;
}
const jdFromDate = d => d.getTime() / 86400000 + 2440587.5;
const dateFromJd = jd => new Date((jd - 2440587.5) * 86400000);
const fmtDate = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// ---------- formatting ----------
function fmtKm(km) {
  if (km < 1e6) return (Math.round(km / 100) * 100).toLocaleString('en-GB') + ' km';
  if (km < 1e9) return (km / 1e6).toPrecision(3) + ' million km';
  return (km / 1e9).toPrecision(3) + ' billion km';
}
function fmtAU(km) { const au = km / AU; return au < 0.01 ? '' : (au < 10 ? au.toFixed(3) : au.toFixed(2)) + ' AU'; }
function fmtTravel(s) {
  if (s < 10) return s.toFixed(3) + ' seconds';
  if (s < 60) return s.toFixed(1) + ' seconds';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60);
  return h ? `${h} h ${m} min ${sec} s` : `${m} min ${sec} s`;
}
function fmtClock(s, final) {
  if (s < 60) return s.toFixed(s < 10 ? (final ? 3 : 2) : 1) + ' s';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  const pad = x => String(x).padStart(2, '0');
  return h ? `${h} h ${pad(m)} min ${pad(sec)} s` : `${m} min ${pad(sec)} s`;
}
function speedText(v) {
  if (v === 1) return 'Speed of light in real time';
  if (v < 1) return `Speed of light slowed ${Math.round(1 / v)}×`;
  return `Speed of light at ${v.toLocaleString('en-GB')}× real time`;
}

// ---------- DOM ----------
const $ = id => document.getElementById(id);
const state = { mode: 'around', target: 'earth', from: 'sun', to: 'earth', dist: 'avg', date: new Date().toISOString().slice(0, 10),
  pulse: 'ball', size: 1, speed: 1, paused: false, sound: true, controls: true, bounce: false, view: '1.75', zoomMul: 1, pan: [0, 0] };
const GROUPS = [['The Sun, planets, Moon and Pluto', PLANETS], ['Moons of Jupiter', ['io', 'europa', 'ganymede', 'callisto']],
  ['Moons of Saturn', ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus']],
  ['Moons of Uranus', ['miranda', 'ariel', 'umbriel', 'titania', 'oberon']], ['Moon of Neptune', ['triton']]];
const LINEUPS = ['jupiter', 'saturn', 'uranus'];          // "All moons of ...": the planet and its moons in a line
const lineupOf = to => to && to.startsWith('all:') ? to.slice(4) : null;
for (const sel of [$('from'), $('to')]) for (const [label, keys] of GROUPS) {
  const g = document.createElement('optgroup'); g.label = label;
  const par = keys.length && BODY[keys[0]].parent;
  if (sel.id === 'to' && LINEUPS.includes(par)) g.appendChild(new Option(`All moons of ${BODY[par].name}`, 'all:' + par));
  for (const k of keys) g.appendChild(new Option(BODY[k].name, k));
  sel.appendChild(g);
}
$('from').value = state.from; $('to').value = state.to;
for (const k of PLANETS) $('target').appendChild(new Option(BODY[k].name, k));
$('target').value = state.target;

// ---------- three.js ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 6000);
camera.position.z = 3000;
scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const sunLight = new THREE.DirectionalLight(0xffffff, 2.6);
scene.add(sunLight);
const loader = new THREE.TextureLoader();
const maxAniso = renderer.capabilities.getMaxAnisotropy();
let dirty = true;
function texture(file, srgb = true) {
  const t = loader.load('textures/' + file + '?v=1', () => { dirty = true; });
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, maxAniso);
  return t;
}
const sphereGeo = new THREE.SphereGeometry(1, 128, 64);
const ringGeo = (() => {
  const g = new THREE.RingGeometry(RING_IN, RING_OUT, 256, 1), pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - RING_IN) / (RING_OUT - RING_IN), 0.5); }
  return g.rotateX(-Math.PI / 2);
})();
function radialTex(size, stops, inner = 0) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, inner, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = radialTex(128, [[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.9)'], [0.45, 'rgba(190,215,255,.28)'], [1, 'rgba(160,200,255,0)']]);
const sunGlowTex = radialTex(256, [[0, 'rgba(255,214,140,.55)'], [0.35, 'rgba(255,170,60,.18)'], [1, 'rgba(255,140,40,0)']], 40);

const VIEW_ELEV = 12 * D2R;
for (const k of ORDER) {
  const b = BODY[k];
  b.group = new THREE.Group();
  b.frame = new THREE.Group();
  b.frame.rotation.set(VIEW_ELEV, 0, -b.tilt * D2R, 'XYZ');
  const mat = b.star ? new THREE.MeshBasicMaterial({ map: texture(b.tex), color: 0xffe2b0 })
    : b.tex ? new THREE.MeshLambertMaterial({ map: texture(b.tex) }) : new THREE.MeshLambertMaterial({ color: new THREE.Color(b.color) });
  b.mesh = new THREE.Mesh(sphereGeo, mat);
  b.mesh.rotation.y = -Math.PI / 2 + (k === 'earth' ? -20 * D2R : 0);
  b.frame.add(b.mesh);
  if (b.clouds) {
    const a = texture('earth_clouds.jpg', false);
    const cl = new THREE.Mesh(sphereGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, alphaMap: a, transparent: true, depthWrite: false }));
    cl.scale.setScalar(1.006); b.mesh.add(cl);
  }
  if (b.rings) {
    b.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: texture('saturn_ring.png'), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0xe8e2d6 }));
    b.ring.renderOrder = 2; b.frame.add(b.ring);
  }
  if (b.star) {
    b.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    b.group.add(b.glow);
  }
  b.group.add(b.frame);
  b.group.visible = false;
  scene.add(b.group);
  b.label = document.createElement('div');
  b.label.className = 'name';
  $('labels').appendChild(b.label);
}

// Around-Earth scene: its own Earth with the light streak on the equator
const around = new THREE.Group();
const aroundTilt = new THREE.Group();
aroundTilt.rotation.x = 10 * D2R;
const aroundBody = new THREE.Mesh(sphereGeo, BODY.earth.mesh.material);
const aroundClouds = new THREE.Mesh(sphereGeo, BODY.earth.mesh.children[0].material);
aroundClouds.scale.setScalar(1.006); aroundBody.add(aroundClouds);
aroundTilt.add(aroundBody);
const aroundRing = new THREE.Mesh(ringGeo, BODY.saturn.ring.material);
aroundRing.renderOrder = 2; aroundTilt.add(aroundRing);
const aroundGlow = new THREE.Sprite(BODY.sun.glow.material);
aroundTilt.add(aroundGlow);
const STREAK_N = 70, RING_N = 360, streak = [];   // a streak, or a whole ring when the light laps the body in about a frame
for (let i = 0; i < RING_N; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  streak.push(sp); aroundTilt.add(sp);
}
const lightRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.0042, 8, 512),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
lightRing.rotation.x = Math.PI / 2; lightRing.visible = false; aroundTilt.add(lightRing);
around.add(aroundTilt);
scene.add(around);

// ---------- 2D layers ----------
const stars = $('stars'), sctx = stars.getContext('2d');
const fx = $('fx'), ctx = fx.getContext('2d');
let W = 0, H = 0, DPR = 1;
// Milky Way: NASA SVS Deep Star Maps 2020, stereographic view centred on the galactic core with ecliptic north up
// (the planets' plane is horizontal here, so the band crosses at its true ~60 deg), dimmed as in Solar System Explorer
const milkyWay = new Image();
milkyWay.onload = () => { stars.width = 0; dirty = true; };
milkyWay.src = 'textures/milky_way.webp?v=2';
function drawStars() {
  stars.width = W * DPR; stars.height = H * DPR;
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sctx.fillStyle = '#000'; sctx.fillRect(0, 0, W, H);
  if (milkyWay.naturalWidth) {            // the core sits low and to the right, the band crossing behind the middle
    const px = W * (W >= H ? 0.78 : 0.72), py = H * (W >= H ? 0.72 : 0.74), half = milkyWay.naturalWidth / 2;
    const k = 1.04 * Math.max(px, W - px, py, H - py) / half;
    sctx.drawImage(milkyWay, px - half * k, py - half * k, 2 * half * k, 2 * half * k);
    return;
  }
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const n = Math.round(W * H / 2600);
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, m = rnd();
    sctx.fillStyle = `rgba(255,255,255,${(0.15 + 0.6 * m * m).toFixed(3)})`;
    sctx.fillRect(x, y, m > 0.93 ? 1.6 : 1, m > 0.93 ? 1.6 : 1);
  }
}

// ---------- dates ----------
const DAY0 = Date.UTC(1950, 0, 1);
const todayStr = () => new Date().toISOString().slice(0, 10);
const dateJd = str => jdFromDate(new Date(str + 'T00:00:00Z'));
function setDate(str) {
  state.date = str;
  $('date').value = str;
  $('year').value = Math.round((Date.parse(str + 'T00:00:00Z') - DAY0) / 86400000);
  dirty = true;
}

// ---------- layout ----------
const L = {};          // current geometry
function distanceInfo() {
  const a = state.from, b = state.to, A = BODY[a], B = BODY[b];
  const moonOf = parentPair(a, b);
  let d, head, when = '';
  if (state.dist === 'date' || state.dist === 'today') {
    const today = state.dist === 'today';
    const date = today ? new Date() : new Date(state.date + 'T00:00:00Z');
    d = distance(a, b, jdFromDate(date));
    head = today ? `Distance today (${fmtDate(date)})` : 'Distance on ' + fmtDate(date);
  } else if (isEarthMoon(a, b)) {
    d = { avg: 384400, min: 356400, max: 406700 }[state.dist];
    head = { avg: 'Average distance', min: 'Closest (extreme perigee)', max: 'Farthest (extreme apogee)' }[state.dist];
  } else if (moonOf) {
    const m = BODY[moonOf].el;
    d = { avg: m.a, min: m.a * (1 - m.e), max: m.a * (1 + m.e) }[state.dist];
    head = { avg: 'Average distance (semi-major axis)', min: 'Closest (periapsis)', max: 'Farthest (apoapsis)' }[state.dist];
  } else if (state.dist === 'avg') {
    const other = a === 'sun' ? b : b === 'sun' ? a : null;
    if (other && !isMoon(other)) { d = EL[other === 'earth' || other === 'moon' ? 'emb' : other][0][0] * AU; head = 'Average distance (semi-major axis)'; }
    else { d = scan(a, b).mean; head = 'Average distance, 1950–2050'; }
  } else {
    const s = scan(a, b);
    d = state.dist === 'min' ? s.min : s.max;
    head = state.dist === 'min' ? 'Closest approach, 1950–2050' : 'Farthest apart, 1950–2050';
    when = fmtDate(dateFromJd(state.dist === 'min' ? s.jmin : s.jmax));
  }
  const surf = d - A.r - B.r;
  return { d, surf, travel: surf / C, head, when };
}

function factorText(k) { return k >= 10 ? Math.round(k) : +k.toFixed(1); }

function showControls() {
  for (const el of document.querySelectorAll('[data-show]')) el.hidden = !el.dataset.show.split(' ').includes(state.mode);
  if (state.mode === 'moon' || state.mode === 'pair') $('date').hidden = state.dist !== 'date';
  else $('date').hidden = state.mode !== 'system';
  $('fromLabel').textContent = state.mode === 'system' ? 'Light from' : 'From';
}

// Solar-system views: [centre body or null for the Sun, half-height of the view in km]
const VIEWS = { '1.75': [null, 1.75 * AU], '5.6': [null, 5.6 * AU], '10.4': [null, 10.4 * AU], '20.6': [null, 20.6 * AU], '30.8': [null, 30.8 * AU],
  pluto: [null, 0], earth: ['earth', 450000], jupiter: ['jupiter', 2.1e6], saturn: ['saturn', 1.45e6], uranus: ['uranus', 650000], neptune: ['neptune', 420000] };

const SPEEDS = [0.1, 1, 10, 100, 1000, 10000];
function suggestSpeed() {                  // light crosses the view in roughly 10 s
  const [, half] = VIEWS[state.view];
  const want = ((half || 50 * AU) / C) / 10;
  state.speed = SPEEDS.reduce((b, v) => Math.abs(Math.log(v / want)) < Math.abs(Math.log(b / want)) ? v : b, 1);
  $('speed').value = String(state.speed);
}

function layout() {
  dirty = false;
  W = window.innerWidth; H = window.innerHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
  renderer.setSize(W, H, false);
  fx.width = W * DPR; fx.height = H * DPR;
  camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = -H; camera.updateProjectionMatrix();
  if (stars.width !== W * DPR || stars.height !== H * DPR) drawStars();
  document.body.className = 'mode-' + state.mode;
  showControls();

  updateRate();
  const more = $('more'), ctl = $('controls');
  more.hidden = !state.controls; ctl.style.top = '';
  if (state.controls && ctl.getBoundingClientRect().left < more.getBoundingClientRect().right + 12) ctl.style.top = (more.getBoundingClientRect().bottom + 6) + 'px';
  const ctrlBottom = state.controls ? ctl.getBoundingClientRect().bottom : 0;
  if (state.mode === 'ride') { ridePads(); return; }
  $('caption').style.top = (ctrlBottom + (state.controls ? 12 : 16)) + 'px';
  const capBottom = $('caption').getBoundingClientRect().bottom;
  const footTop = H - document.querySelector('.foot').getBoundingClientRect().height - 8;
  const bar = $('bar');
  $('barLine').style.display = ''; bar.style.maxWidth = '';

  for (const k of ORDER) { BODY[k].group.visible = false; BODY[k].label.style.display = 'none'; }
  if (!(state.mode === 'pair' && lineupOf(state.to))) L.lineup = null;
  around.visible = false; $('aroundName').hidden = true;
  canvas.style.cursor = '';
  if (state.mode === 'around') {
    around.visible = true;
    bar.style.display = 'none';
    const tb = BODY[state.target], circ = 2 * Math.PI * tb.r;
    const nm = $('aroundName');
    nm.hidden = false; nm.textContent = tb.name; nm.style.color = NAME_COL[state.target];
    const nameH = nm.offsetHeight + 14;
    const dimFs = Math.max(13, parseFloat(getComputedStyle($('travel')).fontSize) * 1.3), reserve = dimFs * 1.3 + 34, span = footTop - capBottom - reserve - nameH;
    const R = Math.max(40, Math.min(W * (tb.rings ? 0.19 : 0.27), span * 0.43));
    L.R = R; L.cx = W / 2; L.cy = capBottom + nameH + span / 2 + 6; L.circ = circ; L.rKm = tb.r; L.dimFs = dimFs; L.stepAvg = null;
    nm.style.left = L.cx + 'px'; nm.style.top = (L.cy - R * (tb.star ? 1.08 : 1) - nameH) + 'px';
    around.position.set(L.cx, -L.cy, 0);
    aroundBody.material = tb.mesh.material;
    aroundBody.rotation.y = -Math.PI / 2 + (state.target === 'earth' ? -20 * D2R : 0);   // Earth: Africa faces the viewer, as in the original animation
    aroundBody.scale.set(R, R * (1 - tb.f), R);
    aroundClouds.visible = !!tb.clouds;
    aroundRing.visible = !!tb.rings; aroundRing.scale.setScalar(R);
    aroundGlow.visible = !!tb.star; aroundGlow.scale.setScalar(R * 3.2);
    sunLight.position.set(-0.35, 0.35, 1);
    const whose = tb.star ? 'the Sun’s' : `${tb.name}’s`, tLap = circ / C;
    $('title').textContent = 'Speed of Light';
    $('sub').textContent = tLap <= 1 ? `${(1 / tLap).toFixed(2)} trips around ${whose} equator every second` : `Once around ${whose} equator in ${fmtTravel(tLap)}`;
    $('travel').textContent = `${circ < 1e6 ? Math.round(circ).toLocaleString('en-GB') + ' km' : fmtKm(circ)} in ${tLap < 10 ? tLap.toFixed(4) + ' seconds' : fmtTravel(tLap)}`;
    $('note').innerHTML = `${tb.star ? 'Sun' : tb.name} and light path to scale`;
  } else if (state.mode === 'system') {
    canvas.style.cursor = 'grab';
    layoutSystem(W < 700 ? capBottom : ctrlBottom, footTop);   // narrow screens: map below the caption
  } else if (lineupOf(state.to)) {
    layoutLineup(lineupOf(state.to), capBottom, footTop);
  } else {
    const info = distanceInfo(); Object.assign(L, info);
    const A = BODY[state.from], B = BODY[state.to];
    const k = state.size, cap = 0.16 * info.d;
    const kA = A.star ? 1 : Math.max(1, Math.min(k, cap / A.r)), kB = B.star ? 1 : Math.max(1, Math.min(k, cap / B.r));   // the Sun stays true size
    const portrait = isPortrait();
    let s, pA, pB, u, ax;
    if (portrait) {                          // tall screens: corner to corner on the diagonal, so the full width is used
      ax = diagAxis(capBottom, footTop); u = ax.u;
      s = (info.d + 1.45 * (A.r * kA + B.r * kB)) / ax.len;
      s = Math.max(s, Math.max(A.r * kA, B.r * kB) / (W * 0.18));
      const along = info.d / s + 1.45 * (A.r * kA + B.r * kB) / s, a0 = (ax.len - along) / 2 + 1.45 * A.r * kA / s;
      pA = [ax.x0 + u[0] * a0, ax.y0 + u[1] * a0]; pB = [pA[0] + u[0] * info.d / s, pA[1] + u[1] * info.d / s];
    } else {
      const m = Math.max(40, W * 0.05);
      const top = capBottom + 16, bottom = footTop - 70;
      s = (info.d + A.r * kA + B.r * kB) / (W - 2 * m);                   // km per pixel
      s = Math.max(s, (2 * Math.max(A.r * kA, B.r * kB)) / Math.max(60, (bottom - top) * 0.62));
      const span = (info.d + A.r * kA + B.r * kB) / s, xA = (W - span) / 2 + A.r * kA / s;
      const rMax = Math.max(A.r * kA / s, B.r * kB / s, 4);
      const y = Math.max(top + rMax, Math.min(top + (bottom - top) * 0.36, bottom - rMax - 40));
      pA = [xA, y]; pB = [xA + info.d / s, y]; u = [1, 0];
    }
    const rA = A.r * kA / s, rB = B.r * kB / s;
    Object.assign(L, { s, pA, pB, u, rA, rB, kA, kB });
    const light = state.from === 'sun' ? -1 : state.to === 'sun' ? 1 : -0.6;
    sunLight.position.set(light, 0.15, state.from === 'sun' || state.to === 'sun' ? 0.25 : 1);
    const fs = portrait ? Math.max(15, Math.min(24, W * 0.034)) : Math.max(14, Math.min(24, W * 0.0125));
    for (const [key, [x, y], r, end] of [[state.from, pA, rA, 0], [state.to, pB, rB, 1]]) {
      const b = BODY[key];
      b.group.visible = r >= 2.5;            // smaller than that: drawn as a coloured dot
      b.group.position.set(x, -y, 0);
      b.mesh.scale.set(r, r * (1 - b.f), r);
      if (b.ring) b.ring.scale.setScalar(r);
      if (b.glow) b.glow.scale.setScalar(r * 3.2);
      b.label.style.display = '';
      b.label.style.fontSize = fs + 'px';
      const truePx = b.r / s;
      b.label.innerHTML = b.name + (r < 1.5 ? `<small>true size ${2 * truePx < 0.1 ? '&lt; 0.1' : (2 * truePx).toFixed(1)} px</small>` : '');
      const hw = b.label.offsetWidth / 2;
      if (portrait) {                        // beside the body, on the open side of the diagonal (first to the right, second to the left)
        const gap = Math.max(r * (b.ring ? 2.35 : 1), 3) + 12;
        b.label.style.top = (y - fs * 0.62) + 'px';
        b.label.style.left = Math.min(W - 6 - hw, Math.max(6 + hw, end ? x - gap - hw : x + gap + hw)) + 'px';
      } else {
        b.label.style.top = (y + Math.max(r * (b.ring ? 0.75 : 1), 3) + 10) + 'px';
        b.label.style.left = Math.min(W - 8 - hw, Math.max(8 + hw, x)) + 'px';
      }
    }
    bar.style.display = '';
    bar.style.textAlign = 'center'; bar.style.whiteSpace = '';
    $('barText').innerHTML = `${info.head}<br>${fmtKm(info.d)}${fmtAU(info.d) ? ` <small>(${fmtAU(info.d)})</small>` : ''}`
      + (info.when ? `<br><small>${info.when}</small>` : '');
    if (portrait) placeDiagText(ax);
    else {
      const barY = pA[1] + Math.max(rA * (A.ring ? 0.75 : 1), rB * (B.ring ? 0.75 : 1), 3) + fs * 1.9 + 18;
      bar.style.left = pA[0] + 'px'; bar.style.top = barY + 'px'; bar.style.width = (pB[0] - pA[0]) + 'px';
    }
    $('title').textContent = state.mode === 'moon' ? 'Earth and Moon' : `${A.name} to ${B.name}`;
    const enl = [];
    if (kA > 1.01 || kB > 1.01) {
      if (Math.abs(kA - kB) < 0.01) enl.push(`bodies ×${factorText(kA)}`);
      else { if (kA > 1.01) enl.push(`${A.name} ×${factorText(kA)}`); if (kB > 1.01) enl.push(`${B.name} ×${factorText(kB)}`); }
      if (A.star || B.star) enl.push('Sun true size');
    }
    $('sub').textContent = enl.length ? `— distances to scale; ${enl.join(', ')} —` : '— to scale —';
    $('travel').textContent = `Surface to surface in ${fmtTravel(info.travel)}` + (state.bounce ? `; there and back in ${fmtTravel(2 * info.travel)}` : '');
    $('note').innerHTML = enl.length ? `Distances to scale<br>${enl.join(', ').replace(/^./, c => c.toUpperCase())}` : 'Sizes and distances to scale';
  }
  updateRate();
  restart();
}
// tall screens (phones upright, vertical video): pairs and line-ups run corner to corner
const isPortrait = () => H > W * 1.2;
function diagAxis(capBottom, footTop) {
  const m = Math.max(14, W * 0.035), x0 = m, x1 = W - m, y0 = capBottom + 22, y1 = footTop - 28;
  const len = Math.hypot(x1 - x0, y1 - y0);
  return { x0, y0, x1, y1, len, u: [(x1 - x0) / len, (y1 - y0) / len] };
}
function placeDiagText(ax) {               // the distance text, without its line, in the open corner below the diagonal
  const bar = $('bar');
  $('barLine').style.display = 'none'; bar.style.width = 'max-content'; bar.style.maxWidth = (W * 0.6) + 'px';
  const w = bar.offsetWidth, h = bar.offsetHeight;
  const cx = ax.x0 + (ax.x1 - ax.x0) * 0.3, cy = ax.y0 + (ax.y1 - ax.y0) * 0.72;
  bar.style.left = Math.max(6, cx - w / 2) + 'px'; bar.style.top = (cy - h / 2) + 'px';
}
function updateRate() {
  $('rate').textContent = speedText(state.speed);
  const v = state.speed;
  $('badge').hidden = v === 1;
  $('badgeBig').textContent = v > 1 ? `×${v.toLocaleString('en-GB')}` : `1/${Math.round(1 / v)}`;
  $('badgeSmall').textContent = v > 1 ? 'speed-up' : 'slow motion';
}

// ---------- a planet and all its moons in a line ----------
function layoutLineup(pk, capBottom, footTop) {
  const P = BODY[pk], bar = $('bar');
  $('bounce').closest('label').hidden = true;
  const dateMode = state.dist === 'today' || state.dist === 'date';
  const date = state.dist === 'today' ? new Date() : new Date(state.date + 'T00:00:00Z'), jd = jdFromDate(date);
  const moons = MOON_EL.filter(m => m[2] === pk).map(([k]) => {
    const el = BODY[k].el;
    const d = dateMode ? Math.hypot(...moonOffset(k, jd)) : { avg: el.a, min: el.a * (1 - el.e), max: el.a * (1 + el.e) }[state.dist];
    return { k, d, t: (d - P.r - BODY[k].r) / C };
  }).sort((a, b) => a.d - b.d);
  const far = moons[moons.length - 1];
  let gap = moons[0].d - P.r;                     // moons can be enlarged, but never into each other
  for (let i = 1; i < moons.length; i++) gap = Math.min(gap, moons[i].d - moons[i - 1].d);
  const rMoon = Math.max(...moons.map(m => BODY[m.k].r));
  const kM = Math.max(1, Math.min(state.size, 0.3 * gap / rMoon));
  if (isPortrait()) { layoutLineupDiag(P, moons, far, kM, capBottom, footTop); }
  else {
  const m = Math.max(40, W * 0.05), top = capBottom + 16, bottom = footTop - 70;
  let s = (far.d + P.r + BODY[far.k].r * kM) / (W - 2 * m);
  s = Math.max(s, 2 * P.r / Math.max(60, (bottom - top) * 0.5));
  const xP = m + P.r / s, rP = P.r / s;
  const y = Math.max(top + rP * 1.1, Math.min(top + (bottom - top) * 0.3, bottom - rP - 120));
  const fs = Math.max(12, Math.min(18, W * 0.0105)), rowH = fs * 2.35;
  ctx.font = `${fs}px "Gill Sans", "Gill Sans MT", Calibri, "Segoe UI", sans-serif`;
  const rowTop = y + Math.max(rP * (P.ring ? 0.75 : 1), 4) + 12, rows = [];
  const place = (x, w) => {                       // lowest free row for a label centred on x
    const left = Math.min(W - 6 - w, Math.max(6, x - w / 2));
    let row = rows.findIndex(r => r < left - 8);
    if (row < 0) { row = rows.length; rows.push(0); }
    rows[row] = left + w;
    return { left, row };
  };
  const pl = place(xP, ctx.measureText(P.name.toUpperCase()).width * 0.9);
  const items = moons.map(mo => {
    const B = BODY[mo.k], x = xP + mo.d / s, r = B.r * kM / s;
    const w = Math.max(ctx.measureText(B.name.toUpperCase()).width * 0.9, ctx.measureText('00.000 s').width);
    return { ...mo, x, r, w, ...place(x, w) };
  });
  const farItem = items[items.length - 1];
  L.lineup = { P, pk, xP, y, rP, items, far: farItem, fs, rowTop, rowH, plabel: pl, s, kM };
  L.s = s; L.y = y;
  sunLight.position.set(-0.6, 0.15, 1);
  P.group.visible = true; P.group.position.set(xP, -y, 0);
  P.mesh.scale.set(rP, rP * (1 - P.f), rP);
  if (P.ring) P.ring.scale.setScalar(rP);
  for (const it of items) {
    const B = BODY[it.k];
    B.group.visible = it.r >= 2.5;
    B.group.position.set(it.x, -y, 0); B.mesh.scale.setScalar(it.r);
  }
  const barY = rowTop + rows.length * rowH + 14;
  bar.style.display = ''; bar.style.textAlign = 'center'; bar.style.whiteSpace = '';
  bar.style.left = xP + 'px'; bar.style.top = barY + 'px'; bar.style.width = (farItem.x - xP) + 'px';
  }
  const head ={ avg: 'Average distances (semi-major axes)', min: 'Closest approach (periapsis)', max: 'Farthest (apoapsis)',
    today: `Distances today (${fmtDate(date)})`, date: `Distances on ${fmtDate(date)}` }[state.dist];
  $('barText').innerHTML = `${head}<br>${P.name} to ${BODY[far.k].name}: ${fmtKm(far.d)}`;
  $('title').textContent = `Moons of ${P.name}`;
  $('sub').textContent = kM > 1.01 ? `— distances to scale; moons ×${factorText(kM)} —` : '— to scale —';
  $('travel').textContent = `Light from ${P.name} reaches ${BODY[far.k].name} in ${fmtTravel(far.t)}`;
  $('note').innerHTML = kM > 1.01 ? `Distances to scale<br>Moons ×${factorText(kM)}` : 'Sizes and distances to scale';
  if (L.lineup.diag) placeDiagText(L.lineup.ax);
}
function layoutLineupDiag(P, moons, far, kM, capBottom, footTop) {   // tall screens: planet top left, moons down the diagonal
  const ax = diagAxis(capBottom, footTop), u = ax.u, Rf = P.ring ? 2.35 : 1;      // Saturn: room for the rings
  let s = (far.d + 1.45 * (P.r * Rf + BODY[far.k].r * kM)) / ax.len;
  s = Math.max(s, P.r * Rf / (W * 0.16));
  const a0 = 1.45 * P.r * Rf / s, xP = ax.x0 + u[0] * a0, y = ax.y0 + u[1] * a0, rP = P.r / s, RP = rP * Rf;
  const fs = Math.max(14, Math.min(18, W * 0.032)), lh = fs * 2.3;
  ctx.font = `${fs}px "Gill Sans", "Gill Sans MT", Calibri, "Segoe UI", sans-serif`;
  const tw = ctx.measureText('00.000 s').width;
  const items = moons.map(mo => {
    const B = BODY[mo.k], d = mo.d / s;
    return { ...mo, x: xP + u[0] * d, y: y + u[1] * d, r: B.r * kM / s, w: Math.max(ctx.measureText(B.name.toUpperCase()).width * 0.9, tw) };
  });
  // labels beside the diagonal: on its right while there is room, then on its left; pushed down so they never overlap
  const clear = Math.max(4, ...items.map(i => i.r)) * 1.4 + 12, diagX = yy => xP + (yy - y) * u[0] / u[1];
  const plabel = { lx: xP + RP + 12, ly: y - fs * 0.6, side: 'right' };
  let nextR = plabel.ly + lh, nextL = -Infinity;
  for (const it of items) {
    let ly = Math.max(it.y - fs * 0.6, nextR), lx = Math.max(it.x + it.r + 12, diagX(ly + lh) + clear);
    if (ly < y + RP + 4) lx = Math.max(lx, xP + RP + 12);
    if (lx + it.w <= W - 6) { Object.assign(it, { lx, ly, side: 'right' }); nextR = ly + lh; continue; }
    ly = Math.max(it.y - fs * 0.6, nextL);
    const rx = Math.min(it.x - it.r - 12, diagX(ly) - clear);
    Object.assign(it, { lx: Math.max(6, rx - it.w), ly, side: 'left' }); nextL = ly + lh;
  }
  L.lineup = { P, xP, y, rP, items, far: items[items.length - 1], fs, s, kM, diag: true, u, ax, plabel };
  L.s = s;
  sunLight.position.set(-0.6, 0.15, 1);
  P.group.visible = true; P.group.position.set(xP, -y, 0);
  P.mesh.scale.set(rP, rP * (1 - P.f), rP);
  if (P.ring) P.ring.scale.setScalar(rP);
  for (const it of items) { const B = BODY[it.k]; B.group.visible = it.r >= 2.5; B.group.position.set(it.x, -it.y, 0); B.mesh.scale.setScalar(it.r); }
  const bar = $('bar'); bar.style.display = ''; bar.style.textAlign = 'center'; bar.style.whiteSpace = '';
}
function drawLineup(dtReal) {
  const g = L.lineup, P = g.P, fs = g.fs;
  for (const it of g.items) {
    if (!sim.hits[it.k] && sim.t >= it.t) {
      sim.hits[it.k] = { t: it.t, flash: 1 };
      arrivalThisFrame = true;
    }
  }
  const [ux, uy] = g.u || [1, 0], along = (P.r + C * sim.t) / g.s;
  if (state.pulse === 'ball') { if (!sim.done) drawBall(g.xP + ux * along, g.y + uy * along, Math.atan2(uy, ux)); }
  else drawRing(g.xP, g.y, along, false, 0.9 * (sim.done ? Math.max(0, 1 - sim.hold / 1.6) : 1));
  ctx.save();
  ctx.font = `${fs}px "Gill Sans", "Gill Sans MT", Calibri, "Segoe UI", sans-serif`; ctx.fontVariantCaps = 'small-caps'; ctx.textBaseline = 'top';
  ctx.fillStyle = '#eef1f4';
  if (g.diag) ctx.fillText(P.name, g.plabel.lx, g.plabel.ly);
  else ctx.fillText(P.name, g.plabel.left, g.rowTop + g.plabel.row * g.rowH);
  for (const it of g.items) {
    const hit = sim.hits[it.k], iy = g.diag ? it.y : g.y;
    if (hit && hit.flash > 0) { drawFlash(it.x, iy, it.r + 2, hit.flash); hit.flash = Math.max(0, hit.flash - dtReal / 1.2); }
    if (it.r < 2.5) { ctx.fillStyle = DOT[it.k]; ctx.beginPath(); ctx.arc(it.x, iy, Math.max(1.6, it.r), 0, 2 * Math.PI); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
    let tx, ly;
    if (g.diag) {                            // a leader from the body's edge to the side of its label
      const right = it.side === 'right', ex = right ? it.lx - 4 : it.lx + it.w + 4, ey = it.ly + fs * 0.55;
      const d = Math.hypot(ex - it.x, ey - iy) || 1, r0 = Math.max(it.r, 2) + 3;
      if (d > r0 + 6) { ctx.beginPath(); ctx.moveTo(it.x + (ex - it.x) / d * r0, iy + (ey - iy) / d * r0); ctx.lineTo(ex, ey); ctx.stroke(); }
      ctx.textAlign = right ? 'left' : 'right'; tx = right ? it.lx : it.lx + it.w; ly = it.ly;
    } else {
      ly = g.rowTop + it.row * g.rowH;
      ctx.beginPath(); ctx.moveTo(it.x, iy + Math.max(it.r, 2) + 3); ctx.lineTo(it.x, ly - 3); ctx.stroke();
      ctx.textAlign = 'center'; tx = it.left + it.w / 2;
    }
    ctx.fillStyle = '#eef1f4';
    ctx.fillText(BODY[it.k].name, tx, ly);
    if (hit) { ctx.fillStyle = '#ffd666'; ctx.fillText(fmtClock(hit.t, true), tx, ly + fs * 1.1); }
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

// ---------- solar system (top-down) ----------
const SYS_FS = () => Math.max(12, Math.min(18, W * 0.0105));
const SYS_FONT = () => `${SYS_FS()}px "Gill Sans", "Gill Sans MT", Calibri, "Segoe UI", sans-serif`;
const dotPx = k => Math.max(DOT_R[k], BODY[k].r * L.k);
function viewCentre(jd) {
  const track = VIEWS[state.view][0], c = track ? position(track, jd) : [0, 0];
  return [c[0] + state.pan[0], c[1] + state.pan[1]];
}
function setView(jd) {                     // px-per-km and centre for this frame
  L.k = L.baseK * state.zoomMul;
  L.centre = viewCentre(jd);
  L.toPx = p => [L.cx + (p[0] - L.centre[0]) * L.k, L.cy - (p[1] - L.centre[1]) * L.k];   // seen from ecliptic north
}
function scaleBar() {
  const wantKm = Math.min(W, L.bottom - L.top) * 0.2 / L.k;
  const nice = [1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6].map(v => [v, fmtKm(v)])
    .concat([0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].map(v => [v * AU, `${v} AU`]));
  const [n, nTxt] = nice.reduce((b, v) => Math.abs(Math.log(v[0] / wantKm)) < Math.abs(Math.log(b[0] / wantKm)) ? v : b);
  $('bar').style.width = (n * L.k) + 'px';
  $('barText').innerHTML = `${nTxt}${n >= 0.1 * AU ? ` <small>(${fmtKm(n)})</small>` : ''}<br><small>light takes ${fmtTravel(n / C)}</small>`;
}
function layoutSystem(top, footTop) {
  const src = state.from, bottom = footTop - 4;
  L.top = top + 8; L.bottom = bottom;
  L.jd0 = dateJd(state.date);
  const T = (L.jd0 - 2451545) / 36525;
  let [, half] = VIEWS[state.view];
  if (state.view === 'pluto') half = Math.hypot(...position('pluto', L.jd0)) * 1.08;
  L.cx = W / 2; L.cy = (L.top + bottom) / 2;
  L.baseK = Math.min(W / 2 - 16, (bottom - L.top) / 2) / half;
  L.orbitFns = ['mercury', 'venus', 'emb', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].map(k => orbitFn(k, T));
  L.moonOrbitsKm = MOON_EL.map(([k]) => [k, moonOrbit(k, L.jd0)]);
  L.moonOrbitsKm.push(['moon', Array.from({ length: 121 }, (_, i) => [384400 * Math.cos(i * Math.PI / 60), 384400 * Math.sin(i * Math.PI / 60), 0])]);
  L.emitKm = position(src, L.jd0);
  setView(L.jd0);
  const bar = $('bar');
  bar.style.display = '';
  bar.style.left = (W * 0.022) + 'px'; bar.style.top = (footTop - 62) + 'px';
  bar.style.textAlign = 'left'; bar.style.whiteSpace = 'nowrap';
  scaleBar();
  const S = BODY[src];
  $('title').textContent = src === 'sun' ? 'Light from the Sun' : `Light from ${S.name}`;
  $('sub').textContent = `${fmtDate(new Date(state.date + 'T00:00:00Z'))} · seen from above`;
  $('travel').textContent = 'Each body lights up as the light reaches it';
  $('note').innerHTML = 'Positions and orbits to scale; small bodies as dots<br><small>Scroll or pinch to zoom · drag to pan · double-click to reset</small>';
}
function placeSysLabels(jd) {
  ctx.font = SYS_FONT();
  const fs = SYS_FS(), placed = [];
  const P = {}; for (const k of ORDER) P[k] = L.toPx(position(k, jd));
  const sepFromParent = k => isMoon(k) ? Math.hypot(P[k][0] - P[BODY[k].parent][0], P[k][1] - P[BODY[k].parent][1])
    : k === 'moon' ? Math.hypot(P.moon[0] - P.earth[0], P.moon[1] - P.earth[1]) : Infinity;
  const obstacles = ORDER.filter(k => sepFromParent(k) > 6).map(k => [k, P[k], dotPx(k)]);
  L.labels = {};
  for (const k of [...ORDER.filter(k => !isMoon(k) && k !== 'moon'), 'moon', ...ORDER.filter(isMoon)]) {
    const p = P[k];
    if (sepFromParent(k) < 16 || p[0] < -40 || p[0] > W + 40 || p[1] < L.top - 40 || p[1] > L.bottom + 40) continue;
    const w = Math.max(ctx.measureText(BODY[k].name.toUpperCase()).width * 0.86, ctx.measureText('00 min 00 s').width), h = fs * 2.3, r = dotPx(k) + 4;
    const cands = [[r + 2, -fs * 0.9], [-r - 2 - w, -fs * 0.9], [-w / 2, -r - h], [-w / 2, r + 2], [r * 0.7, -h - r * 0.7], [-r * 0.7 - w, -h - r * 0.7], [r * 0.7, r * 0.7], [-r * 0.7 - w, r * 0.7]];
    let best = null, bestScore = Infinity;
    for (const [dx, dy] of cands) {
      const box = { x: p[0] + dx, y: p[1] + dy, w, h };
      let score = 0;
      for (const q of placed) score += Math.max(0, Math.min(box.x + w, q.x + q.w) - Math.max(box.x, q.x)) * Math.max(0, Math.min(box.y + h, q.y + q.h) - Math.max(box.y, q.y));
      for (const [k2, d, rr] of obstacles) if (k2 !== k) { const cx = Math.max(box.x, Math.min(d[0], box.x + w)), cy = Math.max(box.y, Math.min(d[1], box.y + h)); if (Math.hypot(cx - d[0], cy - d[1]) < rr + 3) score += 400; }
      if (box.x < 4 || box.x + w > W - 4 || box.y < L.top || box.y + h > L.bottom) score += 5000;
      if (score < bestScore) { bestScore = score; best = [dx, dy]; }
      if (score === 0) break;
    }
    if (bestScore > 0 && k !== state.from && k !== 'sun') continue;      // too crowded at this zoom: dot only
    L.labels[k] = best; placed.push({ x: p[0] + best[0], y: p[1] + best[1], w, h });
  }
  L.labelsAt = performance.now();
}

function drawSystem(dtReal) {
  const jd = L.jd0 + sim.t / 86400, src = state.from, S = BODY[src];
  setView(jd);
  if (!L.labels || (L.relabel && performance.now() - L.labelsAt > 120)) { L.relabel = false; placeSysLabels(jd); }
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.13)';
  for (const fn of L.orbitFns) strokeCurve(fn, 240);
  ctx.strokeStyle = 'rgba(255,255,255,.10)';
  for (const [k, pts] of L.moonOrbitsKm) {
    const par = position(k === 'moon' ? 'earth' : BODY[k].parent, jd);
    if (Math.hypot(pts[0][0], pts[0][1]) * L.k < 6) continue;
    ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = L.toPx([par[0] + p[0], par[1] + p[1]]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
  }
  // the light sphere, centred where the source was when it shone
  const rKm = S.r + C * sim.t, rPx = rKm * L.k, e = L.toPx(L.emitKm);
  const front = () => {                  // the light front; huge circles as a polyline over the part near the screen (canvas arcs lose precision)
    ctx.beginPath();
    if (rPx < 2e4) { ctx.arc(e[0], e[1], rPx, 0, 2 * Math.PI); return; }
    const half = Math.hypot(W, H) / 2, a0 = Math.atan2(H / 2 - e[1], W / 2 - e[0]);
    const span = Math.min(Math.PI, 1.2 * Math.asin(Math.min(1, half * 1.5 / rPx)) + 0.001);
    for (let i = 0; i <= 160; i++) { const a = a0 - span + 2 * span * i / 160; ctx.lineTo(e[0] + rPx * Math.cos(a), e[1] + rPx * Math.sin(a)); }
  };
  if (rPx > 0.5 && rPx < 1e9) {
    if (rPx < 2e4) {
      const g = ctx.createRadialGradient(e[0], e[1], Math.max(0, rPx * 0.75), e[0], e[1], rPx);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.07)');
      ctx.fillStyle = g; front(); ctx.fill();
    } else {                             // inside a huge sphere the glow is flat across the screen
      const d = Math.hypot(W / 2 - e[0], H / 2 - e[1]) || 1e-9, toward = [(e[0] - W / 2) / d, (e[1] - H / 2) / d], far = 3 * Math.hypot(W, H);
      front();                           // the arc runs anticlockwise, so close it via the far side towards the source
      ctx.lineTo(W / 2 + (toward[0] + toward[1]) * far, H / 2 + (toward[1] - toward[0]) * far);
      ctx.lineTo(W / 2 + (toward[0] - toward[1]) * far, H / 2 + (toward[1] + toward[0]) * far);
      ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
    }
    ctx.save(); ctx.lineWidth = 1.8; ctx.shadowColor = 'rgba(190,215,255,.95)'; ctx.shadowBlur = 12; ctx.strokeStyle = 'rgba(255,255,255,.92)';
    front(); ctx.stroke(); ctx.restore();
  }
  ctx.font = SYS_FONT(); ctx.fontVariantCaps = 'small-caps'; ctx.textBaseline = 'top';
  const fs = SYS_FS();
  for (const k of ORDER) {
    const B = BODY[k], pk = position(k, jd), p = L.toPx(pk), r = dotPx(k);
    if (k !== src && !sim.hits[k]) {
      const d = Math.hypot(pk[0] - L.emitKm[0], pk[1] - L.emitKm[1], pk[2] - L.emitKm[2]) - S.r - B.r;
      const travel = d / C;
      if (sim.t >= travel) {
        sim.hits[k] = { t: travel, flash: 1 };
        // Restart can skip ahead to the selected view. Those earlier hits are silent.
        if (travel >= sim.start) arrivalThisFrame = true;
      }
    }
    if (p[0] < -r - 30 || p[0] > W + r + 30 || p[1] < -r - 30 || p[1] > H + r + 30) continue;
    const hit = sim.hits[k];
    if (hit && hit.flash > 0) { drawFlash(p[0], p[1], r + 2, hit.flash); hit.flash = Math.max(0, hit.flash - dtReal / 1.2); }
    if (k === 'sun') {
      const gr = Math.max(22, r * 1.6), g = ctx.createRadialGradient(p[0], p[1], r * 0.8, p[0], p[1], gr);
      g.addColorStop(0, 'rgba(255,220,150,.75)'); g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], gr, 0, 2 * Math.PI); ctx.fill();
    }
    if (k === 'saturn' && r > 2.5) drawSaturnRings(pk, 'back');
    ctx.fillStyle = DOT[k]; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * Math.PI); ctx.fill();
    if (k === 'saturn' && r > 2.5) drawSaturnRings(pk, 'front');
    const off = L.labels[k];
    if (!off) continue;
    ctx.fillStyle = k === src ? '#ffe9a8' : '#eef1f4';
    ctx.fillText(B.name, p[0] + off[0], p[1] + off[1]);
    if (hit) { ctx.fillStyle = '#ffd666'; ctx.fillText(fmtClock(hit.t, true), p[0] + off[0], p[1] + off[1] + fs * 1.1); }
  }
  ctx.fontVariantCaps = 'normal';
  L.reachPx = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - e[0], y - e[1])));
  return rPx;
}
function drawSaturnRings(c, half) {      // the ring plane seen from above: the half nearer the viewer (+z) is drawn over the planet
  const [e1, e2] = SATURN_RING_BASIS, path = (R, a0, a1) => {
    const pts = [];
    for (let i = 0; i <= 64; i++) { const t = a0 + (a1 - a0) * i / 64; pts.push(L.toPx([c[0] + R * (Math.cos(t) * e1[0] + Math.sin(t) * e2[0]), c[1] + R * (Math.cos(t) * e1[1] + Math.sin(t) * e2[1])])); }
    return pts;
  };
  const zAt = t => Math.cos(t) * e1[2] + Math.sin(t) * e2[2];
  const t0 = Math.atan2(-e1[2], e2[2]);          // where the ring crosses z = 0
  const [a0, a1] = (zAt(t0 + Math.PI / 2) > 0) === (half === 'front') ? [t0, t0 + Math.PI] : [t0 + Math.PI, t0 + 2 * Math.PI];
  const outer = path(136775, a0, a1), inner = path(74658, a1, a0);
  ctx.fillStyle = 'rgba(214,200,170,.55)';
  ctx.beginPath(); [...outer, ...inner].forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
}

// ---------- arrival sound ----------
const ARRIVAL_VOLUME = 0.35;
let audioContext, arrivalSound, arrivalGain;
let arrivalThisFrame = false;

function unlockAudio() {
  if (!state.sound || !window.AudioContext) return;
  if (!audioContext) {
    audioContext = new AudioContext();
    arrivalGain = audioContext.createGain();
    arrivalGain.gain.value = ARRIVAL_VOLUME;
    arrivalGain.connect(audioContext.destination);
    fetch(new URL('./audio/arrival-blip.mp3', import.meta.url))
      .then(response => {
        if (!response.ok) throw new Error(`Arrival audio: HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then(bytes => audioContext.decodeAudioData(bytes))
      .then(buffer => { arrivalSound = buffer; })
      .catch(error => console.warn('Could not load the arrival sound.', error));
  }
  if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
}

function playArrival() {
  if (!state.sound || !arrivalSound || audioContext.state !== 'running') return;
  const source = audioContext.createBufferSource();
  source.buffer = arrivalSound;
  source.connect(arrivalGain);
  source.start();
}

// ---------- animation ----------
const sim = { t: 0, start: 0, hold: 0, flashA: 0, flashB: 0, done: false, hitB: false, hits: {} };
function restart() {
  Object.assign(sim, { t: 0, start: 0, hold: 0, flashA: 0, flashB: 0, done: false, hitB: false, hits: {} });
  $('clock').classList.remove('done');
  if (state.mode === 'system' && L.baseK) {        // skip the empty stretch before the light reaches the view
    setView(L.jd0);
    const halfDiag = Math.hypot(W, H) / 2 / L.k, d = Math.hypot(L.emitKm[0] - L.centre[0], L.emitKm[1] - L.centre[1]);
    sim.start = sim.t = Math.max(0, (d - halfDiag * 1.05 - BODY[state.from].r) / C);
    L.labels = null;
  }
}

function drawBall(x, y, ang = 0) {          // stretched along its direction of travel
  const len = 9, g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.85)');
  g.addColorStop(0.65, 'rgba(200,220,255,.25)'); g.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(2.4, 0.85);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, len, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
}
function drawRing(x, y, r, warm, a) {
  ctx.save(); ctx.lineWidth = 1.6; ctx.shadowColor = 'rgba(190,215,255,.9)'; ctx.shadowBlur = 10;
  ctx.strokeStyle = warm ? `rgba(255,228,160,${a})` : `rgba(255,255,255,${a})`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
}
function drawFlash(x, y, r, a) {
  const R = Math.max(16, r * 1.9), g = ctx.createRadialGradient(x, y, Math.max(0, r * 0.6), x, y, R);
  g.addColorStop(0, `rgba(255,250,230,${0.75 * a})`); g.addColorStop(1, 'rgba(255,250,230,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 2 * Math.PI); ctx.fill();
}
function drawDiameter() {                 // <-- diameter --> under the body in "Around"
  const y = L.cy + L.R + 16, x0 = L.cx - L.R, x1 = L.cx + L.R, h = 6, fs = L.dimFs;
  ctx.save();
  ctx.strokeStyle = 'rgba(235,240,246,.75)'; ctx.fillStyle = 'rgba(235,240,246,.85)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x0 + 2, y); ctx.lineTo(x1 - 2, y); ctx.stroke();
  for (const [x, d] of [[x0, 1], [x1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d * 2.2 * h, y - h); ctx.lineTo(x + d * 2.2 * h, y + h); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = .45; ctx.beginPath(); ctx.moveTo(x, y - 2.2 * h); ctx.lineTo(x, y + 2.2 * h); ctx.stroke(); ctx.globalAlpha = 1;
  }
  const b = BODY[state.target], num = `${Math.round(2 * b.r).toLocaleString('en-GB')} km`, lab = 'Diameter  ';
  ctx.font = `${fs}px "Gill Sans", "Gill Sans MT", Calibri, "Segoe UI", sans-serif`; ctx.textBaseline = 'top';
  const w1 = ctx.measureText(lab).width, w2 = ctx.measureText(num).width, tx = L.cx - (w1 + w2) / 2;
  ctx.fillStyle = '#aeb6c0'; ctx.fillText(lab, tx, y + 10);
  ctx.fillStyle = '#fff'; ctx.fillText(num, tx + w1, y + 10);
  ctx.restore();
}
function drawDots() {                      // bodies under 2.5 px: a plain coloured dot, no marker
  for (const [key, p, r] of [[state.from, L.pA, L.rA], [state.to, L.pB, L.rB]]) {
    if (r >= 2.5) continue;
    ctx.fillStyle = DOT[key]; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.6, r), 0, 2 * Math.PI); ctx.fill();
  }
}

let last = performance.now();
function frame(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000); last = now;
  if (dirty) layout();
  if (state.mode === 'ride') { requestAnimationFrame(frame); return; }
  arrivalThisFrame = false;
  const dt = state.paused ? 0 : dtReal * state.speed;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const clock = $('clock');

  if (state.mode === 'around') {
    sim.t += dt;
    const ang = (C * sim.t) / L.rKm;                        // radians travelled along the equator
    const step = state.paused ? 0.35 : (C * dtReal * state.speed) / L.rKm;
    // Wagon-wheel rule: the eye pairs each frame's marks with the nearest ones in the frame before, so a repeating pattern
    // that moves more than half its spacing per frame seems to run backwards. Keep every move under a quarter of the spacing:
    // the real streak only while it moves under 1 rad per frame (only the near half of the orbit shows, so it must be seen in
    // at least three frames per pass, else its direction is lost: Mars at 60 fps moves 1.47 rad and seemed to run backwards);
    // faster than that, several comets, each moving at most a quarter of the gap between them per frame (whatever the frame
    // rate, and through a dropped frame).
    L.stepAvg = L.stepAvg == null ? step : L.stepAvg + 0.15 * (step - L.stepAvg);   // smoothed: one slow frame does not switch modes
    const full = L.stepAvg > 1.0, R = L.R * 1.012, sc = Math.max(0.6, L.R / 260);
    const nC = L.rKm < 3000 ? 4 : 3;
    L.hv = (L.hv || 0) + Math.min(36 * dt, Math.PI / (2 * nC));   // ~5.7 laps/s, capped at a quarter of the comet gap per frame
    const hv = L.hv;
    lightRing.visible = full; lightRing.scale.setScalar(R); lightRing.material.opacity = 0.35;
    const put = (sp, a, size, op) => { sp.visible = true; sp.position.set(R * Math.sin(a), 0, R * Math.cos(a)); sp.scale.set(size, size * 0.8, 1); sp.material.opacity = op; };
    for (const sp of streak) sp.visible = false;
    if (!full) {                               // the true position: a streak behind the light
      const tail = Math.min(2.5, Math.max(0.35, step * 1.25));
      for (let i = 0; i < STREAK_N; i++) { const f = i / (STREAK_N - 1); put(streak[i], ang - tail * f, (i === 0 ? 26 : 16 * (1 - 0.55 * f)) * sc, Math.pow(1 - f, 1.6) * (i === 0 ? 1 : 0.55)); }
    } else {
      // The light laps the body about once a frame or more, so any single streak strobes (it seems to crawl backwards).
      // Show the whole equator lit (the ring) with three comets racing forward, four on the smallest bodies.
      const k = nC, m = Math.floor(RING_N / k), tail = k === 4 ? 1.0 : 1.3;
      for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) {
        const f = i / (m - 1);
        put(streak[j * m + i], hv + 2 * Math.PI * j / k - tail * f, (i === 0 ? 36 : 21 * (1 - 0.5 * f)) * sc, Math.pow(1 - f, 1.5) * (i === 0 ? 1 : 0.65));
      }
    }
    drawDiameter();
    const laps = Math.floor((C * sim.t) / L.circ);
    clock.textContent = `${fmtClock(sim.t)} · ${laps} ${laps === 1 ? 'lap' : 'laps'}`;
  } else if (state.mode === 'system') {
    if (sim.done) { sim.hold += state.paused ? 0 : dtReal; if (sim.hold > 2.5) restart(); }
    else sim.t += dt;
    const rPx = drawSystem(dtReal);
    if (!sim.done && rPx > L.reachPx) { sim.done = true; clock.classList.add('done'); }
    clock.textContent = fmtClock(sim.t);
  } else if (L.lineup && lineupOf(state.to) && state.mode === 'pair') {
    const far = L.lineup.far;
    if (sim.done) {
      sim.hold += state.paused ? 0 : dtReal;
      if (state.pulse === 'rings') sim.t += dt;
      if (sim.hold > 1.6) restart();
    } else {
      sim.t += dt;
      if (sim.t >= far.t) { sim.done = true; clock.classList.add('done'); }
    }
    drawLineup(dtReal);
    clock.textContent = sim.done ? `${fmtClock(far.t, true)} — reached ${BODY[far.k].name}` : fmtClock(sim.t);
  } else {
    // one pulse at a time: out to B, back to A if bouncing, a pause, then the next
    const A = BODY[state.from], B = BODY[state.to], tr = L.travel, back = state.bounce;
    const px = km => km / L.s, [xA, yA] = L.pA, [xB, yB] = L.pB, [ux, uy] = L.u;
    const total = back ? 2 * tr : tr;
    if (sim.done) {
      sim.hold += state.paused ? 0 : dtReal;
      if (state.pulse === 'rings') sim.t += dt;               // let the rings run on while we wait
      if (sim.hold > 1.6) restart();
    } else {
      sim.t += dt;
      if (!sim.hitB && sim.t >= tr) {
        sim.hitB = true;
        sim.flashB = 1;
        arrivalThisFrame = true;
      }
      if (sim.t >= total) {
        sim.done = true;
        if (back) {
          sim.flashA = 1;
          arrivalThisFrame = true;
        }
        clock.classList.add('done');
      }
    }
    if (state.pulse === 'ball') {
      if (!sim.done) {
        const along = sim.t <= tr ? sim.t : 2 * tr - sim.t;   // seconds of travel from A's surface
        const p = px(A.r + C * along);
        drawBall(xA + ux * p, yA + uy * p, Math.atan2(uy, ux));
      }
    } else {
      const fade = sim.done ? Math.max(0, 1 - sim.hold / 1.6) : 1;
      drawRing(xA, yA, px(A.r + C * sim.t), false, (sim.hitB ? 0.55 : 0.9) * fade);
      if (back && sim.t > tr) drawRing(xB, yB, px(B.r + C * (sim.t - tr)), true, (sim.done ? 0.5 : 0.85) * fade);
    }
    clock.textContent = sim.done ? (back ? `${fmtClock(total, true)} there and back` : `${fmtClock(tr, true)} — arrived`)
      : (back && sim.hitB ? `${fmtClock(sim.t)} · reached ${B.name} at ${fmtClock(tr, true)}` : fmtClock(sim.t));
    if (sim.flashB > 0) { drawFlash(xB, yB, L.rB, sim.flashB); sim.flashB = Math.max(0, sim.flashB - dtReal / 0.8); }
    if (sim.flashA > 0) { drawFlash(xA, yA, L.rA, sim.flashA); sim.flashA = Math.max(0, sim.flashA - dtReal / 0.8); }
    drawDots();
  }
  // A shared cue for hits shown on the same frame keeps them from stacking in the mix.
  if (arrivalThisFrame && !state.paused) playArrival();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- zoom and pan (solar-system view) ----------
function zoomAt(mx, my, factor) {
  const k0 = L.baseK * state.zoomMul;
  const out = Math.min(0.25, (Math.min(W, L.bottom - L.top) / 2 / (50 * AU)) / L.baseK);              // out to 50 AU across half the view (past Pluto)
  const mul = Math.min(Math.max(state.zoomMul * factor, out), (Math.min(W, H) / 2 / 3000) / L.baseK);   // in to ~3000 km across half the view
  const k1 = L.baseK * mul;
  // keep the point under the cursor fixed
  state.pan = [state.pan[0] + (mx - L.cx) / k0 - (mx - L.cx) / k1, state.pan[1] - (my - L.cy) / k0 + (my - L.cy) / k1];
  state.zoomMul = mul; L.k = k1;
  L.relabel = true; scaleBar();
}
const onMap = e => state.mode === 'system' && (e.target === canvas || e.target === fx || e.target === document.body);
window.addEventListener('wheel', e => {
  if (!onMap(e)) return;
  e.preventDefault();
  const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  zoomAt(e.clientX, e.clientY, Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0015)));   // ctrlKey: trackpad pinch
}, { passive: false });
const pointers = new Map();
let pinch0 = null;
canvas.addEventListener('pointerdown', e => {
  if (state.mode !== 'system') return;
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); canvas.style.cursor = 'grabbing';
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
});
canvas.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  const [x0, y0] = pointers.get(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 1) {
    const k = L.baseK * state.zoomMul;
    state.pan = [state.pan[0] - (e.clientX - x0) / k, state.pan[1] + (e.clientY - y0) / k];
    L.relabel = true;
  } else if (pointers.size === 2 && pinch0) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch0); pinch0 = d;
  }
});
const endPointer = e => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = null; if (state.mode === 'system') canvas.style.cursor = 'grab'; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('dblclick', () => { if (state.mode === 'system') { state.zoomMul = 1; state.pan = [0, 0]; L.k = L.baseK; L.relabel = true; scaleBar(); } });
canvas.style.touchAction = 'none';

// ---------- controls ----------
function press(attr, value) {
  for (const b of document.querySelectorAll(`[${attr}]`)) b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value));
}
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => {
  const was = state.mode;
  state.mode = b.dataset.mode; press('data-mode', state.mode);
  if (state.mode === 'moon') { state.from = 'earth'; state.to = 'moon'; state.bounce = true; }
  else if (state.mode === 'pair') { if (isEarthMoon(state.from, state.to)) { state.from = 'sun'; state.to = 'earth'; } if (was === 'moon') state.bounce = false; }
  if (state.mode === 'moon' || state.mode === 'system') L.lineup = null;
  if (state.mode === 'system' && was !== 'system') suggestSpeed();
  if (state.mode !== 'system' && was === 'system') { state.speed = 1; $('speed').value = '1'; }
  if (state.mode === 'ride' && was !== 'ride') enterRide();
  if (state.mode !== 'ride' && was === 'ride' && ride) ride.hide();
  $('bounce').checked = state.bounce;
  $('from').value = state.from; $('to').value = state.to;
  dirty = true;
});
for (const b of document.querySelectorAll('[data-pulse]')) b.addEventListener('click', () => {
  state.pulse = b.dataset.pulse; press('data-pulse', state.pulse); restart();
});
function setPair(from, to) {
  if (from === to) { const others = ORDER.filter(k => k !== from); to = others.includes(state.from) ? state.from : others[0]; }
  state.from = from; state.to = to; $('from').value = from; $('to').value = to; dirty = true;
}
$('from').addEventListener('change', e => {
  const v = e.target.value, lp = lineupOf(state.to);
  if (state.mode === 'system') { state.from = v; dirty = true; }
  else if (lp) { if (v === lp) { state.from = v; dirty = true; } else setPair(v, lp); }
  else setPair(v, state.to);
});
$('to').addEventListener('change', e => {
  const t = e.target.value, lp = lineupOf(t);
  if (lp) { state.from = lp; state.to = t; $('from').value = lp; dirty = true; }
  else if (t === state.from) setPair(lineupOf(state.to) ? state.from : state.to, t); else setPair(state.from, t);
});
$('swap').addEventListener('click', () => { if (!lineupOf(state.to)) setPair(state.to, state.from); });
$('target').addEventListener('change', e => { state.target = e.target.value; dirty = true; });
$('dist').addEventListener('change', e => { state.dist = e.target.value; dirty = true; });
$('date').addEventListener('change', e => { if (e.target.value && e.target.value >= '1950-01-01' && e.target.value <= '2050-12-31') setDate(e.target.value); });
$('year').addEventListener('input', e => setDate(new Date(DAY0 + e.target.value * 86400000).toISOString().slice(0, 10)));
$('today').addEventListener('click', () => setDate(todayStr()));
$('zoom').addEventListener('change', e => { state.view = e.target.value; state.zoomMul = 1; state.pan = [0, 0]; suggestSpeed(); dirty = true; });
$('bounce').addEventListener('change', e => { state.bounce = e.target.checked; dirty = true; });
$('size').addEventListener('change', e => { state.size = +e.target.value; dirty = true; });
$('speed').addEventListener('change', e => { state.speed = +e.target.value; if (ride) ride.setSpeed(state.speed); updateRate(); dirty = true; });
$('pause').addEventListener('click', togglePause);
$('restart').addEventListener('click', () => { if (state.mode !== 'ride') return restart(); if (ride) ride.restart(); if (state.paused) togglePause(); });
$('controls').addEventListener('click', unlockAudio);
$('sound').addEventListener('change', e => {
  state.sound = e.target.checked;
  if (arrivalGain) arrivalGain.gain.value = state.sound ? ARRIVAL_VOLUME : 0;
  unlockAudio();
});
function togglePause() {
  state.paused = !state.paused;
  $('pause').textContent = state.paused ? '▶' : '❚❚';
  $('pause').setAttribute('aria-label', state.paused ? 'Play' : 'Pause');
  if (ride) ride.setPlaying(!state.paused);
}
function setControls(on) { state.controls = on; $('controls').hidden = !on; $('show').hidden = on; dirty = true; }
$('hide').addEventListener('click', () => setControls(false));
$('show').addEventListener('click', () => setControls(true));
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('select, input, dialog')) return;
  if (e.key === 'h' || e.key === 'H') setControls(!state.controls);
  else if (e.key === ' ') { e.preventDefault(); togglePause(); }
  else if (state.mode === 'ride' && ride && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); ride.step(e.key === 'ArrowRight' ? 1 : -1); }
});
$('sourcesBtn').addEventListener('click', () => $('sources').showModal());
window.addEventListener('resize', () => { dirty = true; });
new ResizeObserver(() => { dirty = true; }).observe($('controls'));

// ---------- Ride the light (loads ride/ride.js the first time it is chosen) ----------
let ride = null, rideLoading = null;
function rideReady() {
  if (!rideLoading) rideLoading = import('./ride/ride.js?v=2').then(m => {
    ride = m.ride;
    const sel = $('rideWorld');
    sel.innerHTML = '<option value="sun">The Sun</option>' + ride.worlds().map(w => `<option value="${w.key}">${w.name}</option>`).join('');
    ride.onTime(() => { const k = ride.current(); if (sel.value !== k && document.activeElement !== sel) sel.value = k; });
    return ride;
  });
  return rideLoading;
}
function ridePads() {                      // keep the ride's own text clear of the page's controls and credit line
  if (!ride) return;
  const top = state.controls ? $('controls').getBoundingClientRect().bottom : 0, foot = document.querySelector('.foot');
  ride.setPads(top + 6, window.innerHeight - foot.getBoundingClientRect().top + 4);
}
async function enterRide() {
  await rideReady();
  if (state.mode !== 'ride') return;
  ride.setSpeed(state.speed); ride.setPlaying(!state.paused); ride.show(); ridePads();
}
$('ridePrev').addEventListener('click', () => ride && ride.step(-1));
$('rideNext').addEventListener('click', () => ride && ride.step(1));
$('rideWorld').addEventListener('change', e => { if (ride) { ride.jump(e.target.value); e.target.blur(); } });
$('rideFov').addEventListener('change', e => { if (ride) ride.setPassFov(+e.target.value); });
for (const b of document.querySelectorAll('[data-look]')) b.addEventListener('click', () => { press('data-look', b.dataset.look); if (ride) ride.setLook(b.dataset.look); });

setDate(todayStr());
window.__light = { distance, scan, position, moonOffset, state, BODY, L, sim, zoomAt, ride: () => ride };
requestAnimationFrame(frame);
