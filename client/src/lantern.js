// A railwayman's oil lantern: tank, chimney glass, wire cage, bail. In your hand, in everyone else's, and on the ground.
import * as THREE from 'three';
import { glowBlob } from './pictures.js';
import { join, place, paint } from './shapes.js';
let metal, glass, frame, chimney;
export function makeLantern({ scale = 1, lit = true, red = false } = {}) {
  if (!frame) {
    const lathe = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 26), g = [lathe([[0, -.42], [.084, -.42], [.09, -.41], [.09, -.365], [.078, -.35], [.05, -.342], [.05, -.325], [.064, -.32], [.064, -.31], [.03, -.305]]), lathe([[.03, -.155], [.058, -.15], [.064, -.138], [.05, -.12], [.05, -.1], [.036, -.085], [.034, -.07], [.042, -.066], [.03, -.052], [0, -.05]])];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.062, -.315], [.082, -.27], [.084, -.21], [.06, -.145]].map(([r, y]) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r))), 12, .0024, 5)); } for (const [r, y] of [[.0835, -.262], [.085, -.21]]) g.push(place(new THREE.TorusGeometry(r, .0022, 5, 30), 0, y, 0, Math.PI / 2)); for (const s of [-1, 1]) g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.085, -.37], [.108, -.33], [.108, -.13], [.05, -.108]].map(([x, y]) => new THREE.Vector3(s * x, y, 0))), 18, .0065, 6)); g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.108, -.14], [-.1, -.06], [-.05, -.008], [0, 0], [.05, -.008], [.1, -.06], [.108, -.14]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 26, .003, 5));
    frame = join(g.map(q => paint(q, 1, 1, 1))); chimney = lathe([[.032, -.305], [.052, -.275], [.056, -.24], [.046, -.19], [.032, -.155]]);
    metal = new THREE.MeshStandardMaterial({ color: 0x3b3a36, metalness: .85, roughness: .42 }); glass = new THREE.MeshPhysicalMaterial({ color: 0xffe2b8, transparent: true, opacity: .2, roughness: .08, clearcoat: 1, depthWrite: false });
  }
  const g = new THREE.Group(), paper = new THREE.MeshStandardMaterial({ color: 0x140a04, emissive: 0xff8a34, emissiveIntensity: 5 }), flame = new THREE.Mesh(new THREE.SphereGeometry(.013, 10, 10).scale(1, 2.5, 1), paper); flame.position.y = -.258; const c = new THREE.Mesh(chimney, glass), b = new THREE.Mesh(frame, metal);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: red ? 0xff5522 : 0xff9a48, transparent: true, opacity: lit ? .3 : 0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = -.24; glow.scale.setScalar(.8); g.add(b, flame, c, glow); g.scale.setScalar(scale); g.userData = { paper, glow }; return g;
}
export function setFlame(L, f) { L.userData.paper.emissiveIntensity = 5.5 * f; L.userData.glow.material.opacity = .3 * f; }
