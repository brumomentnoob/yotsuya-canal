// Bark, moss, broken heartwood, and a light that is not a fire.
import * as THREE from 'three';
const WOOD = `
  vec3 N0=normalize(vRN),aN=abs(N0); vec2 P=aN.x>aN.z?vRP.zy:vRP.xy; vec4 n1=nz(P*2.1+vRP.z*.3),n2=nz(P*vec2(13.,5.)+.3),n3=nz(P*vec2(46.,15.)+.7); vec4 bk=texture2D(tMap,P*vec2(3.2,1.9)); float ao=vMa.x,up=N0.y,grain=smoothstep(.30,.70,n2.r*.6+n3.g*.5-.05);
  vec3 c=mix(vec3(.062,.046,.035),vec3(.165,.138,.110),grain); c=mix(c,c*vec3(.72,.70,.74),smoothstep(.42,.62,n1.g)); c*=.55+1.1*bk.g; c=mix(c,vec3(.20,.185,.165),smoothstep(.3,.85,vMb.x)*.55); // dry ridges
  float lichen=smoothstep(.60,.68,nz(P*7.+.1).b)*smoothstep(.45,.6,n1.b); c=mix(c,vec3(.23,.25,.205)*(.7+.6*n3.r),lichen*.7);
  float mo=smoothstep(.10,.70,up+(n1.r-.5)*1.5+(n2.b-.5)*.8)*smoothstep(.35,.62,n1.r+.12)*smoothstep(.2,.7,ao); vec3 ms=mix(vec3(.030,.050,.014),vec3(.095,.125,.034),n3.r); c=mix(c,ms,mo*.92);
  c=mix(c,vec3(.022,.017,.013),smoothstep(.50,.66,n1.b+(.5-ao)*.6)*.65); // where water has run
  float heartw=smoothstep(.3,.7,vMa.y); c=mix(c,mix(vec3(.46,.33,.18),vec3(.24,.14,.07),smoothstep(.3,.7,nz(P*vec2(60.,8.)).r)),heartw);
  c*=mix(vec3(.12,.11,.12),vec3(1.),smoothstep(0.,.85,ao)); float g=smoothstep(.15,.85,vMa.z); c*=1.-g*.75; diffuseColor.rgb=c;
  vec4 dr=nz(P*1.7+vec2(uTime*.012,-uTime*.021)),ds=nz(P*3.9-vec2(uTime*.008,uTime*.017)); float smoke=smoothstep(.30,.72,dr.r*.6+ds.g*.45); gGlow=vec3(.07,.27,.62)*g*(.05+.80*smoke*smoke)*uHeart*mix(1.,.40,smoothstep(1.55,1.62,vRP.y)); gGlow+=vec3(.05,.20,.50)*smoothstep(.55,.10,ao)*smoothstep(.55,.0,length((vRP-vec3(0.,1.265,.08))*vec3(1.6,1.2,1.4)))*uHeart*.55;
  gRough=mix(.93,.55,smoothstep(.5,.66,n1.b)*(1.-mo)); gCoat=smoothstep(.55,.70,n1.b)*.28*(1.-mo); gRim=1.-mo*.4; gH=(n3.g*.0016+grain*.0030)*(1.-heartw*.6)+mo*n3.r*.0022;`;
/** heart: a uniform, how hard the light in its chest is beating */
export function BARK(T, level, hide, heart) { return { wood: hide('treeWood', WOOD, level, { uniforms: { tMap: { value: T.bark.map }, uHeart: heart }, head: 'uniform float uHeart;', soak: false, rim: .8, side: THREE.DoubleSide }), hand: hide('treeHand', WOOD.replace('smoothstep(.3,.7,vMa.y)', '0.').replace('smoothstep(.15,.85,vMa.z)', '0.').replace('vMb.x', 'vMa.w'), level, { uniforms: { tMap: { value: T.bark.map }, uHeart: heart }, head: 'uniform float uHeart;', soak: false, rim: .8 }) }; }
