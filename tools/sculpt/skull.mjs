// A skull, in head space: metres, face toward +z, centre behind the bridge of the nose.
import { clamp, mix, ss, smin, smax, sph, ell, cap, noise, fbm, len } from './lib.mjs';
const teeth = (a, y, z, up) => { let d = 9; for (let i = 0; i < 7; i++) { const x = .0036 + i * .0067 - (up ? 0 : i * .0004), zz = (up ? .0800 : .0775) - x * x * 17, w = i < 1 ? .0036 : i === 2 ? .0033 : i > 3 ? .0042 : .0029, h = (i === 2 ? .0092 : i > 3 ? .0066 : .0082) * (up ? 1 : .9), yy = (up ? -.0600 - (i === 2 ? .001 : 0) : -.0735) ; const dx = (a - x) * (1 - x * 4) + (z - zz) * x * 10, dz = (z - zz) - (a - x) * x * 10; d = Math.min(d, ell(dx, y, dz, 0, yy, 0, w, h, .0036)); } return d; };
export const HINGE = [0, -.022, .004];
/** the lower jaw, teeth and all */
export function jaw(x, y, z) { const a = Math.abs(x); let d = cap(a, y, z, 0, -.0975, .0705, .021, -.0945, .060, .0098, .0098); d = smin(d, cap(a, y, z, .021, -.0945, .060, .047, -.071, .012, .0092, .0086), .008); d = smin(d, cap(a, y, z, .047, -.071, .012, .0555, -.024, .003, .0084, .0052), .010); d = smin(d, cap(a, y, z, .043, -.064, .022, .049, -.028, .022, .005, .0032), .010); d = smin(d, ell(a, y, z, .0075, -.104, .0765, .011, .0075, .008), .009);
  d = smin(d, cap(a, y, z, 0, -.0835, .0725, .018, -.0830, .066, .0052, .0052), .007); d = smin(d, cap(a, y, z, .018, -.083, .066, .036, -.077, .040, .0052, .0056), .007); return Math.min(smin(d, teeth(a, y, z, false), .0014), 9); }
export function cranium(x, y, z) {
  const a = Math.abs(x); let d = ell(a, y, z, 0, .036, -.014, .0685, .077, .088); d = smin(d, ell(a, y, z, 0, .043, .028, .0535, .049, .050), .03); d = smin(d, ell(a, y, z, 0, -.027, .043, .0335, .033, .0365), .016); d = smin(d, ell(a, y, z, .017, -.034, .064, .014, .019, .0165), .010); d = smin(d, cap(a, y, z, .012, .006, .072, .0135, -.030, .0765, .0042, .0050), .007); d = smin(d, ell(a, y, z, .054, -.012, -.012, .013, .024, .030), .020);
  d = smin(d, cap(a, y, z, .008, .0165, .0775, .034, .0225, .0720, .0062, .0058), .012); d = smin(d, cap(a, y, z, .034, .0225, .0720, .0525, .0085, .053, .0056, .0050), .010); // brow
  d = smin(d, cap(a, y, z, .0515, .008, .053, .050, -.018, .050, .0046, .0062), .007); d = smin(d, cap(a, y, z, .022, -.026, .0690, .050, -.018, .051, .0076, .0080), .013); d = smin(d, cap(a, y, z, .052, -.019, .048, .0655, -.012, .0, .0050, .0040), .010); // cheekbone and its arch
  d = smin(d, cap(a, y, z, 0, .012, .0765, 0, -.0075, .0865, .0052, .0046), .009); d = smax(d, -ell(a, y, z, .079, .018, .038, .0155, .030, .032), .014); d = smax(d, -ell(a, y, z, .060, -.052, .040, .024, .026, .030), .012);
  d = smax(d, -ell(a, y, z, .0318, -.0015, .080, .0188, .0168, .030), .0045); d = smax(d, -cap(a, y, z, .023, -.003, .06, .012, -.003, .03, .006, .003), .006); // sockets run back to a point
  d = smax(d, -Math.max(cap(a, y, 0, .0052, -.0305, 0, .0, -.0125, 0, .0062, .0030), .046 - z), .0025); d = smin(d, Math.max(cap(a, y, z, 0, -.014, .076, 0, -.036, .080, .0011, .0014), z - .083), .002); // nose, and the wall down the middle of it
  d = smin(d, cap(a, y, z, 0, -.0475, .0755, .017, -.0475, .0705, .0070, .0068), .007); d = smin(d, cap(a, y, z, .017, -.0475, .0705, .0335, -.046, .042, .0068, .0070), .007); for (let i = 0; i < 7; i++) d = smin(d, cap(a, y, z, .0036 + i * .0067, -.046, .0815 - (.0036 + i * .0067) ** 2 * 17, .0036 + i * .0067, -.054, .0815 - (.0036 + i * .0067) ** 2 * 17, .0024, .0030), .003); // roots of the teeth
  d = smin(d, teeth(a, y, z, true), .0014); d += .0005 * ss(.004, 0, Math.abs(noise(x * 16 + 3, y * 16, z * 16) - .5) * .05 + (Math.abs(noise(x * 150, y * 150, z * 150) - .5)) * .004) * ss(.02, .05, y); // sutures
  return d + (fbm(x * 90, y * 90, z * 90, 3) - .5) * .0011;
}
export const skull = (x, y, z) => Math.min(cranium(x, y, z), jaw(x, y, z));
/** how much a point belongs to the lower jaw */
export const jawW = (x, y, z) => ss(-.004, .004, cranium(x, y, z) - jaw(x, y, z));
void clamp; void mix; void sph;
