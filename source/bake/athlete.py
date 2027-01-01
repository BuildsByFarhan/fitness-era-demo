# Bakes the lifter: MakeHuman CC0 base mesh -> two builds (starter / strong), clothes, closed grip, 16 bones -> src/athlete.bin
import json,struct,os
import numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__)))
V=[];F=[];g=None
for l in open('base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '):g=l[2:].strip()
    elif l.startswith('f '):
        if g in('body','helper-tights','helper-l-eye','helper-r-eye'):F.append((g,[int(t.split('/')[0])-1 for t in l.split()[1:]]))
V=np.array(V)
def tgt(n,k=1.):
    d=np.zeros_like(V)
    for l in open(n+'.target'):
        if l[0]=='#' or not l.strip():continue
        p=l.split();d[int(p[0])]+=[float(x)*k for x in p[1:4]]
    return d
eth=tgt('caucasian-male-young',.5)+tgt('asian-male-young',.5)
A=V+eth+tgt('universal-male-young-averagemuscle-averageweight',.3)+tgt('universal-male-young-minmuscle-averageweight',.7)+tgt('male-young-averagemuscle-averageweight-idealproportions',.35)
B=V+eth+tgt('universal-male-young-maxmuscle-averageweight',1.12)+tgt('male-young-maxmuscle-averageweight-idealproportions',.7)
rig=json.load(open('default.mhskel'));J=rig['joints'];bones=rig['bones'];W=json.load(open('default_weights.mhw'))['weights']
jp=lambda P,n:P[J[n]].mean(0)
# ── close the hands: curl each finger about the knuckle line, toward the palm
def rot(ax,a):
    ax=ax/np.linalg.norm(ax);x,y,z=ax;K=np.array([[0,-z,y],[z,0,-x],[-y,x,0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def grip(P):
    P0=P.copy();out=P.copy();acc=np.zeros(len(P))
    M={k:np.eye(4) for k in bones}
    for s in 'LR':
        h=lambda f,k:jp(P0,bones[f'finger{f}-{k}.{s}']['head'])
        wrist=jp(P0,bones[f'wrist.{s}']['head'])
        line=h(5,1)-h(2,1); along=(h(3,1)-wrist)
        thumb=jp(P0,bones[f'finger1-3.{s}']['tail'])-h(2,1)
        n=np.cross(line,along); n=n if np.dot(n,thumb)>0 else -n      # palm normal: the side the thumb sits on
        ax=np.cross(along,n)
        for f in range(1,6):
            cur=np.eye(4)
            for k in(1,2,3):
                b=f'finger{f}-{k}.{s}';c=h(f,k)
                if f==1: a=[.15,.45,.5][k-1]; axx=np.cross(jp(P0,bones[b]['tail'])-c, n*.6+line*.8)
                else: a=[1.15,1.5,1.0][k-1]; axx=ax
                R=np.eye(4);R[:3,:3]=rot(axx,a);R[:3,3]=c-R[:3,:3]@c
                cur=cur@R;M[b]=cur
    hp=np.c_[P0,np.ones(len(P))];acc=np.zeros((len(P),4));sw=np.zeros(len(P))
    for b,v in W.items():
        i=np.array([x[0] for x in v]);w=np.array([x[1] for x in v]);acc[i]+=w[:,None]*(hp[i]@M[b].T);sw[i]+=w
    m=sw>0;out[m]=acc[m,:3]/sw[m,None];return out
jn={}
Ag,Bg=grip(A),grip(B)
# ── 16 bones
R={'root':'hips','pelvis':'hips','spine05':'hips','spine04':'spine','spine03':'spine','spine02':'chest','spine01':'chest','breast':'chest','neck':'head','head':'head','jaw':'head',
 'clavicle':'clav','shoulder01':'clav','upperarm':'uarm','lowerarm':'larm','wrist':'hand','finger':'hand','metacarpal':'hand','upperleg':'uleg','lowerleg':'lleg','foot':'foot','toe':'foot'}
BN=['hips','spine','chest','head']+[x+'.'+s for s in 'LR' for x in('clav','uarm','larm','hand','uleg','lleg','foot')]
def to(b):
    s=b[-2:] if b[-2:] in('.L','.R') else ''
    for k in sorted(R,key=len,reverse=True):
        if b.startswith(k):r=R[k];break
    else:return 'head'
    return r+s if r+s in BN else r
w=np.zeros((len(V),len(BN)))
for b,v in W.items():
    k=BN.index(to(b))
    for i,x in v:w[i,k]+=x
HEAD={'hips':'root','spine':'spine04','chest':'spine02','head':'neck01','clav':'clavicle','uarm':'upperarm01','larm':'lowerarm01','hand':'wrist','uleg':'upperleg01','lleg':'lowerleg01','foot':'foot'}
def joints(P):
    o=[]
    for b in BN:
        n,_,s=b.partition('.');o.append(jp(P,bones[HEAD[n]+('.'+s if s else '')]['head']))
    return np.array(o)
JA,JB=joints(A),joints(B)
# ── clothes from the tights helper
Y=A[:,1];X=np.abs(A[:,0])
sh=JA[BN.index('uarm.L')];el=JA[BN.index('larm.L')];hip=JA[0];neck=JA[3];ank=JA[BN.index('foot.L')]
armt=((A*[1,1,1]-0)-0)
d=el-sh;L=(d@d)
mir=A.copy();mir[:,0]=X
ta=((mir-sh)@d)/L                                     # 0 shoulder, 1 elbow
arm=w[:,[BN.index(b) for b in('uarm.L','uarm.R','larm.L','larm.R','hand.L','hand.R')]].sum(1)
waist=hip[1]+.55
top=lambda i:Y[i]>waist-1.1 and Y[i]<neck[1]-.12 and (arm[i]<.5 or ta[i]<.58)
pan=lambda i:Y[i]<waist+.35 and Y[i]>ank[1]+.15 and arm[i]<.3
faces={0:[],1:[],2:[],5:[]}
for g,f in F:
    if 'eye' in g:faces[5].append(f)
    if g!='helper-tights':continue
    if all(pan(i) for i in f):faces[2].append(f)
    if all(top(i) for i in f):faces[1].append(f)
cover=np.array(sorted({i for k in(1,2) for f in faces[k] for i in f}))
from itertools import chain
C=A[cover];bodyv=np.arange(13380);near=np.zeros(len(V),bool)
for s in range(0,13380,1000):
    q=A[s:min(s+1000,13380)];near[s:s+len(q)]=(((q[:,None]-C[None])**2).sum(2).min(1)<.42**2)
hem=lambda i:(arm[i]>.5 and ta[i]>.5) or Y[i]>neck[1]-.7 or Y[i]<ank[1]+.5
for g,f in F:
    if g=='body' and not all(near[i] and not hem(i) for i in f):faces[0].append(f)
# ── pack
vid=[];idx=[];part=[];mp={}
for p in(0,1,2,5):
    for f in faces[p]:
        q=[]
        for i in f:
            k=(p,i)
            if k not in mp:mp[k]=len(vid);vid.append(i);part.append(p)
            q.append(mp[k])
        idx+= [q[0],q[1],q[2]]+([q[0],q[2],q[3]] if len(q)==4 else [])
vid=np.array(vid);part=np.array(part)
S=.1;foot=A[:13380,1].min();H=(A[:13380,1].max()-foot)*S;print('height',H,'verts',len(vid),'tris',len(idx)//3)
K=1.78/H*S
off=np.array([0,foot,0])
P=(Ag[vid]-off)*K;Q=(Bg[vid]-[0,B[:13380,1].min(),0])*K
# puff clothes slightly so they read as cloth, not paint
nb={}
for a,b,c in np.array(idx).reshape(-1,3):
    for s,t in((a,b),(b,c),(c,a)):nb.setdefault(s,set()).add(t);nb.setdefault(t,set()).add(s)
edge={}
for a,b,c in np.array(idx).reshape(-1,3):
    for s,t in((a,b),(b,c),(c,a)):k=(min(s,t),max(s,t));edge[k]=edge.get(k,0)+1
rim={v for k,n in edge.items() if n==1 for v in k}
for p_,it in((1,5),(2,14)):                            # soften the cloth so it reads as fabric, not a second skin
    vs=[v for v in np.where(part==p_)[0] if v in nb and v not in rim]
    for _ in range(it):
        for M_ in(P,Q):
            N_=M_.copy()
            for v in vs:N_[v]=.5*M_[v]+.5*M_[list(nb[v])].mean(0)
            M_[:]=N_
vs=[v for v in np.where((part==0)&(P[:,1]<.125))[0] if v in nb]      # round the toes off into a shoe
for _ in range(40):
    for M_ in(P,Q):
        N_=M_.copy()
        for v in vs:N_[v]=.4*M_[v]+.6*M_[list(nb[v])].mean(0)
        M_[:]=N_
# shoes and hair are painted parts of the body
yy=P[:,1];shoe=(part==0)&(yy<.095);top_=P[part==0][:,1].max()
part=part.copy();part[shoe]=3
zf=P[:,2];face=(zf>.045)
jh=(JA[3]-off)*K;hair=(part==0)&(yy>top_-.115)&~((zf>jh[2]+.055)&(yy<top_-.045))|((part==0)&(yy>jh[1]+.10)&(zf<jh[2]-.02))
part[hair]=4
ww=w[vid].copy()
for p_,it in((1,5),(2,16)):                            # softer weights, so cloth folds instead of pinching at the hips
    vs=[v for v in np.where(part==p_)[0] if v in nb]
    for _ in range(it):
        N_=ww.copy()
        for v in vs:N_[v]=.4*ww[v]+.6*ww[list(nb[v])].mean(0)
        ww=N_
o=np.argsort(-ww,1)[:,:4];tw=np.take_along_axis(ww,o,1);tw/=tw.sum(1,keepdims=True);bw=np.round(tw*255).astype(int);bw[:,0]+=255-bw.sum(1)
q=lambda a:np.round(a*16000).astype('<i2')
ja=(JA-off)*K;jb=(JB-[0,B[:13380,1].min(),0])*K
_h=lambda f,k:jp(A,bones[f'finger{f}-{k}.L']['head'])
_u=lambda v:v/np.linalg.norm(v)
HF=np.array([_u(_h(2,1)-_h(5,1)),_u(_h(3,1)-jp(A,bones['wrist.L']['head']))])
print('hand',HF,'knuckle dist',np.linalg.norm(_h(3,1)-jp(A,bones['wrist.L']['head']))*K)
buf=struct.pack('<3I',len(vid),len(idx),len(BN))
buf+=np.c_[q(P),part.astype('<i2')].astype('<i2').tobytes()+np.c_[q(Q-P),np.zeros(len(P),int)].astype('<i2').tobytes()+o.astype('u1').tobytes()+bw.astype('u1').tobytes()+np.array(idx,'<u2').tobytes()+q(ja).tobytes()+q(jb).tobytes()+q(HF).tobytes()
open('../src/athlete.bin','wb').write(buf);print(len(buf)//1024,'KB')
for b,a,c in zip(BN,ja,jb):print(b,a.round(3),c.round(3))
