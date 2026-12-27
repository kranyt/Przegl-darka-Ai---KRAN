"""1000 animacji z bazy CMU Motion Capture (mocap.cs.cmu.edu, konwersja BVH: B. Hahne) -> game/assets/anim/moves.bin + moves.json
Uzycie: python mocap.py KATALOG_cmu-mocap OUT_DIR.  Kazda animacja to inny, rozlaczny fragment nagrania."""
import sys, os, re, json, collections
from multiprocessing import Pool
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]; FPS=15; WANT=1000
B=['pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r']
J=['Hips','LowerBack','Spine','Spine1','Neck1','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot']
PAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,0,17,18]
# (kategoria, slowa kluczowe, limit, petla) - kolejnosc = pierwszenstwo
CAT=[('taniec',r'danc|salsa|charleston|lindy|ballet|arabesque|pirouette|twist(?!ed)|cha-?cha|waltz|jete',130,0),
('sport',r'basketball|soccer|golf|putt|tee|\bball\b|boxing|punch|kick|swing|throw|frisbee|tai chi|martial|swordplay|sword|bat\b|catch|dribble',110,0),
('cwiczenia',r'yoga|stretch|jumping jack|squat|exercis|cartwheel|flip|handspring|push.?up|sit.?up|balanc|range of motion|warm',80,0),
('praca',r'wash|sweep|mop|vacuum|paint|hammer|pick|lift|carry|box|suitcase|fish|sew|screw|saw|cook|mix|chalk|push|pull|ladder|umbrella|headphone|drink|eat|unscrew|open|put|dig|rake|shovel|clean the|dust',115,0),
('emocje',r'laugh|cry|sad|happy|scared|angry|anger|quarrel|shrug|mope|excit|surpris|comfort|scream|cheer|depress|whistle|yawn|curtsey',62,0),
('gesty',r'story|vacation|conversation|talk|gestur|signal|wave|waving|point|direct traffic|shake hands|shaking hands|hand|greet|bow|explain|phone|discuss|clap|look|wait|idle|stand|peek|search',150,0),
('skoki',r'jump|hop|leap|climb|crawl|roll|dive|duck|step over|get up|laying|ledge|step',80,0),
('bieg',r'\brun|jog|sprint',60,1),
('chod',r'walk|march|limp|sneak|navigate|stroll|wander|creep|prowl|strut|swagger|stagger',205,1),
('siedzenie',r'\bsit',20,0)]
BAN=re.compile(r"mickey|superhero|roadrunner|singing in the rain|michael|jackson|chaplin|spider|batman|superman|zombie boy|teapot|cock robin|nursery|ring around|sexy|ghetto|t-?rex|human subject|subject b|unknown|^clean$|static pose|motorcycle|swim|stroke|free style|mummy|macarena",re.I)
def parse(p):
    s=open(p,errors='replace').read(); i=s.index('MOTION'); names=[];par=[];off=[];ch=[];st=[];n=0
    for l in s[:i].split('\n'):
        w=l.split()
        if not w: continue
        if w[0] in('ROOT','JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); off.append(None); ch.append(None); cur=len(names)-1
        elif w[0]=='End': cur=-2
        elif w[0]=='{': st.append(cur)
        elif w[0]=='}': st.pop()
        elif w[0]=='OFFSET' and st[-1]>=0: off[st[-1]]=[float(x) for x in w[1:]]
        elif w[0]=='CHANNELS': ch[st[-1]]=(n,w[2:]); n+=int(w[1])
    h=s[i:].split('\n',3); ft=float(h[2].split()[-1]); d=np.array(h[3].split(),dtype=np.float32).reshape(-1,n); return names,par,np.array(off),ch,ft,d
def euler(d,ch):
    q=None
    for k,c in enumerate(ch[1]):
        if 'rot' not in c: continue
        a=np.radians(d[:,ch[0]+k])/2; r=np.zeros((len(d),4)); r[:,3]=np.cos(a); r[:,'XYZ'.index(c[0])]=np.sin(a); q=r if q is None else mul(q,r)
    return q
def mul(a,b): x1,y1,z1,w1=np.moveaxis(a,-1,0); x2,y2,z2,w2=np.moveaxis(b,-1,0); return np.stack([w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2],-1)
def inv(q): return q*np.array([-1,-1,-1,1])
def rot(q,v): u=q[...,:3]; t=2*np.cross(u,v); return v+q[...,3:]*t+np.cross(u,t)
def yq(a): return np.stack([0*a,np.sin(a/2),0*a,np.cos(a/2)],-1)
def load(p):
    names,par,off,ch,ft,d=parse(p); st=max(1,round(1/ft/60)); d=np.concatenate([d[:1],d[1::st]]); fps=1/ft/st; R={};P={}
    for i,n in enumerate(names):
        q=euler(d,ch[i]); R[i]=q if par[i]<0 else mul(R[par[i]],q); P[i]=d[:,ch[i][0]:ch[i][0]+3].copy() if par[i]<0 else P[par[i]]+rot(R[par[i]],np.broadcast_to(off[i],(len(d),3)))
    ix=[names.index(j) for j in J]; W=np.stack([mul(R[i],np.broadcast_to(inv(R[i][:1]),R[i].shape)) for i in ix],1)
    leg=np.linalg.norm(off[names.index('LeftLeg')])+np.linalg.norm(off[names.index('LeftFoot')]); hip=(P[names.index('LeftUpLeg')]+P[names.index('RightUpLeg')])/2; hip=hip[1:]/leg; feet=np.minimum(P[names.index('LeftFoot')][1:,1],P[names.index('RightFoot')][1:,1])/leg; ank=feet.copy()
    return W[1:],hip,(np.percentile(ank,3),ank),fps
def cont(q):
    s=np.where((q[1:]*q[:-1]).sum(-1)<0,-1.,1.); s=np.concatenate([np.ones((1,)+s.shape[1:]),np.cumprod(s,0)]); return q*s[...,None]
def work(a):
    p,cat,loop,desc=a
    try: W,hip,floor,fps=load(p)
    except Exception as e: return []
    n=len(W)
    if n<fps*1.2: return []
    f=rot(W[:,0],np.broadcast_to([0,0,1.],(n,3))); hd=np.unwrap(np.arctan2(f[:,0],f[:,2])); W=W.copy(); L=np.stack([W[:,0]]+[mul(inv(W[:,PAR[k]]),W[:,k]) for k in range(1,20)],1); L=cont(L)
    av=2*np.arccos(np.clip(np.abs((L[1:]*L[:-1]).sum(-1)),0,1))*fps; av=np.concatenate([av,av[-1:]]); bad=(av.max(1)>32); en=av[:,1:].mean(1); vel=np.gradient(hip,axis=0)*fps; res=[]
    def out(a,b,lp,sp=0):
        m=max(4,round((b-a)/fps*FPS)); t=np.linspace(a,b,m+1)[: m+(0 if lp else 1)]; i=np.minimum(t.astype(int),n-2); u=(t-i)[:,None,None]; q=L[i]*(1-u)+L[i+1]*u; q/=np.linalg.norm(q,axis=-1,keepdims=True)
        def at(x): return x[i]*(1-u[:,0])+x[i+1]*u[:,0]
        h=at(hd[:,None])[:,0]; w=at(hip)
        if lp:   # chod w miejscu: usuwamy kurs i przemieszczenie, domykamy petle
            k=np.arange(m)/m; h0=np.convolve(np.pad(h,(m//2,m//2),'edge'),np.ones(m)/m,'same')[m//2:m//2+m]; r=np.stack([0*h,w[:,1],0*h],-1); q[:,0]=mul(yq(-h0),q[:,0]); e=L[min(n-1,int(b))]; s0=L[int(a)]; e=e*np.sign((e*s0).sum(-1,keepdims=True)); D=(s0-e)[None]*(k[:,None,None]**2)*1.0; e0=mul(yq(np.array([-hd[min(n-1,int(b))]])),L[min(n-1,int(b))][:1]); s00=mul(yq(np.array([-hd[int(a)]])),L[int(a)][:1]); D[:,0]=0; q=q+D; r[:,1]+=(w[0,1]-hip[min(n-1,int(b)),1])*k**2
        else:
            q[:,0]=mul(yq(np.full(len(h),-h[0])),q[:,0]); c,s=np.cos(-h[0]),np.sin(-h[0]); x=w-w.mean(0); r=np.stack([x[:,0]*c+x[:,2]*s,w[:,1],-x[:,0]*s+x[:,2]*c],-1)
        q=cont(q/np.linalg.norm(q,axis=-1,keepdims=True)); seg=floor[1][int(a):int(b)+1]; lo=seg.min() if lp or cat!='skoki' else np.percentile(seg,8); r[:,1]-=lo+(.0 if lp else .0); res.append(dict(cat=cat,desc=desc,src=os.path.basename(p)[:-4],q=q.astype('f4'),r=r.astype('f4'),hm=float(np.percentile(r[:,1],3)),loop=int(lp),sp=float(sp),en=float(en[int(a):int(b)].mean()),s=round(a/fps,2)))
    if loop:
        i=int(fps*.4); 
        while i<n-fps*.9 and len(res)<(5 if cat=='chod' else 3):
            lo,hi=int(fps*(.75 if cat=='chod' else .5)),int(fps*(1.9 if cat=='chod' else 1.1)); hi=min(hi,n-2-i)
            if hi<=lo: break
            dq=1-np.abs((L[i+lo:i+hi,1:]*L[i,1:]).sum(-1)); dv=((L[i+lo+1:i+hi+1,14:]-L[i+lo:i+hi,14:])-(L[i+1,14:]-L[i,14:])); c=dq.sum(1)+.6*np.abs(dv).sum((1,2)); k=int(c.argmin()); b=i+lo+k; dh=abs(hd[b]-hd[i]); v=np.linalg.norm((hip[b]-hip[i])[[0,2]])/((b-i)/fps)
            if c[k]<(.10 if cat=='chod' else .26) and dh<.45 and not bad[i:b].any() and v>(.35 if cat=='chod' else 1.7) and ((hip[b]-hip[i])[[0,2]]@np.array([np.sin(hd[i]),np.cos(hd[i])]))>0: out(i,b,1,v); i=b+int(fps*.5)
            else: i+=int(fps*.25)
    else:
        i=int(fps*.3)
        while i<n-fps*1.6 and len(res)<14:
            b=min(n-2,i+int(fps*4.4)); ok=0
            while b-i>fps*1.5:
                x=hip[i:b]
                if (np.ptp(x[:,0])<1.3 and np.ptp(x[:,2])<1.3 and not bad[i:b].any()): ok=1; break
                b-=int(fps*.4)
            e=en[i:b].mean()
            if ok and e>(.10 if cat=='gesty' else .25): out(i,b,0); i=b+int(fps*.2)
            else: i+=int(fps*.7)
    return res
def pack(q):
    a=np.abs(q); k=a.argmax(-1); s=np.sign(np.take_along_axis(q,k[...,None],-1)); q=q*s; idx=np.array([[1,2,3],[0,2,3],[0,1,3],[0,1,2]])[k]; v=np.clip(np.round((np.take_along_axis(q,idx,-1)*np.sqrt(2)*.5+.5)*1023),0,1023).astype('u4'); return (k.astype('u4')<<30)|(v[...,0]<<20)|(v[...,1]<<10)|v[...,2]
if __name__=='__main__':
    T=[]
    for l in open(SRC+'/cmu-mocap-index-text.txt',errors='replace'):
        m=re.match(r'^(\d+)_(\d+)\s+(.*\S)',l)
        if not m or BAN.search(m[3]): continue
        p=f'{SRC}/data/{int(m[1]):03d}/{int(m[1]):02d}_{m[2]}.bvh'
        if not os.path.exists(p): p=f'{SRC}/data/{int(m[1]):03d}/{m[1]}_{m[2]}.bvh'
        if not os.path.exists(p): continue
        for c,rx,lim,lp in CAT:
            if re.search(rx,m[3],re.I): T.append((p,c,lp,m[3][:80])); break
    print('nagran:',len(T),collections.Counter(t[1] for t in T),flush=True)
    with Pool(4) as po: R=[r for r in po.imap(work,T,8)]
    by=collections.defaultdict(list)
    for r in R:
        for k,x in enumerate(r): by[x['cat']].append((k,len(by[x['cat']]),x))   # najpierw po jednym fragmencie z kazdego nagrania
    print('fragmentow:',{c:len(v) for c,v in by.items()}); lim={c:l for c,_,l,_ in CAT}; sel=[]; rest=[]
    for c,_,l,_ in CAT:
        v=[x for _,_,x in sorted(by[c],key=lambda t:t[:2])]; sel+=v[:l]; rest+=[(i,x) for i,x in enumerate(v[l:])]
    rest=[x for _,x in sorted(rest,key=lambda t:t[0])]; sel+=rest[:WANT-len(sel)]; sel=sel[:WANT]; order=[c[0] for c in CAT]; sel.sort(key=lambda x:(order.index(x['cat']),x['sp']))
    assert len({(x['src'],x['s']) for x in sel})==len(sel)
    os.makedirs(OUT,exist_ok=True); buf=bytearray(); idx=[]
    for x in sel:
        idx.append([x['cat'],x['desc'],x['src'],len(x['q']),x['loop'],round(x['sp'],3),round(x['en'],2),len(buf)//88,round(x['hm'],2)]); q=pack(x['q']); r=np.clip(np.round(x['r']*8192),-32768,32767).astype('<i2')
        for f in range(len(q)): buf+=q[f].astype('<u4').tobytes()+r[f].tobytes()+b'\0\0'
    open(OUT+'/moves.bin','wb').write(buf); json.dump({'fps':FPS,'bones':B,'zrodlo':'CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu','n':idx},open(OUT+'/moves.json','w'),ensure_ascii=False,separators=(',',':')); print('animacji:',len(sel),'z nagran:',len({x['src'] for x in sel}),'MB',len(buf)/1e6,collections.Counter(x['cat'] for x in sel),'sek',round(sum(len(x['q']) for x in sel)/FPS))
