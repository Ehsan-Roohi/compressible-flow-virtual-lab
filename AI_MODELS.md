# Scientific machine learning — phase 1

The five original integrated benchmark views use real multilayer-perceptron parameters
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

- Rayleigh: single constant-area duct, including known inlet Mach and heat
  (or outlet stagnation temperature), known outlet Mach and heat with an unknown
  inlet Mach, two prescribed Mach numbers (including sonic outlet), and inlet
  Mach with prescribed outlet static pressure. The latter case inverts the
  trained forward pressure curve numerically on the selected Mach branch. The
  two-Mach case uses learned ratios to reconstruct properties and heat. The same
  three exported Rayleigh networks are used; no additional training is needed.
  Inferred inlet Mach uses the original specified outlet and thermal data, not
  the inlet Mach already obtained by the reference solver.
- Fanno: single constant-area duct with known inlet and friction, both Mach
  numbers (required and maximum friction / dimensional length), known outlet Mach
  and friction, or known outlet Mach and static temperature/pressure ratio.
  The latter formulations invert the trained forward ratio on the physical
  upstream Mach branch; the friction formulation uses the trained branch inverse.
  Both duct benchmarks use gamma 1.4 and Mach 0.2–5.
  Exact sonic endpoints are imposed; near-sonic inversion can be sensitive.
  Coupled systems and reservoir-fed or adjusted-inlet cases remain analytical.
- Oblique: planar attached compression ramp; inverse domain Mach 1.25–8 and
  normalized turning angle 0.02–0.96. The compression ramp also accepts known
  wave angle, static pressure ratio or downstream Mach. These use the existing
  direct learned deflection manifold (Mach 1.2–8, including exact endpoints);
  known downstream Mach numerically inverts that manifold with the shock jump.
- Nozzle: only canonical internal normal shocks in C–D laboratory geometries,
  area ratio 1.5–5 with back pressure restricted to the learned internal band.
  A specified interior shock section can be used to invert the neural relation
  for back pressure; the original analytical geometry is not changed.
- Shock tube: the initial nonlinear Riemann problem, equal gas properties,
  pressure ratio 1.5–300 and temperature ratio 0.5–2. A common initial gas
  velocity is handled through Galilean translation. Prescribed incident shock
  strength, shock speed, or induced velocity allow inversion of the neural
  pressure relation for the required driver pressure. Outside the trained
  ratio band, no prediction is reported. No piston, valve, or reflected waves.
- Exact output bounds do not guarantee all physical identities. The panel
  reports closure residuals and approximate predictions separately from the
  reference. In Neural Network, independent station tables, computed states and
  contours use the neural prediction and physical reconstruction, never the
  analytical reference solution. Unsupported fields are explicitly unavailable.
  Forward sonic-ratio tasks do not determine a spatial field; the shock-tube
  field is the initial similarity solution only. Contour values use the selected
  unit system, and hovering or tapping shows the selected property. Compare
  Methods retains the analytical reference field and a single paired-output
  comparison table in the usual central column; identical prescribed inputs
  are omitted. Compatible examples remain in the right column in every mode.
  Neural task and model inputs appear in the left input column. Fixed one-option
  choices are displayed as plain text where useful; the fixed single-duct
  problem selector is omitted in both AI views. All five AI laboratories (Rayleigh, Fanno, oblique shock, shock tube and
  nozzle) use compact result views, concise output-provenance notes, and corresponding dedicated
  scientific-ML guide sections for their assumptions, reconstruction, and
  validation details. The AI oblique-shock geometry toolbar is omitted; the
  compression-ramp input and branch selection remain in the main form. The AI
  shock-tube experiment is shown as fixed text in the main input column.
  Model-validation metrics and closure residuals are shown only in Neural Network. The neural
  view shares the analytical diagram geometry and typography where the models
  describe the same physical domain. Analytical and Neural Network each offer
  selectable axes at the bottom of the page. Compare Methods omits plots and
  focuses on the paired numerical outputs. Shock-tube neural profiles are
  restricted to initial waves, not finite-tube reflections.
- Neural Network and Compare Methods fix the working gas to air (gamma 1.4,
  R = 287 J/(kg·K)); both shock-tube chambers use this gas. The previous
  analytical gas selection is restored when returning to Analytical.
- Neural Network and Compare Methods list only curated compatible examples;
  the complete original example menu and its numbering remain in Analytical.
  Rayleigh, Fanno, nozzle and compression ramp offer additional canonical AI
  examples directly in the same menu. Existing equivalent cases are reused.
- Classical interpolation, user training, and timing studies are subsequent
  phases, not included here.


## Independent extension — centered Prandtl–Meyer expansion

The isolated planar expansion option uses an independently trained 1–24–24–1
tanh MLP, not a model from the original GasDynBench paper. Reproduce with
`OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python scripts/train-expansion-model.py`.
The input is the transformed Prandtl–Meyer angle, and the learned output is
the residual of log Mach after an endpoint-anchored coordinate transform.
The model is trained for air at gamma 1.4 and Mach 1–50; the existing laboratory
inlet limit remains 20. It is monotone on the 20,001-point validation grid.
The exported model JSON contains its own training metadata, blind-grid
metrics (6,000 points) and Python/JS prediction parity cases independently of
the original GasDynBench manifest. The maximum relative pointwise Mach error
on the blind grid is approximately 0.00081%.

The angle/input modes use the same learned mapping and bounded inversion;
known pressure ratio determines outlet Mach algebraically and the learned
relation supplies the turning angle. Fan states are reconstructed from the
learned angular Mach distribution and isentropic ratios, with a turn closure
residual. No analytical reference field is substituted in Neural Network.
The wall geometry choices in the AI views are now Compression ramp and
Expansion corner only. Other wave geometries remain analytical.

## Simultaneous heat and friction (local extension)

The four `heated-{sub,sup}-{wall,flux}.json` networks are independently trained (not from the published GasDynBench benchmark). Run `OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python scripts/train-heated-friction-models.py` to reproduce. Each has 20,480 training and 4,096 blind points; the training code integrates log Mach, with a finer blind integration. The three features and conservative heating-only domain are documented in the user guide. Maximum observed pointwise relative Mach error across four blind sets: 0.02045%. The local Mach predictions are directly sampled along the duct; temperatures follow the prescribed heat law and dimensional states follow mass conservation. No extrapolation, choking, cooling or variable gas properties are supported. The standalone neural view now bypasses the classical reference worker. Independent compute-only comparison is available; no end-to-end website speedup is claimed.

## Axisymmetric cone (local extension)

The `cone-shock.json` and `cone-field.json` networks were trained for weak attached axisymmetric air flow at zero incidence, Mach 1.8–4 and cone half-angle 7–20°. Run `OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python scripts/train-cone-models.py`. The vectorized RK4 shooting calculation generates 5,120 training cases and 92,160 angular training states. Blind validation uses independent SciPy DOP853 shooting (256 cases, 5,376 angular states). Both shallow tanh networks have 384 fixed seeded features and regularized least-squares output fits. Shock-angle maximum pointwise relative error: 0.000134%; local Mach: 0.0126% (with exact shock boundary correction). No CFD, extrapolation, detached flow, wedge solution or incidence is supported. The standalone neural view evaluates the input-driven field without the Taylor–Maccoll reference worker; no end-to-end website speedup is claimed.

### Independent inference and batch computation

All supported neural views normalize prescribed data independently of the reference worker. Compare Methods attaches reference outputs only for comparison. Rayleigh and Fanno retain endpoint or 121-location measurements; the other educational neural models use full-model, native-grid compute benchmarks and reproducible canonical sets. See the computation-time section of the user guide for domain and residual definitions. The trained weights are unchanged.
