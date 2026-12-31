// What Shino is made of: river-white skin gone thin, the bones under it, and the white clothes pilgrims wear because they are also what you are buried in.
import * as THREE from 'three';
import { KIT } from './skinkit.js';
import { draw } from './textures.js';
import { vec } from './sculpt.js';
// what every pilgrim wears written down the back
let ink = null; const inkTex = () => ink ||= draw(256, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 168px Brush, "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif'; [...'同行二人'].forEach((c, i) => g.fillText(c, w / 2, 130 + i * 250)); }, false);
const E = (k, s) => KIT.replaceAll('EDGE', k) + PALE + s;
const PALE = `
  #define DROWN(W0) { vec3 k=mix(vec3(.43,.47,.47),vec3(.29,.345,.365),smoothstep(.36,.62,n1.r)); k=mix(k,vec3(.225,.20,.245),smoothstep(.50,.70,n1.g)*.65); k=mix(k,vec3(.075,.105,.16),ln(nz(Pt*3.3+.2).g-.5,.022)*smoothstep(.42,.60,n1.b)*.65); k=mix(k,vec3(.155,.165,.095),smoothstep(.58,.74,n2.b+n1.b*.15)*.5); k*=.84+.32*n3.r; k=mix(k,k*.45,(.6-ao)*.9); float wt=smoothstep(.38,.62,n1.g); LAY(k,mix(.50,.20,wt),.35+.6*wt,n3.g*.0005,W0) }
  #define RAW(W0) { vec3 k=mix(vec3(.120,.044,.046),vec3(.044,.022,.026),n2.g); k=mix(k,vec3(.20,.165,.13),smoothstep(.60,.75,n3.b)*.5); LAY(k,.32,.55,n2.r*.0009,W0) }
  #define SHROUD(W0) { float th=cl.g; vec3 k=mix(vec3(.56,.57,.56),vec3(.37,.385,.37),smoothstep(.36,.62,n1.r)); float soak=clamp(smoothstep(1.15,.55,vRP.y+(n2.r-.5)*.35),0.,1.); k=mix(k,vec3(.150,.155,.110),smoothstep(.50,.70,n1.g+soak*.14)*(.18+.55*soak)); k=mix(k,vec3(.055,.045,.034),smoothstep(.70,.42,vRP.y+n2.g*.22)*.5); k*=.52+.85*th; k*=mix(1.,.62,soak*.7); LAY(k,mix(.93,.55,soak),soak*.25,(th*.0010+n2.b*.0018),W0) }
`;
const F = {
  head: H => E('0.', ` vec3 hp=vRP-${vec(H.HEAD)}; float bn=smoothstep(.4,.7,vMa.y), raw=smoothstep(.25,.75,vMa.z), lip=smoothstep(.1,.42,vMa.w), inn=smoothstep(.6,.85,vMa.w), root=smoothstep(.2,.55,vMb.x+(nz(vec2(P.x*70.,vRP.y*1.1)).b-.5)*.5)*step(.02,vMb.x), cr=smoothstep(.4,.6,vMb.z);
    DROWN(1.) c*=mix(vec3(1.),vec3(.24,.20,.27),vMb.y*.9); c*=mix(vec3(1.),vec3(.52,.53,.55),smoothstep(.52,.68,nz(vec2(P.x*11.,vRP.y*.55)).g)*.6); { float br=smoothstep(1.50,1.44,vRP.y)*smoothstep(1.30,1.36,vRP.y); c=mix(c,vec3(.135,.050,.085),br*smoothstep(.35,.60,n1.b+n2.r*.3)*.75); }
    c=mix(c,mix(vec3(.085,.060,.095),vec3(.03,.022,.035),n2.r),lip*.85); RAW(raw) BONE(bn) LAY(vec3(.010,.0105,.0125),.95,0.,0.,root*(1.-raw)*(1.-cr)) c=mix(c,vec3(.012,.006,.008),inn*(1.-bn)*.9); SHROUD(cr) DONE gRim=1.-root*(1.-cr); gThin=.5*(1.-bn)*(1.-cr); gSoak=vec3(.32,.24,.22);`),
  torso: () => E('vMb.w', ` float bn=smoothstep(.4,.6,vMa.y), sk=smoothstep(.4,.6,vMa.z), co=smoothstep(.4,.6,vMa.w), be=smoothstep(.4,.6,vMb.x), bl=smoothstep(.4,.6,vMb.y); LAY(vec3(.020,.010,.012),.7,.2,0.,1.) DROWN(sk) RAW(sk*smoothstep(.2,.8,vMb.z)) BONE(bn) SHROUD(co) SHROUD((1.-max(max(co,bn),max(sk,max(be,bl))))*step(vRP.z,0.)*smoothstep(.25,.45,ao)) SHROUD(bl) c*=mix(1.,.72,bl);
    { vec2 q=vec2((vRP.x-.078)/.105+.5,(vRP.y-.965)/.33); float t=texture2D(tInk,q).r*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.)*step(.02,vRP.z); c=mix(c,vec3(.018,.016,.018),t*co*smoothstep(.75,.45,n2.g+n1.b*.2)*.92); } { vec3 k=mix(vec3(.060,.022,.012),vec3(.028,.012,.009),n2.r); LAY(k,.25,.7,0.,be) } BLOOD(co*smoothstep(.52,.66,n1.b+n2.g*.2)*smoothstep(1.02,1.25,vRP.y)*step(0.,vRP.z)*.4) DONE gThin=.3*sk;`),
  arm: () => E('vMb.x', ` float bn=smoothstep(.4,.6,vMa.y), sl=smoothstep(.4,.6,vMa.z); DROWN(1.) RAW(smoothstep(.2,.8,vMa.w)) BONE(bn) SHROUD(sl) DONE gThin=.4*(1.-sl)*(1.-bn);`),
  leg: () => E('vMb.y', ` float bn=smoothstep(.4,.6,vMa.y), tr=smoothstep(.4,.6,vMa.z), wr=smoothstep(.4,.6,vMa.w); DROWN(1.) RAW(smoothstep(.2,.8,vMb.x)) BONE(bn) SHROUD(max(tr,wr)) c=mix(c,vec3(.040,.034,.024),smoothstep(.40,.02,vRP.y+n1.b*.3-.12)*.72); DONE gThin=.4*(1.-max(tr,wr))*(1.-bn);`),
  hand: () => E('vMa.w', ` DROWN(1.) c=mix(c,vec3(.21,.19,.24),smoothstep(-.10,-.20,vRP.y)*.7); { vec3 k=vec3(.060,.052,.040); LAY(k,.35,.4,0.,smoothstep(.35,.7,vMa.z)) } RAW(smoothstep(.3,.7,vMa.y)) DONE gThin=.6; gSoak=vec3(.32,.22,.2);`),
};
export function SHINO(T, level, hide, H) { const o = { uniforms: { tMap: { value: T.cloth.map }, tInk: { value: inkTex() } }, head: 'uniform sampler2D tInk;' }, out = {}; for (const k in F) out[k] = hide('shino_' + k, F[k](H), level, { ...o, side: k === 'hand' || k === 'head' ? THREE.FrontSide : THREE.DoubleSide }); return out; }
