// Ride the light: a module of Light Speed, to Scale. The camera rides on the light front from the Sun out past Pluto,
// in real time; each world is lined up on the ray at its real distance and the camera turns to watch it go by.
// Choose the view angle for the flybys: the pass is moved closer for wider views so each world looks the same size
// in the frame, and the pass then looks faster. Dr James O'Donoghue.
import * as THREE from '../three.module.min.js';
import { Line2 } from './lines/Line2.js';
import { LineGeometry } from './lines/LineGeometry.js';
import { LineMaterial } from './lines/LineMaterial.js';
const BASE = new URL('./', import.meta.url).href, ROOT = new URL('../', import.meta.url).href;
const OWN_TEX = new Set(['earth_day.jpg', 'earth_night.jpg', 'earth_spec.jpg', 'ceres.jpg', 'sun_171.jpg']);   // the rest are Light Speed's maps
const texURL = f => (OWN_TEX.has(f) ? BASE : ROOT) + 'textures/' + f;
const LINEMATS = [];   // thick orbit lines (1.5 px)

const AU = 149597870.7, C = 299792.458, RSUN = 695700, D2R = Math.PI / 180, EPS = 23.4393 * D2R;
const P = new URLSearchParams('');   // no page options when embedded
const DATE = P.get('date') || '2027-01-01T00:00:00Z';
const ORB_W = +(P.get('orbw') || 1), ORB_F = +(P.get('orbf') || 1);   // optional: orbit line width and orbit label size factors (thumbnails)
const SUN_FALL = +(P.get('sunfall') || 0);   // optional: shrink the Sun's glare with distance, as (1 AU / d)^SUN_FALL (0 = fixed size)
const JD = Date.parse(DATE) / 86400000 + 2440587.5, TC = (JD - 2451545) / 36525;
const OPT = { sunStyle: +(P.get('sun') || 5), inset: null, fov: 32, still: P.has('still'), view: P.get('view') || 'ride', aligned: P.get('aligned') !== '0',
  earth: P.get('earth') || 'b', sunfx: P.get('sunfx') || '', skyRot: +(P.get('skyrot') ?? 150), rideFov: 50, yaw: Math.PI, pitch: 0, track: !P.has('notrack'), ovAz: 0, ovEl: 0, ovZoom: 1, speed: 1, playing: true,
  passFov: 5, padT: 0, padB: 0 };   // passFov: the view angle (degrees, top to bottom) as a world goes by; pads: page controls above and below

// ---------- orbits (JPL Keplerian elements, Standish 1800-2050) ----------
const EL = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus:   [[0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
  emb:     [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0]],
  mars:    [[1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn:  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uranus:  [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptune: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
  pluto:   [[39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684], [-0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482]],
};
function elems(key) { const [e0, r0] = EL[key]; return e0.map((x, i) => x + r0[i] * TC); }
function orb(key, E, el) {                // ecliptic x, y, z (AU) at eccentric anomaly E
  const [a, e, I, , wb, O] = el || elems(key);
  const w = (wb - O) * D2R, Om = O * D2R, inc = I * D2R;
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(inc), sI = Math.sin(inc);
  return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp, (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp, sw * sI * xp + cw * sI * yp];
}
function helio(key) {
  const [, e, , L, wb] = elems(key);
  let M = (((L - wb) % 360) + 540) % 360 - 180; M *= D2R;
  let E = M + e * Math.sin(M); for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return orb(key, E);
}
function moonGeo(ph = 0) {                // low-precision geocentric Moon (Meeus), AU; ph (deg) moves it round its orbit
  const d = JD - 2451545, L = 218.316 + 13.176396 * d + ph, M = (134.963 + 13.064993 * d + ph) * D2R, F = (93.272 + 13.229350 * d + ph) * D2R;
  const lon = (L + 6.289 * Math.sin(M)) * D2R, lat = 5.128 * Math.sin(F) * D2R, r = (385001 - 20905 * Math.cos(M)) / AU;
  return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
}
const v3 = ([x, y, z]) => new THREE.Vector3(x, z, -y);        // ecliptic -> three (y up = ecliptic north)

// moons (mean elements, as in the light-speed app) and planet poles (IAU) and sidereal rotation periods (h)
const MOON_EL = [
  ['charon', 'Charon', 'pluto', 606, 19591, 0.0002, 0, 147, 0.08, 0, 6.3872304, 0, 0, 132.993, -6.163, '#c9bfb4'],
  ['io', 'Io', 'jupiter', 1821.6, 421484, 0.00212, 156.986, 337.023, 0.0278, 245.895, 1.7691378, 0.7050355, 0.0283215, 268.050, 64.497, '#e6d27a'],
  ['europa', 'Europa', 'jupiter', 1560.8, 668726, 0.00410, 50.164, 340.978, 0.4636, 183.192, 3.5511821, 0.7064603, -0.0327568, 268.108, 64.498, '#dccbb0'],
  ['ganymede', 'Ganymede', 'jupiter', 2634.1, 1070472, 0.00137, 238.171, 288.985, 0.1815, 54.525, 7.1545530, 0.0047942, -0.0074873, 268.170, 64.542, '#ab9f90'],
  ['callisto', 'Callisto', 'jupiter', 2410.3, 1882686, 0.00738, 61.128, 86.016, 0.1840, 293.306, 16.6890177, 0.0018247, -0.0028737, 268.626, 64.751, '#86796d'],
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
function poleBasis(raDeg, decDeg) {
  const ra = raDeg * D2R, de = decDeg * D2R, Pv = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)];
  const n = Math.hypot(Pv[0], Pv[1]), e1 = [-Pv[1] / n, Pv[0] / n, 0];
  const e2 = [Pv[1] * e1[2] - Pv[2] * e1[1], Pv[2] * e1[0] - Pv[0] * e1[2], Pv[0] * e1[1] - Pv[1] * e1[0]];
  const ecl = v => [v[0], v[1] * Math.cos(EPS) + v[2] * Math.sin(EPS), -v[1] * Math.sin(EPS) + v[2] * Math.cos(EPS)];
  return [ecl(e1), ecl(e2), ecl(Pv)];
}
function moonOffsetKm(m) {
  const t = JD - 2451545, node = m.node + m.Od * t, wbar = m.node + m.w + m.wd * t;
  const lam = m.node + m.w + m.M + 360 / m.P * t + m.LA * Math.sin(2 * Math.PI * t / m.LP + m.LF), w = wbar - node;
  const Mm = (((lam - wbar) % 360) + 540) % 360 - 180; let E = Mm * D2R; for (let k = 0; k < 8; k++) E -= (E - m.e * Math.sin(E) - Mm * D2R) / (1 - m.e * Math.cos(E));
  const xp = m.a * (Math.cos(E) - m.e), yp = m.a * Math.sqrt(1 - m.e * m.e) * Math.sin(E), r = Math.hypot(xp, yp), u = w * D2R + Math.atan2(yp, xp), O = node * D2R, i = m.i * D2R;
  const x = r * (Math.cos(O) * Math.cos(u) - Math.sin(O) * Math.sin(u) * Math.cos(i)), y = r * (Math.sin(O) * Math.cos(u) + Math.cos(O) * Math.sin(u) * Math.cos(i)), z = r * Math.sin(u) * Math.sin(i);
  const [e1, e2, pp] = m.basis; return [0, 1, 2].map(k => x * e1[k] + y * e2[k] + z * pp[k]);
}
const POLE = { mercury: [281.01, 61.42, 1407.6], venus: [272.76, 67.16, -5832.5], earth: [0, 90, 23.934], moon: [269.99, 66.54, 655.7], mars: [317.68, 52.89, 24.623],
  jupiter: [268.06, 64.50, 9.925], saturn: [40.59, 83.54, 10.656], uranus: [257.31, -15.18, -17.24], neptune: [299.36, 43.46, 16.11], pluto: [132.99, -6.16, -153.29] };
const BODIES = [
  { key: 'mercury', name: 'Mercury', r: 2439.7, color: '#b7b2ad', tex: 'mercury.jpg' },
  { key: 'venus', name: 'Venus', r: 6051.8, color: '#efe9da', tex: 'venus.jpg' },
  { key: 'earth', name: 'Earth', r: 6371, color: '#7fb2ff', tex: 'earth.jpg', clouds: true },
  { key: 'moon', name: 'Moon', r: 1737.4, color: '#cfcfcf', tex: 'moon.jpg', minor: true },
  { key: 'mars', name: 'Mars', r: 3389.5, color: '#cf9273', tex: 'mars.jpg' },
  { key: 'jupiter', name: 'Jupiter', r: 69911, color: '#e2b98c', tex: 'jupiter.jpg' },
  { key: 'saturn', name: 'Saturn', r: 58232, color: '#e6d3a1', tex: 'saturn.jpg' },
  { key: 'uranus', name: 'Uranus', r: 25362, color: '#b2e0e2', tex: 'uranus.jpg' },
  { key: 'neptune', name: 'Neptune', r: 24622, color: '#8fbbe8', tex: 'neptune.jpg' },
  { key: 'pluto', name: 'Pluto', r: 1188.3, color: '#d8c2a8', tex: 'pluto.jpg' },
];
for (const [key, name, parent, r, a, e, w, M, i, node, Pd, wd, Od, ra, dec, color, LA = 0, LP = 1, LF = 0] of MOON_EL)
  { const mp = { a, e, w, M, i, node, P: Pd, wd, Od, LA, LP, LF, basis: poleBasis(ra, dec) }; BODIES.push({ key, name, r, color, tex: 'moon.jpg', minor: true, parent, mp, off: moonOffsetKm(mp) }); }
const emb = helio('emb'), mg = moonGeo();
for (const b of BODIES) {
  if (b.key === 'earth') b.pReal = emb.map((x, i) => x - mg[i] / 82.3);
  else if (b.key === 'moon') { b.pReal = emb.map((x, i) => x + mg[i] * 81.3 / 82.3); b.parent = 'earth'; b.off = mg.map(x => x * AU); }
  else if (!b.parent) b.pReal = helio(b.key);
}
const byKey = Object.fromEntries(BODIES.map(b => [b.key, b]));
byKey.jupiter.rot0 = -1.80 - 2 * Math.PI * 0.366;   // GRS faces us as we come in (phi of the camera ~ -1.8 rad at t = 2600-2630 s)
for (const b of BODIES) if (b.parent && b.key !== 'moon') b.pReal = byKey[b.parent].pReal.map((x, k) => x + b.off[k] / AU);
// 'lined up': every planet moved onto one ray from the Sun at its real distance, a little to the side so the light passes it
// at a distance where it looks about 1.2 degrees wide; moons keep their real places around their planet
const RAY_LON = 266.8 * D2R, DIR = [Math.cos(RAY_LON), Math.sin(RAY_LON), 0], SIDE1 = [0, 0, 1], SIDE2 = [-Math.sin(RAY_LON), Math.cos(RAY_LON), 0];
const PHI = { mercury: 40, venus: 160, earth: 280, mars: 20, jupiter: 140, saturn: 250, uranus: 330, neptune: 100, pluto: 210 };
const WIDTH_K = 4.2;                                            // the frame is 4.2 times the world's width as it goes by
const passK = () => 1 / Math.sin(OPT.passFov / WIDTH_K / 2 * D2R);   // pass distance in radii (95 for the original 5 degrees)
function alignOne(b, phiDeg) {
  b.phi = phiDeg;
  const d = Math.hypot(...b.pReal), off = b.r * passK() / AU, f = phiDeg * D2R;
  b.pass = b.r * passK();                                       // km
  b.pAli = [0, 1, 2].map(k => DIR[k] * d + (SIDE1[k] * Math.cos(f) + SIDE2[k] * Math.sin(f)) * off);
}
for (const b of BODIES) if (!b.parent) alignOne(b, PHI[b.key]);
for (const b of BODIES) if (b.parent) b.pAli = byKey[b.parent].pAli.map((x, k) => x + b.off[k] / AU);
function realign() {                                           // after a change of view angle
  for (const b of BODIES) if (!b.parent) alignOne(b, b.phi);
  for (const b of BODIES) if (b.parent) b.pAli = byKey[b.parent].pAli.map((x, k) => x + b.off[k] / AU);
  applyLayout();
}
const DIR3 = v3(DIR).normalize();
function applyLayout() {
  for (const b of BODIES) {
    b.p = OPT.aligned ? b.pAli : b.pReal; b.d = Math.hypot(...b.p);
    b.hit = (b.d * AU - RSUN - b.r) / C; b.v = v3(b.p); if (b.mesh) b.mesh.position.copy(b.v);
    if (b.morbit) b.morbit.position.copy(v3(byKey[b.parent].p));
    if (b.orbit) { const tg = v3(b.p); b.orbit.quaternion.setFromUnitVectors(b.orbRef.clone().normalize(), tg.clone().normalize()); b.orbit.scale.setScalar(tg.length() / b.orbRef.length()); b.orbit.position.copy(tg); }
  }
  for (const sc of SC) {                                         // spacecraft near a planet travel with it
    const home = BODIES.filter(b => !b.parent).find(b => Math.hypot(...sc.pReal.map((x, k) => x - b.pReal[k])) < 0.06);
    sc.p = home && OPT.aligned ? sc.pReal.map((x, k) => x - home.pReal[k] + home.pAli[k]) : sc.pReal;
    sc.d = Math.hypot(...sc.p); sc.hit = (sc.d * AU - RSUN) / C; sc.v = v3(sc.p);
  }
}

// ---------- renderer ----------
const host = document.createElement('div'); host.id = 'ride'; host.hidden = true;
host.innerHTML = '<canvas id="rideGl" aria-label="Riding with the light from the Sun to Pluto"></canvas><canvas id="rideOv" aria-hidden="true"></canvas>';
document.body.prepend(host);
const canvas = host.children[0], ov = host.children[1], ctx = ov.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.autoClear = false;
const manager = new THREE.LoadingManager(); let loaded = false; manager.onLoad = () => { loaded = true; };
const loader = new THREE.TextureLoader(manager);
const tex = f => { const t = loader.load(texURL(f)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
 vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
 vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
 vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
 float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
 vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
 vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
 vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
 vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
 vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
 return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
float fbm(vec3 p){float f=0.,a=.5;for(int i=0;i<5;i++){f+=a*snoise(p);p*=2.03;a*=.5;}return f;}
vec3 hash3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453123);}
vec2 worley(vec3 p,float t){vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);vec3 o=hash3(i+g);o=.5+.42*sin(t+6.2831*o);
 vec3 r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return vec2(sqrt(d1),sqrt(d2));}
`;

// ---------- sky (NASA SVS Deep Star Maps 2020, celestial coordinates) ----------
const starU = { uDpr: { value: 1 }, uZoom: { value: 0 }, uMlim: { value: 6 } };
// one look for every star point: brightness and size from magnitude against the zoom's limiting magnitude
const STAR_VS = `uniform float uDpr, uZoom, uMlim; varying vec3 vC; varying float vA;
  void starPt(vec3 p, float m, vec3 c){ float f = pow(10., -0.4*(m - uMlim)); vC = c;
    vA = clamp(sqrt(f*0.085), 0., 1.)*(1. - smoothstep(uMlim - 0.8, uMlim + 0.4, m))*uZoom;
    gl_PointSize = (vA > 0.003 ? clamp(2.1 + 0.5*(uMlim - 3. - m), 2.1, 5.) : 0.)*uDpr;
    gl_Position = vA > 0.003 ? projectionMatrix*modelViewMatrix*vec4(p*0.9, 1.) : vec4(2., 2., 2., 1.); }`;
const STAR_FS = `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vC, vA*(1. - smoothstep(0., 0.5, r))); }`;
function starCol(bv) { return new THREE.Color().setHSL(bv < 0.3 ? 0.6 : bv < 0.8 ? 0.14 : 0.08, bv < 0.3 ? 0.35 : bv < 0.8 ? 0.25 : 0.5, 0.85); }
function addDeepStars(buf) {                                   // Tycho-2, V -1.5 to 11: about 940,000 real stars for the close-up flybys
  const dv = new DataView(buf), n = buf.byteLength / 8, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), mag = new Float32Array(n), ce = Math.cos(EPS), se = Math.sin(EPS);
  for (let i = 0; i < n; i++) { const o = i * 8, xq = dv.getInt16(o, true) / 32767, yq = dv.getInt16(o + 2, true) / 32767, zq = dv.getInt16(o + 4, true) / 32767;
    const v = v3([xq, yq * ce + zq * se, -yq * se + zq * ce]); pos.set([v.x, v.y, v.z], i * 3); mag[i] = dv.getUint8(o + 6) / 20 - 1.5;
    const c = starCol(dv.getUint8(o + 7) / 100 - 0.5); col.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: starU, vertexColors: true, vertexShader: STAR_VS + 'attribute float aMag; void main(){ starPt(position, aMag, color); }',
    fragmentShader: STAR_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); pts.frustumCulled = false; skyGroup.add(pts); }
const SKY_N = 2048;                                          // sky cube face size (px)
const skyScene = new THREE.Scene(), skyCam = new THREE.PerspectiveCamera(OPT.fov, 1, 0.1, 10);
const skyMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: (() => { const c = new THREE.CubeTextureLoader(manager).setPath(BASE + 'textures/sky/').load(['px', 'nx', 'py', 'ny', 'pz', 'nz'].map(f => f + '.jpg')); c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = 8; return c; })() }, uGain: { value: 0.341 }, uBias: { value: 0 }, uEps: { value: EPS },
    // the sky behind the Sun at twice the detail (32k map): gnomonic patch, centre/east/north in equatorial axes
    skyPatch: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }, uC: { value: new THREE.Vector3(0.05582150, 0.91605149, 0.39715693) }, uE: { value: new THREE.Vector3(-0.99814849, 0.06082426, 0.00000000) }, uN: { value: new THREE.Vector3(-0.02415677, -0.39642159, 0.91775072) }, uTW: { value: 0.72654253 }, uTH: { value: 0.40402623 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform samplerCube map; uniform sampler2D skyPatch; uniform vec3 uC, uE, uN; uniform float uGain, uBias, uEps, uTW, uTH; varying vec3 vDir;
    void main(){ vec3 d = normalize(vDir); vec3 e = vec3(d.x, -d.z, d.y);
      float xq = e.x, yq = e.y*cos(uEps) - e.z*sin(uEps), zq = e.y*sin(uEps) + e.z*cos(uEps);
      vec3 q = vec3(xq, yq, zq), col = textureCube(map, q, uBias).rgb;
      float dd = max(dot(q, uC), 1e-3); vec2 uv = vec2(dot(q, uE) / dd / uTW, dot(q, uN) / dd / uTH) * 0.5 + 0.5;
      float w = step(0.2, dot(q, uC)) * smoothstep(0., 0.05, uv.x) * smoothstep(1., 0.95, uv.x) * smoothstep(0., 0.08, uv.y) * smoothstep(1., 0.92, uv.y);
      col = mix(col, texture2D(skyPatch, clamp(uv, 0., 1.)).rgb, w * 0.);
      gl_FragColor = vec4(col * uGain, 1.);
      #include <colorspace_fragment>
    }`,
  side: THREE.BackSide, depthWrite: false, toneMapped: false,
});
const skyGroup = new THREE.Group(); skyScene.add(skyGroup);           // the whole sky, turned about the ecliptic pole by OPT.skyRot degrees
skyGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), skyMat));

// ---------- scene ----------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(OPT.fov, 1, 1e-6, 100);
camera.layers.enable(2);                                   // layer 2: orbits and the light front (not in close-ups)
const sunLight = new THREE.PointLight(0xffffff, 3.2, 0, 0); sunLight.layers.enableAll(); scene.add(sunLight);
const amb = new THREE.AmbientLight(0xa8b8d8, 0.13); amb.layers.enableAll(); scene.add(amb);
const RS = RSUN / AU;

// sun: photosphere
const SPOTS = [[12, -18, 0.022], [15, -10, 0.012], [-9, 14, 0.017], [-14, 28, 0.009], [20, 36, 0.011]];   // lat, lon (deg, from the view), umbra radius (rad)
const sunU = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uStyle: { value: 0 }, uDetail: { value: 1 }, uSpots: { value: [] } };
const sunMat = new THREE.ShaderMaterial({
  uniforms: sunU,
  vertexShader: `varying vec3 vObj, vN, vW; void main(){ vObj = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: NOISE + `uniform vec3 uCam; uniform float uTime, uDetail; uniform int uStyle; uniform vec4 uSpots[5]; varying vec3 vObj, vN, vW;
    void main(){
      vec3 p = normalize(vObj), V = normalize(uCam - vW); float mu = clamp(dot(normalize(vN), V), 0., 1.);
      vec2 w = worley(p*48., uTime*0.004); float gran = smoothstep(0.02, 0.5, w.y - w.x);
      vec2 w2 = worley(p*120., uTime*0.006); float gran2 = smoothstep(0.0, 0.5, w2.y - w2.x);
      float sup = fbm(p*7.);
      float g = mix(0.52, 1.1, gran) * mix(0.86, 1.06, gran2); g = mix(1., g, uDetail);
      float spot = 1.; float near = 0.;
      for (int i = 0; i < 5; i++){ float a = acos(clamp(dot(p, uSpots[i].xyz), -1., 1.)); float ru = uSpots[i].w, rp = ru*2.3;
        float fil = 0.5 + 0.5*snoise(normalize(cross(p, uSpots[i].xyz))*40. + a*6.);
        float pen = mix(1., mix(0.5, 0.72, fil), smoothstep(rp, rp*0.88, a));
        float umb = mix(1., 0.22, smoothstep(ru, ru*0.75, a));
        spot *= pen*umb; near = max(near, smoothstep(rp*3.5, rp, a)); }
      float fac = (smoothstep(0.1, 0.5, sup) + near*0.8) * pow(1. - mu, 1.6) * 0.55;
      float limb = 0.3 + 0.7*pow(mu, 0.7);
      vec3 cCen = vec3(1.0, 0.94, 0.84), cLimb = vec3(1.0, 0.5, 0.16);
      vec3 col = mix(cLimb, cCen, pow(mu, 0.4));
      float I = g*limb*spot + fac*spot;
      vec3 c = col*I*1.35;
      if (uStyle == 1) { c = mix(vec3(1.0,0.42,0.06), vec3(1.0,0.86,0.5), pow(I,1.4))*pow(I,1.25)*1.45; }
      if (uStyle == 2) { float ridge = 1. - abs(snoise(p*16.)); float net = pow(ridge, 6.)*0.9 + 0.35*(0.5+0.5*fbm(p*40.));
        float act = smoothstep(0.15, 0.6, fbm(p*3.+3.)); float I2 = (net*(0.7+act*1.2))*(0.55 + 0.7*pow(1.-mu, 2.)) * mix(1., 0.6, 1.-spot);
        c = vec3(1.0, 0.38, 0.06)*I2*2.2 + vec3(1.,0.8,0.4)*act*pow(ridge,10.)*1.5; }
      if (uStyle == 7) { float tt = uTime*0.015; vec3 q = p*2.6;
        vec3 w1 = vec3(fbm(q + vec3(0., 0., tt)), fbm(q + vec3(5.2, 1.3, -tt)), fbm(q + vec3(2.1, 7.7, tt)));
        float n = fbm(q*1.8 + 2.6*w1); float hot = smoothstep(0.25, 0.75, n); float dark = smoothstep(-0.1, -0.55, n);
        float I3 = (0.62 + 0.55*n + 0.28*(gran - 0.5)) * (0.42 + 0.58*pow(mu, 0.5)) * (1. - 0.5*dark);
        c = mix(vec3(0.85, 0.2, 0.02), vec3(1.0, 0.72, 0.22), clamp(I3, 0., 1.))*I3*1.5 + vec3(1.0, 0.95, 0.75)*hot*hot*0.9*mu; }
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), sunMat); sun.scale.setScalar(RS); scene.add(sun);
// chromosphere rim
const rimMat = new THREE.ShaderMaterial({
  uniforms: { uCam: sunU.uCam, uStyle: sunU.uStyle, uTime: sunU.uTime },
  vertexShader: `varying vec3 vN, vW, vObj; void main(){ vObj = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: NOISE + `uniform vec3 uCam; uniform int uStyle; uniform float uTime; varying vec3 vN, vW, vObj;
    void main(){ vec3 V = normalize(uCam - vW); float mu = abs(dot(normalize(vN), V));
      float spic = 0.6 + 0.4*snoise(normalize(vObj)*180. + uTime*0.02);
      float a = pow(1. - mu, 7.) * spic;
      vec3 col = uStyle == 0 ? vec3(1.0, 0.35, 0.3) : vec3(1.0, 0.45, 0.12);
      gl_FragColor = vec4(col*a*1.6, 1.); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
});
const rim = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), rimMat); rim.scale.setScalar(RS * 1.012); scene.add(rim);
// corona (camera-facing), in solar radii out to uExt
const corU = { uExt: { value: 7 }, uTime: sunU.uTime, uStyle: sunU.uStyle, uGain: { value: 1 }, uProm: { value: 0 }, uCorCol: { value: new THREE.Color(0.92, 0.94, 1.0) } };
const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: corU,
  vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: NOISE + `uniform float uExt, uTime, uGain, uProm; uniform vec3 uCorCol; uniform int uStyle; varying vec2 vUv;
    void main(){ float rho = length(vUv)*uExt; if (rho < 0.98) discard; vec2 d = normalize(vUv); float th = atan(d.y, d.x);
      float lr = log(rho);
      float big = 0.5 + 0.5*snoise(vec3(d*2.2, lr*0.35 + 1.7));                 // helmet streamers
      float fine = 0.5 + 0.5*snoise(vec3(d*26., lr*0.25));                       // fine rays
      float eq = exp(-pow(sin(th - 0.3), 2.)/0.18);                               // streamers gather near the equator
      float plume = (1. - eq) * pow(fine, 3.) * 1.2;                              // polar plumes
      float str = pow(big, 2.2) * (0.35 + 1.6*eq) * (0.6 + 0.8*fine);
      float K = pow(rho, -3.2);                                                   // smooth K corona
      float S = pow(rho, -2.1) * (str + plume) * 0.5;
      float glow = exp(-(rho - 1.)*2.4) * 0.55;                                    // inner glare
      float I = (K*0.16 + S*0.36 + glow*0.22) * uGain;
      I *= smoothstep(uExt, uExt*0.55, rho);
      vec3 col = uCorCol;
      float prom = uProm * smoothstep(0.38, 0.8, snoise(vec3(d*7., rho*5. + uTime*0.01))) * smoothstep(0.98, 1.01, rho) * exp(-(rho - 1.)*16.);
      vec3 c = col * I + vec3(1.0, 0.8, 0.5)*glow*0.12 + vec3(1.0, 0.32, 0.1)*prom*1.6;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
}));
scene.add(corona);
const SDO = { 5: ['sun_171.jpg', 1.2597] };
const sdoTex = {}; for (const [k, [f]] of Object.entries(SDO)) sdoTex[k] = sdoTex[k] || tex(f);
const sdo171 = tex('sun_171.jpg');
const sdoU = { map: { value: null }, map2: { value: sdo171 }, uHalf: { value: 1 }, uHybrid: { value: 0 }, uGainD: { value: 1 }, uHot: { value: 0 },
  seqA: { value: null }, seqB: { value: null }, uMix: { value: 0 }, uSeqW: { value: 0 }, uHalfS: { value: 1.28 }, uHalf0: { value: 1.2597 }, uFlow: { value: 0 }, uFx: { value: 0 }, uT: { value: 0 } };
// Sun effects (?sunfx=): a = real SDO 171 time-lapse (14 May 2024, X8.7 limb flare), b = flowing limb wisps + hotter look, c = both
const SUNFX = { a: [1, 0, 0], b: [0, 1, 1], c: [1, 1, 1] }[OPT.sunfx] || [0, 0, 0];
let SEQ = null, SUNW = 0;
const SEQ_T0 = 15.5 * 3600, SEQ_RATE = 720, SEQ_END = 178, SEQ_FADE = 13;   // 15:30 UT 14 May at the start, 12 min of Sun per second; in the video it hands back to the still image by 178 s
const seqLoader = new THREE.TextureLoader(), seqCache = new Map();
function seqTex(i) { let e = seqCache.get(i);
  if (!e) { const tx = seqLoader.load(`textures/sdo_seq2/${String(SEQ.f ? SEQ.f[i] : i).padStart(3, '0')}.jpg?v=1`, () => { e.ok = true; }); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; e = { tx, ok: false }; seqCache.set(i, e); }
  return e; }
function seqAt(t) { const S = Math.min(SEQ.t[SEQ.t.length - 1], Math.max(SEQ.t[0], SEQ_T0 + SEQ_RATE * (OPT.still ? t : t % ((SEQ.t[SEQ.t.length - 1] - SEQ_T0) / SEQ_RATE))));
  let i = 0; while (i < SEQ.t.length - 2 && SEQ.t[i + 1] <= S) i++; return [i, Math.min(1, (S - SEQ.t[i]) / (SEQ.t[i + 1] - SEQ.t[i]))]; }
function seqKeep(i) { for (const [k, e] of seqCache) if (k < i - 1 || k > i + 3) { e.tx.dispose(); seqCache.delete(k); } for (let k = i; k <= Math.min(SEQ.t.length - 1, i + 2); k++) seqTex(k); }
// the renderer waits on this before each frame, so the right images are loaded
const sunPrep = async t => { if (!SEQ) return true; const [i] = seqAt(t); seqKeep(i); const need = [seqTex(i), seqTex(Math.min(SEQ.t.length - 1, i + 1))];
  for (let n = 0; n < 600 && need.some(e => !e.ok); n++) await new Promise(r => setTimeout(r, 25)); return need.every(e => e.ok); };
if (SUNFX[0]) { const jl = new THREE.FileLoader(manager); jl.setResponseType('json'); jl.load('textures/sdo_seq2/seq.json?v=2', j => { SEQ = j; sdoU.uHalfS.value = j.half; seqKeep(0); }); }
const sdoDisc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: sdoU,
  vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: NOISE + `uniform sampler2D map, map2, seqA, seqB; uniform float uHalf, uHybrid, uGainD, uHot, uMix, uSeqW, uHalfS, uHalf0, uFlow, uFx, uT; varying vec2 vUv;
    void main(){ float rho = length(vUv)*uHalf; if (rho > uHalf) discard;
      vec2 v = vUv; vec2 dir = rho > 0. ? normalize(vUv) : vec2(1., 0.);
      if (uFlow > 0. && rho > 0.985) {                       // limb wisps: drifting sideways, streaming outward
        float h0 = rho - 1.;
        float n1 = snoise(vec3(dir*9., h0*7. - uT*0.55)), n2 = snoise(vec3(dir*23. + 3.1, h0*11. - uT*0.9));
        v += vec2(-dir.y, dir.x) * (n1*0.010 + n2*0.004) * smoothstep(0., 0.06, h0) / uHalf * uFlow; }
      vec2 u0 = v*(uHalf/uHalf0)*0.5 + 0.5;
      vec3 c = texture2D(map, u0).rgb * step(abs(u0.x - 0.5), 0.5) * step(abs(u0.y - 0.5), 0.5);
      if (uSeqW > 0.) { vec2 us = v*(uHalf/uHalfS)*0.5 + 0.5; vec3 cs = mix(texture2D(seqA, us).rgb, texture2D(seqB, us).rgb, uMix); c = mix(c, cs, uSeqW); }
      c *= uGainD;
      float rEdge = mix(uHalf*0.86, 1.02, uFx);
      float a = rho < 0.997 ? 1. : clamp(dot(c, vec3(0.33))*(2.2 + uFx), 0., 1.) * smoothstep(uHalf, rEdge, rho);
      if (uFlow > 0. && rho > 0.997) { float st = 0.72 + 0.55*(0.5 + 0.5*snoise(vec3(dir*34., rho*2.6 - uT*0.7))); c *= mix(1., st, uFlow); }
      if (uHybrid > 0.5) { vec2 u2 = vUv*(uHalf/1.2597)*0.5 + 0.5; vec3 h = texture2D(map2, u2).rgb;
        if (rho >= 0.997) { c = h*1.2; a = clamp(dot(h, vec3(0.33))*2.4, 0., 1.)*smoothstep(1.24, 1.0, rho); } }
      if (uFx > 0.) { float l = dot(c, vec3(0.3, 0.5, 0.2));          // hotter: white-hot loops, deeper orange shadows, a warm limb
        vec3 hc = c*vec3(1.08, 0.98, 0.8) + vec3(1.0, 0.86, 0.6)*smoothstep(0.55, 1.15, l)*0.75 + vec3(1.0, 0.55, 0.15)*0.22*exp(-abs(rho - 1.)*28.)*(1. - uHot);
        c = mix(c, hc, uFx); }
      float h = uHot; c = c*(1. + 2.4*h*h) + vec3(1.0, 0.86, 0.6)*h*0.55*step(rho, 0.997);   // hotter as it shrinks into the glare
      c = c / (1. + max(0., max(c.r, max(c.g, c.b)) - 1.)*0.5);
      c = mix(c, vec3(1.25, 1.12, 0.92), smoothstep(0.45, 1., uHot)); a *= 1. - 0.8*smoothstep(0.75, 1., uHot);   // white-hot, then gone into the glare
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, toneMapped: false,
}));
sdoDisc.renderOrder = 3; scene.add(sdoDisc);
// glare with soft rays, a fixed size on screen so the Sun stays a star when it is tiny
const glareU = { uAmt: { value: 0 }, uStyle: sunU.uStyle, uRot: { value: 1.31 } };
const glare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: glareU,
  vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uAmt, uRot; uniform int uStyle; varying vec2 vUv;
    void main(){ float r = length(vUv); float a = atan(vUv.y, vUv.x) + uRot;
      float core = exp(-r*r*2600.)*5. + exp(-r*38.)*1.3;
      float halo = exp(-r*9.)*0.42 + exp(-r*3.)*0.14;
      float sp = 0.; for (int k = 0; k < 3; k++){ float s = abs(sin(a - float(k)*1.0471976)); sp += exp(-s*r*150.) * exp(-r*5.2) * (k == 0 ? 1.0 : 0.85); }
      float I = (core + halo + sp*1.1) * uAmt * smoothstep(1., 0.55, r);
      vec3 col = mix(vec3(1.0, 0.8, 0.58), vec3(1.0, 0.97, 0.9), clamp(core, 0., 1.));
      gl_FragColor = vec4(col*I, 1.); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false,
}));
glare.renderOrder = 1; scene.add(glare);

// Saturn: shared uniforms for the ring/globe shadows
const satU = { uSun: { value: new THREE.Vector3() }, uPC: { value: new THREE.Vector3() }, uPR: { value: 1 }, uN: { value: new THREE.Vector3(0, 1, 0) },
  uRing: { value: null }, uR0: { value: 1.28 }, uR1: { value: 2.35 }, uTrans: { value: 1.6 }, uRS: { value: 0.92 } };
const SAT_GLSL = `uniform vec3 uSun, uPC, uN; uniform float uPR, uR0, uR1, uTrans, uRS; uniform sampler2D uRing;
  float globeShadow(vec3 p) { vec3 L = normalize(uSun - p), oc = p - uPC; float bb = dot(oc, L); if (bb > 0.) return 1.;
    float d = sqrt(max(0., dot(oc, oc) - bb*bb)); return smoothstep(uPR*0.99, uPR*1.01, d); }
  float ringShadow(vec3 p) { vec3 L = normalize(uSun - p); float dn = dot(L, uN); if (abs(dn) < 1e-4) return 1.;
    float t = dot(uPC - p, uN) / dn; if (t <= 0.) return 1.;
    float r = length(p + L*t - uPC) / uPR; if (r < uR0 || r > uR1) return 1.;
    float a = texture2D(uRing, vec2((r - uR0)/(uR1 - uR0), 0.5)).a; return 1. - uRS*a; }
`;
// planets
const sphere = new THREE.SphereGeometry(1, 96, 48);
const moonTex = tex('moon.jpg');
function addMesh(b) {
  b.mesh = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ map: b.parent && b.key !== 'moon' ? moonTex : tex(b.tex), roughness: 1, metalness: 0,
    color: b.parent && b.key !== 'moon' ? new THREE.Color(b.color).lerp(new THREE.Color('#ffffff'), 0.35) : 0xffffff }));
  b.mesh.scale.setScalar(b.r / AU); scene.add(b.mesh);
  if (b.key === 'venus') venusLook(b);
  const pl = POLE[b.key]; if (pl) { const [, , pv] = poleBasis(pl[0], pl[1]); b.poleQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3(pv).normalize()); b.period = pl[2]; }
  if (b.key === 'saturn') {
    const g = new THREE.RingGeometry(74500 / 58232, 136780 / 58232, 256, 1), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const rr = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, (rr - 74500 / 58232) / ((136780 - 74500) / 58232), 0.5); }
    const ringTex = tex('saturn_ring.png');
    const ringM = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1, color: 0xf0e8da }));
    ringM.rotation.x = -Math.PI / 2; b.mesh.add(ringM);
    // shadows both ways (the globe on the rings, the rings on the globe) and sunlight through the rings when we see their unlit face
    satU.uRing.value = ringTex; satU.uR0.value = 74500 / 58232; satU.uR1.value = 136780 / 58232;
    ringM.material.onBeforeCompile = sh => { Object.assign(sh.uniforms, satU);
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = 'varying vec3 vWP;\n' + SAT_GLSL + sh.fragmentShader
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= globeShadow(vWP);'))
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 L = normalize(uSun - vWP), V = normalize(cameraPosition - vWP);
            if (dot(cameraPosition - vWP, uN) * dot(uSun - vWP, uN) < 0.) {          // unlit face: light diffusing through the ring particles
              float a = clamp(diffuseColor.a, 0., 1.), tr = 5.*a*pow(1. - a, 2.);
              float fwd = 1. + 2.5*pow(max(0., -dot(L, V)), 3.);                  // brighter looking back towards the Sun
              totalEmissiveRadiance += diffuseColor.rgb*tr*fwd*uTrans*globeShadow(vWP); } }`); };
    ringM.material.customProgramCacheKey = () => 'satring';
    b.mesh.material.onBeforeCompile = sh => { Object.assign(sh.uniforms, satU);
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = 'varying vec3 vWP;\n' + SAT_GLSL + sh.fragmentShader
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= ringShadow(vWP);')); };
    b.mesh.material.customProgramCacheKey = () => 'satglobe';
    satU.body = b;
  }
  if (b.key === 'uranus') {                                       // the narrow dark rings, 6 out to epsilon (km, Voyager/Earth occultations)
    const R0 = 41000, R1 = 52000, RINGS = [[41837, 30, 0.8], [42234, 30, 0.8], [42571, 30, 0.8], [44718, 40, 0.9], [45661, 40, 0.9], [47176, 25, 0.6], [47627, 25, 0.7], [48300, 35, 0.9], [50023, 25, 0.6], [51149, 140, 1.0]];   // widths exaggerated so they show
    const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 4; const g2 = cv.getContext('2d'), px = (R1 - R0) / cv.width;
    for (const [r, w, a] of RINGS) { g2.fillStyle = `rgba(205,210,215,${a})`; g2.fillRect((r - R0) / px - Math.max(1.5, w / px / 2), 0, Math.max(3, w / px), 4); }
    const rt = new THREE.CanvasTexture(cv); rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 8;
    const g = new THREE.RingGeometry(R0 / b.r, R1 / b.r, 512, 1), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const rr = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, (rr - R0 / b.r) / ((R1 - R0) / b.r), 0.5); }
    const ringM = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: rt, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1, color: 0xffffff, emissive: 0x7a7e86, emissiveMap: rt }));
    ringM.rotation.x = -Math.PI / 2; b.mesh.add(ringM);
  }
  if (b.rock) { b.mesh.material.map = b.tex === 'ceres.jpg' ? tex('ceres.jpg') : moonTex; b.mesh.material.color.set(b.tex === 'ceres.jpg' ? '#ffffff' : b.color); }
  if (b.clouds) earthLook(b);
}
function rawTex(f) { const t = loader.load(texURL(f)); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; }
const EARTH_VS = `varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const EARTHV = { 0: [1.05, 1.0, 0], a: [1.3, 0.88, 0], b: [1.3, 0.88, 0.4] };   // day light, map gamma, blue sky glow
let earthHalo = null; const HALOS = [];
function earthLook(b) {
  // ground: daylight from the Sun, a dim night side lit by cities (fewer under cloud), sunglint off the sea, and a blue rim of air
  const cloudTex = rawTex('earth_clouds.jpg');
  b.mesh.material = new THREE.ShaderMaterial({
    uniforms: { uDayK: { value: EARTHV[OPT.earth][0] }, uGam: { value: EARTHV[OPT.earth][1] }, uHaze: { value: EARTHV[OPT.earth][2] }, day: { value: tex('earth_day.jpg') }, night: { value: rawTex('earth_night.jpg') }, sea: { value: rawTex('earth_spec.jpg') }, clouds: { value: cloudTex } },
    vertexShader: EARTH_VS,
    fragmentShader: `uniform sampler2D day, night, sea, clouds; uniform float uDayK, uGam, uHaze; varying vec2 vUv; varying vec3 vN, vW;
      void main(){ vec3 N = normalize(vN), L = normalize(-vW), V = normalize(cameraPosition - vW); float nl = dot(N, L);
        vec3 col = pow(texture2D(day, vUv).rgb, vec3(uGam)); float cl = min(1., texture2D(clouds, vUv).r * 1.12);
        vec3 c = col * (max(nl, 0.) * uDayK + 0.035 * vec3(0.66, 0.74, 0.92)) + vec3(0.10, 0.17, 0.32) * uHaze * smoothstep(0., 0.5, nl) * (1. - cl);   // blue sky glow over the day side
        vec3 Hh = normalize(L + V); c += texture2D(sea, vUv).r * pow(max(dot(N, Hh), 0.), 80.) * 0.32 * smoothstep(0., 0.1, nl) * (1. - cl) * vec3(1., 0.93, 0.8);
        float li = texture2D(night, vUv).r; c += vec3(1.0, 0.7, 0.36) * li * li * 1.6 * smoothstep(0.06, -0.14, nl) * (1. - 0.8 * cl);
        float fr = pow(1. - max(dot(N, V), 0.), 2.6); c += vec3(0.28, 0.52, 1.0) * fr * smoothstep(-0.2, 0.35, nl) * 0.5;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // clouds: white where the Sun shines, grey-blue in twilight, nearly black at night
  const cm = new THREE.ShaderMaterial({
    uniforms: { clouds: { value: cloudTex } }, vertexShader: EARTH_VS,
    fragmentShader: `uniform sampler2D clouds; varying vec2 vUv; varying vec3 vN, vW;
      void main(){ vec3 N = normalize(vN), L = normalize(-vW); float nl = dot(N, L), a = texture2D(clouds, vUv).r;
        vec3 c = vec3(1.0, 0.99, 0.97) * max(nl, 0.) * 1.08 + vec3(0.9, 0.55, 0.35) * smoothstep(0.12, 0., abs(nl)) * 0.12 + 0.03 * vec3(0.66, 0.74, 0.92);
        gl_FragColor = vec4(c, min(1., a * 1.12) * 0.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const c = new THREE.Mesh(sphere, cm); c.scale.setScalar(1.006); b.mesh.add(c);
  // air seen edge-on beyond the limb, brightest on the day side
  earthHalo = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
    uniforms: { uCenV: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector3() }, uR: { value: b.r / AU } },
    vertexShader: `varying vec3 vMv; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vMv = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCenV, uSunV; uniform float uR; varying vec3 vMv;
      void main(){ vec3 d = normalize(vMv); vec3 cp = d * dot(uCenV, d); float h = length(cp - uCenV) / uR; if (h < 1.) discard;
        float g = exp(-(h - 1.) / 0.016), sunF = smoothstep(-0.35, 0.45, dot(normalize(cp - uCenV), uSunV));
        gl_FragColor = vec4(vec3(0.32, 0.58, 1.0) * g * sunF * 0.75, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  earthHalo.scale.setScalar(b.r / AU * 1.12); scene.add(earthHalo); HALOS.push([b, earthHalo]);
}
// Venus: bright pearly cloud tops with a soft white glow on the day side; a darker night side
function venusLook(b) {
  b.mesh.material = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex('venus.jpg') } }, vertexShader: EARTH_VS,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vN, vW;
      void main(){ vec3 N = normalize(vN), L = normalize(-vW), V = normalize(cameraPosition - vW); float nl = dot(N, L);
        vec3 col = texture2D(map, vUv).rgb;
        vec3 c = col * (max(nl, 0.) * 1.55 + vec3(0.0053, 0.0065, 0.0093));          // night side: a quarter of the old ambient
        c += vec3(1.0, 0.99, 0.97) * 0.12 * smoothstep(-0.05, 0.6, nl);              // a soft white glow over the day side
        c += vec3(1.0, 0.98, 0.95) * pow(1. - max(dot(N, V), 0.), 3.) * smoothstep(-0.15, 0.4, nl) * 0.35;   // bright haze at the lit limb
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const h = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
    uniforms: { uCenV: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector3() }, uR: { value: b.r / AU } },
    vertexShader: `varying vec3 vMv; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vMv = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCenV, uSunV; uniform float uR; varying vec3 vMv;
      void main(){ vec3 d = normalize(vMv); vec3 cp = d * dot(uCenV, d); float h = length(cp - uCenV) / uR; if (h < 1.) discard;
        float g = exp(-(h - 1.) / 0.022), sunF = smoothstep(-0.3, 0.5, dot(normalize(cp - uCenV), uSunV));
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.94) * g * sunF * 0.7, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  h.scale.setScalar(b.r / AU * 1.15); scene.add(h); HALOS.push([b, h]);
}
for (const b of BODIES) addMesh(b);
// orbits: lit where the light has already passed; each one is turned (and scaled a hair) so it runs exactly through its world
const ROCK_EL = { ceres: [2.766, 0.0797, 10.59, 0, 73.29 + 80.25, 80.25], hektor: [5.277, 0.0243, 18.15, 0, 181.29 + 342.80, 342.80] };   // JPL SBDB
function makeOrbit(b, el) {
  const key = b.key === 'earth' ? 'emb' : b.key, NU = 1440, me = v3(b.pReal), P = E => v3(orb(key, E, el));
  // where on the orbit the world is: coarse search, then refine
  let Eb = 0, best = 1e9; for (let i = 0; i < NU; i++) { const d = P(i / NU * 2 * Math.PI).distanceTo(me); if (d < best) { best = d; Eb = i / NU * 2 * Math.PI; } }
  for (let st = 2 * Math.PI / NU; st > 1e-12; st /= 2) for (const E of [Eb - st, Eb + st]) { const d = P(E).distanceTo(me); if (d < best) { best = d; Eb = E; } }
  // samples: short steps next to the world (so the line stays steady close up), the usual spacing elsewhere
  const aAU = (el || elems(key))[0], fine = 2 * Math.PI / NU / 8, win = 12 * D2R, Es = [Eb];
  let dE0 = 3e-6 / aAU; for (; dE0 < fine; dE0 *= 1.25) Es.push(Eb + dE0, Eb - dE0);     // very short steps right by the world
  for (let dE = dE0; dE < win; dE += fine) Es.push(Eb + dE, Eb - dE);                       // then 8x finer than usual for 12 degrees each way (no corners near our path)
  for (let i = 0; i < NU; i++) { const E = i / NU * 2 * Math.PI, dE = Math.atan2(Math.sin(E - Eb), Math.cos(E - Eb)); if (Math.abs(dE) >= win) Es.push(E); }
  Es.sort((x, y) => Math.atan2(Math.sin(x - Eb - Math.PI), Math.cos(x - Eb - Math.PI)) - Math.atan2(Math.sin(y - Eb - Math.PI), Math.cos(y - Eb - Math.PI)));
  const N = Es.length, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  b.orbRef = P(Eb); b.orbD = new Float32Array(N);
  for (let i = 0; i < N; i++) { const q = P(Es[i]); b.orbD[i] = q.length(); pos.set([q.x - b.orbRef.x, q.y - b.orbRef.y, q.z - b.orbRef.z], i * 3); }
  b.orbPos = new THREE.BufferAttribute(pos, 3);
  const lp = new Float32Array((N + 1) * 3); lp.set(pos); lp.set(pos.subarray(0, 3), N * 3);
  const g = new LineGeometry(); g.setPositions(lp); g.setColors(new Float32Array((N + 1) * 3));
  const mat = new LineMaterial({ vertexColors: true, linewidth: 1.125 * ORB_W, transparent: true, depthWrite: false, toneMapped: false }); LINEMATS.push(mat);
  b.orbit = new Line2(g, mat); b.orbit.layers.set(2); b.cRGB = new THREE.Color(b.color); scene.add(b.orbit);
}
for (const b of BODIES) if (!b.parent) makeOrbit(b);
for (const b of BODIES) if (b.key === 'moon' || b.mp && ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(b.parent)) {   // moon orbits, round their planet
  const N = 360, pos = new Float32Array(N * 3);
  for (let k = 0; k < N; k++) { const o = b.key === 'moon' ? moonGeo(k * 360 / N).map(x => x * AU) : moonOffsetKm({ ...b.mp, M: b.mp.M + k * 360 / N, LA: 0 }), q = v3(o.map(x => x / AU)); pos.set([q.x, q.y, q.z], k * 3); }
  b.orbPos = new THREE.BufferAttribute(pos, 3);
  const lp = new Float32Array((N + 1) * 3); lp.set(pos); lp.set(pos.subarray(0, 3), N * 3);
  const g = new LineGeometry(); g.setPositions(lp);
  const mat = new LineMaterial({ color: b.color, linewidth: 0.75 * ORB_W, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }); LINEMATS.push(mat);
  b.morbit = new Line2(g, mat); b.morbit.layers.set(2); scene.add(b.morbit);
}
// asteroids (JPL SBDB, H < 14.5): dim until the light passes, a brief sparkle as it does
const astU = { uR: { value: 0 }, uCs: { value: C / AU }, uDpr: { value: 1 }, uDens: { value: 1 }, uFly: { value: 2.5 } };
let asteroids = null, MINOR = [], SC = [];
applyLayout();
const dataReady = Promise.all([
  fetch(BASE + 'tycho2.bin').then(r => r.arrayBuffer()).then(addDeepStars),
  fetch(BASE + 'asteroids.bin').then(r => r.arrayBuffer()).then(buf => {
    const a = new Float32Array(buf), n = a.length / 5,   /* already one in four (JPL SBDB, H < 14.5) */ pos = new Float32Array(n * 3), cls = new Float32Array(n), hh = new Float32Array(n);
    for (let i = 0; i < n; i++) { const v = v3([a[i * 5], a[i * 5 + 1], a[i * 5 + 2]]); pos.set([v.x, v.y, v.z], i * 3); cls[i] = a[i * 5 + 3]; hh[i] = a[i * 5 + 4]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCls', new THREE.BufferAttribute(cls, 1)); g.setAttribute('aH', new THREE.BufferAttribute(hh, 1));
    asteroids = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: astU,
      vertexShader: `attribute float aCls, aH; uniform float uR, uCs, uDpr, uDens, uFly; varying vec3 vC; varying float vA;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
        void main(){ float d = length(position); float e = clamp((uR - d)/uCs/uFly, 0., 1.); e = 1. - (1. - e)*(1. - e)*(1. - e);   // eases in once the light arrives
          float k = clamp((17. - aH)/9., 0.25, 1.);
          vC = aCls < 0.5 ? vec3(0.82, 0.74, 0.64) : aCls < 1.5 ? vec3(1.0, 0.6, 0.5) : aCls < 2.5 ? vec3(1.0, 0.78, 0.45) : aCls < 3.5 ? vec3(0.7, 0.9, 1.0) : vec3(0.62, 0.78, 1.0);
          vec4 mv = modelViewMatrix*vec4(position, 1.); float cd = length(mv.xyz);
          vec3 rd = normalize(vec3(hash(position), hash(position.yzx + 3.1), hash(position.zxy + 7.7)) - 0.5);
          mv.xyz += rd * cd * 0.3 * (1. - e);                                        // flies in from a little way off
          float nr = clamp(0.006/cd, 0., 7.); vA = e * (0.56*k + nr*0.15) * uDens;
          gl_PointSize = (1.3 + 0.9*k + nr)*uDpr; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); if (r > 0.5) discard;
        gl_FragColor = vec4(vC, vA*smoothstep(0.5, 0.15, r)); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    asteroids.layers.set(2); asteroids.frustumCulled = false; scene.add(asteroids);
  }),
  fetch(BASE + 'extras.json').then(r => r.json()).then(j => {
    j.rocks.filter(q => ['Ceres'].includes(q[0])).forEach(([name, r, x, y, z, color, kind], i) => {
      const b = { key: name.toLowerCase(), name, r, color, kind2: kind, rock: true, tex: name === 'Ceres' ? 'ceres.jpg' : 'moon.jpg', pReal: [x, y, z] };
      alignOne(b, (60 + i * 137) % 360); BODIES.push(b); byKey[b.key] = b; addMesh(b); makeOrbit(b, ROCK_EL[b.key]);
    });
    MINOR = [];
    SC = [];   // spacecraft left out
    for (const b of MINOR) { b.d = Math.hypot(...b.p); b.hit = (b.d * AU - RSUN) / C; b.v = v3(b.p); }
    applyLayout();
  }),
]);
// the light front: its slice through the ecliptic, and the sphere's outline
const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 1024, 1), new THREE.ShaderMaterial({
  vertexShader: `varying float vR; void main(){ vR = length(position.xy); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying float vR; void main(){ float u = (vR - 0.9)/0.1; float a = pow(u, 6.)*0.45 + smoothstep(0.985, 1.0, u)*0.6;
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.78)*a, 1.); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
}));
ring.rotation.x = -Math.PI / 2; ring.layers.set(2); scene.add(ring);
const shellU = { uCam: sunU.uCam };
const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), new THREE.ShaderMaterial({
  uniforms: shellU,
  vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uCam; varying vec3 vN, vW; void main(){ float mu = abs(dot(normalize(vN), normalize(uCam - vW)));
    float a = pow(1. - mu, 6.)*0.14 + 0.003; gl_FragColor = vec4(vec3(1.0, 0.92, 0.75)*a, 1.); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
}));
shell.layers.set(2); scene.add(shell);
const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), DIR3.clone().multiplyScalar(60)]),
  new THREE.LineDashedMaterial({ color: 0xffe2a0, dashSize: 0.02, gapSize: 0.02, transparent: true, opacity: 0.35, toneMapped: false }));
path.layers.set(2); scene.add(path);

// ---------- constellations ----------
const ZOD = ['Ari', 'Tau', 'Gem', 'Cnc', 'Leo', 'Vir', 'Lib', 'Sco', 'Oph', 'Sgr', 'Cap', 'Aqr', 'Psc'];
function skyDir(raDeg, decDeg) {
  const a = raDeg * D2R, d = decDeg * D2R, xq = Math.cos(d) * Math.cos(a), yq = Math.cos(d) * Math.sin(a), zq = Math.sin(d);
  return v3([xq, yq * Math.cos(EPS) + zq * Math.sin(EPS), -yq * Math.sin(EPS) + zq * Math.cos(EPS)]);
}

// ---------- layout / camera ----------
let W = 0, H = 0, DPR = 1;
function resize() {
  W = innerWidth; H = innerHeight; DPR = devicePixelRatio || 1;
  renderer.setPixelRatio(DPR); renderer.setSize(W, H, false);
  ov.width = W * DPR; ov.height = H * DPR;
  camera.aspect = skyCam.aspect = W / H; camera.updateProjectionMatrix(); skyCam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const insetCam = new THREE.PerspectiveCamera(30, 1, 1e-9, 10);

const fmtT = s => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.floor(s % 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min ${String(x).padStart(2, '0')} s` : m ? `${m} min ${String(x).padStart(2, '0')} s` : `${(s).toFixed(1)} s`; };
const fmtKm = km => km >= 1e9 ? (km / 1e9).toFixed(km >= 1e10 ? 1 : 2) + ' billion km' : km >= 1e6 ? (km / 1e6).toFixed(km >= 1e8 ? 0 : 1) + ' million km' : Math.round(km).toLocaleString('en-GB') + ' km';
const FONT = '"Gill Sans", "Gill Sans MT", Calibri, sans-serif';

let T = 0;
const CAM = { w: 0, z: 0, b: null }, CAM_TAU = 0.25;            // how hard the camera turns to a world, eased in real time
const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const FF = new Float32Array(8192), FQ = new THREE.Quaternion(), FV = new THREE.Vector3(), FD = new THREE.Vector3();
function fastFade(P, n, obj, fast) {                             // per point of a line: 1, less where it sweeps across the screen too fast to follow
  const s = obj.scale.x; FQ.copy(obj.quaternion).invert();
  const c = FV.copy(camera.position).sub(obj.position).divideScalar(s).applyQuaternion(FQ), D = FD.copy(DIR3).applyQuaternion(FQ);   // us and our way, in the line's own frame
  const out = n <= FF.length ? FF.subarray(0, n) : new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = P[i * 3] - c.x, y = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z, d2 = (x * x + y * y + z * z) * s * s;
    const cx = D.y * z - D.z * y, cy = D.z * x - D.x * z, cz = D.x * y - D.y * x, side = Math.sqrt(cx * cx + cy * cy + cz * cz) * s;
    out[i] = 1 - fast.s * sstep(1800, 6000, fast.v * side / Math.max(d2, 1e-30) * fast.k); }   // px per real second across the screen
  return out;
}
function frame(t, dtR = null, sp = 0) {                          // dtR: real seconds since the last frame (null: jump straight there); sp: playback speed (0 when paused)
  T = t;
  const r = RS + t * C / AU;                                   // light front radius, AU
  const ride = OPT.view === 'ride';
  let dist, az;
  if (!ride) {                                                 // overview: the camera pulls back with the light front
    const fit = H > W ? 0.86 : 0.7, tanH = Math.tan(OPT.fov / 2 * D2R) * (W / H), lr = Math.log10(r / RS);
    dist = r / (fit * tanH) * OPT.ovZoom;
    az = -0.6 + 0.42 * lr + OPT.ovAz; const el = Math.max(-85, Math.min(85, Math.min(19, 8 + 3.2 * lr) + OPT.ovEl)) * D2R;
    camera.fov = OPT.fov;
    camera.position.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(dist);
    camera.up.set(0, 1, 0); camera.lookAt(0, -r * 0.06, 0); camera.near = dist * 0.002; camera.far = dist * 30;
  } else {                                                     // ride: the camera sits on the light front along the ray
    camera.fov = OPT.rideFov;
    camera.position.copy(DIR3).multiplyScalar(r);
    const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(DIR3, up).normalize();
    const look = DIR3.clone().applyAxisAngle(up, -OPT.yaw); look.applyAxisAngle(right.clone().applyAxisAngle(up, -OPT.yaw), OPT.pitch);
    let trackTo = null, trackW = 0;
    if (OPT.track) {                                           // turn to watch the nearest world as it goes by
      const nb = BODIES.filter(b => !b.parent).map(b => ({ b, dt: t - b.hit })).sort((a, b) => Math.abs(a.dt) - Math.abs(b.dt))[0];
      const win = 5 * nb.b.pass / C + 4, w = Math.max(0, 1 - (nb.dt / win) ** 2);
      const g = sp > 0 ? sstep(0.8, 2.5, 1.63 * win / sp) : 1;   // fast forward: a pass over too quickly to follow is not turned to, so the view does not whip round
      let tb = nb.b, tw = 0, tz = 0;
      if (w > 0) { const wd = Math.min(1, w * 3); tw = wd * wd * (3 - 2 * wd) * g; tz = w * w * (3 - 2 * w) * g; }
      if (dtR != null && CAM.b && CAM.b !== tb && Math.max(CAM.w, CAM.z) > 0.002) { tb = CAM.b; tw = 0; tz = 0; }   // let go of the last world before turning to the next
      const k = dtR == null ? 1 : 1 - Math.exp(-dtR / CAM_TAU);
      CAM.w += (tw - CAM.w) * k; CAM.z += (tz - CAM.z) * k; CAM.b = tb;
      if (CAM.w > 1e-4 || CAM.z > 1e-4) { const to = tb.v.clone().sub(camera.position), dd = to.length(); to.normalize(); trackTo = to; trackW = CAM.w;
        const ang = 2 * Math.asin(Math.min(1, tb.r / AU / dd)) / D2R, fz = Math.max(0.5, Math.min(100, ang * WIDTH_K));   // the world fills about a quarter of the frame
        camera.fov = Math.exp(Math.log(OPT.rideFov) + (Math.log(fz) - Math.log(OPT.rideFov)) * CAM.z); }
    }
    const qFor = d => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), d, up));
    const q = qFor(look); if (trackTo) q.slerp(qFor(trackTo), trackW);
    camera.up.set(0, 1, 0); camera.quaternion.copy(q);
    let near = camera.position.length() - RS * 1.015; for (const b of BODIES) near = Math.min(near, b.v.distanceTo(camera.position) - b.r / AU * 1.2);
    camera.near = Math.max(RS * 0.002, near * 0.5); camera.far = 400; dist = camera.position.length();
    az = Math.atan2(camera.position.z, camera.position.x);
  }
  camera.updateProjectionMatrix();
  { const rs = renderer.getDrawingBufferSize(new THREE.Vector2()); for (const m of LINEMATS) m.resolution.copy(rs); }
  skyGroup.rotation.y = (OPT.skyRot || 0) * D2R; skyCam.quaternion.copy(camera.quaternion); skyCam.fov = camera.fov; skyCam.updateProjectionMatrix();
  { const z = Math.min(1, Math.max(0, (24 - camera.fov) / 18)); skyMat.uniforms.uGain.value = 0.341 * (1 - 0.92 * z) * (OPT.dbgNoSky ? 0 : 1); skyMat.uniforms.uBias.value = z * Math.max(0, Math.log2((90 / SKY_N) / (camera.fov / (H * DPR))) + 2); starU.uZoom.value = z; starU.uMlim.value = 6.6 + 4 * Math.log10(OPT.rideFov / camera.fov); starU.uDpr.value = DPR; }
  for (const b of BODIES) if (b.poleQ) b.mesh.quaternion.copy(b.poleQ).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 2 * Math.PI * t / 3600 / b.period + (b.rot0 || 0)));
  if (satU.body) { const m = satU.body.mesh; m.updateMatrixWorld(); m.getWorldPosition(satU.uPC.value); satU.uPR.value = m.scale.x;
    satU.uN.value.set(0, 1, 0).applyQuaternion(m.quaternion).normalize(); sunLight.getWorldPosition(satU.uSun.value); }
  ring.visible = shell.visible = !ride; path.visible = !ride && OPT.aligned;

  sunU.uCam.value.copy(camera.position); sunU.uTime.value = t;
  // Sun looks: [photosphere shader, corona colour, prominences]; 3-6 and 8 use SDO images for the disc
  const st = OPT.sunStyle, sdo = SDO[st];
  const SUNSTY = { 0: [0, [0.92, 0.94, 1.0], 0], 1: [1, [1, 0.72, 0.36], 0], 2: [2, [1, 0.5, 0.18], 1], 3: [0, [0.92, 0.94, 1.0], 0], 4: [2, [1, 0.42, 0.14], 0.7],
    5: [1, [1, 0.8, 0.38], 0], 6: [0, [0.72, 0.88, 1.0], 0], 7: [7, [1, 0.62, 0.28], 1], 8: [1, [1, 0.8, 0.45], 0] };
  const [shSty, cc, prom] = SUNSTY[st] || SUNSTY[0];
  sunU.uStyle.value = shSty; corU.uCorCol.value.setRGB(...cc); corU.uProm.value = prom;
  sunMat.colorWrite = true; rim.visible = !sdo || st === 4; sdoDisc.visible = !!sdo;
  if (sdo) {
    const fx = st === 5 ? SUNFX : [0, 0, 0], seqOn = !!(fx[0] && SEQ);
    SUNW = (fx[0] || fx[1] || fx[2]) ? (OPT.still ? Math.min(1, Math.max(0, (SEQ_END - t) / SEQ_FADE)) : 1) : 0;   // in the video the effects hand back to the still image
    const ws = SUNW * SUNW * (3 - 2 * SUNW);
    sdoU.uFlow.value = fx[1] * ws; sdoU.uFx.value = fx[2] * ws; sdoU.uT.value = t; sdoU.uHalf0.value = sdo[1];
    sdoU.uSeqW.value = seqOn ? ws : 0;
    if (seqOn && ws > 0) { const [i, m] = seqAt(t); seqKeep(i); sdoU.seqA.value = seqTex(i).tx; sdoU.seqB.value = seqTex(Math.min(SEQ.t.length - 1, i + 1)).tx; sdoU.uMix.value = m; }
    sdoU.map.value = sdoTex[st]; sdoU.uHalf.value = ws > 0 && (seqOn || fx[2]) ? Math.max(sdo[1], 1.28) : sdo[1]; sdoU.uHybrid.value = st === 8 ? 1 : 0; sdoU.uGainD.value = st === 3 || st === 8 ? 1.0 : 2.05;
    const dS = camera.position.length(), k = (dS - RS * 1.01) * Math.tan(Math.asin(Math.min(0.999, RS / dS))) / RS;
    sdoDisc.position.copy(camera.position).normalize().multiplyScalar(RS * 1.01);
    sdoDisc.up.set(0, 1, 0); sdoDisc.lookAt(camera.position); sdoDisc.scale.setScalar(RS * k * sdoU.uHalf.value);
  }
  astU.uR.value = r; astU.uDpr.value = DPR; astU.uFly.value = 2.5 * Math.max(1, OPT.playing === false ? 1 : OPT.speed || 1); astU.uDens.value = ride ? Math.min(1, Math.max(0.15, 5 / Math.max(1e-6, dist))) : Math.min(1, Math.max(0.12, ((H / 2) / (dist * Math.tan(OPT.fov / 2 * D2R))) / 260));
  sunU.uSpots.value = SPOTS.map(([la, lo, ru]) => { const a = -az + Math.PI / 2 + lo * D2R - Math.PI / 2, l = la * D2R;
    const v = new THREE.Vector3(Math.cos(l) * Math.cos(az + lo * D2R), Math.sin(l), Math.cos(l) * Math.sin(az + lo * D2R)); return new THREE.Vector4(v.x, v.y, v.z, ru); });
  const pxPerAU = (H / 2) / (camera.position.length() * Math.tan(camera.fov / 2 * D2R));
  const sunPx = RS * pxPerAU;
  sunU.uDetail.value = Math.min(1, Math.max(0, (sunPx - 40) / 120));
  corona.quaternion.copy(camera.quaternion); corona.scale.setScalar(RS * corU.uExt.value);
  corU.uGain.value = 0.28 + 0.72 * Math.min(1, Math.max(0, (90 - sunPx) / 70));
  const gPx = Math.max(sunPx * 6, 300 * Math.min(W, H) / 720 * Math.min(1, Math.pow(1 / Math.max(1e-6, camera.position.length()), SUN_FALL)));   // star size on screen (px, half-width)
  glare.quaternion.copy(camera.quaternion); glare.scale.setScalar(gPx / pxPerAU);
  { const u = Math.min(1, Math.max(0, (75 - sunPx) / 65)); glareU.uAmt.value = u * u * (3 - 2 * u); sdoU.uHot.value = Math.min(1, Math.max(0, Math.log(2500 / Math.max(1, sunPx)) / Math.log(2500 / 12))); }
  ring.scale.setScalar(r); shell.scale.setScalar(r);
  const fast = ride && sp > 1 && CAM.w < 0.999 ? { v: sp * C / AU, s: 1 - CAM.w, k: H / (camera.fov * D2R) } : null;   // fast forward, and not turning with a world
  for (const b of BODIES) if (b.orbit) {
    const cb = b.orbit.geometry.attributes.instanceColorStart.data, ca = cb.array, n = b.orbD.length;
    const lead = 1.5 * (5 * (b.pass || 0) / C + 4) + 20;
    const f0 = ride ? Math.min(1, Math.max(0, (t - b.hit + lead) / (lead * 0.5))) : 1;
    let f = dtR == null || b.orbF == null ? f0 : b.orbF + (f0 - b.orbF) * (1 - Math.exp(-dtR / 0.3));   // fade in over a moment of real time, even on fast forward
    if (f0 === 0 && f < 0.003) f = 0; b.orbit.visible = f > 0; b.orbF = f;
    for (const m of BODIES) if (m.morbit && m.parent === b.key) { m.morbit.visible = f > 0; m.orbF = f; m.morbit.material.opacity = 0.315 * f * (fast && f > 0 ? Math.min(...fastFade(m.orbPos.array, m.orbPos.count, m.morbit, fast)) : 1); }
    b.orbit.material.opacity = f * (fast && f > 0 ? Math.min(...fastFade(b.orbPos.array, n, b.orbit, fast)) : 1);   // fades blend into the sky (dimming the colour drew a dark line over the Milky Way)
    const kk = i => Math.min(1, ride ? 0.315 : b.orbD[i] < r ? 0.37 : 0.066);
    for (let i = 0; i < n; i++) { const k0 = kk(i), k1 = kk((i + 1) % n);
      ca[i * 6] = b.cRGB.r * k0; ca[i * 6 + 1] = b.cRGB.g * k0; ca[i * 6 + 2] = b.cRGB.b * k0; ca[i * 6 + 3] = b.cRGB.r * k1; ca[i * 6 + 4] = b.cRGB.g * k1; ca[i * 6 + 5] = b.cRGB.b * k1; }
    cb.needsUpdate = true;
  }
  camera.updateMatrixWorld();
  { // planets that sit in front of the Sun from our point of view fade out (no odd discs on the Sun)
    const sp = project(new THREE.Vector3(), camera), Sx = Math.min(W, H) / 720, dS = camera.position.length();
    const R1 = Math.max(sunPx * 1.4, 30 * Sx), R0 = Math.max(sunPx * 1.1, 14 * Sx);
    for (const b of [...BODIES, ...MINOR, ...SC]) { let k = 1;
      if (b.v && sp[2] < 1 && b.v.distanceTo(camera.position) < dS) { const q = project(b.v, camera); if (q[2] < 1) k = Math.min(1, Math.max(0, (Math.hypot(q[0] - sp[0], q[1] - sp[1]) - R0) / (R1 - R0))); }
      b.occ = k; if (b.mesh) b.mesh.visible = k > 0.5; } }
  for (const [e, hm] of HALOS) { hm.visible = (e.occ ?? 1) > 0.5; hm.position.copy(e.v); const u = hm.material.uniforms;
    u.uCenV.value.copy(e.v).applyMatrix4(camera.matrixWorldInverse); u.uSunV.value.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse).sub(u.uCenV.value).normalize(); }
  renderer.setViewport(0, 0, W, H); renderer.setScissorTest(false); renderer.clear();
  renderer.render(skyScene, skyCam); renderer.clearDepth();
  renderer.render(scene, camera);
  overlay(t, r, pxPerAU, dist);
  if (window.onFrame) window.onFrame(t);
}

const RIMG = {};
function rulerImg(str, major) {
  const key = str + major; if (RIMG[key]) return RIMG[key];
  const c = document.createElement('canvas'), h = 128, g = c.getContext('2d'), f = `${major ? 700 : 600} ${h * 0.78}px ${FONT}`;
  g.font = f; c.width = Math.ceil(g.measureText(str).width) + 16; c.height = h;
  g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = major ? '#ffd98a' : '#f2e6c8'; g.fillText(str, c.width / 2, h / 2 + 4);
  return RIMG[key] = c;
}
function floorRuler(t, S) {
  const here = t * C / AU; if (here < 0.03) return;
  const hF = Math.max(0.045 * here, RS * 2.5), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(DIR3, up).normalize();
  const P = (d, w) => DIR3.clone().multiplyScalar(d).addScaledVector(up, -hF).addScaledVector(side, w);
  const vm = camera.matrixWorldInverse, zc = v => v.clone().applyMatrix4(vm).z, zMin = -hF * 0.25;
  const sgn = project(P(here * 0.5, 1), camera)[0] > project(P(here * 0.5, -1), camera)[0] ? 1 : -1;
  // the line, clipped just in front of the camera
  let A = P(0, 0), B = P(here, 0); const za = zc(A), zb = zc(B);
  if (za < zMin) { if (zb > zMin) B = A.clone().lerp(B, (za - zMin) / (za - zb));
    const [ax, ay] = project(A, camera), [bx, by] = project(B, camera);
    ctx.strokeStyle = 'rgba(255,214,102,0.55)'; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  const Dl = Math.min(0.32, Math.max(0.05, hF * 5));                 // depth of the big numbers, AU along the floor
  const n = Math.floor(here * 10 + 1e-9); let prev = null;
  for (let i = n; i >= 1; i--) {
    const d = i / 10, major = i % 10 === 0, dl = major ? Dl : Math.min(0.05, Dl * 0.3);
    if (!major && Dl > 0.1 && i % 10 <= Math.ceil(Dl * 10)) continue;   // keep clear of the big number
    const img = rulerImg(major ? `${i / 10} AU` : (i / 10).toFixed(1), major), lw = dl * img.width / img.height;
    const hw = major ? Math.max(lw * 0.75, Dl * 1.6) : Dl * 0.5;
    const t0 = P(d, -hw), t1 = P(d, hw); if (zc(t0) > zMin || zc(t1) > zMin) continue;
    const [ax, ay] = project(t0, camera), [bx, by] = project(t1, camera), L = Math.hypot(bx - ax, by - ay), mid = [(ax + bx) / 2, (ay + by) / 2];
    const gap = prev ? Math.hypot(mid[0] - prev[0], mid[1] - prev[1]) : 1e9;
    if (L < (major ? 3 : 6) * S || (!major && gap < 5 * S)) continue; prev = mid;
    ctx.strokeStyle = `rgba(255,214,102,${Math.min(0.85, L / (40 * S))})`; ctx.lineWidth = (major ? 2.4 : 1.4) * S; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    // the number, lying flat just on our side of the notch, top towards the Sun
    if (!major && gap < 16 * S) continue;
    const dTop = major ? d + 0.03 : d - dl / 2, off = major ? 0 : hw + lw * 0.6, ih = img.height, iw = img.width, Q = (x, y) => P(dTop + y / ih * dl, (off + (x / iw - 0.5) * lw) * sgn);
    if (zc(Q(0, ih)) > zMin || zc(Q(iw, ih)) > zMin) continue;
    const [cx0, cy0] = project(Q(iw / 2, 0), camera), [cx1, cy1] = project(Q(iw / 2, ih), camera);
    const th = Math.hypot(cx1 - cx0, cy1 - cy0); if (th < 6 * S || th > 150 * S) continue;
    const yb = Math.max(cy0, cy1); if (yb > H - 70 * S) continue;
    ctx.globalAlpha = Math.min(0.9, (th - 6 * S) / (10 * S), (150 * S - th) / (60 * S), (H - 70 * S - yb) / (40 * S));
    const NS = 8;
    for (let j = 0; j < NS; j++) {
      const y0 = ih * j / NS, y1 = ih * (j + 1) / NS + 0.6;
      const p00 = project(Q(0, y0), camera), p10 = project(Q(iw, y0), camera), p01 = project(Q(0, y1), camera);
      const a = (p10[0] - p00[0]) / iw, b = (p10[1] - p00[1]) / iw, c = (p01[0] - p00[0]) / (y1 - y0), dd = (p01[1] - p00[1]) / (y1 - y0);
      ctx.setTransform(DPR * a, DPR * b, DPR * c, DPR * dd, DPR * (p00[0] - c * y0), DPR * (p00[1] - dd * y0));
      ctx.drawImage(img, 0, y0, iw, y1 - y0, 0, y0, iw, y1 - y0);
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1;
  }
}
const RIDE_LINE = v => 'Riding with the light at 299,792 km/s • ' + (OPT.aligned ? `planets lined up, real distances and sizes • ${v}° view as they pass` : 'real positions');
function looks() {                                              // how wide a world looks as we pass, against the full Moon (0.52 deg)
  const a = OPT.passFov / WIDTH_K, m = a / 0.52;
  return `${a < 1 ? a.toFixed(2) : a < 10 ? a.toFixed(1) : Math.round(a)}° wide, ${m < 0.95 ? 'a little under' : m < 1.1 ? 'about' : ''}${m < 1.1 ? ' the width of the full Moon' : `${m < 10 ? m.toFixed(1) : Math.round(m)}× the full Moon`}`;
}
function project(v, cam) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; }
const HIT = [], box4 = (x, y, r, key, pr = 1) => [x - r, y - r, x + r, y + r, key, pr];   // click targets drawn this frame: x0, y0, x1, y1, world, 0 for panels (they win)
function overlay(t, r, pxPerAU, dist) {
  const BOT = OPT.padB || 0;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); HIT.length = 0;
  const S = Math.min(W, H) / 720;                               // text scale
  const S2 = S * 1.3225, ys = (OPT.padT || 0) + 30 * S2, cy = Math.max(ys + 64 * S2, H * 0.29);   // top strip line; clock (lower, in the open space)
  // bodies
  const sunP = project(new THREE.Vector3(), camera);
  ctx.textAlign = 'left';
  const next = BODIES.filter(b => !b.minor && b.hit > t).sort((a, b) => a.hit - b.hit)[0];
  const placed = [];
  placed.push([W * 0.1, 0, W * 0.84, ys + 52 * S2], [0, cy - 24 * S2, 360 * S, cy + 76 * S2], [W - 390 * S, cy - 26 * S2, W, cy + 12 * S2], [W / 2 - 330 * S, H - 144 * S - BOT, W / 2 + 330 * S, H], [0, H - 308 * S - BOT, 260 * S, H]);   // strip, clock, mini map
  const HUD = placed.map(q => q.slice());
  if (OPT.inset) { const sz = 250 * S; placed.push([W - sz - 34 * S, H / 2 - sz / 2 + 30 * S - 40 * S, W, H / 2 + sz / 2 + 30 * S]); }
  const BR_HOLD = 10, BR_FADE = 5;
  const bracketed = BODIES.filter(b => !b.parent && t >= b.hit && t - b.hit < BR_HOLD + BR_FADE).sort((a, b) => b.hit - a.hit).slice(0, 1);   // only the latest
  const prio = b => b === next ? 0 : (t >= b.hit ? 1 + 1 / (1 + t - b.hit) : 3) - b.d / 100;
  for (const b of [...BODIES, ...MINOR, ...SC].sort((p, q) => prio(p) - prio(q) + ((p.kind ? 1.5 : 0) - (q.kind ? 1.5 : 0)) - ((p.nA > 0) - (q.nA > 0)) * 100)) {
    ctx.globalAlpha = 1;
    const [x, y, z] = project(b.v, camera); if (z > 1 || x < -50 || x > W + 50 || y < -50 || y > H + 50) { b.nA = 0; continue; }
    const pr = (b.r || 0) / AU * (H / 2) / (b.v.distanceTo(camera.position) * Math.tan(camera.fov / 2 * D2R));   // true radius on screen, px
    let want = true, dotA = 1;
    if (b.parent && pr < 3) { const [px, py] = project(byKey[b.parent].v, camera), dd = Math.hypot(x - px, y - py) / S;
      dotA = Math.min(1, Math.max(0, (dd - 18) / 12)); if (dd < (b.nA > 0 ? 22 : 32)) want = false; }
    if ((b.occ ?? 1) <= 0.01) { b.nA = 0; continue; } dotA *= b.occ ?? 1;
    ctx.globalAlpha = dotA;
    const lit = t >= b.hit, since = t - b.hit;
    // (no flash ring)
    const rad = pr > 3 ? 0 : Math.max((b.kind ? 1.6 : 2.2) * S, pr);
    ctx.fillStyle = lit ? b.color : 'rgba(120,120,130,0.8)'; ctx.beginPath();
    if (b.kind === 'sc') { const q = 3.2 * S; ctx.moveTo(x, y - q); ctx.lineTo(x + q, y); ctx.lineTo(x, y + q); ctx.lineTo(x - q, y); ctx.closePath(); } else ctx.arc(x, y, rad, 0, 7);
    ctx.fill();
    if (lit && rad) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.beginPath(); ctx.arc(x, y, rad * 3, 0, 7); ctx.fill(); }
    if (!b.kind && !b.minor && dotA > 0.3) HIT.push(box4(x, y, Math.max(rad, pr, 5 * S), b.parent || b.key));
    if (bracketed.includes(b)) { b.nA = 0; continue; }
    if (OPT.view === 'ride' && !b.parent && t >= b.hit) { b.nA = 0; continue; }
    const hRef = b.parent ? byKey[b.parent].hit : b.hit, la = OPT.view === 'ride' ? Math.min(1, Math.max(0, (16 - (t - hRef)) / 6)) : 1; if (la <= 0) want = false;
    const lx = x + Math.max(9 * S, pr * 0.75 + 6 * S), ly = y - Math.max(0, pr * 0.75 - 4 * S);
    const box = [lx - 3 * S, ly - 16 * S, lx + 94 * S, ly + 19 * S];
    if (OPT.inset && x > placed[0][0] && y > placed[0][1] && y < placed[0][3]) want = false;
    if (box[0] < 0 || box[1] < 0 || box[2] > W || box[3] > H) want = false;          // never half off the screen
    if (!(b.nA > 0) && b.nOff != null && t - b.nOff < 3 && t >= b.nOff) want = false;   // just faded: wait before coming back
    b.why = want ? '' : 'close/la/inset/edge'; if (want && placed.some(q => q[0] < box[2] && box[0] < q[2] && q[1] < box[3] && box[1] < q[3])) { want = false; b.why = 'clash'; }
    { const was = b.nA || 0; b.nA = Math.min(1, Math.max(0, was + (want ? 0.12 : -0.12))); if (was > 0 && b.nA <= 0) b.nOff = t; } if (b.nA <= 0) continue;
    placed.push(box); ctx.globalAlpha = la * b.nA;
    ctx.font = `${b.kind === 'sc' ? 'italic ' : ''}${(b.minor || b.kind ? 12.5 : 17) * S}px ${FONT}`; ctx.fillStyle = lit ? b.color : 'rgba(200,200,210,0.55)';
    ctx.fillText(b.name, lx, ly - 4 * S);
    if (!b.kind && !b.minor && la * b.nA > 0.3) HIT.push([lx, ly - 22 * S, lx + ctx.measureText(b.name).width, ly, b.parent || b.key, 1]);
    ctx.font = `${12 * S}px ${FONT}`; ctx.fillStyle = lit ? 'rgba(255,255,255,0.75)' : 'rgba(200,200,210,0.4)';
    // (no time under the name)
  }
  ctx.globalAlpha = 1;
  { // orbit names: each label is pinned to a point on its orbit line and rides along with it (no jumping between spots);
    // new ones only appear where the line is moving slowly, and a faded label waits a while before coming back
    const oplaced = HUD.map(q => q.slice()), v = new THREE.Vector3(), FX = [0.86, 0.8, 0.74, 0.68], VMAX = 150 * S;
    const hit_ = bx => oplaced.some(q => q[0] < bx[2] && bx[0] < q[2] && q[1] < bx[3] && bx[1] < q[3]);
    const boxAt = (x, y, ang, tw) => { const c = Math.cos(ang), s_ = Math.sin(ang), cx = x + 10 * S * s_, cy = y - 10 * S * c,
      hx = Math.abs(c) * tw / 2 + Math.abs(s_) * 9 * S + 4, hy = Math.abs(s_) * tw / 2 + Math.abs(c) * 9 * S + 2; return [cx - hx, cy - hy, cx + hx, cy + hy]; };
    const nang = a => { if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; return a; };
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); const back = -fwd.dot(DIR3);   // 1 = looking straight back at the Sun
    const zone = q => q && q[0] > W * 0.55 && q[0] < W * 0.97 && q[1] > H * 0.15 && q[1] < H * 0.85;
    const order = BODIES.filter(b => b.orbit || b.morbit).sort((p, q) => (q.lbl && q.lbl.a > 0 ? 1 : 0) - (p.lbl && p.lbl.a > 0 ? 1 : 0));
    for (const b of order) {
      const ob = b.orbit || b.morbit, L = b.lbl || (b.lbl = { fx: null, seg: null, u: 0, a: 0, x: 0, y: 0, ang: 0, t: t, cool: -1e9, cand: null, wide: false });
      const label = `${b.name} orbit`; ctx.font = `600 ${13 * S * ORB_F}px ${FONT}`; const tw = ctx.measureText(label).width;
      const dt = t - L.t; L.t = t; if (dt < 0 || dt > 2) { L.a = 0; L.seg = null; L.cand = null; L.cool = -1e9; }   // a jump in time: start fresh
      let ok = ob.visible && (b.orbF || 0) >= 0.05 && (!b.orbit || OPT.view !== 'ride' || back > (L.a > 0 ? 0.8 : 0.87)), pts = null;
      let pts3 = null;
      if (ok) { const pos = b.orbPos, st = b.orbit ? 3 : 2; pts = []; pts3 = [];
        for (let i = 0; i <= pos.count; i += st) { v.fromBufferAttribute(pos, i % pos.count).applyQuaternion(ob.quaternion).multiplyScalar(ob.scale.x).add(ob.position); pts.push(project(v, camera)); pts3.push(v.clone()); }
        if (b.morbit) { const xs = pts.filter(q => q[2] < 1).map(q => q[0]); L.wide = xs.length > 0 && Math.max(...xs) - Math.min(...xs) > W * (L.wide ? 0.14 : 0.2); ok = L.wide; } }
      const at = (i, u) => { const p0 = pts[i], p1 = pts[i + 1]; if (!p0 || !p1 || p0[2] >= 1 || p1[2] >= 1 || p0[2] <= -1 || p1[2] <= -1) return null;
        return [p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u, nang(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]))]; };
      const fast = (q, x0, y0) => dt > 0 ? Math.hypot(q[0] - x0, q[1] - y0) / dt > VMAX : Math.hypot(q[0] - x0, q[1] - y0) > 3;
      if (L.a > 0 && L.seg !== null) {      // an existing label follows its point on the line
        const q = ok ? at(L.seg, L.u) : null, hb = q && boxAt(q[0], q[1], q[2], tw), good = zone(q) && !fast(q, L.x, L.y) && !HUD.some(h => h[0] < hb[2] && hb[0] < h[2] && h[1] < hb[3] && hb[1] < h[3]);   // fade if it drifts under the clock or NEXT text
        if (q) { L.x = q[0]; L.y = q[1]; L.ang += nang(q[2] - L.ang) * 0.5; }
        if (good) L.a = Math.min(1, L.a + 0.1); else L.a = Math.max(0, L.a - 0.08);
        oplaced.push(boxAt(L.x, L.y, L.ang, tw));
        if (L.a <= 0) { L.seg = null; L.cool = t; } }
      else if (ok && t - L.cool > 3) {    // a new label: the crossing on the part of the orbit the world itself is on (nearest to it in 3D), at one of the spots, only if the line there is slow
        let got = null;
        for (const fx of FX) { const xa = W * fx; let best = null;
          for (let i = 1; i < pts.length; i++) { const [x0_, y0_, z0_] = pts[i - 1], [x1_, y1_, z1_] = pts[i];
            if (z0_ >= 1 || z1_ >= 1 || z0_ <= -1 || z1_ <= -1 || (x0_ - xa) * (x1_ - xa) > 0 || x0_ === x1_) continue;
            const u = (xa - x0_) / (x1_ - x0_), y = y0_ + (y1_ - y0_) * u, dd = b.v ? pts3[i - 1].clone().lerp(pts3[i], u).distanceTo(b.v) : y;
            if (!best || dd < best[3]) best = [i - 1, y, u, dd]; }
          if (!best) continue; const q = at(best[0], best[2]); if (!zone(q) || hit_(boxAt(q[0], q[1], q[2], tw))) continue; got = [best[0], best[2], q]; break; }
        if (got) { const c = L.cand, q2 = c ? at(c.seg, c.u) : null;
          if (c && Math.abs(c.seg - got[0]) <= 1 && q2 && !fast(q2, c.x, c.y)) {
            L.seg = got[0]; L.u = got[1]; [L.x, L.y, L.ang] = got[2]; L.a = 0.1; oplaced.push(boxAt(L.x, L.y, L.ang, tw)); L.cand = null; }
          else L.cand = { seg: got[0], u: got[1], x: got[2][0], y: got[2][1] }; }
        else L.cand = null; }
      if (L.a > 0.01) { ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.ang); ctx.globalAlpha = 0.95 * (b.orbF || 0) * L.a; ctx.fillStyle = b.color; ctx.textAlign = 'center';
        ctx.fillText(label, 0, -6 * S); ctx.restore();
        if ((b.orbF || 0) * L.a > 0.3) { const c = Math.abs(Math.cos(L.ang)), sn = Math.abs(Math.sin(L.ang)), hw = c * tw / 2 + sn * 9 * S, hh = sn * tw / 2 + c * 9 * S, cx = L.x + Math.sin(L.ang) * 6 * S, cy2 = L.y - Math.cos(L.ang) * 6 * S;
          HIT.push([cx - hw, cy2 - hh, cx + hw, cy2 + hh, b.parent || b.key, 1]); } }
    } }
  // brackets round what we just passed: a fixed size on screen, held for a minute, then fading
  for (const b of bracketed) {
    const [x, y, z] = project(b.v, camera); if (z > 1 || x < -200 || x > W + 200 || y < -200 || y > H + 200) continue;
    const pr = b.r / AU * (H / 2) / (b.v.distanceTo(camera.position) * Math.tan(camera.fov / 2 * D2R));
    const al = Math.min(1, (t - b.hit) / 0.8) * Math.min(1, Math.max(0, 1 - (t - b.hit - BR_HOLD) / BR_FADE));
    const hs = Math.max(46 * S, pr * 1.25 + 14 * S), arm = hs * 0.38;
    ctx.strokeStyle = `rgba(255,255,255,${0.85 * al})`; ctx.lineWidth = 2 * S; ctx.beginPath();
    for (const [sx_, sy_] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + sx_ * hs, y + sy_ * (hs - arm)); ctx.lineTo(x + sx_ * hs, y + sy_ * hs); ctx.lineTo(x + sx_ * (hs - arm), y + sy_ * hs); }
    ctx.stroke();
    if (al > 0.3) HIT.push([x - hs, y - hs - 30 * S, x + hs, y + hs, b.key, 1]);
    ctx.textAlign = 'center'; ctx.globalAlpha = al;
    ctx.font = `600 ${19 * S}px ${FONT}`; ctx.fillStyle = b.color; ctx.fillText(b.name.toUpperCase(), x, y - hs - 12 * S);
    ctx.font = `${13 * S}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`${b.kind2 ? b.kind2 + ' • ' : ''}${fmtKm(b.d * AU)} from the Sun • light took ${fmtT(b.hit)}`, x, y + hs + 20 * S);
    ctx.globalAlpha = 1;
  }
  // lens ghosts along the line from the Sun through the centre of the frame
  { const amt = glareU.uAmt.value, [sx_, sy_, sz_] = project(new THREE.Vector3(), camera);
    if (amt > 0.01 && sz_ < 1 && sx_ > -W * 0.2 && sx_ < W * 1.2 && sy_ > -H * 0.2 && sy_ < H * 1.2) {
      ctx.globalCompositeOperation = 'lighter';
      const G = [[0.35, 10, '120,230,170', 0.16], [0.55, 16, '110,220,160', 0.12], [1.45, 22, '210,70,150', 0.10], [1.75, 30, '230,140,70', 0.09], [2.1, 13, '120,170,255', 0.12]];
      for (const [f, rr, c, a0] of G) { const gx = sx_ + (W / 2 - sx_) * f, gy = sy_ + (H / 2 - sy_) * f, R = rr * S;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R); g.addColorStop(0, `rgba(${c},${a0 * amt})`); g.addColorStop(0.7, `rgba(${c},${a0 * amt * 0.6})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, R, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    } }
  // journey strip across the top, to scale by distance from the Sun, with distance and light-time scales
  const worlds = BODIES.filter(b => !b.parent), dmax = Math.max(...worlds.map(b => b.d)) * 1.03, here = t * C / AU;
  const x0 = W * 0.2, x1 = W * 0.8;
  const sx = d => x0 + (x1 - x0) * Math.min(1, Math.max(0, d / dmax));
  ctx.fillStyle = 'rgba(200,190,170,0.13)'; ctx.fillRect(sx(2.1), ys - 4 * S2, sx(3.3) - sx(2.1), 8 * S2); ctx.fillRect(sx(30), ys - 4 * S2, sx(50) - sx(30), 8 * S2);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2 * S2; ctx.beginPath(); ctx.moveTo(x0, ys); ctx.lineTo(x1, ys); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,102,0.9)'; ctx.beginPath(); ctx.moveTo(x0, ys); ctx.lineTo(sx(here), ys); ctx.stroke();
  // scales under the line: distance (AU) and how long light takes to get there
  ctx.font = `${10 * S2}px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 1 * S2;
  for (let d = 5; d < dmax; d += 5) { const x = sx(d); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(x, ys + 3 * S2); ctx.lineTo(x, ys + 7 * S2); ctx.stroke();
    ctx.fillStyle = 'rgba(220,225,235,0.6)'; ctx.fillText(`${d} AU`, x, ys + 17 * S2); }
  const AUh = 3600 * C / AU;
  for (let h = 0.5; h * AUh < dmax; h += 0.5) { const x = sx(h * AUh); ctx.strokeStyle = 'rgba(255,214,102,0.45)'; ctx.beginPath(); ctx.moveTo(x, ys + 21 * S2); ctx.lineTo(x, ys + 24 * S2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,214,102,0.7)'; ctx.fillText(h % 1 ? `${Math.floor(h) ? Math.floor(h) + ' h ' : ''}30 min` : `${h} h`, x, ys + 33 * S2); }
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(220,225,235,0.6)'; ctx.fillText('distance', x0 - 10 * S2, ys + 17 * S2); ctx.fillStyle = 'rgba(255,214,102,0.7)'; ctx.fillText('light time', x0 - 10 * S2, ys + 33 * S2);
  ctx.font = `600 ${11 * S2}px ${FONT}`; ctx.fillStyle = '#ffd27a'; ctx.fillText('SUN', x0 - 10 * S2, ys + 4 * S2);
  ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(x0, ys, 4.5 * S2, 0, 7); ctx.fill();
  ctx.textAlign = 'center'; ctx.font = `${11 * S2}px ${FONT}`;
  for (const b of worlds) { const lit = here >= b.d; ctx.fillStyle = lit ? b.color : 'rgba(150,150,160,0.8)'; ctx.beginPath(); ctx.arc(sx(b.d), ys, (b.rock ? 1.8 : b.d < 4 ? 2.6 : 3.8) * S2, 0, 7); ctx.fill();
    HIT.push(box4(sx(b.d), ys, 6 * S2, b.key, 0)); if (!b.rock && b.d > 4) { const hw = ctx.measureText(b.name).width / 2 + 3 * S2; HIT.push([sx(b.d) - hw, ys - 27 * S2, sx(b.d) + hw, ys - 9 * S2, b.key, 0]); } }
  HIT.push([x0 - 50 * S2, ys - 10 * S2, x0 + 6 * S2, ys + 10 * S2, 'sun', 0]);
  for (const b of worlds.filter(b => !b.rock && b.d > 4)) { ctx.fillStyle = here >= b.d ? 'rgba(255,255,255,0.85)' : 'rgba(200,200,210,0.55)'; ctx.fillText(b.name, sx(b.d), ys - 14 * S2); }
  ctx.fillStyle = here >= 1.6 ? 'rgba(255,255,255,0.85)' : 'rgba(200,200,210,0.55)'; ctx.fillText('Inner planets', sx(0.9), ys - 14 * S2);
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(220,210,190,0.6)'; ctx.fillText('Kuiper belt \u2192', x1 + 10 * S2, ys + 4 * S2); ctx.textAlign = 'center';
  // pulses running out along the travelled part, and us at the front
  { const xh = sx(here), L = xh - x0, ph = t / Math.max(1, OPT.speed || 1) / 1.8;
    ctx.globalCompositeOperation = 'lighter';
    if (L > 6 * S2) for (let j = 0; j < 2; j++) { const f = (ph + j / 2) % 1, px = x0 + L * f, a0 = Math.sin(Math.PI * f) * 0.9;
      ctx.save(); ctx.translate(px, ys); ctx.scale(3, 1); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 7 * S2);
      g.addColorStop(0, `rgba(255,240,190,${a0})`); g.addColorStop(1, 'rgba(255,214,102,0)'); ctx.fillStyle = g; ctx.fillRect(-7 * S2, -7 * S2, 14 * S2, 14 * S2); ctx.restore(); }
    const gl = 0.6 + 0.4 * Math.sin(ph * 2 * Math.PI * 2), g2 = ctx.createRadialGradient(xh, ys, 0, xh, ys, 8 * S2);
    g2.addColorStop(0, `rgba(255,236,170,${0.9 * gl})`); g2.addColorStop(1, 'rgba(255,214,102,0)'); ctx.fillStyle = g2; ctx.fillRect(xh - 8 * S2, ys - 8 * S2, 16 * S2, 16 * S2);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(xh, ys, 3.2 * S2, 0, 7); ctx.fill(); }
  if (next) { ctx.font = `${14 * S2}px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,214,102,0.95)';
    ctx.fillText(`NEXT: ${next.name.toUpperCase()} in ${fmtT(next.hit - t)}`, W - 40 * S, cy); }
  // crossing the belts
  for (const [a0, b0, title, sub] of [[2.1, 3.3, 'PASSING THROUGH THE ASTEROID BELT', 'between Mars and Jupiter • over a million rocks bigger than 1 km, millions of km apart'],
                                      [30, 50, 'ENTERING THE KUIPER BELT', 'icy worlds beyond Neptune • Pluto is the best known']]) {
    if (OPT.view !== 'ride' || here < a0 || here > b0) continue;
    const al = Math.min(1, (here - a0) / 0.08, (b0 - here) / 0.08, Math.max(0.35, 1 - (here - a0) / ((b0 - a0) * 0.6)));
    ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.font = `600 ${17 * S}px ${FONT}`; ctx.fillStyle = 'rgba(235,222,200,0.95)';
    ctx.fillText(title, W / 2, H - 124 * S - BOT); ctx.font = `${12.5 * S}px ${FONT}`; ctx.fillStyle = 'rgba(230,230,235,0.75)'; ctx.fillText(sub, W / 2, H - 106 * S - BOT); ctx.globalAlpha = 1;
  }
  // mini solar system (bottom left): top-down, to scale, zooming out as we go; we are the arrow on the dashed line
  { const R = 84 * S, mx = 40 * S + R + 6 * S, my = H - BOT - 40 * S - 24 * S - R - 6 * S - 18 * S, span = Math.max(1.7, here * 1.3), k = R / span;
    const P2 = q => [mx + q[0] * k, my - q[1] * k];                        // ecliptic x, y (AU) -> panel
    ctx.save(); ctx.beginPath(); ctx.arc(mx, my, R + 6 * S, 0, 7); ctx.fillStyle = 'rgba(6,8,14,0.72)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke(); ctx.clip();
    const ring = (a, b2, col) => { if (a > span * 1.5) return; ctx.beginPath(); ctx.arc(mx, my, (a + b2) / 2 * k, 0, 7); ctx.lineWidth = (b2 - a) * k; ctx.strokeStyle = col; ctx.stroke(); };
    ring(2.1, 3.3, 'rgba(200,185,160,0.16)'); ring(30, 50, 'rgba(170,190,230,0.10)');
    for (const b of BODIES) if (b.orbit) { const pos = b.orbPos, oq = b.orbit.quaternion, os = b.orbit.scale.x, tv = new THREE.Vector3();
      ctx.beginPath(); for (let i = 0; i <= pos.count; i += 8) { const j = i % pos.count; tv.fromBufferAttribute(pos, j).applyQuaternion(oq).multiplyScalar(os).add(b.orbit.position);
        const [u, v] = P2([tv.x, -tv.z]); i ? ctx.lineTo(u, v) : ctx.moveTo(u, v); } ctx.strokeStyle = b.color + '66'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.setLineDash([3 * S, 3 * S]); ctx.strokeStyle = 'rgba(255,226,160,0.4)'; ctx.beginPath(); ctx.moveTo(mx, my); const far = P2(DIR.map(x => x * span * 2)); ctx.lineTo(far[0], far[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.beginPath(); ctx.arc(mx, my, Math.max(0, here) * k, 0, 7); ctx.stroke();   // the light front
    if (OPT.view === 'ride') {                                    // what the camera sees, seen from above
      const fw = new THREE.Vector3(); camera.getWorldDirection(fw); const ea = Math.atan2(fw.z, fw.x), flat = Math.hypot(fw.x, fw.z);
      const hf = Math.atan(Math.tan(camera.fov / 2 * D2R) * W / H), [qx, qy] = P2(DIR.map(x => x * here));
      if (flat > 0.15) { const g = ctx.createRadialGradient(qx, qy, 0, qx, qy, R * 1.6); g.addColorStop(0, 'rgba(160,220,255,0.26)'); g.addColorStop(1, 'rgba(160,220,255,0.02)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.arc(qx, qy, R * 1.6, ea - hf, ea + hf); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(170,225,255,0.55)'; ctx.lineWidth = 1 * S; ctx.stroke(); } }
    for (const b of BODIES.filter(b => !b.parent)) { const [u, v] = P2(b.p); ctx.fillStyle = here >= b.d ? b.color : 'rgba(150,150,160,0.9)'; ctx.beginPath(); ctx.arc(u, v, (b.rock ? 1.4 : 2.6) * S, 0, 7); ctx.fill();
      if (Math.hypot(u - mx, v - my) < R + 6 * S) HIT.push(box4(u, v, 5 * S, b.key, 0)); }
    HIT.push(box4(mx, my, 6 * S, 'sun', 0));
    ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(mx, my, 3.5 * S, 0, 7); ctx.fill();
    const [hx, hy] = P2(DIR.map(x => x * here)), ang = Math.atan2(-DIR[1], DIR[0]);
    ctx.translate(hx, hy); ctx.rotate(ang); ctx.fillStyle = '#ffd666'; ctx.beginPath(); ctx.moveTo(8 * S, 0); ctx.lineTo(-5 * S, -5 * S); ctx.lineTo(-2 * S, 0); ctx.lineTo(-5 * S, 5 * S); ctx.fill();
    ctx.restore();
    const nice = [0.5, 1, 2, 5, 10, 20].find(v => v * k > 34 * S) || 20;   // scale bar under the panel
    const by = my - R - 18 * S, bx1 = mx + R;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5 * S; ctx.beginPath(); ctx.moveTo(bx1 - nice * k, by); ctx.lineTo(bx1, by); ctx.moveTo(bx1 - nice * k, by - 3 * S); ctx.lineTo(bx1 - nice * k, by + 3 * S); ctx.moveTo(bx1, by - 3 * S); ctx.lineTo(bx1, by + 3 * S); ctx.stroke();
    ctx.font = `${11.5 * S}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.textAlign = 'left';
    ctx.fillText(`${nice} AU`, bx1 + 6 * S, by + 4 * S);
    ctx.fillStyle = 'rgba(255,214,102,0.9)'; ctx.fillText('YOU ARE HERE', mx - R - 6 * S, my - R - 14 * S); }
  // clock
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,214,102,0.95)'; ctx.font = `${13 * S2}px ${FONT}`;
  ctx.fillText('TIME SINCE THE LIGHT LEFT THE SUN', 40 * S, cy);
  ctx.fillStyle = '#fff'; ctx.font = `600 ${34 * S2}px ${FONT}`; ctx.fillText(fmtT(t), 40 * S, cy + 36 * S2);
  ctx.font = `${15 * S2}px ${FONT}`; ctx.fillStyle = 'rgba(230,234,240,0.85)';
  ctx.fillText(`${fmtKm(t * C)} travelled • ${(t * C / AU).toFixed(t * C / AU < 10 ? 3 : 2)} AU`, 40 * S, cy + 60 * S2);
  // scale bar (bottom middle; overview only)
  if (OPT.view !== 'ride') {
  const kmPerPx = AU / pxPerAU, target = 200 * S * kmPerPx;
  const p10 = 10 ** Math.floor(Math.log10(target)), nice = [1, 2, 5, 10].map(k => k * p10).filter(v => v <= target).at(-1);
  const len = nice / kmPerPx, bx = W / 2 - len / 2, by = H - 46 * S - BOT;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.moveTo(bx, by - 7 * S); ctx.lineTo(bx, by); ctx.lineTo(bx + len, by); ctx.lineTo(bx + len, by - 7 * S); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `${15 * S}px ${FONT}`;
  ctx.fillText(`${fmtKm(nice)} • light takes ${fmtT(nice / C)}`, W / 2, by + 22 * S);
  ctx.font = `${13 * S}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillText('Sizes and distances to scale • ' + (OPT.aligned ? 'planets lined up, real distances' : 'positions for 1 Jan 2027'), W / 2, by - 16 * S);
  } else {                                                       // ride: what is passing now
    const near = BODIES.filter(b => !b.parent && t - b.hit < BR_HOLD + BR_FADE && b.hit - t < 120).sort((a, b) => Math.abs(t - a.hit) - Math.abs(t - b.hit)).map(b => ({ b }))[0];
    ctx.textAlign = 'center'; ctx.font = `${15 * S}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.8)';
    if (near) ctx.globalAlpha = Math.min(1, Math.max(0, 1 - (t - near.b.hit - BR_HOLD) / BR_FADE));
    if (near && OPT.aligned) ctx.fillText(`Passing ${near.b.name} at ${fmtKm(near.b.pass)} • it looks ${looks()}`, W / 2, H - 62 * S - BOT); ctx.globalAlpha = 1;
    ctx.font = `${13 * S}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(RIDE_LINE(OPT.passFov), W / 2, H - 40 * S - BOT);
  }
  const fy = H - BOT - 22 * S;
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = `${13 * S}px ${FONT}`; 
  const spd = OPT.speed === 1 ? 'Real time' : `Time ×${OPT.speed.toLocaleString('en-GB')}`;
  let vw = '';
  if (OPT.view === 'ride') { const hfov = 2 * Math.atan(Math.tan(camera.fov / 2 * D2R) * W / H) / D2R;   // field of view, side to side
    const f = a => (a >= 10 ? Math.round(a) : a >= 1 ? a.toFixed(1) : a.toFixed(2));
    vw = `View ${f(camera.fov)}° top to bottom, ${f(hfov)}° across`; }
  const narrow = 60 * S + ctx.measureText('View 100° top to bottom, 100° across').width > W / 2 - ctx.measureText(RIDE_LINE(70)).width / 2;
  if (narrow) { ctx.textAlign = 'center'; ctx.fillText(vw ? `${spd} • ${vw}` : spd, W / 2, fy); }
  else { ctx.textAlign = 'left'; ctx.fillText(spd, 40 * S, fy); if (vw) ctx.fillText(vw, 40 * S, fy - 20 * S); }
  if (SUNW > 0 && SUNFX[0] && OPT.sunStyle === 5) {                // the Sun is a time-lapse of real images: say so
    ctx.textAlign = 'right'; ctx.globalAlpha = Math.min(1, SUNW * 2); ctx.font = `${12 * S}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillText('Sun: real NASA SDO/AIA 171 Å images, 14–16 May 2024, sped up ×720', W - 40 * S, fy - 38 * S);
    ctx.fillText('Courtesy of NASA/SDO and the AIA science team', W - 40 * S, fy - 21 * S); ctx.globalAlpha = 1; }
  // close-up inset of a body, rendered with its own camera
  if (OPT.inset) inset(OPT.inset, t, S);
}
function inset(key, t, S) {
  const b = BODIES.find(x => x.key === key), size = Math.round(250 * S), x = W - size - 34 * S, y = H / 2 - size / 2 + 30 * S;
  const R = b.r / AU, toSun = b.v.clone().negate().normalize(), side = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
  insetCam.position.copy(b.v).addScaledVector(toSun.clone().multiplyScalar(Math.cos(1.0)).addScaledVector(side, Math.sin(1.0)).add(new THREE.Vector3(0, 0.25, 0)).normalize(), R * 4.2);
  insetCam.lookAt(b.v); insetCam.near = R * 0.5; insetCam.far = R * 20; insetCam.aspect = 1; insetCam.updateProjectionMatrix();
  renderer.setScissorTest(true); renderer.setScissor(x, H - y - size, size, size); renderer.setViewport(x, H - y - size, size, size);
  renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, insetCam); renderer.setScissorTest(false);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5 * S; ctx.strokeRect(x, y, size, size);
  ctx.textAlign = 'left'; ctx.fillStyle = b.color; ctx.font = `${17 * S}px ${FONT}`; ctx.fillText(`Light reaches ${b.name}`, x, y - 28 * S);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = `${13 * S}px ${FONT}`; ctx.fillText(`${fmtT(b.hit)} after leaving the Sun • ${fmtKm(b.d * AU)}`, x, y - 10 * S);
}

// ---------- driving it from the page ----------
const worlds = () => BODIES.filter(b => !b.parent).sort((a, b) => a.hit - b.hit);
const lead = b => (OPT.view === 'ride' && OPT.aligned ? 5 * b.pass / C + 4 : 4);   // each step starts as the camera begins to turn to the world
const startOf = b => Math.max(0, b.hit - lead(b));
let t = 0, last = performance.now(), running = false, listeners = [], snap = true;
function jump(key) {
  if (key === 'sun') t = 0; else { const b = byKey[key]; if (b) t = startOf(b); }
  snap = true;                                                    // no easing across a jump
}
function current() {                                              // the world we are at (or heading for)
  const ws = worlds(); let k = 'sun';
  for (const b of ws) if (t >= startOf(b) - 1) k = b.key;
  return k;
}
function step(dir) {
  const ws = worlds(), here = current(), i = here === 'sun' ? -1 : ws.findIndex(b => b.key === here);
  if (dir > 0) { const n = ws[i + 1]; if (n) jump(n.key); }
  else if (here !== 'sun' && t > startOf(byKey[here]) + 3) jump(here);   // back to the start of this one first
  else jump(i <= 0 ? 'sun' : ws[i - 1].key);
}
function loop(now) {
  if (!running) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (OPT.playing) t += dt * OPT.speed;
  frame(t, snap ? null : dt, OPT.playing ? OPT.speed : 0); snap = false;
  for (const f of listeners) f(t);
  requestAnimationFrame(loop);
}
function pick(x, y, touch) {                                      // the world under a click: nearest target, panels first, then the nearest middle
  let best = null;
  for (const [x0, y0, x1, y1, key, pr] of HIT) {
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)), c = Math.hypot((x0 + x1) / 2 - x, (y0 + y1) / 2 - y);
    if (d > (touch ? 14 : 6)) continue;
    if (!best || d < best.d - 0.5 || (Math.abs(d - best.d) <= 0.5 && (pr < best.pr || (pr === best.pr && c < best.c)))) best = { d, pr, c, key };
  }
  return best && best.key;
}
// drag to look about, scroll to zoom, click a world to go to it
let drag = null, down = null;
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; down = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } canvas.classList.add('drag'); });
canvas.addEventListener('pointerup', e => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const k = pick(e.clientX, e.clientY, e.pointerType === 'touch'); if (k) jump(k); }
  drag = null; down = null; canvas.classList.remove('drag');
});
canvas.addEventListener('pointercancel', () => { drag = null; down = null; canvas.classList.remove('drag'); });
canvas.addEventListener('pointermove', e => {
  if (!drag) { canvas.style.cursor = e.pointerType === 'mouse' && pick(e.clientX, e.clientY, false) ? 'pointer' : ''; return; }
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 6) down = null;   // a drag, not a click
  const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY];
  if (OPT.view === 'ride') { const k = OPT.rideFov * D2R / innerHeight; OPT.yaw -= dx * k; OPT.pitch = Math.max(-1.55, Math.min(1.55, OPT.pitch + dy * k)); }
  else { OPT.ovAz += dx * 0.005; OPT.ovEl = Math.max(-80, Math.min(80, OPT.ovEl + dy * 0.25)); }
});
canvas.addEventListener('wheel', e => {
  e.preventDefault(); const k = Math.exp(e.deltaY * 0.0012);
  if (OPT.view === 'ride') OPT.rideFov = Math.max(5, Math.min(110, OPT.rideFov * k));
  else OPT.ovZoom = Math.max(0.02, Math.min(30, OPT.ovZoom * k));
}, { passive: false });

export const ride = {
  ready: dataReady,
  show() { host.hidden = false; resize(); snap = true; if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } },
  hide() { host.hidden = true; running = false; },
  worlds: () => worlds().map(b => ({ key: b.key, name: b.name })),
  info: key => { const b = byKey[key]; return b ? { hit: b.hit, pass: b.pass, start: startOf(b) } : null; },
  jump, step, current,
  restart() { t = 0; snap = true; OPT.playing = true; },
  setSpeed(v) { OPT.speed = v; },
  setPlaying(on) { OPT.playing = on; },
  get playing() { return OPT.playing; },
  setPassFov(deg) { const here = current(); OPT.passFov = deg; realign(); if (here !== 'sun') jump(here); },
  setLook(where) { OPT.yaw = where === 'ahead' ? 0 : Math.PI; OPT.pitch = 0; OPT.rideFov = 50; OPT.track = true; },
  setPads(top, bottom) { OPT.padT = top; OPT.padB = bottom; },
  onTime(f) { listeners.push(f); },
  get t() { return t; },
  _frame: (tt, dtR = null, sp = 0) => { t = tt; if (dtR == null) snap = true; frame(tt, dtR, sp); },   // tests: draw a moment (as if at speed sp)
  _hold() { running = false; },                                  // tests: stop the loop so _frame alone draws
  _hits: () => HIT.map(h => h.slice()),                          // tests: the click targets drawn last frame
};
