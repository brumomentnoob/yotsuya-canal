import { skinOf, SHAPES } from './handshape.js';
onmessage = ({ data: name }) => { const r = skinOf(...SHAPES[name]); postMessage({ name, r }, [r.p, r.n, r.t, r.si, r.sw, r.ix].map(a => a.buffer)); };
