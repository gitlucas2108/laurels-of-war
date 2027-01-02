# Esculpe soldado, roupa, elmos, cabelo e cavalo; simplifica em dois níveis e pinta as texturas a partir da forma.
# Tudo próprio: nenhum modelo de terceiros. Uso: blender -b --factory-startup -P tools/escultura/tropa.py [-- parte parte ...]
import sys,os,json; AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI)
import bpy,numpy as np
import corpo as C
from formas import *
from corpo import tronco,braco_dir,braco_esq,perna,cabeca,malha,reduz,grad,ruido,uvcil,uvrosto
from cabeca import head
N=512; SS=2; IMG=os.path.join(AQUI,'..','..','docs','imagens')
S=lambda e0,e1,x: (lambda v: v*v*(3-2*v))(np.clip((x-e0)/(e1-e0),0,1))
def meio(f): return lambda P: f((np.abs(P[0]),P[1],P[2]))
# Ruído suave em três dimensões.
_T=np.random.default_rng(4).random((32,32,32)).astype(np.float32)
def nz(P,esc):
    q=[np.asarray(P[i])*esc+37.3*i for i in range(3)]; i=[np.floor(v).astype(int) for v in q]; f=[(v-k) for v,k in zip(q,i)]; f=[v*v*(3-2*v) for v in f]; r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+_T[(i[0]+a)%32,(i[1]+b)%32,(i[2]+c)%32]*(f[0] if a else 1-f[0])*(f[1] if b else 1-f[1])*(f[2] if c else 1-f[2])
    return r
# ---------- Roupa ----------
def saia(P,lo,r0,r1,dobra):
    x,y,z=P; t=np.clip((1.03-y)/(1.03-lo),0,1.1); a=np.arctan2(x,z); w=a+.22*np.sin(a*2+1.3)+.5*(nz((x*0+np.sin(a),y*.0,np.cos(a)),1.7)-.5)
    onda=(np.cos(w*11)+.55*np.cos(w*7+1.1)+.4*np.cos(w*17+.4))*.5; R=r0+(r1-r0)*t**.85+dobra*t**.7*onda
    return (np.sqrt(x*x+(z*1.16)**2)-R)*.82
def tunica(P):
    x,y,z=P; d=tronco((x/1.03,np.maximum(y,.90),z/1.05),.014); d=add(d,both(ell,P,(.088,1.115,.012),(.092,.085,.118)),.07)            # pano sobra por cima do cinto
    d=add(d,np.maximum(saia(P,.50,.170,.226,.021),y-1.03),.03)
    a=np.arctan2(x,z); drape=np.sin(58*(y+.55*np.abs(x))+7*nz(P,9))*.5+.5; cima=S(1.05,1.14,y)*S(1.44,1.36,y); d=d-.0052*drape*cima*(.35+.65*nz(P,7))
    d=d-.0045*np.cos(a*19+3*nz(P,12))*np.exp(-((y-1.07)/.045)**2)                                                                  # franzido junto ao cinto
    d=d+.016*np.exp(-((y-1.022)/.020)**2)
    d=cut(d,cap(P,(0,1.47,.02),(0,1.455,.085),.060,.045),.02)
    return np.maximum(d,.495-y)
def manga(P): # braço direito
    X=(P[0]-.243,P[1],P[2]); x,y,z=X; a=np.arctan2(x,z); d=add(cap(X,(-.050,1.405,-.004),(.004,1.20,0),.060,.063),ell(X,(-.016,1.345,0),(.062,.080,.066)),.03)
    d=d-.006*(np.cos(a*7+14*(y-1.2)+4*nz(P,10)))*S(1.40,1.24,y)-.004*np.sin(70*(y+.3*x)+6*nz(P,11))
    d=cut(d,cap(X,(0,1.20,0),(0,1.0,0),.056,.060),.008); return np.maximum(d,1.185-y)
def cota(P): # cota de malha: cai pesada, com dobra larga no cinto
    x,y,z=P; d=tronco((x/1.05,np.maximum(y,.92),z/1.07),.019); d=add(d,both(ell,P,(.10,1.10,.02),(.090,.070,.120)),.05); d=add(d,np.maximum(saia(P,.74,.176,.204,.0055),y-1.03),.03)
    d=d-.004*(np.sin(44*(y+.5*np.abs(x))+6*nz(P,7))*.5+.5)*S(1.05,1.12,y)*S(1.40,1.33,y)+.015*np.exp(-((y-1.022)/.022)**2)
    return np.maximum(d,.735-y)
# ---------- Metal ----------
def faceiras(P,z0=.0):
    P=(np.abs(P[0])+.30*np.maximum(1.60-P[1],0),P[1],P[2]); d=both(ell,P,(.0865,1.585,.040),(.0085,.066,.046),0); d=np.maximum(d,-both(ell,P,(.085,1.612,.094+z0),(.05,.020,.024))); d=np.maximum(d,-both(ell,P,(.085,1.560,.100+z0),(.05,.018,.026))); return d
def elmo(P): # calota redonda com botão, aba na nuca e faceiras
    x,y,z=P; d=ell(P,(0,1.668,-.010),(.1005,.120,.1215)); d=add(d,ell(P,(0,1.772,-.010),(.026,.016,.026)),.016); d=np.maximum(d,1.645-y+.10*np.minimum(z+.02,0)*0)
    d=add(d,cap(P,(0,1.786,-.010),(0,1.803,-.010),.009,.011),.008)
    R=np.sqrt(x*x+((z+.010)*.826)**2); aro=np.sqrt((R-.1020)**2+(y-1.650)**2)-.0062-.0012*np.cos(np.arctan2(x,z)*70); d=add(d,aro,.004)
    a=np.radians(-24); Y=(y-1.638)*np.cos(a)-(z+.10)*np.sin(a); Z=(y-1.638)*np.sin(a)+(z+.10)*np.cos(a); aba=np.maximum(np.sqrt((x/.098)**2+(Z/.066)**2)*.066-.066,np.abs(Y)-.0042); aba=np.maximum(aba,Z-.02); d=add(d,aba,.008)
    d=np.minimum(d,faceiras(P)); d=d+.0016*np.exp(-((y-1.692)/.0035)**2)
    return add(d,both(ell,P,(.0975,1.640,.022),(.006,.009,.009)),.003)
def elmo_grego(P): # calota alta com viseira curta, sobrancelha em relevo e guarda-nuca
    x,y,z=P; d=ell(P,(0,1.672,-.012),(.1010,.128,.1225)); d=add(d,ell(P,(0,1.75,-.018),(.070,.056,.090)),.03); corte=np.where(z>.02,1.652,1.652-(.02-z)*.42); d=np.maximum(d,corte-y)
    d=add(d,np.maximum(ell(P,(0,1.657,.070),(.092,.0070,.070)),-(z-.0)),.010); d=add(d,both(cap,P,(.004,1.683,.112),(.088,1.700,.040),.0052,.0040),.006)
    d=add(d,np.maximum(ell(P,(0,1.60,-.072),(.088,.060,.080)),np.maximum(z+.045,1.575-y)),.014); d=np.maximum(d,-ell(P,(0,1.585,-.030),(.078,.10,.088)))
    d=d+.002*np.exp(-((y-1.722)/.004)**2); return np.minimum(d,faceiras(P,.004))
def roupa(P): return tronco(P,.016)
def calca(P): x,y,z=P; return np.maximum(perna(P)-.010-.004*np.sin(60*y+5*nz(P,9)),.085-y)
def couraca(P): return np.maximum(tronco(P)-.013,.93-P[1])
def greva(P):
    X=(P[0]-.103,P[1],P[2]); d=np.maximum(perna(P)-.0085,np.maximum(.105-P[1],P[1]-.525)); d=add(d,ell(X,(0,.470,.052),(.030,.036,.018)),.010); d=np.maximum(d,-(X[2]+.040)); return d-.002*np.exp(-(X[0]/.006)**2)*(X[2]>0)
# ---------- Pelo ----------
def mechas(P,f,a): a0=np.arctan2(P[0],P[2]); return a*(np.cos(a0*f+9*nz(P,13))+.6*np.cos(a0*f*1.9+P[1]*40+5*nz(P,21)))
def cabelo(P):
    x,y,z=P; d=ell(P,(0,1.667,-.016),(.0905,.101,.112)); d=add(d,ell(P,(0,1.57,-.064),(.082,.105,.050)),.05); d=add(d,ell(P,(0,1.47,-.085),(.078,.050,.034)),.03); d=add(d,both(cap,P,(.030,1.745,.055),(.083,1.655,.046),.022,.014),.02)
    d=np.maximum(d,-ell(P,(0,1.595,.085),(.082,.092,.092))); return d-mechas(P,15,.0042)
def barba(P):
    d=ell(P,(0,1.525,.066),(.052,.042,.040)); d=add(d,both(cap,P,(.066,1.60,.020),(.040,1.535,.062),.014,.020),.02); d=add(d,both(cap,P,(.003,1.572,.108),(.040,1.545,.086),.0095,.006),.008)
    d=cut(d,cap(P,(-.014,1.5625,.112),(.014,1.5625,.112),.0030,.0030),.004); return d-mechas(P,22,.0026)
def pele(P): # cabeça de lobo sobre a do soldado, com o resto caindo nas costas
    x,y,z=P; d=ell(P,(0,1.690,-.008),(.104,.112,.124)); d=add(d,cap(P,(0,1.752,.070),(0,1.716,.170),.046,.027),.04); d=add(d,ell(P,(0,1.722,.184),(.017,.014,.014)),.01)
    d=add(d,both(cap,P,(.066,1.775,.0),(.086,1.842,-.010),.026,.006),.02); d=cut(d,both(ell,P,(.082,1.815,.016),(.012,.028,.010)),.008); d=cut(d,both(ell,P,(.040,1.758,.108),(.013,.009,.013)),.008)
    d=add(d,ell(P,(0,1.50,-.110),(.118,.20,.040)),.06); d=add(d,ell(P,(0,1.30,-.150),(.135,.17,.030)),.05); d=add(d,both(cap,P,(.088,1.66,.040),(.098,1.45,.085),.026,.018),.03)
    d=np.maximum(d,-ell(P,(0,1.600,.020),(.084,.115,.118))); return d-.0045*nz((x*2.2,y*.7,z*2.2),60)
# ---------- Cavalo ----------
def capx(P,a,b,ra,rb,k): return cap((P[0]*k,P[1],P[2]),(a[0]*k,*a[1:]),(b[0]*k,*b[1:]),ra,rb)
def pescoco(P):
    d=capx(P,(0,1.24,.56),(0,1.54,.78),.230,.185,1.42); d=add(d,capx(P,(0,1.54,.78),(0,1.84,.985),.185,.132,1.42),.06); d=add(d,capx(P,(0,1.42,.42),(0,1.95,.955),.060,.052,1.15),.08); return d
def crista(P): return 1.455+(P[2]-.42)*.92+.05*np.sin((P[2]-.42)*5)
def cabeca_cavalo(P):
    d=ell(P,(0,1.895,1.095),(.084,.098,.112)); d=add(d,both(ell,P,(.040,1.800,1.120),(.048,.108,.092)),.03); d=add(d,cap(P,(0,1.895,1.150),(0,1.665,1.415),.070,.045),.05)
    d=add(d,cap(P,(0,1.745,1.165),(0,1.580,1.385),.046,.030),.045); d=add(d,ell(P,(0,1.622,1.462),(.053,.062,.060)),.040); d=add(d,ell(P,(0,1.560,1.432),(.036,.026,.040)),.018)
    d=add(d,both(cap,P,(.070,1.845,1.190),(.046,1.740,1.330),.011,.007),.022); d=add(d,both(cap,P,(.026,1.870,1.222),(.022,1.690,1.440),.012,.012),.022)      # crista da face e osso do nariz
    d=cut(d,both(ell,P,(.074,1.765,1.300),(.016,.060,.055)),.035); d=cut(d,both(ell,P,(.084,1.935,1.125),(.012,.022,.026)),.030)                               # vazios da face e da têmpora
    d=add(d,both(ell,P,(.066,1.893,1.172),(.022,.019,.030)),.018); d=cut(d,both(ell,P,(.088,1.878,1.176),(.012,.0150,.023)),.006); d=add(d,both(ell,P,(.0705,1.878,1.174),(.0180,.0175,.0215)),.0015) # olho
    d=add(d,both(ell,P,(.036,1.628,1.498),(.019,.026,.020)),.014); d=cut(d,both(ell,P,(.048,1.630,1.511),(.012,.017,.0105)),.007)                               # narina
    d=cut(d,both(cap,P,(0,1.576,1.492),(.046,1.598,1.405),.0032,.0024),.006); d=add(d,both(ell,P,(.052,1.79,1.10),(.034,.082,.066)),.02)
    o=both(cap,P,(.050,1.975,1.030),(.060,2.105,1.050),.030,.007); o=cut(o,both(cap,P,(.062,2.000,1.058),(.064,2.085,1.066),.017,.005),.008); return add(d,o,.016)
def crina(P):
    x,y,z=P; q=pescoco(P); s=np.clip((z-.42)/.55,0,1); baixo=crista(P)-.17-.05*nz((z*0,z*0,z),26)-.03*np.sin(z*60); m=q-.016-.0045*np.cos(z*88-y*42+6*nz(P,9))
    m=np.maximum(m,-(y-baixo)*.7); m=np.maximum(m,-(z-.44)); m=add(m,cap(P,(0,1.56,.50),(0,2.005,.965),.030,.034),.02); f=cap(P,(0,2.02,1.05),(0,1.885,1.212),.032,.016)-.004*np.cos(x*240); return add(m,f,.02)
def corpo_cavalo(P):
    x,y,z=P; d=ell(P,(0,1.160,-.03),(.262,.285,.640)); d=add(d,both(ell,P,(.085,1.265,-.560),(.170,.215,.290)),.08); d=add(d,ell(P,(0,1.36,-.50),(.10,.10,.26)),.06)
    d=add(d,both(ell,P,(.065,1.150,.560),(.170,.250,.235)),.08); d=add(d,both(cap,P,(.165,1.100,.600),(.095,1.370,.400),.100,.080),.090); d=add(d,both(ell,P,(.085,1.115,.720),(.090,.145,.085)),.060)
    d=add(d,cap(P,(0,1.430,.16),(0,1.470,.40),.060,.065),.08); d=add(d,both(ell,P,(.165,1.06,.42),(.070,.085,.110)),.045); d=add(d,both(ell,P,(.150,1.02,-.56),(.100,.190,.185)),.06)
    d=cut(d,both(cap,P,(.262,1.00,.310),(.245,1.28,.240),.016,.010),.06); d=cut(d,both(cap,P,(.245,1.30,-.335),(.225,1.02,-.345),.022,.016),.06); d=cut(d,cap(P,(0,1.02,.83),(0,1.22,.80),.010,.010),.035)
    for i in range(5): d=d-.0012*S(.10,.2,x)*np.exp(-((z+.20-.075*i+.10*(y-1.15))/.016)**2)*S(1.38,1.28,y)*S(.98,1.06,y)
    d=add(d,pescoco(P),.075); d=cut(d,both(cap,P,(.118,1.30,.795),(.100,1.66,.985),.013,.010),.040)                                                            # sulco do pescoço
    return add(d,cabeca_cavalo(P),.035)
def cavalo(P): return np.minimum(corpo_cavalo(P),crina(P))
def casco(P,x0,z0): x,y,z=P[0]-x0,P[1],P[2]-z0; return np.maximum((np.sqrt(x*x+((z+y*.42-.008)*.90)**2)-(.066-.19*y))*.9,np.maximum(y-.082,.001-y))
def pata_f(P):
    x=.14; d=cap(P,(x-.01,1.10,.545),(x,.62,.560),.098,.050); d=add(d,ell(P,(x+.01,.930,.585),(.062,.135,.062)),.04); d=add(d,ell(P,(x+.012,.90,.515),(.050,.130,.050)),.03); d=add(d,ell(P,(x,.560,.568),(.049,.062,.052)),.025)
    d=add(d,cap(P,(x,.50,.560),(x,.235,.556),.035,.031),.03); d=add(d,cap(P,(x,.50,.528),(x,.235,.524),.014,.015),.014); d=add(d,ell(P,(x,.200,.548),(.040,.042,.045)),.022); d=add(d,cap(P,(x,.185,.556),(x,.085,.596),.033,.036),.02)
    return np.minimum(add(d,ell(P,(x,.084,.592),(.050,.012,.052)),.01),casco(P,x,.598))
def pata_t(P):
    x=.15; d=ell(P,(x-.005,1.08,-.585),(.108,.235,.190)); d=add(d,cap(P,(x,.900,-.580),(x,.640,-.720),.098,.050),.05); d=add(d,ell(P,(x+.004,.800,-.690),(.056,.110,.055)),.03); d=add(d,ell(P,(x,.575,-.735),(.044,.064,.056)),.022)
    d=add(d,cap(P,(x,.640,-.800),(x,.585,-.785),.018,.026),.022); d=add(d,cap(P,(x,.53,-.740),(x,.235,-.725),.038,.033),.025); d=add(d,cap(P,(x,.53,-.772),(x,.235,-.757),.014,.015),.014)
    d=add(d,ell(P,(x,.200,-.732),(.041,.043,.046)),.022); d=add(d,cap(P,(x,.185,-.722),(x,.085,-.682),.034,.037),.02); return np.minimum(add(d,ell(P,(x,.084,-.686),(.050,.012,.052)),.01),casco(P,x,-.678))
def rabo(P):
    x,y,z=P; d=cap(P,(0,1.345,-.825),(0,1.24,-.935),.045,.062); d=add(d,cap(P,(0,1.24,-.935),(0,.92,-.985),.062,.088),.05); d=add(d,cap(P,(0,.92,-.985),(0,.42,-.955),.088,.034),.05); a=np.arctan2(x,z+.97); return d-.0075*np.cos(a*8+y*9+5*nz(P,7))-.004*np.cos(a*19-y*15)

# ---------- Pintura: cor e máscara em cada ponto ----------
def ao(f,p,n,hs):
    s=0
    for h in hs: q=p+n*h; s=s+np.clip(f(tuple(q.T))/h,0,1)
    return s/len(hs)
def relevo(f,p,n,e): # positivo nas arestas, negativo nos vãos
    c=-6*f(tuple(p.T))
    for i in range(3):
        for s in (-e,e): q=p.copy(); q[:,i]+=s; c=c+f(tuple(q.T))
    return np.clip(c/e*.9,-1,1)
def sombra(f,p,n,hs,e,forca=.68): return (1-forca+forca*ao(f,p,n,hs))*(1+.34*relevo(f,p,n,e))*(.86+.14*n[:,1])
mixa=lambda c,k,al: c*(1-al[:,None])+np.array(k,float)*al[:,None]
mixe=lambda c,k,al: c*((1-al)*(1-.75*np.minimum(1,al*1.6)))[:,None]+np.array(k,float)*al[:,None] # sem halo claro na borda de partes escuras
def base(p,v=.80,am=.10,esc=14): return np.repeat((v+am*(nz(p.T,esc)-.5)*2+.05*(nz(p.T,esc*5)-.5)*2)[:,None],3,1)
def t_pele(f,p,n):
    c=base(p,.80,.05,11); s=sombra(f,p,n,(.006,.014,.030),.006,.62); veia=np.abs(nz(p.T,26)-.5); c=c*(1-.06*S(.03,.0,veia))[:,None]; return c*s[:,None],np.ones(len(p))
def t_perna(f,p,n):
    c,m=t_pele(f,p,n); x,y,z=(p-np.array([.103,0,0])).T; a=np.arctan2(x,z) # sandália de tiras
    sola=S(.034,.026,y); tira=np.zeros(len(p))
    for h in (.058,.105,.155,.205,.255): tira=np.maximum(tira,S(.0095,.006,np.abs(y-h-.018*np.cos(a*2)))*S(.30,.26,y))
    tira=np.maximum(tira,S(.012,.008,np.abs(x-.004))*S(.20,.06,y)*(z>0)); tira=np.maximum(tira,S(.0075,.005,np.abs(z-.085))*S(.11,.09,y)); tira=np.maximum(tira,S(.055,.045,y)*S(-.035,-.045,z)); al=np.clip(tira+sola,0,1)
    return mixe(c,(.27,.17,.10),al)*(1-.25*S(.5,1,al)*(nz(p.T,60)))[:,None],m*(1-al)
def t_pano(f,p,n,barra):
    c=base(p,.80,.08,9); fio=.5+.5*np.cos(p[:,1]*2400)*np.cos(np.arctan2(p[:,0],p[:,2])*420); c=c*(.965+.035*fio)[:,None]; s=sombra(f,p,n,(.006,.016,.040),.007,.80); m=np.ones(len(p)); b=barra(p); c=mixa(c,(.84,.78,.66),b)
    suja=S(.72,.50,p[:,1])*.35*nz(p.T,18); return mixa(c,(.45,.36,.25),suja)*s[:,None],m*(1-b)
def t_metal(f,p,n):
    c=base(p,.78,.10,16); pits=S(.60,.78,nz(p.T,55)); c=c*(1-.22*pits)[:,None]; risco=S(.985,1,np.abs(np.sin(p[:,0]*310+p[:,1]*420+9*nz(p.T,30)))); c=c*(1+.20*risco)[:,None]; s=sombra(f,p,n,(.004,.010,.024),.004,.78); return np.clip(c*(s*(1+.25*relevo(f,p,n,.0025)))[:,None],0,1),np.ones(len(p))
def t_pelo(f,p,n):
    a=np.arctan2(p[:,0],p[:,2]); fio=nz((a*26,p[:,1]*9,a*0),1)*.6+nz((a*60,p[:,1]*15,a*0),1)*.4; c=np.repeat((.42+.62*fio)[:,None],3,1); return c*sombra(f,p,n,(.005,.012,.028),.005,.75)[:,None],np.ones(len(p))
def t_pele_lobo(f,p,n):
    fio=nz(p.T*np.array([[150],[40],[150]]),1)*.6+nz(p.T*np.array([[320],[90],[320]]),1)*.4; c=np.repeat((.38+.66*fio)[:,None],3,1); m=np.ones(len(p)); nar=S(.030,.018,np.linalg.norm(p-np.array([0,1.722,.190]),axis=1)); olho=S(.016,.010,np.linalg.norm(np.abs(p*np.array([1,0,0]))+p*np.array([0,1,1])-np.array([.040,1.758,.104]),axis=1)); k=np.maximum(nar,olho); c=mixe(c,(.07,.05,.04),k)
    return c*sombra(f,p,n,(.006,.016,.035),.006,.7)[:,None],m*(1-k)
def t_cavalo(f,p,n):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]; q=(x,y,z); c=base(p,.84,.07,6); fio=nz((x*40,y*130,z*55),1); c=c*(.94+.12*fio)[:,None]; m=np.ones(len(p))
    s=sombra(f,p,n,(.010,.030,.080),.010,.74)*(1+.16*relevo(f,p,n,.030)); esc=1-.34*S(1.10,.90,y)-.16*S(1.0,.7,n[:,1]*.5+.5)*0
    foc=S(1.74,1.60,y)*S(1.25,1.38,z); esc=esc*(1-.62*foc); esc=esc*(1-.28*np.exp(-((x-.07)**2+(y-1.885)**2+(z-1.175)**2)/.0011)); c=c*(s*esc)[:,None]
    k=S(.004,-.003,crina(q)-corpo_cavalo(q)); fios=.5+.5*np.cos(z*260-y*125+14*nz(p.T,16)); c=mixe(c,(0,0,0),k)+((.085+.13*fios*fios)[:,None]*np.array([1,.82,.68])*s[:,None])*k[:,None]; m=m*(1-k)
    o=ell(q,(.0705,1.878,1.174),(.0180,.0175,.0215)); ol=S(.0014,.0004,np.abs(o))*(x>.074)*(1-k); c=mixe(c,(.045,.028,.020),ol); br=S(.0042,.0022,np.linalg.norm(np.stack([x-.085,y-1.8845,z-1.180],1),axis=1)); c=mixa(c,(.95,.95,.92),br*ol); pal=S(.0055,.0015,np.abs(o))*(1-ol)*(x>.064)*S(1.90,1.86,y*0+1.87); c=c*(1-.6*pal)[:,None]; m=m*(1-ol)
    nar=S(.004,-.003,ell(q,(.048,1.630,1.511),(.0125,.0175,.012))); c=mixe(c,(.05,.03,.028),nar); m=m*(1-nar); ore=S(.003,-.002,cap(q,(.062,2.000,1.058),(.064,2.085,1.066),.017,.005)); c=c*(1-.6*ore)[:,None]; return c,m
def t_pata(f,p,n):
    y=p[:,1]; c=base(p,.84,.07,8)*(.94+.12*nz((p[:,0]*60,y*120,p[:,2]*60),1))[:,None]; s=sombra(f,p,n,(.008,.022,.050),.007,.72)*(1+.14*relevo(f,p,n,.020)); c=c*(s*(1-.70*S(.72,.46,y)))[:,None]; h=S(.084,.078,y); an=.5+.5*np.cos(y*480); c=mixe(c,(.20,.165,.13),h)*(1-.25*h*an*nz(p.T,20))[:,None]; return c,1-h
def t_rabo(f,p,n):
    a=np.arctan2(p[:,0],p[:,2]+.97); fio=.5+.5*np.cos(a*30+p[:,1]*22+12*nz(p.T,10)); c=(.075+.14*fio*fio)[:,None]*np.array([1,.82,.68]); return c*sombra(f,p,n,(.008,.02,.05),.007,.6)[:,None],np.zeros(len(p))
barra_t=lambda p: S(.522,.516,p[:,1]); barra_m=lambda p: S(1.212,1.207,p[:,1])

# ---------- Malha com textura própria ----------
def abre_uv(v,t,reg):
    me=bpy.data.meshes.new('u'); me.from_pydata(v.tolist(),[],t.tolist()); me.update(); o=bpy.data.objects.new('u',me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    for p in me.polygons: p.use_smooth=True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(86),island_margin=.012,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.010,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    uv=np.array([l.uv[:] for l in me.uv_layers.active.data]).reshape(-1,3,2); tri=np.array([p.vertices[:] for p in me.polygons]); bpy.data.objects.remove(o)
    uv=(uv-uv.reshape(-1,2).min(0))/np.maximum((uv.reshape(-1,2).max(0)-uv.reshape(-1,2).min(0)).max(),1e-9); e=.006; u0,v0,u1,v1=reg; return tri,np.stack([u0+e+uv[...,0]*(u1-u0-2*e),v0+e+uv[...,1]*(v1-v0-2*e)],-1)
def pinta(folha,f,v,tri,uv,tinta):
    n=N*SS; cor,mas,ok=folha; P=[];NN=[];IJ=[]; vn=grad(f,v,.002)
    for a,q in zip(tri,uv*n-.5):
        x0,y0=np.maximum(np.floor(q.min(0)).astype(int),0); x1,y1=np.minimum(np.ceil(q.max(0)).astype(int),n-1); X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(q[1][1]-q[2][1])*(q[0][0]-q[2][0])+(q[2][0]-q[1][0])*(q[0][1]-q[2][1])
        if abs(d)<1e-9: continue
        l0=((q[1][1]-q[2][1])*(X-q[2][0])+(q[2][0]-q[1][0])*(Y-q[2][1]))/d; l1=((q[2][1]-q[0][1])*(X-q[2][0])+(q[0][0]-q[2][0])*(Y-q[2][1]))/d; l2=1-l0-l1; k=(l0>-.02)&(l1>-.02)&(l2>-.02)
        if not k.any(): continue
        L=np.stack([l0[k],l1[k],l2[k]],1); P.append(L@v[a]); NN.append(L@vn[a]); IJ.append(np.stack([Y[k],X[k]],1))
    p=np.concatenate(P); nn=np.concatenate(NN); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; ij=np.concatenate(IJ)
    for _ in range(5): p=p-nn*np.clip(f(tuple(p.T)),-.01,.01)[:,None]*.8 # leva o ponto à superfície detalhada
    nr=grad(f,p,.0012); c,m=tinta(f,p,nr); cor[ij[:,0],ij[:,1]]=np.clip(c,0,1); mas[ij[:,0],ij[:,1]]=np.clip(m,0,1); ok[ij[:,0],ij[:,1]]=True
def salva(nome,folha):
    cor,mas,ok=folha
    for _ in range(14): # estende a cor além da borda das ilhas
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            r=np.roll(ok,(dy,dx),(0,1))&~ok; cor[r]=np.roll(cor,(dy,dx),(0,1))[r]; mas[r]=np.roll(mas,(dy,dx),(0,1))[r]; ok=ok|r
    cor[~ok]=cor[ok].mean(0); red=lambda a: a.reshape(N,SS,N,SS,-1).mean((1,3)); im=np.ones((N,N*2,4),np.float32); im[:,:N,:3]=red(cor); im[:,N:,:3]=red(mas[...,None])
    b=bpy.data.images.new(nome,N*2,N); b.pixels.foreach_set(im.ravel()); sc=bpy.context.scene; sc.render.image_settings.file_format='WEBP'; sc.render.image_settings.color_mode='RGB'; b.file_format='WEBP'; b.filepath_raw=os.path.join(IMG,nome+'.webp'); b.save(quality=86); print(nome,'salva',flush=True)
def grava(nome,f,v,tri,uv,metade,junta_uv=0):
    nn=grad(f,v,.0025); V=[];I=[];seen={}
    if metade: nn[np.abs(v[:,0])<1e-6,0]=0
    for a,q in zip(tri,uv):
        for k,w in zip(a,q):
            key=(int(k),round(float(w[0]),4),round(float(w[1]),4))
            if junta_uv: # de longe, um ponto só por canto sempre que as coordenadas forem vizinhas
                perto=[q for q in seen if q[0]==int(k) and np.hypot(q[1]-w[0],q[2]-w[1])<junta_uv]; key=perto[0] if perto else key
            if key not in seen: seen[key]=len(V); V.append([*(v[k]*10000),*(nn[k]/np.linalg.norm(nn[k])*32767),w[0]*8192,w[1]*8192,32767])
            I.append(seen[key])
    b=np.clip(np.round(np.array(V)),-32768,32767).astype('<i2').tobytes()+np.array(I,dtype='<u2').tobytes(); print(nome,'pontos',len(V),'faces',len(I)//3,flush=True); return f"  {nome}: [{len(V)}, '{C.base64.b64encode(b).decode()}'],\n"
def meia(o): # fica só o lado x>=0
    import bmesh; b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(0,0,0),plane_no=(1,0,0),clear_inner=True,dist=1e-5); b.to_mesh(o.data); b.free()
def junta(v): v[np.abs(v[:,0])<.0045,0]=0; return v

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); so=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    fina=lambda p: np.clip(.15+.85*np.clip((p[:,2]-.90)/.20,0,1)*np.clip((p[:,1]-1.45)/.1,0,1),0,1) # mais detalhe na cabeça do cavalo
    # nome, forma, limites, passo, triângulos por nível, folha, região, pintura, metade
    F=[('bracoD',braco_dir,(.15,.80,-.08),(.32,1.45,.08),.0024,(400,100),'corpo',(0,0,.5,.5),t_pele,False,None),
       ('bracoE',braco_esq,(-.33,1.03,-.09),(-.15,1.45,.31),.0024,(360,100),'corpo',(.5,0,1,.5),t_pele,False,None),
       ('perna',perna,(.01,-.01,-.11),(.20,.82,.22),.0030,(420,90),'corpo',(0,.5,.5,1),t_perna,False,None),
       ('tronco',tronco,(-.27,.82,-.17),(.27,1.49,.17),.004,(600,150),'corpo',(.5,.5,1,1),t_pele,False,None),
       ('tunica',tunica,(-.30,.48,-.26),(.30,1.50,.26),.0036,(760,150),'pano',(0,0,.72,1),lambda f,p,n:t_pano(f,p,n,barra_t),False,None),
       ('manga',manga,(.12,1.17,-.10),(.34,1.48,.10),.0026,(190,44),'pano',(.72,0,1,.5),lambda f,p,n:t_pano(f,p,n,barra_m),False,None),
       ('pele',pele,(0-.18,1.10,-.22),(.18,1.88,.23),.0036,(520,130),'pano',(.72,.5,1,1),t_pele_lobo,False,None),
       ('elmo',elmo,(-.13,1.49,-.19),(.13,1.84,.14),.0020,(260,84),'pecas',(0,0,.5,.5),t_metal,True,None),
       ('elmoG',elmo_grego,(-.13,1.49,-.19),(.13,1.84,.17),.0020,(260,84),'pecas',(.5,0,1,.5),t_metal,True,None),
       ('couraca',couraca,(-.28,.90,-.18),(.28,1.51,.18),.0036,(620,150),'pecas',(0,.5,.5,1),t_metal,False,None),
       ('greva',greva,(.01,.08,-.10),(.20,.56,.10),.0026,(170,50),'pecas',(.5,.5,.72,.72),t_metal,False,None),
       ('cabelo',cabelo,(-.13,1.38,-.15),(.13,1.80,.12),.0024,(240,70),'pecas',(.72,.5,1,.78),t_pelo,True,None),
       ('barba',barba,(-.10,1.45,-.02),(.10,1.64,.13),.0020,(140,40),'pecas',(.5,.78,.72,1),t_pelo,True,None),
       ('cavalo',cavalo,(-.30,.80,-.92),(.30,2.14,1.56),.0060,(760,180),'cavalo',(0,0,.74,1),t_cavalo,True,fina),
       ('pataF',pata_f,(.0,-.01,.42),(.27,1.24,.74),.0042,(230,70),'cavalo',(.74,0,1,.36),t_pata,False,None),
       ('pataT',pata_t,(.0,-.01,-.84),(.29,1.34,-.38),.0042,(250,76),'cavalo',(.74,.36,1,.72),t_pata,False,None),
       ('rabo',rabo,(-.13,.36,-1.12),(.13,1.42,-.76),.0044,(110,40),'cavalo',(.74,.72,1,1),t_rabo,False,None)]
    folhas={}; guarda=os.path.join(AQUI,'..','..','node_modules','.esculturas.json'); pronto=json.load(open(guarda)) if so and os.path.exists(guarda) else {}
    for nome,f,lo,hi,h,ts,fo,reg,tinta,metade,peso in F:
        if so and fo not in so: continue
        o=malha(f,lo,hi,h)
        if metade: meia(o)
        for k,tr in enumerate(ts):
            v,t=reduz(o,tr,peso)
            if metade: v=junta(v)
            if k==0: folhas.setdefault(fo,(np.zeros((N*SS,N*SS,3),np.float32),np.zeros((N*SS,N*SS),np.float32),np.zeros((N*SS,N*SS),bool))); tri,uv=abre_uv(v,t,reg); pinta(folhas[fo],f,v,tri,uv,tinta); v0,tri0,uv0=v,tri,uv; pronto[nome+'0']=grava(nome+'0',f,v,tri,uv,metade)
            else: # a versão simples usa a mesma pintura: cada canto pega a coordenada do triângulo detalhado mais próximo
                cen=v0[tri0].mean(1); nf=np.cross(v0[tri0[:,1]]-v0[tri0[:,0]],v0[tri0[:,2]]-v0[tri0[:,0]]); nf/=np.linalg.norm(nf,axis=1,keepdims=True)+1e-12; U=[]
                for a in t:
                    c=v[a].mean(0); m=np.cross(v[a[1]]-v[a[0]],v[a[2]]-v[a[0]]); m/=np.linalg.norm(m)+1e-12; j=np.argmin(np.linalg.norm(cen-c,axis=1)+.05*(1-np.dot(nf,m))); A,B,D=v0[tri0[j]]; M=np.stack([B-A,D-A],1); w=np.linalg.lstsq(M,(v[a]-A).T,rcond=None)[0].T; q=uv0[j][0]+np.dot(w,np.stack([uv0[j][1]-uv0[j][0],uv0[j][2]-uv0[j][0]])); U.append(np.clip(q,(reg[0],reg[1]),(reg[2],reg[3])))
                pronto[nome+'1']=grava(nome+'1',f,v,t,np.array(U),metade,.05)
        bpy.data.objects.remove(o)
    for k,v in folhas.items(): salva(k,v)
    if not so or 'rosto' in so:
        vis=lambda p: np.clip(.10+.90*np.clip((p[:,2]-.01)/.05,0,1)*np.clip((1.70-p[:,1])/.05,0,1)*np.clip((p[:,1]-1.47)/.04,0,1),0,1)
        for nome,f,lo,hi,h,ts,uv,peso,forca in [('cabeca',cabeca,(-.12,1.41,-.14),(.12,1.79,.15),.0016,(800,190),uvrosto,vis,0.0),('cota',cota,(-.30,.72,-.25),(.30,1.52,.25),.004,(520,120),uvcil(0,0,.73,1.46,2),None,1.0),('roupa',roupa,(-.29,.82,-.19),(.29,1.52,.19),.004,(380,120),uvcil(0,0,.86,1.46,2),None,.5),('calca',calca,(.01,.05,-.13),(.22,.83,.16),.0036,(260,80),uvcil(.103,0,0,.82),None,.8)]:
            o=malha(f,lo,hi,h)
            for k,tr in enumerate(ts): v,t=reduz(o,tr,peso); pronto[nome+str(k)]=C.grava(nome+str(k),f,v,t,uv,forca)
            bpy.data.objects.remove(o)
        C.pinta()
    json.dump(pronto,open(guarda,'w'))
    open(os.path.join(C.SAIDA,'esculturas.ts'),'w',encoding='utf-8',newline='\n').write('// Partes esculpidas, gravadas por tools/escultura/tropa.py. Não editar à mão.\n// Cada parte: número de pontos e, em base64, posição, normal, textura e sombra (Int16) seguidas dos triângulos (Uint16).\nexport const PARTES: Record<string, [number, string]> = {\n'+''.join(pronto.values())+'};\n'); print('pronto')
