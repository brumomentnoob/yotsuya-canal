// Rebuilds client/src/oiwa.mesh.js from forms.mjs. Needs: npm i --no-save meshoptimizer
import{mesh,cull,ao,shot,clamp,ss,mix,len,smin,noise,fbm}from'./lib.mjs';import*as F from'./forms.mjs';import{MeshoptSimplifier as MS,MeshoptEncoder as ME}from'meshoptimizer';import{writeFileSync}from'fs';
await MS.ready;await ME.ready;const[HX,HY,HZ]=F.HEAD;
const HL=[[0,.067],[.5,.0655],[.85,.052],[1.1,.02],[1.35,-.012],[1.7,-.03],[2.2,-.06],[3.2,-.078]];
const hairline=(x,y,z)=>{const th=Math.atan2(x,z),t=Math.abs(th);let i=0;while(i<HL.length-2&&HL[i+1][0]<t)i++;const k=clamp((t-HL[i][0])/(HL[i+1][0]-HL[i][0]));let h=mix(HL[i][1],HL[i+1][1],k);if(x>0)h+=.017*Math.exp(-(((t-.62)/.4)**2));return y-h+(noise(x*120,y*120,z*120)-.5)*.008}; // it has come out in handfuls above the bad eye
const thick=(f,P,N,i)=>{for(let d=.002;d<.034;d+=.002)if(f(P[i]-N[i]*d,P[i+1]-N[i+1]*d,P[i+2]-N[i+2]*d)>0)return d;return .034};
function pack(name,m,attrs,ids,wts,hi,lo,aw){ // attrs: arrays 0..1
 const n=m.P.length/3,k=3+attrs.length,A=new Float32Array(n*k);for(let i=0;i<n;i++){A[i*k]=m.N[i*3];A[i*k+1]=m.N[i*3+1];A[i*k+2]=m.N[i*3+2];attrs.forEach((a,j)=>A[i*k+3+j]=a[i])}
 const W=[aw,aw,aw,...attrs.map(()=>aw*.7)];let[I]=MS.simplifyWithAttributes(m.I,m.P,3,A,k,W,null,hi*3,1,[]);let[J]=MS.simplifyWithAttributes(I,m.P,3,A,k,W.map(v=>v*.6),null,lo*3,1,[]);
 const[map,cnt]=ME.reorderMesh(I,true,true);J=J.map(v=>map[v]);const inv=new Uint32Array(cnt);for(let i=0;i<n;i++)if(map[i]!==0xffffffff)inv[map[i]]=i;const Jo=new Uint32Array(J);
 const b=[0,1,2].map(c=>{let a=1e9,z=-1e9;for(let i=0;i<cnt;i++){const v=m.P[inv[i]*3+c];a=Math.min(a,v);z=Math.max(z,v)}return[a,z-a]});const ch=[];for(let c=0;c<3;c++)ch.push([...inv].map(i=>Math.round((m.P[i*3+c]-b[c][0])/b[c][1]*4095)));
 {const u=[],v=[];for(const i of inv){let[x,y,z]=[m.N[i*3],m.N[i*3+1],m.N[i*3+2]];const l=Math.abs(x)+Math.abs(y)+Math.abs(z);x/=l;y/=l;if(z<0){const q=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(x))*(y<0?-1:1);x=q}u.push(Math.round(x*200));v.push(Math.round(y*200))}ch.push(u,v)}
 for(const a of attrs)ch.push([...inv].map(i=>Math.round(clamp(a[i])*31)));for(const a of ids)ch.push([...inv].map(i=>a[i]));for(const a of wts)ch.push([...inv].map(i=>Math.round(a[i]*63)));
 console.log(name,'verts',cnt,'tris',I.length/3,Jo.length/3);return{name,cnt,b,na:attrs.length,nb:ids.length,ch,I:[...I],J:[...Jo],m,inv}}
const out=[];const map=(m,f)=>{const r=new Float32Array(m.P.length/3);for(let i=0;i<r.length;i++)r[i]=f(m.P[i*3],m.P[i*3+1],m.P[i*3+2],i*3);return r};
const all=(x,y,z)=>Math.min(F.bust(x,y,z),F.cloth(x,y,z));
// ---- bust
{let m=mesh((x,y,z)=>Math.max(F.bust(x,y,z),.03-y),[-.21,.02,-.13,.21,.63,.165],.00145);m=cull(m,(x,y,z)=>F.cloth(x,y,z)>-.006);
 const h=(x,y,z)=>[x-HX,y-HY,z-HZ];
 const jaw=(x,y,z)=>{[x,y,z]=h(x,y,z);const a=Math.abs(x),yl=-.0665+clamp(.09-z,0,.095)*.55,t=yl-y,w=mix(.0009,.034,ss(.003,.030,a)**1.5)+ss(.075,.05,z)*.01;return ss(-w,w,t)*ss(-.024,.022,z)*(z>.0?ss(-.150,-.122,y):1)};
 const attrs=[map(m,(x,y,z,i)=>ao(all,m.P,m.N,i)),map(m,(x,y,z)=>x>0?F.decay(...h(x,y,z)):0),
  map(m,(x,y,z)=>{[x,y,z]=h(x,y,z);const c=Math.abs(x)/.024;const lips=ss(1.05,.85,c)*ss(.0098,.0062,Math.abs(y+.0665))*ss(.07,.078,z);const inn=ss(.0,.003,.0815-z-.0125*c*c)*ss(.0125,.010,Math.abs(y+.066))*(Math.abs(x)<.0225&&z>.02?1:0)*(F.head(x,y,z+.012)<.0||F.head(x,y+.012,z)<0?1:0);return Math.max(lips*.5,inn)}),
  map(m,(x,y,z)=>{[x,y,z]=h(x,y,z);return y>-.09?ss(-.006,.007,hairline(x,y,z)):0}),
  map(m,(x,y,z)=>{[x,y,z]=h(x,y,z);const e=F.EYE[x>0?0:1];return Math.max(ss(.0165,.0125,len(x-e[0],y-e[1],z-e[2])),ss(.012,.004,len(x,y+.034,z-.1))*.5)}),
  map(m,(x,y,z,i)=>ss(.03,.006,thick(F.bust,m.P,m.N,i)))];
 const wn=map(m,(x,y,z)=>ss(.315,.38,y+z*.12)),wh=map(m,(x,y,z)=>ss(.375,.435,y+Math.max(z,0)*.42)),wj=map(m,jaw); // chest>neck>head, jaw taken from head
 const w=[0,1,2,3].map(()=>new Float32Array(wn.length));for(let i=0;i<wn.length;i++){w[3][i]=wj[i];w[2][i]=(1-wj[i])*wh[i];w[1][i]=(1-wj[i])*(1-wh[i])*wn[i];w[0][i]=(1-wj[i])*(1-wh[i])*(1-wn[i])}
 out.push(pack('bust',m,attrs,[],w,27000,8500,.012))}
// ---- robe
{let m=mesh((x,y,z)=>Math.max(F.cloth(x,y,z),-1.21-y),[-.64,-1.23,-.34,.64,.4,.27],.0052);m=cull(m,(x,y,z)=>y>-1.2);
 const arm=(x,y,z)=>{const[u,w]=F.armLocal(x,y,z);return[ss(.03,-.07,w)*ss(-.135,-.07,u),ss(-F.UP+.045,-F.UP-.045,w),w,u]};
 const attrs=[map(m,(x,y,z,i)=>ao(all,m.P,m.N,i,[.008,.02,.045,.09])),map(m,(x,y,z)=>{const[a,e,w]=arm(x,y,z);return Math.max(ss(-.95,-1.21,y),a>.5?ss(-.46,-.505,w)*.8:0)})];
 const ids=[map(m,(x)=>x<0?2:4),map(m,x=>x<0?3:5)],W=[0,1,2,3].map(()=>new Float32Array(m.P.length/3));map(m,(x,y,z,i)=>{const[a,e]=arm(x,y,z),c=ss(-.17,-.05,y);i/=3;W[0][i]=(1-a)*(1-c);W[1][i]=(1-a)*c;W[2][i]=a*(1-e);W[3][i]=a*e});
 out.push(pack('robe',m,attrs,ids,W,20000,6000,.09))}
// ---- hand: bones elbow, wrist, then a,b for each of five fingers
{const m=mesh(F.hand,[-.06,-.27,-.04,.13,.262,.045],.0014);const n=m.P.length/3,id=[0,1,2].map(()=>new Float32Array(n)),W=[0,1,2].map(()=>new Float32Array(n));
 map(m,(x,y,z,i)=>{i/=3;let b=0,bd=9;for(let f=0;f<5;f++){const[u,v]=F.fingerLocal(f,x,y,z),L=F.FING[f].L,d=v>0?len(u,v,z):v<-1.93*L?len(u,v+1.93*L,z):len(u,z);if(d<bd){bd=d;b=f}}const[u,v]=F.fingerLocal(b,x,y,z),L=F.FING[b].L,fg=ss(.013,-.007,v)*ss(.024,.015,Math.abs(u)),t=ss(-L+.008,-L-.008,v);
  id[0][i]=y>.0?0:1;id[1][i]=y>0?1:2+b*2;id[2][i]=y>0?1:3+b*2;if(y>0){const k=ss(.05,-.03,y);id[0][i]=0;W[0][i]=1-k;W[1][i]=k;W[2][i]=0}else{const k=ss(.05,-.03,y);if(fg<.001){id[1][i]=0;W[0][i]=k;W[1][i]=1-k}else{W[0][i]=1-fg;W[1][i]=fg*(1-t);W[2][i]=fg*t}}});
 const attrs=[map(m,(x,y,z,i)=>ao(F.hand,m.P,m.N,i,[.003,.007,.014,.025])),map(m,(x,y,z)=>{let k=0;for(let f=0;f<5;f++){const[u,v,w]=F.fingerLocal(f,x,y,z),L=F.FING[f].L;k=Math.max(k,ss(-1.76*L,-1.8*L,v)*ss(-.0005,-.0016,w)*(Math.abs(u)<.006?1:0),v<-2.0*L&&Math.abs(u)<.009?1:0)}return k}),map(m,(x,y,z,i)=>ss(.026,.006,thick(F.hand,m.P,m.N,i)))];
 out.push(pack('hand',m,attrs,id,W,7000,2200,.01))}
// ---- hair: every strand is dropped on the sculpt and slides down it
let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;const torso=(x,y,z)=>Math.min(F.bust(x,y,z),Math.abs(x)>.21?9:F.cloth(x,y,z));const grad=(p,e=.002)=>{const g=[0,1,2].map(i=>{const a=[...p],b=[...p];a[i]+=e;b[i]-=e;return torso(...a)-torso(...b)}),l=len(...g)||1;return g.map(v=>v/l)};
const roots=[];{const m=mesh(F.head,[-.1,-.13,-.12,.1,.13,.12],.004);for(let i=0;i<m.P.length;i+=3){const p=[m.P[i],m.P[i+1],m.P[i+2]],h=hairline(...p);if(p[1]>-.08&&h>0)roots.push([p,h])}}
const PT=16,strands=[];const make=(kind)=>{let r;do{r=roots[R()*roots.length|0]}while(kind===1?r[1]>.012||r[0][2]<-.02:kind===2?r[1]>.02||r[0][2]<.03||Math.abs(r[0][0])>.05:false);let p=[r[0][0]+HX,r[0][1]+HY,r[0][2]+HZ];const X=r[0][0],Z=r[0][2],part=X+.010,side=Math.sign(part)||1,front=ss(-.02,.05,Z);const L=kind===1?.05+R()*.10:kind===2?.30+R()*.25:.42+R()*.42,lay=kind===1?.0008:.0015+R()*R()*.020+(kind===2?.004:0);
 let g=grad(p),v;if(kind===2)v=[side*(.12+R()*.3),-.2,.55];else v=[side*(front*(1.0+R()*.5)+.25),.05,-front*(.75+R()*.4)-(1-front)*.7];{const d=v[0]*g[0]+v[1]*g[1]+v[2]*g[2];v=v.map((q,i)=>q-g[i]*d*.95);const l=len(...v)||1;v=v.map(q=>q/l)}
 const pts=[],nor=[],full=[],N=160,st=L/N,curl=(R()-.5)*.5,ph=R()*9;let q=[...p];for(let i=0;i<=N;i++){const s=i*st;g=grad(q);full.push([...q]);const k=(kind===1?.02:.045+.06*ss(.02,.12,s));v=v.map((a,c)=>a*(1-k)+[side*.02+Math.sin(s*24+ph)*.11*(kind===2?1:.7),-1,kind===2?.12:.0][c]*k+(c===0?curl*.02:0));const l=len(...v);v=v.map(a=>a/l);q=q.map((a,c)=>a+v[c]*st);const m=lay*ss(0,.05,s)+.0012,d=torso(...q);if(d<m){g=grad(q);q=q.map((a,c)=>a+g[c]*(m-d));const e=v[0]*g[0]+v[1]*g[1]+v[2]*g[2];if(e<0)v=v.map((a,c)=>a-g[c]*e)}}
 for(let r=0;r<40;r++){const o=full.map(p=>[...p]);for(let i=1;i<N;i++){for(let c=0;c<3;c++)full[i][c]=o[i][c]*.4+(o[i-1][c]+o[i+1][c])*.3;const d=torso(...full[i]);if(d<.0012){const h=grad(full[i]);for(let c=0;c<3;c++)full[i][c]+=h[c]*(.0012-d)}}}
 let last=grad(full[0],.006);for(let k=0;k<PT;k++){const p=full[Math.round(N*Math.pow(k/(PT-1),1.5))],h=grad(p,.012);last=last.map((v,c)=>v*.5+h[c]*.5);const l=len(...last)||1;last=last.map(v=>v/l);pts.push(p);nor.push(last)}return{pts,nor,kind,L,side,cell:R()*4|0,w:kind===1?.010+R()*.008:kind===2?.006+R()*.008:.015+R()*.012,ph}};
for(let i=0;i<680;i++)strands.push(make(i%5===3?1:i%26===6?2:0));
const hb=[0,1,2].map(c=>{const v=strands.flatMap(s=>s.pts.map(p=>p[c]));return[Math.min(...v),Math.max(...v)-Math.min(...v)]});
// ---- write
const bytes=[];const vi=n=>{n=n<0?-n*2-1:n*2;while(n>127){bytes.push(n&127|128);n>>=7}bytes.push(n)};const chan=a=>{let p=0;for(const v of a){vi(v-p);p=v}},tri=I=>{let hw=0;for(const v of I){vi(hw-v);if(v>=hw)hw=v+1}};
const head={parts:[],hair:{n:strands.length,pt:PT,b:hb}};for(const o of out){o.ch.forEach(chan);tri(o.I);tri(o.J);head.parts.push({name:o.name,n:o.cnt,b:o.b.map(v=>v.map(q=>+q.toFixed(6))),na:o.na,nb:o.nb,nw:o.ch.length-5-o.na-o.nb,hi:o.I.length,lo:o.J.length})}
for(let c=0;c<3;c++)chan(strands.flatMap(s=>s.pts.map(p=>Math.round((p[c]-hb[c][0])/hb[c][1]*4095))));for(let c=0;c<3;c++)chan(strands.flatMap(s=>s.nor.map(p=>Math.round(p[c]*60))));chan(strands.map(s=>s.kind));chan(strands.map(s=>s.cell));chan(strands.map(s=>Math.round(s.w*1e4)));chan(strands.map(s=>s.side));
Object.assign(head,{HEAD:F.HEAD,NECK:F.NECK,EYE:F.EYE,ER:F.ER,HINGE:F.HINGE,ARM:F.ARM,FING:F.FING.map(f=>[f.x,f.y,f.r,+f.L.toFixed(5)])});head.bytes=bytes.length;writeFileSync(new URL('../../client/src/oiwa.mesh.js',import.meta.url),`// Generated by tools/oiwa/build.mjs. Oiwa's sculpt, quantised: do not edit by hand.\nexport const HEADER = ${JSON.stringify(head)};\nexport default '${Buffer.from(bytes).toString('base64')}';\n`);console.log('bytes',bytes.length);
