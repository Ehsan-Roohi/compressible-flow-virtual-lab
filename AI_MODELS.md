# Scientific machine learning — phase 1

The five integrated benchmark views use real multilayer-perceptron parameters
reproduced from Ehsan Roohi's [GasDynamicsSciML / GasDynBench](https://github.com/Ehsan-Roohi/GasDynamicsSciML),
source revision `374431a1033138f56e2752bf8bbf9b75a454d80c` (MIT), and the article
[Physics-guided neural surrogates for canonical compressible thermal-fluid relations](https://doi.org/10.1016/j.aitf.2026.100054).

All inference is local to the browser; no API key, external inference service,
or runtime training is required. The existing analytical solver remains the
reference. The trained weights and input/output standardization parameters
are in `ai-models/`; the manifest records actual independent-grid metrics and
Python predictions used by the JavaScript parity tests. The same seed,
training samples and full optimization budget are used as in the source
experiment. Differences in library versions and optimizer convergence mean
that the re-created models need not have the identical article predictions.
The displayed validation metrics belong to these exported models.

## Reproduction

Clone the pinned source repository separately, install its Python dependencies,
check out the source revision above, and run (paths refer to your checkouts):

```sh
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 \
  PYTHONPATH=/path/to/GasDynamicsSciML/src \
  AI_SOURCE_COMMIT=374431a1033138f56e2752bf8bbf9b75a454d80c \
  AI_EXPORT_DIR=/path/to/compressible-flow-virtual-lab/ai-models \
  python scripts/export-ai-models.py
node --test ai-surrogates.test.mjs
```

The complete upstream model fitting process is used, including the forward models.
The naive ablations are trained as part of the upstream process but are not
exported for phase 1. Run with the environment recorded in `manifest.json`
to reproduce the closest results; exact reproduction across platforms is not
guaranteed.

## Validity and UI

- Rayleigh and Fanno: single fixed-inlet constant-area ducts; direct sonic
  ratios and branch-specific inverse models. Gamma is 1.4 and Mach range 0.2–5.
  The exact sonic endpoint is imposed; near-sonic inversion can be sensitive.
- Oblique: planar attached compression ramp; inverse domain Mach 1.25–8 and
  normalized turning angle 0.02–0.96. Direct plot uses the hard endpoint envelope.
- Nozzle: only canonical internal normal shocks in C–D laboratory geometries,
  area ratio 1.5–5 with back pressure restricted to the learned internal band.
- Shock tube: the initial nonlinear Riemann problem, equal gas properties,
  stationary initial states, pressure ratio 1.5–300 and temperature ratio 0.5–2.
  No learned prediction of piston, valve, or reflected waves.
- Exact output bounds do not guarantee all physical identities. The panel
  reports closure residuals and approximate predictions separately from the
  reference. The displayed analytical results elsewhere on the page are unchanged.
- Classical interpolation, user training, and timing studies are subsequent
  phases, not included here.
