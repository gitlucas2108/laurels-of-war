# Escultura por funções de distância: formas suaves somadas e subtraídas, sem modelo de terceiros.
import numpy as np
def grid(lo, hi, h):
    ax=[np.arange(lo[i],hi[i]+h,h,dtype=np.float32) for i in range(3)]
    return np.meshgrid(*ax,indexing='ij')
def ell(P,c,r,rot=None):
    x,y,z=P[0]-c[0],P[1]-c[1],P[2]-c[2]
    if rot is not None:   # giro em torno de x (graus)
        a=np.radians(rot); y,z=y*np.cos(a)+z*np.sin(a),-y*np.sin(a)+z*np.cos(a)
    k0=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2); k1=np.sqrt((x/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2)+1e-9
    return k0*(k0-1)/k1
def cap(P,a,b,ra,rb):
    a=np.array(a,np.float32); b=np.array(b,np.float32); d=b-a
    t=np.clip(((P[0]-a[0])*d[0]+(P[1]-a[1])*d[1]+(P[2]-a[2])*d[2])/float(d@d),0,1)
    return np.sqrt((P[0]-a[0]-t*d[0])**2+(P[1]-a[1]-t*d[1])**2+(P[2]-a[2]-t*d[2])**2)-(ra+(rb-ra)*t)
def add(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*0.25
def cut(a,b,k): return -add(-a,b,k)
def both(f,P,*a,**k):  # espelha em x
    Q=(np.abs(P[0]),P[1],P[2]); return f(Q,*a,**k)
