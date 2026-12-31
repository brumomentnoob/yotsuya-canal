export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}, smax=(a,b,k)=>-smin(-a,-b,k);
export const len=Math.hypot;
export const sph=(x,y,z,cx,cy,cz,r)=>Math.sqrt((x-cx)**2+(y-cy)**2+(z-cz)**2)-r;
export const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{x-=cx;y-=cy;z-=cz;const k0=Math.sqrt((x/rx)**2+(y/ry)**2+(z/rz)**2),k1=Math.sqrt((x/rx/rx)**2+(y/ry/ry)**2+(z/rz/rz)**2);return k1<1e-6?-Math.min(rx,ry,rz):k0*(k0-1)/k1};
export const cap=(x,y,z,ax,ay,az,bx,by,bz,ra,rb=ra)=>{const px=x-ax,py=y-ay,pz=z-az,dx=bx-ax,dy=by-ay,dz=bz-az,h=clamp((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz));return Math.sqrt((px-dx*h)**2+(py-dy*h)**2+(pz-dz*h)**2)-(ra+(rb-ra)*h)};
const H=(i,j,k)=>{let n=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,2147483647>>>3)|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
export const noise=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);x-=i;y-=j;z-=k;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);const a=(q,w)=>mix(H(i,q,w),H(i+1,q,w),x);return mix(mix(a(j,k),a(j+1,k),y),mix(a(j,k+1),a(j+1,k+1),y),z)};
export const fbm=(x,y,z,o=3)=>{let a=.5,s=0,n=0;while(o--){s+=a*noise(x,y,z);n+=a;a*=.5;x=x*2.03+7;y=y*2.03+3;z=z*2.03+1}return s/n};
/** surface nets over a narrow band; then slide every vertex onto the surface */
export function mesh(f,b,h,eps=h*.4){
 const n=[0,1,2].map(i=>Math.ceil((b[i+3]-b[i])/h)+1),[nx,ny,nz]=n,V=new Float32Array(nx*ny*nz).fill(9),B=6;
 for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const d=f(b[0]+(i+B/2)*h,b[1]+(j+B/2)*h,b[2]+(k+B/2)*h);const far=Math.abs(d)>B*h*1.75;
  for(let c=k;c<Math.min(nz,k+B);c++)for(let q=j;q<Math.min(ny,j+B);q++)for(let a=i;a<Math.min(nx,i+B);a++)V[a+nx*(q+ny*c)]=far?d:f(b[0]+a*h,b[1]+q*h,b[2]+c*h)}
 let P=[];const id=new Int32Array(nx*ny*nz).fill(-1),at=(i,j,k)=>i+nx*(j+ny*k);
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let m=0;const v=[];for(let c=0;c<8;c++){const d=V[at(i+(c&1),j+(c>>1&1),k+(c>>2))];v.push(d);if(d<0)m|=1<<c}if(m===0||m===255)continue;let x=0,y=0,z=0,q=0;
  for(let a=0;a<8;a++)for(const e of[1,2,4]){if(a&e)continue;const c=a|e;if((v[a]<0)===(v[c]<0))continue;const t=v[a]/(v[a]-v[c]);x+=(a&1)+(e===1?t:0);y+=(a>>1&1)+(e===2?t:0);z+=(a>>2)+(e===4?t:0);q++}
  id[at(i,j,k)]=P.length/3;P.push(b[0]+(i+x/q)*h,b[1]+(j+y/q)*h,b[2]+(k+z/q)*h)}
 const I=[];const quad=(a,b,c,d,s)=>{if(a<0||b<0||c<0||d<0)return;s?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=V[at(i,j,k)]<0;
  if(s!==V[at(i+1,j,k)]<0)quad(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j,k)],id[at(i,j-1,k)],s);
  if(s!==V[at(i,j+1,k)]<0)quad(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k)],id[at(i,j,k-1)],s);
  if(s!==V[at(i,j,k+1)]<0)quad(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i,j,k)],id[at(i-1,j,k)],s)}
 const N=new Float32Array(P.length);P=Float32Array.from(P);
 for(let i=0;i<P.length;i+=3){let x=P[i],y=P[i+1],z=P[i+2],gx,gy,gz;for(let r=0;r<4;r++){gx=f(x+eps,y,z)-f(x-eps,y,z);gy=f(x,y+eps,z)-f(x,y-eps,z);gz=f(x,y,z+eps)-f(x,y,z-eps);const l=len(gx,gy,gz)||1;if(r<3){let d=f(x,y,z)/(l/(2*eps));d=clamp(d,-h*.5,h*.5);x-=gx/l*d;y-=gy/l*d;z-=gz/l*d}else{N[i]=gx/l;N[i+1]=gy/l;N[i+2]=gz/l}}P[i]=x;P[i+1]=y;P[i+2]=z}
 return{P,N,I:Uint32Array.from(I)}
}
/** throw away triangles whose three corners fail keep() and compact */
export function cull(m,keep){const n=m.P.length/3,k=new Uint8Array(n);for(let i=0;i<n;i++)k[i]=keep(m.P[i*3],m.P[i*3+1],m.P[i*3+2])?1:0;const I=[];for(let i=0;i<m.I.length;i+=3)if(k[m.I[i]]||k[m.I[i+1]]||k[m.I[i+2]])I.push(m.I[i],m.I[i+1],m.I[i+2]);m.I=Uint32Array.from(I);return m}
export const ao=(f,P,N,i,r=[.004,.01,.022,.045])=>{let o=0,w=1,s=0;for(const d of r){const v=f(P[i]+N[i]*d,P[i+1]+N[i+1]*d,P[i+2]+N[i+2]*d);o+=w*clamp((d-v)/d,0,1);s+=w;w*=.85}return clamp(1-o/s*1.15)};
import{writeFileSync}from'fs';
/** quick software picture, orthographic. views: [yaw,...] */
export function shot(file,list,{c=[0,0,0],s=.3,w=420,h=520,yaws=[0,.7,1.57],pitch=0,light=[-.5,.55,.65],col}={}){
 const W=w*yaws.length,buf=Buffer.alloc(W*h*3,40);yaws.forEach((yaw,vi)=>{const zb=new Float32Array(w*h).fill(-1e9),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),k=h/s,T=(x,y,z)=>{const X=x*cy-z*sy,Z=x*sy+z*cy;return[X,y*cp-Z*sp,y*sp+Z*cp]};const ll=len(...light);
  for(const m of list){const n=m.P.length/3,X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n),L=new Float32Array(n*3);for(let i=0;i<n;i++){const[a,b,d]=T(m.P[i*3]-c[0],m.P[i*3+1]-c[1],m.P[i*3+2]-c[2]);X[i]=w/2+a*k;Y[i]=h/2-b*k;Z[i]=d;const q=T(m.N[i*3],m.N[i*3+1],m.N[i*3+2]);const df=Math.max(0,(q[0]*light[0]+q[1]*light[1]+q[2]*light[2])/ll),rim=Math.max(0,q[0]*.9+q[2]*-.2)*.35,A=m.ao?m.ao[i]:1,b0=(.08+.85*df+rim)*(.25+.75*A);const cc=m.col?[m.col[i*3],m.col[i*3+1],m.col[i*3+2]]:[.8,.8,.78];for(let e=0;e<3;e++)L[i*3+e]=b0*cc[e]}
   for(let t=0;t<m.I.length;t+=3){const a=m.I[t],b=m.I[t+1],d=m.I[t+2],ar=(X[b]-X[a])*(Y[d]-Y[a])-(X[d]-X[a])*(Y[b]-Y[a]);if(!m.two&&ar>=0||ar===0)continue;const x0=Math.max(0,Math.floor(Math.min(X[a],X[b],X[d]))),x1=Math.min(w-1,Math.ceil(Math.max(X[a],X[b],X[d]))),y0=Math.max(0,Math.floor(Math.min(Y[a],Y[b],Y[d]))),y1=Math.min(h-1,Math.ceil(Math.max(Y[a],Y[b],Y[d])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const u=((X[b]-x)*(Y[d]-y)-(X[d]-x)*(Y[b]-y))/ar,v=((X[d]-x)*(Y[a]-y)-(X[a]-x)*(Y[d]-y))/ar,q=1-u-v;if(u<-1e-4||v<-1e-4||q<-1e-4)continue;const z=u*Z[a]+v*Z[b]+q*Z[d];if(z<=zb[y*w+x])continue;zb[y*w+x]=z;for(let e=0;e<3;e++)buf[(y*W+vi*w+x)*3+e]=255*Math.pow(clamp(u*L[a*3+e]+v*L[b*3+e]+q*L[d*3+e]),.45)}}}});
 writeFileSync(file,Buffer.concat([Buffer.from(`P6\n${W} ${h}\n255\n`),buf]))}
