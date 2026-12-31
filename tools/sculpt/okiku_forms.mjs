// Oiwa, as distance fields. Metres. Bust lives in chest space, head centre at HEAD.
import{clamp,mix,ss,smin,smax,sph,ell,cap,noise,fbm,len}from'./lib.mjs'; import { skull } from './skull.mjs';
export const HEAD=[0,.5,.04],NECK=[0,.3,.0],EYE=[[.0312,.0005,.0668],[-.0312,.0005,.0668]],ER=.0124,HINGE=[0,-.014,.002];
const S=(f)=>(x,...a)=>f(Math.abs(x),...a);
const almond=(u,v,w,up,lo)=>{const k=1-(u/w)**2;return k<=0?-.01:Math.min(up*k-v,v+lo*k)}; // >0 inside the opening
export function head0(x,y,z){
 const a=Math.abs(x),L=false; let d=ell(a,y,z,0,.036,-.014,.0715,.081,.092);
 d=smin(d,ell(a,y,z,0,.044,.03,.056,.052,.054),.03);                                   // frontal bone
 d=smin(d,ell(a,y,z,0,-.034,.036,.044,.056,.046),.026);                                 // maxilla
 d=smin(d,ell(a,y,z,0,-.07,.032,.034,.032,.044),.022); d=smin(d,ell(a,y,z,0,-.063,.056,.027,.023,.0285),.016);                                  // floor of the mouth
 d=smin(d,cap(a,y,z,.051,-.03,-.004,.0345,-.0725,.021,.0105,.0105),.022); d=smin(d,cap(a,y,z,.0345,-.0725,.021,.007,-.098,.064,.0105,.0100),.024); // mandible
 d=smin(d,ell(a,y,z,0,-.0985,.0725,.0125,.0100,.0110),.016);                          // chin
 d=smax(d,-ell(a,y,z,.072,-.052,.040,.0165,.026,.030),.026);                           // hollow under the cheekbone
 d=smax(d,-ell(a,y,z,.084,.022,.042,.0165,.026,.03),.02);                               // temple
 d=smin(d,ell(a,y,z,.034,-.036,.055,.0235,.026,.0215),.026); d=smin(d,cap(a,y,z,.034,-.022,.068,.052,-.0155,.048,.0080,.0082),.028); d=smin(d,cap(a,y,z,.053,-.0175,.049,.066,-.01,.006,.0078,.005),.024); // zygoma
 d=smax(d,-ell(a,y,z,.032,.001,.091,.0200,.0140,.0200),.015);                          // socket
 d=smin(d,cap(a,y,z,.012,.0200,.0795,.033,.0255,.0740,.0046,.0048),.022); d=smin(d,cap(a,y,z,.033,.0255,.0740,.052,.0125,.0560,.0048,.0048),.022); // brow
 d=smin(d,cap(0+a,y,z,0,.012,.0790,0,-.0275,.0955,.0046,.0056),.013);                    // bridge
 d=smin(d,sph(a,y,z,0,-.0335,.0970,.0070),.008); d=smin(d,ell(a,y,z,.0088,-.0365,.0885,.0056,.0052,.0076),.007); // tip, wings
 d=smax(d,-ell(a,y,z,.0056,-.043,.0945,.0031,.0055,.0052),.0028);                       // nostrils
 d=smax(d,-cap(a,y,z,.0185,-.0405,.0865,.0285,-.064,.0765,.0010,.0006),.0085);          // nasolabial fold
 d=smax(d,-cap(a,y,z,.012,-.014,.083,.031,-.0215,.0805,.0012,.0008),.006);              // tear trough
 d=smax(d,-cap(a,y,z,.0,-.0465,.0965,0,-.056,.0935,.0014),.004); d=smax(d,-cap(a,y,z,0,-.0855,.0835,.013,-.084,.0775,.0018),.008); // philtrum, under the lip
 // lids: a second skin over the ball, slit open
 {const E=x>0?EYE[0]:EYE[1],u=x-E[0],v=y-E[1],w=z-E[2],r=len(u,v,w),T=L?.0026:.0017; let lid=r-(ER+T);
  if(L)lid=smin(lid,ell(x,y,z,E[0]+.002,E[1]+.0125,E[2]+.0085,.0165,.0088,.0085),.009); else lid=smin(lid,ell(x,y,z,E[0],E[1]+.0118,E[2]+.0050,.0140,.0046,.0070),.006); // hers hangs, swollen; the good one is only hooded
  lid=smin(lid,ell(x,y,z,E[0],E[1]-.0115,E[2]+.0075,.0125,.0052,.0062),.007); d=smin(d,lid,.006);
  const k=1-(u/(L?.0122:.0128))**2,tilt=(L?-.10*u:-.10*u),up=.0066*k,lo=.0058*k,o=Math.min(up-(v-tilt),(v-tilt)+lo); d=smax(d,Math.min(o,w-.001),.0016); if(w>-.004)d=Math.max(d,-(r-ER-.0001));
  d=smax(d,-cap(a,y,z,.021,.0098-(L?.002:0),.0815,.0425,.0078-(L?.003:0),.0735,.0007),.004)}
 // lips and what is behind them
 {const c=a/.024,c2=c*c,ly=-.0655-.0012*c2-(L?.0014*c2:0),lz=.0895-.0125*c2,t=clamp(1-c2); const bow=.0010*Math.exp(-(((a-.0048)/.0035)**2));
  const up=len(y-ly-.0036*Math.sqrt(t)-bow,z-lz+.0014)-.0036*Math.sqrt(t),lo=len(y-ly+.0046*Math.sqrt(t),z-lz+.0018)-.0043*Math.sqrt(t);
  if(c<1){const q=.0035+.004*t;d=smin(d,up,q);d=smin(d,lo,q)} const gap=.0019*t+.0002; const slot=Math.max(Math.abs(y-ly)-gap,a-.0238,.045-z); d=smax(d,-slot,.0016); d=smax(d,-ell(a,y,z,0,-.066,.054,.0215,.0125,.0275),.0025);
  if(z>.07&&c<1)d+=.00022*Math.sin(x*1900+Math.sin(y*700)*1.5)*ss(.008,.003,Math.abs(y-ly))}
 // ears
 if(a>.055){let e=ell(a-(z+.012)*-.28,y,z,.0715,-.008,-.016,.0050,.0250,.0135); e=smax(e,-ell(a,y,z,.080,-.006,-.012,.0056,.0170,.0078),.005); e=smin(e,ell(a,y,z,.0745,-.032,-.008,.0045,.0085,.0065),.006); d=smin(d,e,.006)}
 d+=(fbm(x*70,y*70,z*70,3)-.5)*.0012+(noise(x*230,y*230,z*230)-.5)*.0003*ss(.02,.06,z); return d}
// ---- she is glazed, and she is broken: cells of a plate, with one shard gone from her left cheek and a small one from her brow
const HH=(i,j,k,s)=>{const v=Math.sin(i*127.1+j*311.7+k*74.7+s*53.3)*43758.5453;return v-Math.floor(v)};
export function crack(x,y,z){const f=27,X=x*f+(noise(x*70,y*70,z*70)-.5)*.34,Y=y*f+(noise(x*70+9,y*70,z*70)-.5)*.34,Z=z*f*.6,i=Math.floor(X),j=Math.floor(Y),k=Math.floor(Z);let a=9,b=9;for(let r=-1;r<2;r++)for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const I=i+p,J=j+q,K=k+r,e=len(I+HH(I,J,K,1)-X,J+HH(I,J,K,2)-Y,K+HH(I,J,K,3)-Z);if(e<a){b=a;a=e}else if(e<b)b=e}return (b-a)/f}
/** the same, but no line runs through an eye or the mouth, and some give out on the way */
export const crackAt=(x,y,z)=>{const e=Math.min(len(x-EYE[0][0],(y-EYE[0][1])*1.2,z-EYE[0][2]),len(x-EYE[1][0],(y-EYE[1][1])*1.2,z-EYE[1][2])),q=ss(.0225,.0165,e)+ss(.012,.008,len(Math.max(0,Math.abs(x)-.018),y+.066))*(z>.05?1:0)+ss(.50,.62,noise(x*24+3,y*24,z*24))*ss(.03,.07,len(x-.045,y+.05,z-.05));return crack(x,y,z)+q*.004};
const poly=(x,y,P)=>{let d=-9;for(let i=0;i<P.length;i++){const[A,B]=[P[i],P[(i+1)%P.length]],l=len(B[0]-A[0],B[1]-A[1]);d=Math.max(d,((x-A[0])*(B[1]-A[1])-(y-A[1])*(B[0]-A[0]))/l)}return d};
export const gone=(x,y,z)=>{if(z<-.01)return .05;const w=(noise(x*160,y*160,4)-.5)*.0016,th=Math.atan2(x,z+.01)*.075;return Math.min(poly(th,y,[[.024,-.022],[.021,-.058],[.030,-.083],[.052,-.070],[.066,-.036],[.050,-.017]])+w,poly(th,y,[[-.036,.034],[-.050,.030],[-.058,.046],[-.044,.060],[-.030,.052]])+w)};
export function head(x,y,z){let d=head0(x,y,z);if(d>.02)return d;const c=crackAt(x,y,z),g=gone(x,y,z);d+=.0011*ss(.0011,.0001,c)*ss(-.16,-.09,y);d+=.0016*ss(.004,.0,g)*ss(-.002,.002,g);const hole=-Math.min(d+.0052,9);void hole;d=Math.max(d,-Math.max(g,-d-.0062));return Math.min(d,Math.max(skull(x*1.04,y,z),d-.02,g-.004))}

export function neck(x,y,z){const a=Math.abs(x);
 let d=cap(x,y,z,0,.445,.012,0,.30,-.016,.0405,.041); d=smin(d,cap(x,y,z,0,.41,.050,0,.30,.036,.0105,.0115),.014); // windpipe
 d=smin(d,ell(x,y,z,0,.386,.052,.0085,.0075,.0085),.007);
 d=smin(d,cap(a,y,z,.054,.47,.012,.034,.375,.032,.0092,.0078),.010); d=smin(d,cap(a,y,z,.034,.375,.032,.0125,.285,.054,.0076,.0052),.014); // sternocleidomastoid, straining
 d=smin(d,cap(a,y,z,.034,.375,.03,.042,.286,.042,.0045,.004),.016);
 d=smin(d,cap(a,y,z,.02,.395,-.03,.125,.236,-.026,.022,.024),.034);                           d=smin(d,ell(x,y,z,0,.318,.006,.078,.05,.046),.035); // the root of the neck, over everything that runs into it
 d=smin(d,ell(x,y,z,0,.172,-.006,.140,.138,.079),.035); d=smin(d,ell(a,y,z,.15,.225,-.012,.05,.05,.046),.04);
 d=smin(d,cap(a,y,z,.012,.281,.055,.075,.283,.047,.0074,.0062),.022); d=smin(d,cap(a,y,z,.075,.283,.047,.15,.268,.008,.0062,.0085),.024); // collarbones
 d=smax(d,-ell(a,y,z,.062,.306,.036,.028,.0095,.015),.02); d=smax(d,-ell(x,y,z,0,.291,.068,.0095,.0115,.0125),.008); d=smax(d,-ell(a,y,z,.075,.258,.076,.05,.012,.016),.016); // salt cellars, notch
 for(let i=0;i<4;i++)d-=.0022*Math.exp(-(((y-.245+i*.027+a*.09)/.0062)**2))*ss(.11,.05,a)*ss(.02,.05,z)*ss(.0,.02,a);  // ribs
 const yy=y-.36; d+=.0003*Math.sin(yy*420+a*60)*ss(.05,.02,Math.abs(yy))*ss(.0,.03,z)*ss(.04,.02,a); // drawn skin
 return d+(fbm(x*60,y*60,z*60,3)-.5)*.0022}
export const bust=(x,y,z)=>smin(head(x-HEAD[0],y-HEAD[1],z-HEAD[2]),neck(x,y,z),.018);

// ---- robe. chest space; arms modelled held out to the side by ARM radians
export const ARM=.8,SH=[.16,.235,0],UP=.27,FO=.26;
const prof=[[.30,.10,.07],[.26,.152,.082],[.18,.170,.098],[.08,.160,.098],[-.06,.146,.092],[-.12,.144,.094],[-.3,.166,.112],[-.6,.196,.138],[-.95,.232,.162],[-1.24,.262,.182]];
const at=y=>{let i=0;while(i<prof.length-2&&prof[i+1][0]>y)i++;const t=clamp((prof[i][0]-y)/(prof[i][0]-prof[i+1][0])),s=t*t*(3-2*t);return[mix(prof[i][1],prof[i+1][1],s),mix(prof[i][2],prof[i+1][2],s)]};
const ridge=t=>{const q=Math.sin(t),s=Math.sqrt(q*q+.035)-.187;return 1.0-s*(1.75-.65*s)};
export function armLocal(x,y,z){const s=x<0?-1:1,a=Math.abs(x)-SH[0],b=y-SH[1],c=Math.cos(ARM),n=Math.sin(ARM);return[a*c+b*n,-a*n+b*c,z,s]} // -y runs down the arm
export function robe(x,y,z){
 const[A,B]=at(y),a=Math.abs(x),th=Math.atan2(x,z); let q=len(x/A,z/B),d=(q-1)*Math.min(A,B); d=Math.max(d,y-.30);
 d=smin(d,cap(a,y,z,.05,.315,-.02,.155,.236,-.004,.036,.054),.04);
 const low=ss(-.1,-.5,y),hi=ss(-.14,.0,y),n=fbm(x*7+4,y*4,z*7,2)-.5;
 d-=low*mix(.012,.034,ss(-.3,-1.2,y))*(ridge(th*5.5+n*3.2+Math.sin(y*3)*.5)-.42)+low*.006*(ridge(th*13+n*6+y*2)-.4); // skirt falls in long folds
 d-=hi*ss(.26,.1,y)*.0085*(ridge((a*9+(y+.1)*22)*(1.05+n)+n*4+(x>0?.7:0))-.45);                   // pulled from shoulder to sash
 d-=hi*.004*(ridge((y*31-a*17)+n*8)-.45);
 {const s=y+.1;d-=.008*ss(.055,.045,Math.abs(s))-.0014*Math.sin(y*230+x*8)*ss(.05,.04,Math.abs(s))} // sash, wound flat
 // the collar: open at the throat, right side over left, the way only the dead are dressed
 const v=(y-.015)*.285,open=Math.min(v-a*1+.004,z+.03,y-.02); d=smax(d,open*1.6,.006); d=smax(d,-cap(x,y,z,0,.30,-.012,0,.45,.0,.060,.085),.012);
 // sleeves
 const[u,w,t]=armLocal(x,y,z),k=clamp(-w/(UP+FO)); {let r=len(u,t)-mix(.056,.072,k); r=Math.max(r,-w-(UP+FO-.045),w-.02); r-=.007*(ridge(Math.atan2(u,t)*3+w*24+n*6)-.45);
  let bag=len(Math.max(Math.abs(u)-.006,0),Math.max(-w-.485,.27+w,0),Math.max(-t-.135-.03*Math.sin(w*20),t-.0,0))-.044; bag=bag*.9-.007*(ridge(t*34+w*9+n*7)-.45); const s=smin(r,bag,.03);
  const hole=Math.max(-9,len(u/.034,(t+.07)/.13)-1)*.03; const mouth=Math.max(hole,w+.40); d=smin(d,smax(s,-mouth,.004),.026)}
 return d+(fbm(x*26,y*26,z*26,3)-.5)*.006}
export function collar(x,y,z){let d=9;const pts=o=>[[0,.350,-.066],[.050*o,.341,-.036],[.078*o,.302,.022],[.074*o,.235,.076],[.040*o,.12,.106],[-.024*o,.0,.106],[-.052*o,-.055,.092]];
 for(const o of[1,-1]){const p=pts(o),out=o<0?.0055:0;for(let i=0;i<p.length-1;i++){const A=p[i],B=p[i+1],dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],h=clamp(((x-A[0])*dx+(y-A[1])*dy+(z-A[2])*dz)/(dx*dx+dy*dy+dz*dz)),cx=A[0]+dx*h,cy=A[1]+dy*h,cz=A[2]+dz*h;let nx=cx*.9,ny=.03,nz=cz+.01;const l=len(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const ex=x-cx,ey=y-cy,ez=z-cz,dn=ex*nx+ey*ny+ez*nz-out*ss(0,3,i+h),dt=Math.sqrt(Math.max(0,ex*ex+ey*ey+ez*ez-(ex*nx+ey*ny+ez*nz)**2));
  d=smin(d,len(Math.max(dt-.019,0),Math.max(Math.abs(dn)-.0025,0))-.0042,.004)}}
 return d+(fbm(x*40,y*40,z*40,2)-.5)*.005}
export const cloth=(x,y,z)=>smin(robe(x,y,z),collar(x,y,z),.005);

// ---- hand and forearm. wrist at 0, fingers down -y, palm +z, thumb +x
export const LONG=1.65;
export const FING=[0,1,2,3,4].map(i=>{const th=i===4,L=(th?.035:.042+(i===1||i===2?.008:0))*LONG;return{x:th?.03:-.026+i*.0175,y:th?-.03:-.085,r:th?.7:(i-1.5)*.09,L}});
export function fingerLocal(i,x,y,z){const f=FING[i],a=x-f.x,b=y-f.y,c=Math.cos(f.r),s=Math.sin(f.r);return[a*c+b*s,-a*s+b*c,z]}
export function hand(x,y,z){
 let d=ell(x,y,z,0,-.05,.0,.033,.046,.0125); d=smin(d,ell(x,y,z,.020,-.034,.006,.0125,.025,.0105),.01);
 for(let i=0;i<4;i++){const f=FING[i];d=smin(d,cap(x,y,z,f.x*.45,-.006,-.004,f.x,f.y,-.0035,.0062,.0074),.008);d=smin(d,cap(x,y,z,f.x*.42,.0,-.0105,f.x,f.y+.004,-.0095,.0013,.0018),.0045);d=smin(d,sph(x,y,z,f.x,f.y,-.0045,.0082),.005)}
 let F=9;for(let i=0;i<5;i++){const f=FING[i],[u,v,w]=fingerLocal(i,x,y,z),L=f.L,k=i===4?1.12:i===3?.88:1;let q=cap(u,v,w,0,.004,0,0,-L*.5,0,.0076*k,.0057*k);q=smin(q,cap(u,v,w,0,-L*.5,0,0,-L,0,.0057*k,.0066*k),.004);q=smin(q,ell(u,v,w,0,-L,-.0012,.0080*k,.0072*k,.0077*k),.004);q=smin(q,cap(u,v,w,0,-L,0,0,-L*1.45,.0004,.0062*k,.0049*k),.004);q=smin(q,ell(u,v,w,0,-L*1.45,-.0008,.0063*k,.006*k,.006*k),.004);q=smin(q,cap(u,v,w,0,-L*1.45,0,0,-L*1.86,.0008,.005*k,.0042*k),.004);
  q+=.00014*Math.sin(v*2600)*(Math.exp(-(((v+L)/.006)**2))+Math.exp(-(((v+L*1.45)/.005)**2)));
  const n=Math.max(len(u,(w+.0098+(v+L*1.86)*-.12))-.0105*.45-.0,Math.abs(v+L*1.93)-.0135); q=smin(q,ell(u,v,w,0,-L*1.93,-.0028,.0040*k,.0145,.0016),.0012); F=smin(F,q,.0022)}
 d=smin(d,F,.007);
 d=smin(d,cap(x,y,z,-.010,.0,-.002,-.013,.27,-.004,.0145,.023),.014); d=smin(d,cap(x,y,z,.011,.0,.0,.012,.27,.002,.0135,.022),.014); d=smin(d,sph(x,y,z,-.018,.012,-.008,.0078),.008); // two bones, one knob
 for(const s of[-1,0,1])d=smin(d,cap(x,y,z,s*.005,-.012,.0085,s*.009,.12,.0145,.0014,.002),.006);  // wrist tendons
 d-=.0011*Math.exp(-(((x-.006*Math.sin(y*46)-.004)/.0022)**2))*ss(-.0,-.006,z)*ss(-.08,-.02,y)*ss(.2,.05,y); // a vein
 return d+(fbm(x*110,y*110,z*110,2)-.5)*.0012}
