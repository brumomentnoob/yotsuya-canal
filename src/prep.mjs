import fs from 'fs'; import {geoAzimuthalEqualArea as A} from 'd3-geo'; import * as T from 'topojson-client'; import {presimplify,simplify,filter,filterWeight} from 'topojson-simplify';
const P=A().center([138.5,35.7]).rotate([-138.5,-35.7]).scale(1700).translate([2500,-1930]);
const S={tokyo:[139.72,35.69],aomori:[140.9,40.75],gifu:[136.76,35.42],inunaki:[130.55,33.69],aoki:[138.62,35.47],himeji:[134.69,34.84]};
let j=JSON.parse(fs.readFileSync('node_modules/jpn-atlas/japan/japan.json')); const F=T.feature(j,j.objects.prefectures).features;
const ring=(p,r)=>{let c=0;for(let i=0,k=r.length-1;i<r.length;k=i++)if((r[i][1]>p[1])!=(r[k][1]>p[1])&&p[0]<(r[k][0]-r[i][0])*(p[1]-r[i][1])/(r[k][1]-r[i][1])+r[i][0])c^=1;return c};
for(const k in S){const p=P(S[k]);console.log(k,p.map(v=>+v.toFixed(1)),F.filter(f=>(f.geometry.type=='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).some(q=>ring(p,q[0]))).map(f=>f.id))}
for(const c of [[129,31],[146,45.6],[124,24],[131.5,34],[140,36]])console.log(c,P(c).map(v=>+v.toFixed(0)));
