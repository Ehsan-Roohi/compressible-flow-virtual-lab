"""Reproduce browser weights from GasDynamicsSciML source (see AI_MODELS.md).
Run with the pinned upstream package on PYTHONPATH, single-thread BLAS, and
AI_EXPORT_DIR/AI_SOURCE_COMMIT set. Training occurs offline, not on the site.
"""
import json, os, pathlib, platform
import numpy as np, sklearn, scipy
from gasdynbench import run_revision as r
from gasdynbench.modeling import ScaledMLP, regression_metrics
path=pathlib.Path(os.environ['AI_EXPORT_DIR']);path.mkdir(exist_ok=True)
names=['rayleigh-sub','rayleigh-sup','rayleigh-forward','fanno-sub','fanno-sup','fanno-forward','fanno-naive','oblique-inverse','oblique-naive','oblique-forward','nozzle-inverse','tube-inverse']
captured=[]
original=ScaledMLP.fit
def fit(self,x,y):
    model=original(self,x,y)
    key=names[len(captured)]
    captured.append(model)
    print('trained',key,model.model.n_iter_,flush=True)
    # Actual fitted parameters, not reference data or fabricated responses.
    if 'naive' not in key:
        data={
         'inputMean': model.x_scaler.mean_.tolist(),'inputScale':model.x_scaler.scale_.tolist(),
         'outputMean':model.y_scaler.mean_.tolist(),'outputScale':model.y_scaler.scale_.tolist(),
         'layers':[{'weights':w.T.tolist(),'bias':b.tolist()} for w,b in zip(model.model.coefs_,model.model.intercepts_)]
        }
        (path/(key+'.json')).write_text(json.dumps(data,separators=(',',':')))
    return model
ScaledMLP.fit=fit
meta={'source':'GasDynamicsSciML','sourceCommit':os.environ['AI_SOURCE_COMMIT'],'trainingSeed':11,'samplesPerProblem':900,'sklearn':sklearn.__version__,'numpy':np.__version__,'scipy':scipy.__version__,'python':platform.python_version(),'metrics':{},'verification':{}}
builders=[('Rayleigh inverse',r._build_rayleigh),('Fanno inverse',r._build_fanno),('Oblique inverse',r._build_oblique),('Nozzle inverse',r._build_nozzle),('Shock tube implicit',r._build_shock_tube)]
for i,(label,builder) in enumerate(builders):
    print('building',label,flush=True)
    ev,extra=builder(np.random.default_rng(11+100*i),900,11+i,False)
    pred=ev.predict(ev.x_test)
    meta['metrics'][label]=regression_metrics(ev.y_test,pred)
    if 'forward_metrics' in extra: meta['metrics'][label.replace('inverse','forward')]=extra['forward_metrics']
    if 'direct_metrics' in extra: meta['metrics']['Oblique forward']=extra['direct_metrics']
    # independent test cases for JS numerical parity.
    indices=np.linspace(0,len(ev.x_test)-1,21).astype(int)
    meta['verification'][label]={'x':ev.x_test[indices].tolist(),'y':np.asarray(pred)[indices].tolist()}
    print(label,meta['metrics'][label],flush=True)
    (path/'manifest.json').write_text(json.dumps(meta,indent=2))
assert len(captured)==len(names)
