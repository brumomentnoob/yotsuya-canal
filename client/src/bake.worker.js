import { recipes } from './recipes.js';
const made = new Map();
onmessage = ({ data: { name, n } }) => { let R = made.get(n); if (!R) made.set(n, R = recipes(n)); const raw = R[name].make(); postMessage({ name, raw }, Object.values(raw).filter(v => v?.buffer).map(v => v.buffer)); };
