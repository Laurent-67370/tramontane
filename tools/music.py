# Renders the original soundtrack: python3 tools/music.py <title|...>
import numpy as np, subprocess, sys, os
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; rs=np.random.RandomState(5)
N={'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'Gb':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11}
f=lambda m:440*2**((m-69)/12)
def filt(x,fc,t='low',o=2): return sosfilt(butter(o,np.clip(np.array(fc)/(SR/2),1e-4,.98),t,output='sos'),x)
def env(n,a,d,s,r,hold):
    t=np.arange(n)/SR; e=np.minimum(1,t/max(a,1e-4))*(s+(1-s)*np.exp(-np.maximum(0,t-a)/max(d,1e-4))); return e*np.where(t>hold,np.exp(-(t-hold)/r),1)
def saw(fr,n,ph=0):
    t=(np.arange(n)*fr/SR+ph)%1; dt=fr/SR; y=2*t-1
    a=t<dt; u=t[a]/dt; y[a]-=2*u-u*u-1
    b=t>1-dt; u=(t[b]-1)/dt; y[b]-=u*u+2*u+1; return y
def supersaw(m,dur,br=4000,a=.01,r=.25,s=.7,d=.4,nv=5,sp=.09):
    n=int((dur+r*4)*SR); L=np.zeros(n);R=np.zeros(n)
    for i in range(nv):
        q=(i/(nv-1)*2-1) if nv>1 else 0; w=saw(f(m+q*sp),n,rs.rand()); L+=w*(1-.6*q)/2; R+=w*(1+.6*q)/2
    e=env(n,a,d,s,r,dur)/nv**.5; return np.stack([filt(L*e,br),filt(R*e,br)])
def bass(m,dur,br=700):
    n=int((dur+.12)*SR); x=saw(f(m),n)*.6+np.sin(2*np.pi*f(m-0)*np.arange(n)/SR)*.7+.35*saw(f(m)*1.006,n,.3)
    t=np.arange(n)/SR; lo=filt(x,br*.45); hi=filt(x,br*2.6); k=np.exp(-t/.09); y=(lo*(1-k*.6)+hi*k*.8)*env(n,.003,.2,.7,.03,dur); return np.tanh(y*1.5)[None].repeat(2,0)*.8
def pluck(m,dur,br=3200):
    n=int((dur+.5)*SR);t=np.arange(n)/SR; x=saw(f(m),n)+.6*saw(f(m)*1.004,n,.4); y=filt(x,br)*np.exp(-t/.1)+filt(x,br*.3)*np.exp(-t/.26); y*=np.minimum(1,t/.002)*.5; return np.stack([y,np.roll(y,190)])
def bell(m,dur):
    n=int((dur+1.4)*SR);t=np.arange(n)/SR;F=f(m); y=np.sin(2*np.pi*F*t+1.6*np.exp(-t/.25)*np.sin(2*np.pi*F*3.01*t))*np.exp(-t/.7)+.3*np.sin(2*np.pi*F*2*t)*np.exp(-t/.3); return np.stack([y,np.roll(y,300)])*.5
def lead(m,dur,prev=None,kind=0):
    n=int((dur+.3)*SR);t=np.arange(n)/SR; g=(prev-m)*np.exp(-t/.03) if prev is not None else 0
    vib=.16*np.minimum(1,np.maximum(0,t-.18)/.3)*np.sin(2*np.pi*5.4*t); F=f(m+g+vib); ph=np.cumsum(F)/SR
    if kind==0: y=sum(np.sin(2*np.pi*k*ph)*w for k,w in((1,.7),(2,.5),(3,.42),(4,.26),(5,.2),(6,.12),(7,.09)))
    else: y=np.sin(2*np.pi*ph)+.25*np.sin(4*np.pi*ph)+.12*np.sin(6*np.pi*ph)+.05*filt(rs.randn(n),[2000,6000],'band')
    y*=env(n,.012 if kind==0 else .04,.3,.75,.09,dur)*.42; return np.stack([y,np.roll(y,420)])
def kick():
    n=int(.42*SR);t=np.arange(n)/SR; p=2*np.pi*(46*t+ (150*.032)*(1-np.exp(-t/.032))); y=np.sin(p)*np.exp(-t/.13)*1.1; y[:200]+=rs.randn(200)*.25*np.linspace(1,0,200); return np.tanh(y*1.5)[None].repeat(2,0)
def snare(big=1):
    n=int(.5*SR);t=np.arange(n)/SR; nz=filt(rs.randn(n),[900,9000],'band'); y=nz*np.exp(-t/.09)*.9+np.sin(2*np.pi*190*t+3*np.exp(-t/.02))*np.exp(-t/.07)*.6; w=filt(rs.randn(n),[500,6000],'band')*np.exp(-t/.16)*.35*big*(t<.24); return np.stack([y+w,y+np.roll(w,333)])*.75
def hat(o=0):
    n=int((.3 if o else .08)*SR);t=np.arange(n)/SR; y=filt(rs.randn(n),7500,'high')*np.exp(-t/(.09 if o else .018))*.5; return np.stack([y,y*.8])
def tom(m):
    n=int(.5*SR);t=np.arange(n)/SR; y=np.sin(2*np.pi*(f(m)*t+3*(1-np.exp(-t/.05))))*np.exp(-t/.16)+filt(rs.randn(n),900)*np.exp(-t/.05)*.4; return np.stack([y,y])*.8
def crash():
    n=int(2.4*SR);t=np.arange(n)/SR; return np.stack([filt(rs.randn(n),4200,'high')*np.exp(-t/.6) for _ in(0,1)])*.4
def riser(d):
    n=int(d*SR);t=np.arange(n)/n; return np.stack([filt(rs.randn(n),2500,'high')*t**3 for _ in(0,1)])*.35
KIT=dict(k=kick(),s=snare(),h=hat(),o=hat(1),c=crash())
# key, mode, bpm, chords (scale degree per bar), melody A / B as (degree, eighths); degree None = rest
MIN=[0,2,3,5,7,8,10];DOR=[0,2,3,5,7,9,10];MAJ=[0,2,4,5,7,9,11];LYD=[0,2,4,6,7,9,11];HAR=[0,2,3,5,7,8,11];PHR=[0,1,4,5,7,8,10]
_=None
S={
'title':dict(key='D',mode=DOR,bpm=112,ch=[0,6,3,4,0,6,3,3],chB=[5,6,0,2,5,6,4,4],style='wide',kind=1,A=[(4,3),(7,3),(8,2),(9,4),(8,2),(6,2),(7,3),(5,3),(4,2),(3,6),(_,2),(4,3),(7,3),(8,2),(9,4),(11,4),(10,6),(9,2),(7,8)],B=[(9,4),(8,2),(7,2),(8,6),(6,2),(7,4),(4,4),(6,8),(9,4),(8,2),(7,2),(10,4),(8,4),(8,3),(7,3),(5,2),(6,8)]),
'calanque':dict(key='E',mode=MAJ,bpm=148,ch=[0,4,5,3,0,4,3,4],chB=[3,4,2,5,3,4,0,4],style='drive',kind=0,A=[(4,1),(5,1),(7,2),(_,1),(7,1),(8,1),(9,1),(8,3),(6,3),(4,2),(5,1),(7,1),(9,2),(_,1),(9,1),(7,1),(5,1),(5,6),(_,2),(4,1),(5,1),(7,2),(_,1),(9,1),(10,1),(11,1),(11,3),(8,3),(6,2),(7,2),(5,2),(3,2),(5,2),(6,3),(8,3),(6,2)],B=[(7,3),(5,3),(3,2),(6,3),(8,3),(4,2),(6,4),(4,2),(6,2),(7,6),(9,2),(10,3),(9,3),(7,2),(8,3),(6,3),(4,2),(7,8),(8,4),(6,4)]),
'canyon':dict(key='A',mode=PHR,bpm=138,ch=[0,0,1,0,0,3,1,0],chB=[3,3,0,0,5,5,1,1],style='march',kind=0,A=[(7,3),(8,1),(7,2),(5,2),(4,3),(5,1),(4,4),(8,3),(9,1),(8,2),(7,1),(6,1),(7,8),(7,2),(9,2),(11,3),(10,1),(10,4),(8,4),(8,2),(9,1),(8,1),(7,2),(6,2),(7,8)],B=[(10,3),(9,1),(8,2),(7,2),(8,4),(5,4),(9,3),(8,1),(7,2),(4,2),(7,8),(12,3),(11,1),(9,2),(8,2),(9,4),(7,4),(8,3),(9,1),(8,2),(6,2),(8,6),(_,2)]),
'ville':dict(key='F',mode=MIN,bpm=128,ch=[0,0,5,5,3,3,6,4],chB=[5,6,0,0,5,6,2,4],style='pulse',kind=0,A=[(_,2),(4,1),(6,1),(7,3),(6,1),(4,4),(_,4),(_,2),(4,1),(6,1),(9,3),(7,1),(8,2),(7,2),(5,4),(_,2),(5,1),(7,1),(10,3),(9,1),(7,4),(_,4),(8,2),(7,1),(6,1),(8,2),(6,2),(8,3),(6,3),(4,2)],B=[(9,6),(7,2),(8,6),(6,2),(7,3),(6,1),(4,4),(_,8),(9,4),(12,4),(11,3),(10,1),(8,4),(9,6),(8,2),(8,8)]),
'foret':dict(key='G',mode=DOR,bpm=144,ch=[0,6,0,6,2,6,3,0],chB=[2,6,0,3,2,6,4,4],style='jig',kind=1,A=[(7,2),(4,1),(7,1),(8,1),(9,1),(8,1),(7,1),(6,2),(3,1),(6,1),(8,2),(6,2),(7,2),(4,1),(7,1),(9,1),(11,1),(9,1),(7,1),(8,1),(6,1),(3,1),(6,1),(8,4),(9,2),(11,1),(9,1),(11,2),(13,2),(8,1),(9,1),(8,1),(6,1),(8,4),(7,1),(8,1),(9,1),(10,1),(9,1),(8,1),(7,1),(5,1),(7,8)],B=[(9,3),(11,1),(13,2),(11,2),(10,3),(8,1),(6,4),(7,3),(9,1),(11,2),(9,2),(10,2),(9,1),(8,1),(7,4),(9,3),(11,1),(13,2),(14,2),(13,3),(12,1),(10,4),(11,2),(10,1),(9,1),(8,2),(6,2),(8,8)]),
'banquise':dict(key='B',mode=MIN,bpm=132,ch=[0,5,2,6,0,5,3,4],chB=[5,2,6,0,5,2,4,4],style='glass',kind=1,A=[(7,4),(9,2),(11,2),(9,4),(7,4),(6,4),(9,2),(8,2),(8,8),(7,4),(9,2),(11,2),(12,4),(9,4),(10,3),(9,3),(7,2),(8,8)],B=[(12,6),(11,2),(11,4),(9,4),(10,6),(8,2),(7,8),(12,6),(14,2),(13,4),(11,4),(11,3),(10,3),(8,2),(8,8)]),
'nuages':dict(key='C',mode=LYD,bpm=140,ch=[0,1,0,1,5,4,3,4],chB=[5,1,0,4,5,1,4,4],style='drive',kind=1,A=[(7,3),(9,3),(11,2),(10,3),(8,3),(12,2),(11,6),(9,2),(8,8),(9,3),(11,3),(12,2),(11,3),(8,3),(6,2),(7,3),(5,3),(7,2),(8,8)],B=[(9,4),(7,4),(8,3),(10,3),(12,2),(11,8),(8,3),(9,3),(11,2),(12,4),(9,4),(12,3),(10,3),(8,2),(11,4),(13,4),(11,6),(_,2)]),
'desert':dict(key='D',mode=HAR,bpm=134,ch=[0,0,3,0,5,3,4,0],chB=[5,3,0,4,5,3,4,4],style='jig',kind=1,A=[(7,3),(8,1),(9,2),(8,1),(7,1),(6,2),(7,6),(10,3),(9,1),(8,2),(10,2),(9,2),(8,1),(7,1),(7,4),(9,3),(10,1),(12,2),(11,2),(10,2),(9,1),(8,1),(8,4),(8,2),(6,1),(8,1),(9,2),(8,2),(7,8)],B=[(12,4),(11,2),(9,2),(10,3),(9,1),(8,4),(9,3),(8,1),(7,2),(9,2),(8,2),(6,2),(4,4),(12,3),(13,1),(14,4),(13,2),(12,2),(10,4),(11,3),(10,1),(9,2),(8,2),(8,3),(6,3),(_,2)]),
'volcan':dict(key='G',mode=MIN,bpm=152,ch=[0,0,5,6,0,0,3,4],chB=[5,6,0,2,5,6,4,4],style='march',kind=0,A=[(7,1),(7,1),(_,1),(7,1),(9,2),(8,2),(7,1),(7,1),(_,1),(4,1),(6,4),(7,2),(9,2),(12,4),(11,3),(10,1),(8,4),(7,1),(7,1),(_,1),(7,1),(9,2),(11,2),(14,3),(12,1),(11,4),(10,2),(9,1),(8,1),(7,2),(5,2),(6,2),(8,2),(11,4)],B=[(12,3),(11,1),(9,4),(13,3),(12,1),(10,4),(11,2),(9,2),(7,4),(9,2),(11,2),(13,4),(12,3),(14,1),(16,4),(15,2),(13,2),(10,4),(11,6),(10,2),(8,3),(6,3),(8,2)]),
}
for _n,_s in S.items():
    if _n!='title': assert all(sum(l for _,l in _s[k])==64 for k in 'AB'),(_n,[sum(l for _,l in _s[k]) for k in 'AB'])
def make(name):
    s=S[name]; key=N[s['key']]; key-=12*(key>6); mode=s['mode']; bt=60/s['bpm']; bar=4*bt; e8=bt/2
    deg=lambda d,o:12*(o+1)+key+mode[d%7]+12*(d//7)
    form=['I','A','A','B','A2','Br','B','B2'] if name!='title' else ['I','A','B','A2']
    bars=8*len(form); T=int(bars*bar*SR); mix={k:np.zeros((2,T+SR*6)) for k in('drum','bass','pad','arp','lead')}
    def put(b,x,t,g=1.,pan=0): 
        i=int(t*SR); mix[b][0,i:i+x.shape[1]]+=x[0]*g*(1-max(0,pan)); mix[b][1,i:i+x.shape[1]]+=x[1]*g*(1+min(0,pan))
    st=s['style']; memo={}
    def M(fn,*a):
        if (fn,a) not in memo: memo[(fn,a)]=fn(*a)
        return memo[(fn,a)]
    for si,sec in enumerate(form):
        ch=s['chB'] if sec[0]=='B' and sec!='Br' else s['ch']; full=sec not in('I','Br')
        for b in range(8):
            t0=(si*8+b)*bar; c=ch[b]; ton=[c,c+2,c+4]+([c+6] if st in('wide','glass','pulse') else [])
            if b==0 and sec!='I': put('drum',KIT['c'],t0,.8)
            for i,d in enumerate(ton): put('pad',M(supersaw,deg(d,4)+(0 if d<7 else -12),bar*.97,1700 if full else 1000,.06,.3),t0,.2,(i%3-1)*.35)
            pat={'drive':[0,0,1,0,0,0,1,0],'march':[0,0,0,2,0,0,1,1],'pulse':[0,1,0,0,0,1,0,1],'jig':[0,0,1,0,0,1,0,2],'glass':[0,0,0,0,1,0,0,1],'wide':[0,0,0,0,0,0,1,1]}[st]
            if sec!='I' or b>=4:
                for i in range(8): put('bass',M(bass,deg(c+(4 if pat[i]==2 else 0),1)+(12 if pat[i]==1 else 0),e8*.82,600 if not full else 900),t0+i*e8,.55)
            order={'glass':[0,2,1,3,2,4,3,1],'jig':[0,1,2,0,1,2,1,2]}.get(st,[0,1,2,3,2,1,3,2]); al=ton+[c+7,c+9]
            for i in range(16):
                if st=='wide' and i%2: continue
                put('arp',M(bell if st in('glass','wide') else pluck,deg(al[order[i%8]%len(al)],5 if i%4==0 or st=='glass' else 4),.12),t0+i*e8/2,(.2 if full else .27)*(1 if i%4==0 else .7),.5*(-1)**i)
            if sec=='I' and b<4: 
                for i in range(8): put('drum',KIT['h'],t0+i*e8,.35)
            elif sec=='Br':
                for i in((0,3,6) if b<6 else range(8)): put('drum',M(tom,38 if i%2 else 45),t0+i*e8,.55+.04*i)
                if b==6: put('drum',riser(bar*2),t0,1)
            else:
                ks={'drive':[0,2,4,6],'march':[0,3,4,6],'pulse':[0,2,4,6],'jig':[0,3,4,5],'glass':[0,3,5],'wide':[0,3,4]}[st]
                for i in ks: put('drum',KIT['k'],t0+i*e8,.95)
                for i in(2,6): put('drum',KIT['s'],t0+i*e8,.62)
                for i in range(16): put('drum',KIT['o'] if i%4==2 else KIT['h'],t0+i*e8/2,[.5,.25,.6,.25][i%4])
                if b%8==7:
                    for i in range(6): put('drum',M(tom,50-i*2),t0+bar-(6-i)*e8/2,.6)
        if sec!='I' and sec!='Br' or name=='title' and sec!='I':
            t=si*8*bar; pv=None
            for d,l in(s['B'] if sec[0]=='B' else s['A']):
                if d is not None:
                    m=deg(d,4); put('lead',lead(m,l*e8*.94,pv,s['kind']),t,.62)
                    if sec.endswith('2'): put('lead',lead(m+12 if m<74 else deg(d+2,4),l*e8*.94,None,1-s['kind']),t,.26,.3)
                    pv=m
                else: pv=None
                t+=l*e8
    # sidechain, delay, plate-like reverb, loop-tail wrap
    t=np.arange(T+SR*6)/SR; duck=1-.5*np.exp(-((t%bt))/.09); 
    for k,q in(('pad',1),('bass',.7),('arp',.5)): mix[k]*=1-(1-duck)*q
    def dly(x,d,fb): 
        y=x.copy(); 
        for i in range(1,5): n=int(d*i*SR); y[:,n:]+=x[::(-1 if i%2 else 1),:-n]*fb**i
        return y
    mix['lead']=dly(mix['lead'],e8*1.5,.32); mix['arp']=dly(mix['arp'],e8*1.5,.38)
    n=int(2.2*SR); ir=np.stack([filt(rs.randn(n),[250,6500],'band')*np.exp(-np.arange(n)/SR/.55) for _ in(0,1)])*.018
    send=mix['lead']*.9+mix['pad']*.6+mix['arp']*.8+filt(mix['drum'],500,'high')*.16
    wet=np.stack([fftconvolve(send[i],ir[i])[:T+SR*6] for i in(0,1)])
    out=mix['drum']*.8+mix['bass']*.62+mix['pad']*.9+mix['arp']*.8+mix['lead']*.72+wet*.75
    out=np.stack([filt(o,28,'high') for o in out]); out[:,:SR*6]+=out[:,T:T+SR*6]; out=out[:,:T]
    out/=np.percentile(np.abs(out),99.6); out=np.tanh(out*1.02)*.8
    os.makedirs('assets/music',exist_ok=True); p=f'assets/music/{name}.ogg'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libopus','-b:a','104k',p],input=out.T.astype('<f4').tobytes(),check=True)
    print(name,round(T/SR,1),'s rms',round(float(np.sqrt((out**2).mean())),3),os.path.getsize(p)//1024,'Ko')
make(sys.argv[1])
