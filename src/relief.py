import json,numpy as np; from PIL import Image,ImageDraw; from scipy import ndimage as N; from skimage import measure
S=2.6; X0,Y0,X1,Y1=150,-10,610,470; W,H=int((X1-X0)*S),int((Y1-Y0)*S)
polys=json.load(open('polys.json')); im=Image.new('L',(W*2,H*2)); d=ImageDraw.Draw(im); t=lambda r:[((x-X0)*S*2,(y-Y0)*S*2) for x,y in r]
for f in polys:
    for p in f: d.polygon(t(p[0]),fill=255)
land=np.asarray(im.resize((W,H),Image.LANCZOS))/255.; L=land>.5
din=N.distance_transform_edt(L)/S; dout=N.distance_transform_edt(~L)/S
yy,xx=np.mgrid[0:H,0:W]; X=xx/S+X0; Y=yy/S+Y0; rng=np.random.default_rng(1979)
def noise(cell):
    g=rng.standard_normal((int(H/cell)+4,int(W/cell)+4)); z=N.zoom(g,cell,order=3)[:H,:W]; return z/z.std()
wx=noise(30)*2.2; wy=noise(30)*2.2; E=np.zeros((H,W))
for x,y,h in json.load(open('peaks.json')):
    q=np.hypot(X-x+wx,Y-y+wy); E=np.maximum(E,h*np.exp(-(q/9)**1.35))+ .22*h*np.exp(-(q/17)**2)*(h>0)
rid=lambda c:1-np.abs(noise(c)).clip(0,2)/2
R=.5*rid(22)+.3*rid(11)+.2*rid(5.5)
E=E*(.45+.95*R)+190*R; E*=1-np.exp(-(din/5.5)**1.3); E*=L
for x,y,a,b,r in json.load(open('lakes.json')): pass
E=N.gaussian_filter(E,1.0); gy,gx=np.gradient(E/95.)
n=1/np.sqrt(gx**2+gy**2+1); sh=(gx*.62+gy*.62+.62)*n; sh=np.clip(sh,0,1.35)      # light from the north-west
# ink and paper
v=.20+.62*sh; v+=.05*np.clip(E/2600,0,1); fib=N.gaussian_filter(rng.standard_normal((H,W)),(0.5,5)); fib/=fib.std(); bl=noise(75)
v=v*(1+.045*fib)*(1+.07*bl)*(.78+.22*np.clip(din/7,0,1))
v=np.clip(v,0,1)
lo=np.array([24,25,27]);mid=np.array([112,102,86]);hi=np.array([204,188,156])
c=np.where(v[...,None]<.5,lo+(mid-lo)*(v[...,None]/.5),mid+(hi-mid)*((v[...,None]-.5)/.5))
snow=np.clip((E-1750)/900,0,1)[...,None]*np.clip(sh,0,1)[...,None]*.55; c=c*(1-snow)+np.array([222,222,216])*snow
lk=np.zeros((H,W))
for x,y,a,b,r in json.load(open('lakes.json')):
    u=(X-x)*np.cos(r)+(Y-y)*np.sin(r); w=-(X-x)*np.sin(r)+(Y-y)*np.cos(r); lk=np.maximum(lk,np.clip((1-np.hypot(u/(a*.55),w/(b*.55)))*5,0,1))
c=c*(1-lk[...,None])+np.array([14,20,32])*lk[...,None]
A=N.maximum_filter(land,5)*255
rgb=c.copy(); idx=N.distance_transform_edt(~L,return_distances=False,return_indices=True); rgb=rgb[idx[0],idx[1]]
Image.fromarray(np.dstack([rgb,A]).clip(0,255).astype('uint8')).save('relief.webp',quality=62,alpha_quality=40,method=6)
def lines(F,levels,tol,mn):
    out=[]
    for l in levels:
        s=''
        for c in measure.find_contours(F,l):
            if len(c)<mn: continue
            c=measure.approximate_polygon(c,tol*S); p=[(round(x/S+X0,1),round(y/S+Y0,1)) for y,x in c]; s+='M%g %g'%p[0]; q=p[0]
            for a in p[1:]: s+=('l%g %g'%(round(a[0]-q[0],1),round(a[1]-q[1],1))).replace(' -','-'); q=a
        out.append(s)
    return out
Es=N.gaussian_filter(E,2.6); G=N.gaussian_filter(np.pad(dout,0),2.2)
o={'hills':lines(Es,[350,750,1200,1700,2300],.24,46),'sea':lines(G,[3,6.5,11,17],.22,40)}; json.dump(o,open('lines.json','w'))
print(len(json.dumps(o)),[len(x) for k in o.values() for x in k]); 
bg=Image.new('RGBA',(W,H),(13,18,31,255)); r=Image.open('relief.webp'); bg.alpha_composite(r); bg.convert('RGB').save('/tmp/kk.jpg',quality=90)
