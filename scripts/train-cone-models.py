"""Reproducible neural surrogates for the educational Taylor–Maccoll cone.
Weak attached solutions for air, zero incidence. Vectorized RK4 training and
independent SciPy DOP853 shooting for blind validation.
"""
import json, math
from pathlib import Path
import numpy as np
from scipy.stats import qmc
from scipy.linalg import lstsq
from scipy.integrate import solve_ivp
from scipy.optimize import brentq
G=1.4
LOW=np.array([1.8,7.])
HIGH=np.array([4.,20.])
ROOT=Path(__file__).resolve().parents[1]/'ai-models'

def shock(M,b):
    V=M/np.sqrt(M*M+5)
    mn=M*np.sin(b)
    rho=2.4*mn*mn/(.4*mn*mn+2)
    return V*np.cos(b),-V*np.sin(b)/rho

def rk(M,b,c,n=192,history=False):
    v,w=shock(M,b)
    vv=[v.copy()] if history else None
    ww=[w.copy()] if history else None
    crossed=np.zeros_like(M,dtype=bool)
    def ode(t,v,w):
        a=.2*(1-v*v-w*w);d=a-w*w
        return w,(v*w*w-a*(2*v+w/np.tan(t)))/d
    for j in range(n):
        z=(j/n)**1.5;z2=((j+1)/n)**1.5
        t=b+(c-b)*z;h=(c-b)*(z2-z)
        a,k=ode(t,v,w);aa,kk=ode(t+h/2,v+h*a/2,w+h*k/2)
        aaa,kkk=ode(t+h/2,v+h*aa/2,w+h*kk/2);aaaa,kkkk=ode(t+h,v+h*aaa,w+h*kkk)
        vnew=v+h/6*(a+2*aa+2*aaa+aaaa);wnew=w+h/6*(k+2*kk+2*kkk+kkkk)
        if history:v,w=vnew,wnew;vv.append(v.copy());ww.append(w.copy())
        else:
            v=np.where(crossed,v,vnew);w=np.where(crossed,w,wnew)
            crossed|=w>=0
    if history:return np.array(vv).T,np.array(ww).T
    return w
def targets(X):
    M,t=X.T;c=np.deg2rad(t);mu=np.arcsin(1/M)
    lo=np.maximum(mu+.002*(np.pi/2-mu),c+1e-5);hi=mu+.25*(np.pi/2-mu)
    assert np.all(rk(M,lo,c)<0) and np.all(rk(M,hi,c)>0),'unbracketed'
    for _ in range(32):
        b=(lo+hi)/2;w=rk(M,b,c);hi=np.where(w>=0,b,hi);lo=np.where(w<0,b,lo)
    b=(lo+hi)/2
    v,w=rk(M,b,c,n=192,history=True)
    assert np.max(abs(w[:,-1]))<2e-6
    return b,v,w
def fit(X,Y,width,seed):
    rng=np.random.default_rng(seed)
    mean=X.mean(0);scale=X.std(0);ym=Y.mean(0);ys=Y.std(0)
    W=rng.normal(size=(X.shape[1],width))*np.repeat([.25,.5,.9,1.4],width//4)
    bias=rng.uniform(-1.7,1.7,width)
    A=np.column_stack([np.tanh((X-mean)/scale@W+bias),np.ones(len(X))])
    coef=lstsq(np.vstack([A,np.eye(width+1)*.00005]),np.vstack([(Y-ym)/ys,np.zeros((width+1,Y.shape[1]))]),lapack_driver='gelsy')[0]
    def pred(X):
        return (np.tanh((X-mean)/scale@W+bias)@coef[:-1]+coef[-1])*ys+ym
    obj={'inputMean':mean.tolist(),'inputScale':scale.tolist(),'outputMean':ym.tolist(),'outputScale':ys.tolist(),
         'layers':[{'weights':W.T.tolist(),'bias':bias.tolist()},{'weights':coef[:-1].T.tolist(),'bias':coef[-1].tolist()}]}
    return pred,obj
def independent(M,theta,z):
    c=math.radians(theta);mu=math.asin(1/M)
    def ode(t,y):
        v,w=y;a=.2*(1-v*v-w*w)
        return [w,(v*w*w-a*(2*v+w/math.tan(t)))/(a-w*w)]
    def calc(b,dense=False):
        # Terminate first cone-surface event when bracketing the weak solution.
        def wall(t,y):return y[1]
        wall.terminal=True;wall.direction=1
        return solve_ivp(ode,[b,c],shock(M,b),method='DOP853',rtol=2e-11,atol=1e-12,
                         max_step=.01,events=None if dense else wall,dense_output=dense)
    def res(b):
        s=calc(b);return c-s.t_events[0][0] if len(s.t_events[0]) and s.t_events[0][0]<c else (s.t_events[0][0]-c if len(s.t_events[0]) else s.y[1,-1])
    b=brentq(res,max(mu+.002*(math.pi/2-mu),c+1e-5),mu+.25*(math.pi/2-mu),xtol=1e-12)
    s=calc(b,True)
    assert s.success and abs(s.y[1,-1])<1e-7
    return b,s.sol(b+(c-b)*z)
def metrics(ref,pred):
    e=pred-ref
    return {'rel_l2':float(np.linalg.norm(e)/np.linalg.norm(ref)),'rel_linf':float(max(abs(e))/max(abs(ref))),
            'mae':float(np.mean(abs(e))),'max_abs':float(max(abs(e))),'max_pointwise_relative':float(max(abs(e/ref)))}
if __name__=='__main__':
    X=qmc.scale(qmc.Sobol(2,scramble=True,seed=725).random_base2(12),LOW,HIGH)
    edge=qmc.scale(qmc.Sobol(2,scramble=True,seed=727).random_base2(8),LOW,HIGH)
    X=np.concatenate([X,*[np.c_[np.full(len(edge),m),edge[:,1]] for m in (LOW[0],HIGH[0])],
                      *[np.c_[edge[:,0],np.full(len(edge),t)] for t in (LOW[1],HIGH[1])]])
    B,V,W=targets(X)
    print('training target generation completed',len(X),flush=True)
    Xb=np.c_[X[:,0],np.log(X[:,1])]
    bp,bobj=fit(Xb,np.log(B-np.arcsin(1/X[:,0]))[:,None],384,728)
    q=np.linspace(0,1,193)**1.5
    idx=np.array([1,2,4,7,11,16,24,34,46,61,78,96,115,135,155,173,187,192])
    zz=q[idx]
    vs,ws=shock(X[:,0],B)
    # The radial component recovers exact shock velocity; tangential velocity
    # is zero on the cone and exact immediately behind the shock.
    radial=(V[:,idx]-vs[:,None])/zz
    tang=np.log(W[:,idx[:-1]]/(ws[:,None]*(1-zz[:-1])))
    # Extrapolate the smooth factored tangential value to the last training station
    # from the first-order Taylor–Maccoll wall derivative -2 v_r.
    tang=np.c_[tang,np.log((-2*V[:,-1])*(B-np.deg2rad(X[:,1]))/ws)]
    xf=np.column_stack([np.repeat(Xb[:,0],len(zz)),np.repeat(Xb[:,1],len(zz)),np.tile(zz,len(X))])
    yf=np.column_stack([radial.ravel(),tang.ravel()])
    fp,fobj=fit(xf,yf,384,729)
    print('training fits complete',len(xf),flush=True)
    # independent adaptive integration and separate seed; 256 cases, 21 angular locations
    test=qmc.scale(qmc.Sobol(2,scramble=True,seed=3301).random_base2(8),LOW,HIGH)
    z=np.linspace(0,1,21);refb=[];predb=[];refm=[];predm=[]
    for M,t in test:
        br,y=independent(M,t,z)
        ba=math.asin(1/M)+math.exp(bp(np.array([[M,math.log(t)]]))[0,0])
        v,w=shock(M,ba)
        ans=fp(np.c_[np.full(len(z),M),np.full(len(z),math.log(t)),z])
        vv=v+z*ans[:,0];ww=w*(1-z)*np.exp(ans[:,1]-ans[0,1]*(1-z)**8)
        mr=np.sqrt(5*np.sum(y*y,axis=0)/(1-np.sum(y*y,axis=0)))
        y2=vv*vv+ww*ww;ma=np.sqrt(5*y2/(1-y2))
        refm.extend(mr);predm.extend(ma);refb.append(br);predb.append(ba)
    bm=metrics(np.array(refb),np.array(predb));fm=metrics(np.array(refm),np.array(predm))
    print('shock metrics',bm,'field Mach metrics',fm,flush=True)
    assert bm['max_pointwise_relative']<.002 and fm['max_pointwise_relative']<.005
    training={'source':'Independent Taylor–Maccoll educational extension','gamma':G,'MRange':[1.8,4.],'angleRangeDeg':[7.,20.],
              'branch':'weak attached','seed':725,'reference':'vectorized RK4; independent DOP853 shooting blind test','blindCases':len(test)}
    bobj.update(training={**training,'samples':len(X),'features':'M, log cone half-angle','target':'log(beta - Mach angle)'},metrics=bm)
    fobj.update(training={**training,'samples':len(xf),'features':'M, log cone half-angle, normalized angular position',
                          'target':'factored radial increment and log tangential factor; inference subtracts boundary error times (1-z)^8 to enforce shock and wall tangency'},metrics=fm)
    for name,obj in [('cone-shock',bobj),('cone-field',fobj)]:
        (ROOT/(name+'.json')).write_text(json.dumps(obj,separators=(',',':'))+'\n')
