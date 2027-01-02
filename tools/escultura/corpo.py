# Esculpe as partes do corpo, simplifica em dois níveis e pinta o rosto. Tudo próprio: nenhum modelo de terceiros.
# Uso: blender -b --factory-startup -P tools/escultura/corpo.py
import sys,os,base64; AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI)
import bpy,bmesh,numpy as np,openvdb as vdb
from formas import *
from cabeca import head
SAIDA=os.path.join(AQUI,'..','..','src','render')
K,Y0=1.07,1.505                                   # escala e altura da cabeça no boneco do jogo
def cabeca(P): return head((P[0]/K,(P[1]-Y0)/K,P[2]/K))*K
def tronco(P,veste=0.0):
    x,y,z=P; k=.05
    d=ell(P,(0,1.235,-.004),(.158,.165,.108))                                   # caixa torácica
    d=add(d,ell(P,(0,1.02,.002),(.142,.150,.104)),.07)                          # ventre
    d=add(d,ell(P,(0,.90,-.004),(.158,.10,.118)),.06)                           # quadril
    d=add(d,both(cap,P,(.150,1.385,-.012),(.035,1.45,-.022),.044,.050),k)       # ombro e trapézio
    d=add(d,both(ell,P,(.182,1.352,-.004),(.052,.062,.056)),.045)               # deltoide
    d=add(d,both(ell,P,(.130,1.235,-.045),(.056,.120,.058)),.05)                # dorsal
    if veste<=0:
        d=add(d,both(ell,P,(.078,1.292,.080),(.082,.056,.036),-8),.022)         # peitoral
        d=cut(d,cap(P,(0,1.345,.130),(0,1.235,.132),.006,.006),.022)
        for yy,w in ((1.178,.034),(1.122,.034),(1.064,.032)): d=add(d,both(ell,P,(.034,yy,.092),(w,.027,.022)),.014) # abdome
        d=cut(d,cap(P,(0,1.21,.122),(0,1.00,.118),.004,.004),.014)
        d=cut(d,ell(P,(0,1.028,.112),(.006,.008,.010)),.006)
        d=add(d,both(cap,P,(.118,1.19,.052),(.098,1.03,.066),.026,.022),.024)   # oblíquo
        d=add(d,both(cap,P,(.022,1.405,.050),(.150,1.418,.030),.010,.011),.018) # clavícula
        d=cut(d,cap(P,(0,1.40,-.125),(0,1.0,-.112),.007,.007),.030)             # sulco das costas
        d=add(d,both(ell,P,(.080,1.300,-.090),(.050,.070,.024)),.03)            # escápula
    else: d=add(d,both(ell,P,(.075,1.285,.070),(.085,.062,.034)),.05)-veste
    d=add(d,cap(P,(0,1.42,-.016),(0,1.475,-.014),.056,.052),.04)
    return np.maximum(d,.84-y)
def punho(P): # mão direita fechada em torno de z; centro da pega na origem
    d=ell(P,(.012,.022,0),(.022,.030,.040))
    for i,zz in enumerate((-.031,-.0105,.0105,.031)):
        r=.0112-.0012*(i==0); q=[(.030,.030),(.036,-.006),(.016,-.030),(-.013,-.021)]; f=None
        for a,b in zip(q,q[1:]): e=cap(P,(*a,zz),(*b,zz),r,r*.95); f=e if f is None else np.minimum(f,e)
        d=add(d,f,.006)
    t=np.minimum(cap(P,(.006,.040,.036),(-.020,.012,.044),.0135,.0125),cap(P,(-.020,.012,.044),(-.004,-.016,.046),.0125,.0105))
    return add(d,t,.008)
def braco_dir(P):
    X=(P[0]-.243,P[1],P[2])
    d=add(cap(X,(-.016,1.385,0),(-.002,1.19,-.002),.050,.041),ell(X,(-.004,1.345,0),(.056,.075,.057)),.03) # deltoide
    d=add(d,ell(X,(-.002,1.265,.018),(.040,.072,.036)),.025); d=add(d,ell(X,(0,1.275,-.024),(.040,.080,.032)),.025) # bíceps, tríceps
    d=add(d,cap(X,(0,1.18,-.004),(0,1.145,-.004),.038,.036),.03)
    d=add(d,cap(X,(0,1.14,0),(.004,.925,0),.040,.0235),.03); d=add(d,ell(X,(.008,1.085,.006),(.043,.072,.040)),.025)
    d=add(d,ell(X,(.004,.915,0),(.023,.040,.030)),.02)
    return add(d,punho((P[0]-.245,P[1]-.858,P[2])),.018)
def braco_esq(P): # já dobrado, com o punho na empunhadura do escudo
    d=add(cap(P,(-.232,1.385,0),(-.252,1.175,-.008),.050,.040),ell(P,(-.236,1.345,0),(.056,.075,.057)),.03)
    d=add(d,ell(P,(-.243,1.27,.020),(.039,.070,.036)),.025); d=add(d,ell(P,(-.246,1.275,-.026),(.039,.080,.032)),.025)
    d=add(d,ell(P,(-.260,1.112,-.020),(.036,.036,.036)),.03); d=add(d,cap(P,(-.260,1.110,.010),(-.234,1.100,.185),.041,.024),.03)
    d=add(d,ell(P,(-.257,1.105,.060),(.041,.043,.070)),.025)
    return add(d,punho((-(P[0]+.230),-(P[2]-.250),P[1]-1.10)),.018)
def perna(P): # direita do boneco (x negativo é a outra, espelhada)
    X=(P[0]-.103,P[1],P[2])
    d=cap(X,(-.006,.80,0),(0,.50,.006),.076,.055); d=add(d,ell(X,(.004,.68,.026),(.064,.130,.056)),.035); d=add(d,ell(X,(-.004,.66,-.030),(.058,.130,.046)),.03)
    d=add(d,both(ell,X,(.026,.525,.030),(.026,.050,.030)),.022)
    d=add(d,ell(X,(0,.462,.034),(.030,.034,.028)),.018)                          # patela
    d=add(d,cap(X,(0,.45,.000),(0,.12,-.012),.046,.029),.03)
    d=add(d,ell(X,(-.018,.325,-.036),(.036,.090,.040)),.022); d=add(d,ell(X,(.020,.340,-.032),(.034,.085,.036)),.022) # panturrilha
    d=cut(d,ell(X,(0,.46,-.066),(.030,.030,.018)),.02)
    d=add(d,cap(X,(0,.18,-.040),(0,.075,-.048),.012,.013),.022)                  # tendão
    d=add(d,both(ell,X,(.030,.088,-.008),(.012,.015,.015)),.014)                 # tornozelo
    d=add(d,ell(X,(0,.036,-.044),(.031,.036,.034)),.025)                         # calcanhar
    d=add(d,cap(X,(0,.080,.000),(.008,.030,.120),.034,.024),.035); d=add(d,ell(X,(.006,.024,.110),(.042,.022,.048)),.02)
    for i in range(5): d=add(d,cap(X,(-.026+i*.017,.018,.135),(-.026+i*.0175,.014,.180-.007*i-(.004 if i==0 else 0)),.0135 if i==0 else .010,.011 if i==0 else .008),.007)
    return np.maximum(d,.002-P[1])

def grad(f,p,e=.0008):
    g=np.stack([f(tuple(p[:,j]+(e if j==i else 0) for j in range(3)))-f(tuple(p[:,j]-(e if j==i else 0) for j in range(3))) for i in range(3)],1)
    return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
def sombra(f,p,n,hs=(.006,.014,.030)): # dobras e sulcos: quão perto a própria superfície volta
    s=0
    for h,w in zip(hs,(.35,.35,.30)): q=p+n*h; s=s+w*np.clip(f(tuple(q[:,i] for i in range(3)))/h,0,1)
    return s
def malha(f,lo,hi,h):
    P=grid(lo,hi,h); g=vdb.FloatGrid(); g.copyFromArray(f(P).astype(np.float32)); p,t,q=g.convertToPolygons(isovalue=0.0)
    m=bpy.data.meshes.new('m'); m.from_pydata((p*h+np.array(lo)).tolist(),[],q.tolist()+t.tolist()); m.update(); o=bpy.data.objects.new('m',m); bpy.context.collection.objects.link(o); return o
def reduz(o,tris,peso=None):
    c=o.copy(); c.data=o.data.copy(); bpy.context.collection.objects.link(c)
    m=c.modifiers.new('t','TRIANGULATE'); d=c.modifiers.new('d','DECIMATE'); n=sum(len(p.vertices)-2 for p in c.data.polygons); d.ratio=tris/n; d.use_collapse_triangulate=True
    if peso is not None:
        g=c.vertex_groups.new(name='p'); co=np.array([v.co[:] for v in c.data.vertices]); w=peso(co)
        for k in range(11): g.add(np.nonzero(np.round(w*10)==k)[0].tolist(),k/10,'REPLACE')
        d.vertex_group='p'; d.vertex_group_factor=1.0
    e=c.evaluated_get(bpy.context.evaluated_depsgraph_get()); s=e.to_mesh(); s.calc_loop_triangles()
    v=np.array([q.co[:] for q in s.vertices]); t=np.array([q.vertices[:] for q in s.loop_triangles]); e.to_mesh_clear(); bpy.data.objects.remove(c); return v,t
# Coordenada da textura: ângulo em torno do eixo vertical, com a frente no meio. No rosto, a frente ocupa mais espaço.
def volta(p,cx,cz): return np.arctan2(p[:,0]-cx,p[:,2]-cz)/np.pi
def abre(a): t=np.abs(a); return .5+.5*np.sign(a)*(1.9*t-.9*t*t)
VLO,VHI=1.405,1.775
def grava(nome,f,v,t,uv,forca=1.0):
    n=grad(f,v); s=1-forca*(1-sombra(f,v,n)); a=uv(v); V=[];I=[];seen={}
    for tri in t:
        us=[a[k][0] for k in tri]; big=max(us)-min(us)>a_periodo(uv)*.5
        for k in tri:
            u=a[k][0]+(a_periodo(uv) if big and a[k][0]<max(us)-a_periodo(uv)*.5 else 0); key=(k,round(float(u),4))
            if key not in seen: seen[key]=len(V); V.append([*(v[k]*10000),*(n[k]*32767),u*8192,a[k][1]*8192,s[k]*32767])
            I.append(seen[key])
    b=np.clip(np.round(np.array(V)),-32768,32767).astype('<i2').tobytes()+np.array(I,dtype='<u2').tobytes()
    print(nome,'pontos',len(V),'faces',len(I)//3); return f"  {nome}: [{len(V)}, '{base64.b64encode(b).decode()}'],\n"
def a_periodo(uv): return getattr(uv,'periodo',1.0)
def uvcil(cx,cz,y0,y1,tu=1.0,tv=1.0):
    g=lambda v: np.stack([(volta(v,cx,cz)*.5+.5)*tu,(v[:,1]-y0)/(y1-y0)*tv],1); g.periodo=tu; return g
def uvrosto(v): return np.stack([abre(volta(v,0,-.012)),(v[:,1]-VLO)/(VHI-VLO)],1)

def ruido(n,esc,sem):
    r=np.random.default_rng(sem).random((esc,esc)); r=np.pad(r,((0,1),(0,1)),mode='wrap'); u=np.linspace(0,esc,n,endpoint=False); i=u.astype(int); f=u-i; f=f*f*(3-2*f)
    a=r[i][:,i]*(1-f)+r[i][:,i+1]*f; b=r[i+1][:,i]*(1-f)+r[i+1][:,i+1]*f; return a*(1-f[:,None])+b*f[:,None]
def pinta(n=512):
    # Para cada ponto da imagem, procura a superfície de fora para dentro e pinta pela anatomia.
    j,i=np.meshgrid(np.arange(n),np.arange(n)); w=(j+.5)/n*2-1; t=np.abs(w); t=(1.9-np.sqrt(np.maximum(1.9**2-3.6*t,0)))/1.8; a=np.sign(w)*t*np.pi
    y=VHI-(i+.5)/n*(VHI-VLO); d=np.stack([np.sin(a),np.zeros_like(a),np.cos(a)],-1).reshape(-1,3); o=np.stack([np.zeros(n*n),y.ravel(),np.full(n*n,-.012)],1); r=np.full(n*n,.19)
    for _ in range(70): p=o+d*r[:,None]; r=np.maximum(r-cabeca(tuple(p[:,k] for k in range(3)))*.7,.002)
    p=o+d*r[:,None]; N=grad(cabeca,p,.0005); s=sombra(cabeca,p,N,(.003,.008,.020)); q=(np.abs(p[:,0])/K,(p[:,1]-Y0)/K,p[:,2]/K); S=lambda e0,e1,x: (lambda v: v*v*(3-2*v))(np.clip((x-e0)/(e1-e0),0,1))
    nz=(ruido(n,9,1)*.5+ruido(n,31,2)*.3+ruido(n,120,3)*.2).ravel(); fino=np.random.default_rng(5).random(n*n); pelo=(ruido(n,170,8)*.6+ruido(n,256,9)*.4).ravel()
    c=np.array([186,134,101.])*(.93+.14*nz)[:,None]; mix=lambda c,k,al: c*(1-al[:,None])+np.array(k,float)*al[:,None]
    face=S(.02,.06,q[2])
    c=mix(c,(188,104,80),.38*np.exp(-((q[0]-.045)**2+(q[1]-.090)**2)/.0004)*face); c=mix(c,(186,100,78),.40*np.exp(-(q[0]**2/.0003+(q[1]-.086)**2/.0002))*face)
    c=mix(c,(134,84,64),.40*np.exp(-((q[0]-.030)**2/.0003+(q[1]-.116)**2/.00016))*face)
    barba=S(.078,.060,q[1])*S(-.030,.006,q[1])*S(-.004,.030,q[2])+np.exp(-((q[1]-.067)**2/.00004+q[0]**2/.0007))*face*.8; c=mix(c,(92,66,54),np.clip(barba,0,1)*(.30+.34*(pelo>.52)))
    lab=np.minimum(cap(q,(.0035,.0598,.0905),(.0235,.0558,.0775),.0052,.0018),cap(q,(0,.0495,.0890),(.0205,.0540,.0775),.0066,.0022)); c=mix(c,(158,84,70),.72*S(.0022,-.0004,lab)*face)
    c=mix(c,(70,34,28),.85*S(.0024,.0004,cap(q,(0,.0550,.0965),(.0235,.0552,.0800),.0012,.0009))*face)
    sob=cap(q,(.013,.1335,.095),(.047,.1385,.072),.0034,.0018); c=mix(c,(46,30,22),np.clip(S(.0040,-.0012,sob+(pelo-.5)*.004),0,1)*.92*face)
    olho=ell(q,(.031,.1175,.0715),(.0130,.0130,.0130)); aberto=S(.0009,.0001,np.abs(olho))*face; ex,ey=q[0]-.0312,q[1]-.1172
    topo=.1216+18*0-10*ex**2*1.8; fenda=S(-.0008,.0004,topo-q[1])*S(-.0008,.0004,q[1]-(.1132+10*(q[0]-.031)**2)); al=aberto*fenda; rr=np.hypot(ex,ey)
    olh=mix(np.tile(np.array([214,202,188.]),(n*n,1)),(74,48,30),S(.0062,.0054,rr)); olh=mix(olh,(18,12,10),S(.0028,.0022,rr)); olh=mix(olh,(250,250,250),S(.0011,.0006,np.hypot(ex-.002,ey-.0022))); olh*= (.62+.38*S(0,.005,topo-q[1]))[:,None]
    c=c*(1-al[:,None])+olh*al[:,None]
    c=mix(c,(40,24,18),.85*S(.0013,.0003,np.abs(q[1]-topo))*(np.abs(ex)<.0150)*S(.004,.002,np.abs(olho))*face)
    couro=S(.150,.172,q[1]-.35*np.maximum(q[2],0)+.05*np.maximum(-q[2],0)+.35*np.maximum(-q[2]-.0,0)*0); atras=S(.085,.11,q[1])*S(.010,-.012,q[2]); c=mix(c,(58,40,30),np.clip(couro+atras,0,1)*(.75+.25*pelo))
    s=np.where(al>.4,.92,.42+.58*s); c=c*s[:,None]*(.97+.06*fino)[:,None]
    im=np.ones((n,n,4),np.float32); im[...,:3]=np.clip(c.reshape(n,n,3)/255,0,1)[::-1]
    b=bpy.data.images.new('rosto',n,n); b.pixels.foreach_set(im.ravel()); sc=bpy.context.scene; sc.render.image_settings.file_format='WEBP'; sc.render.image_settings.quality=88; sc.render.image_settings.color_mode='RGB'; sc.view_settings.view_transform='Raw'; b.file_format='WEBP'; b.filepath_raw=os.path.join(AQUI,'..','..','docs','imagens','rosto.webp'); b.save(quality=88)
    sys.stdout.flush()

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    vis=lambda p: np.clip(.10+.90*np.clip((p[:,2]-.01)/.05,0,1)*np.clip((1.70-p[:,1])/.05,0,1)*np.clip((p[:,1]-1.47)/.04,0,1),0,1) # mais detalhe no rosto
    couraca=lambda P: tronco(P)-.013; roupa=lambda P: tronco(P,.016)
    L=[('cabeca',cabeca,(-.12,1.41,-.14),(.12,1.79,.15),.0016,(1000,220),uvrosto,vis,0.0),
       ('tronco',tronco,(-.27,.82,-.17),(.27,1.49,.17),.004,(620,150),uvcil(0,0,.86,1.46,2),None,.8),
       ('couraca',couraca,(-.28,.82,-.18),(.28,1.51,.18),.004,(620,150),uvcil(0,0,.86,1.46,1),None,.8),
       ('roupa',roupa,(-.29,.82,-.19),(.29,1.52,.19),.004,(380,120),uvcil(0,0,.86,1.46,2),None,.5),
       ('bracoD',braco_dir,(.15,.80,-.08),(.32,1.45,.08),.0024,(520,110),uvcil(.243,0,.80,1.44),None,.8),
       ('bracoE',braco_esq,(-.33,1.03,-.09),(-.15,1.45,.31),.0024,(420,110),uvcil(-.25,0,1.03,1.44),None,.8),
       ('perna',perna,(.01,-.01,-.11),(.20,.82,.22),.0030,(560,120),uvcil(.103,0,0,.82),None,.8)]
    out='// Partes do corpo, gravadas por tools/escultura/corpo.py. Não editar à mão.\n// Cada parte: número de pontos e, em base64, posição, normal, textura e sombra (Int16) seguidas dos triângulos (Uint16).\nexport const PARTES: Record<string, [number, string]> = {\n'
    for nome,f,lo,hi,h,ts,uv,peso,forca in L:
        o=malha(f,lo,hi,h)
        for k,tr in enumerate(ts): v,t=reduz(o,tr,peso); out+=grava(nome+str(k),f,v,t,uv,forca)
        bpy.data.objects.remove(o)
    open(os.path.join(SAIDA,'esculturas.ts'),'w',encoding='utf-8',newline='\n').write(out+'};\n')
    pinta(); print('pronto')
