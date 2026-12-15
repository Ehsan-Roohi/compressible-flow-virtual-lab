"""Train a standalone inverse Prandtl–Meyer MLP for the teaching laboratory.

Run: OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python scripts/train-expansion-model.py
This model is not part of the original GasDynBench paper. Targets are
calorically perfect air at gamma=1.4; independent blind points use a disjoint
stratified grid in the transformed Prandtl–Meyer coordinate.
"""
import json, pathlib, platform
import numpy as np
import scipy
from scipy.optimize import brentq
import sklearn
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler

G=1.4
LIMIT=(np.sqrt((G+1)/(G-1))-1)*np.pi/2
def nu(m):
    z=np.sqrt(m*m-1)
    return np.sqrt((G+1)/(G-1))*np.arctan(np.sqrt((G-1)/(G+1))*z)-np.arctan(z)
def coord(m): return (nu(m)/LIMIT)**(2/3)
MAX=50.
TMAX=coord(MAX)
def mach(t): return brentq(lambda m:coord(m)-t,1,MAX,xtol=1e-13)
EDGE=np.log(MAX*(1-TMAX))
def targets(t,m): return (np.log(m*(1-t))-t/TMAX*EDGE)/(t*(1-t/TMAX))
seed=23
rng=np.random.default_rng(seed)
n=1500
t=(np.arange(n)+rng.uniform(.1,.9,n))/n*TMAX
m=np.array([mach(v) for v in t])
y=targets(t,m)
scx=StandardScaler().fit(t[:,None]); scy=StandardScaler().fit(y[:,None])
net=MLPRegressor(hidden_layer_sizes=(24,24),activation='tanh',solver='lbfgs',alpha=1e-10,
                 max_iter=4000,max_fun=50000,tol=1e-12,random_state=seed)
net.fit(scx.transform(t[:,None]),scy.transform(y[:,None]).ravel())
def predict(q):
    z=scy.inverse_transform(net.predict(scx.transform(q[:,None]))[:,None]).ravel()
    return np.exp(q/TMAX*EDGE+q*(1-q/TMAX)*z)/(1-q)
# Test points are disjoint from the training intervals' sampled phase; add exact boundaries.
nt=6000
tv=(np.arange(nt)+.012345)/nt*TMAX
mv=np.array([mach(v) for v in tv])
pred=predict(tv)
err=pred-mv
metric={'rel_l2':float(np.linalg.norm(err)/np.linalg.norm(mv)),
        'rel_linf':float(np.max(np.abs(err))/np.max(mv)), 'mae':float(np.mean(np.abs(err))),
        'rmse':float(np.sqrt(np.mean(err**2))),'max_abs':float(np.max(np.abs(err))),
        'max_pointwise_relative':float(np.max(np.abs(err/mv)))}
check=np.linspace(0,TMAX,20001)
assert np.all(np.diff(predict(check))>0), 'Learned mapping is not monotonic'
assert metric['max_pointwise_relative']<.001, metric
selected=np.linspace(0,nt-1,21).astype(int)
model={'inputMean':scx.mean_.tolist(),'inputScale':scx.scale_.tolist(),
       'outputMean':scy.mean_.tolist(),'outputScale':scy.scale_.tolist(),
       'layers':[{'weights':w.T.tolist(),'bias':b.tolist()} for w,b in zip(net.coefs_,net.intercepts_)],
       'training':{'source':'Independent Prandtl–Meyer educational extension','seed':seed,'samples':n,'blindSamples':nt,
                   'gamma':G,'range':[1,MAX],'iterations':net.n_iter_,'features':'t=(nu/nu_inf)^(2/3); endpoint-anchored residual of log(M*(1-t))',
                   'sklearn':sklearn.__version__,'numpy':np.__version__,'scipy':scipy.__version__,'python':platform.python_version()},
       'metrics':metric,'verification':{'nu':(LIMIT*tv[selected]**1.5).tolist(),'mach':pred[selected].tolist()}}
path=pathlib.Path(__file__).resolve().parents[1]/'ai-models'/'expansion-inverse.json'
path.write_text(json.dumps(model,separators=(',',':'))+'\n')
print(json.dumps({'iterations':net.n_iter_,**metric},indent=2),flush=True)
