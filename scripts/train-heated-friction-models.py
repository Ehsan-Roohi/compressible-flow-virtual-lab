"""Train shallow tanh networks (fixed seeded hidden features, fitted output weights).
Independent numerical targets: vectorized RK4 on log Mach; blind targets use
a finer step and an independently sampled Sobol grid. No reference solver
is used during browser inference.
Only moderate heating, non-sonic, constant-area air ducts are trained.
"""
import json
from pathlib import Path
import numpy as np
from scipy.stats import qmc
from scipy.linalg import lstsq

G=1.4
BUDGET=.55
BRANCHES={'sub':(.3,.8),'sup':(1.3,4.)}
ROOT=Path(__file__).resolve().parents[1]/'ai-models'
def fractions(X):
    M,t,mix=X.T
    m=M*M
    F=(1-m)/(G*m)+(G+1)/(2*G)*np.log((G+1)*m/(2+(G-1)*m))
    r=2*(G+1)*m/(1+G*m)**2*(1+(G-1)*m/2)
    return t*mix*F,t*(1-mix)*(1/r-1)
def integrate(X,wall,steps):
    M,t,mix=X.T
    lam,h=fractions(X)
    w=np.log(M)
    def deriv(z,y):
        m=np.exp(2*y)
        if wall:
            k=lam/2
            # Ratio of expm1 terms, including the zero-friction limit.
            den=-np.expm1(-k)
            factor=np.divide(-np.expm1(-k*z),den,out=np.full_like(k,z),where=den!=0)
            slope=np.divide(k*np.exp(-k*z),den,out=np.ones_like(k),where=den!=0)
        else:
            factor=z;slope=1
        logheat=h*slope/(1+h*factor)
        return (1+.2*m)/(2*(1-m))*((1+G*m)*logheat+G*m*lam)
    dz=1/steps
    for j in range(steps):
        z=j*dz
        a=deriv(z,w);b=deriv(z+dz/2,w+dz*a/2);c=deriv(z+dz/2,w+dz*b/2);d=deriv(z+dz,w+dz*c)
        w+=dz*(a+2*b+2*c+d)/6
    result=np.exp(w)
    assert np.all(np.isfinite(result)) and np.all((result<1)==(M<1))
    return result
def train(branch,wall):
    lo,hi=BRANCHES[branch]; seed=174+(branch=='sup')*13+wall*5
    rng=np.random.default_rng(seed)
    low=np.array([lo,0.,0.]);high=np.array([hi,BUDGET,1.])
    X=qmc.scale(qmc.Sobol(3,scramble=True,seed=seed).random_base2(14),low,high)
    # Boundary faces help accuracy at limiting heat/friction fractions.
    edge=qmc.scale(qmc.Sobol(3,scramble=True,seed=seed+1).random_base2(10),low,high)
    X=np.concatenate([X,*[np.column_stack([edge[:,:2],np.full(len(edge),v)]) for v in (0,1)],
                     *[np.column_stack([np.full(len(edge),v),edge[:,1:]]) for v in (lo,hi)]])
    Y=np.log(integrate(X,wall,96)/X[:,0])/X[:,1]
    mean=X.mean(0);scale=X.std(0);ym=Y.mean();ys=Y.std()
    Z=(X-mean)/scale
    # A true one-hidden-layer neural network. Tanh feature weights are
    # seeded; output weights are fit by regularized least squares.
    n=384
    W=rng.normal(size=(3,n))*np.repeat([.28,.55,1.0],n//3)
    bias=rng.uniform(-1.6,1.6,n)
    H=np.tanh(Z@W+bias)
    A=np.column_stack([H,np.ones(len(H))])
    coef=lstsq(np.vstack([A,np.eye(n+1)*.0001]),np.r_[(Y-ym)/ys,np.zeros(n+1)],lapack_driver='gelsy')[0]
    def predict(X):
        target=(np.tanh((X-mean)/scale@W+bias)@coef[:-1]+coef[-1])*ys+ym
        return X[:,0]*np.exp(X[:,1]*target)
    test=qmc.scale(qmc.Sobol(3,scramble=True,seed=seed+77).random_base2(12),low,high)
    # independent fine-resolution integration on a separate Sobol grid
    ref=integrate(test,wall,512)
    pred=predict(test);err=pred-ref
    metrics={'rel_l2':float(np.linalg.norm(err)/np.linalg.norm(ref)), 'rel_linf':float(max(abs(err))/max(ref)),
             'mae':float(np.mean(abs(err))), 'max_abs':float(max(abs(err))), 'max_pointwise_relative':float(max(abs(err/ref)))}
    assert metrics['max_pointwise_relative']<.003,metrics
    assert np.all((pred<1)==(test[:,0]<1))
    model={'inputMean':mean.tolist(),'inputScale':scale.tolist(),'outputMean':[float(ym)],'outputScale':[float(ys)],
           'layers':[{'weights':W.T.tolist(),'bias':bias.tolist()},{'weights':[coef[:-1].tolist()],'bias':[float(coef[-1])]}],
           'training':{'source':'Independent simultaneous heat/friction educational extension','gamma':G,'seed':seed,
                       'branch':branch,'wallTemperature':bool(wall),'MRange':[lo,hi],'budget':BUDGET,
                       'samples':len(X),'blindSamples':len(test),'features':'M1, cumulative normalized heating/friction budget, friction share',
                       'target':'log(M/M1)/budget; fixed tanh hidden features, regularized least squares output weights'},
           'metrics':metrics}
    name=f'heated-{branch}-{"wall" if wall else "flux"}'
    (ROOT/(name+'.json')).write_text(json.dumps(model,separators=(',',':'))+'\n')
    print(name, metrics,flush=True)
if __name__=='__main__':
    for branch in BRANCHES:
        for wall in (False,True):train(branch,wall)
