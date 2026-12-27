// The swaying paper chochin, used in the street, in teammates' hands and in yours.
import * as THREE from 'three';
import { chochinTex, blobTex } from './textures.js';
const cache = new Map(); let halo, black, body, cap, hoop;
export const glowTex = () => halo ||= blobTex();
export function makeChochin(label, { red = false, scale = 1, lit = true } = {}) {
  if (!body) {
    const N = 40, pts = []; for (let i = 0; i <= N; i++) { const t = i / N, bulge = .062 + .068 * Math.pow(Math.sin(Math.PI * (t * .92 + .04)), .62); pts.push(new THREE.Vector2(bulge + Math.abs(Math.sin(t * Math.PI * 10)) * .0055, -.17 + t * .34)); }
    body = new THREE.LatheGeometry(pts, 30); cap = new THREE.CylinderGeometry(.068, .068, .03, 20); hoop = new THREE.TorusGeometry(.05, .0035, 5, 16, Math.PI);
    black = new THREE.MeshPhysicalMaterial({ color: 0x0a0807, roughness: .3, clearcoat: .8, clearcoatRoughness: .25 });
  }
  const k = label + red; let tex = cache.get(k); if (!tex) cache.set(k, tex = chochinTex(label, red));
  const g = new THREE.Group(), paper = new THREE.MeshStandardMaterial({ map: tex, roughness: .75, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: lit ? 1.5 : 0, side: THREE.DoubleSide });
  const m = new THREE.Mesh(body, paper); m.position.y = -.27; const a = new THREE.Mesh(cap, black), b = new THREE.Mesh(cap, black); a.position.y = -.09; b.position.y = -.45; const h = new THREE.Mesh(hoop, black); h.position.y = -.075; h.scale.y = 1.3;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: red ? 0xff5522 : 0xff9a48, transparent: true, opacity: lit ? .26 : 0, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = -.27; glow.scale.setScalar(1.15);
  g.add(m, a, b, h, glow); g.scale.setScalar(scale); g.userData = { paper, glow }; return g;
}
export function setFlame(L, f) { L.userData.paper.emissiveIntensity = 1.5 * f; L.userData.glow.material.opacity = .26 * f; }
