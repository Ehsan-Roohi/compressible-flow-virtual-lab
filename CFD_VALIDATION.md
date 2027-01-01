# CFD view: method, checks and limits

The CFD view solves the case of an experiment on a mesh, in the browser, and shows the result beside the analytical
solution. The user chooses the numbers of cells and the numerical method; the form begins with a suggestion for both. This
page describes the methods and lists how far the results are from the analytical ones.

The numbers come from 204 cases that cover all laboratories with a flow field, each calculated with the suggested method
on three meshes on 31 December 2026. *Medium* has the suggested numbers of cells, *coarse* half of them and *fine* twice
as many, along and across the flow. The section [Other schemes](#other-schemes) compares the other methods.

## Equations and suggested method

Steady cases (`cfd-solver.js`): the Euler equations of a calorically perfect gas, plane or axisymmetric, in conservation
form. There is no viscosity and no turbulence.

- Finite volumes on structured meshes that follow the walls. States are stored in the middle of the cells.
- Linear reconstruction of density, velocity and pressure to the faces with the van Albada limiter [4]: second order in
  smooth flow. In cells inside very strong shocks the slopes are reduced.
- Fluxes from the HLLC approximate Riemann solver [1]. Where a strong shock lies along a row of cells, part of the flux is
  taken from the HLL solver [2], which prevents the known odd–even disturbances there.
- Wall pressure from the exact Riemann problem between the gas and the wall.
- Steps towards the steady state: implicit, with a local time step in every cell and two sweeps through the mesh (LU–SGS
  [5]). The CFL number grows up to 50 (150 around the NACA sections). If the error grows again it is limited to 5.
- The run begins on a coarser mesh. Its result is the start on the next one, and so on up to the chosen mesh. Each mesh has
  cells of half the size of the one before.
- Free edges of jets are followed by the mesh.

Ducts with friction or heat, and the normal shock, use the same solver with one cell per section, because the analytical
solutions describe mean values of the section too. Friction and wall heat are source terms that are taken implicitly. The
heat from the wall follows from the friction (Reynolds analogy), as in the analytical model.

Tubes (`cfd-tube.js`): the unsteady equations in one direction, second order in space and time, on a mesh that moves with
the pistons and with the surface between the two gases of a shock tube. The fastest wave limits the time step.

## Own numbers of cells

The page asks for the numbers of cells along and across the flow (around and away from an airfoil, along a duct or a tube).
They are met exactly. The suggested mesh has denser and wider parts, for example beside corners; own cells are shared out
over these parts in the same proportions. Up to 150 000 cells are possible in plane and axisymmetric flows, 2000 along a
duct and 5000 along a tube.

## Other schemes

The schemes are those of the [CFD-II shock tube project](https://github.com/Ehsan-Roohi/Ehsan-Roohi/tree/main/courses/cfd-2/modern-python/shock-tube)
of Ehsan Roohi, written again in JavaScript for one face at a time (`cfd-flux.js`, `cfd-rebuild.js`) and carried over to
steady plane and axisymmetric flows (`cfd-scheme.js`) and to tubes with moving meshes (`cfd-tube-run.js`):

- **Numerical flux:** Godunov with the exact Riemann solver, Roe [7] with and without entropy fix, HLLC [1], HLL [2] with
  the simple bounds of the wave speeds, Rusanov, global Lax–Friedrichs, an entropy conserving flux [8] with Lax–Friedrichs
  damping, the flux splittings of van Leer [9] and of Steger and Warming [10], AUSM [11], AUSM⁺ [12], AUSM⁺-up [13],
  AUSM⁺-up2 and SLAU2 [14], and the central scheme of Jameson, Schmidt and Turkel (JST) [15].
- **Reconstruction:** first order; MUSCL [3] with the limiters minmod, van Leer, van Albada, monotonized central and
  superbee; MUSCL with THINC by the BVD principle [16]; ENO2; WENO3 and WENO5 with the weights of Jiang and Shu [17] and
  with Z weights [18], WENO7-JS; CWENO3 and CWENO5 [19], also in characteristic variables; TENO3, TENO5, TENO6 and TENO7
  [20]. For tubes also the discontinuous Galerkin method P0, P1 and P2 [21].
- **Time steps:** implicit (LU–SGS), or explicit with SSPRK3 [22], Heun or Euler steps. Explicit steps towards a steady
  state are local ones too.

`cfd-schemes.test.mjs` compares every flux and every reconstruction with recorded runs of that project (shock tube of Sod,
80 or 100 cells): the densities agree within 10⁻⁶.

All 604 recorded runs of the project (four shock tube problems on 40 to 160 cells) were repeated with its settings: 564
agree in density, speed and pressure of every cell within 10⁻⁶, another 31 within 5·10⁻³. Nine differ more. Three of
them, double rarefactions with the two Roe fluxes and with WENO7-JS, stopped early in the project. The other six are the
double rarefaction with an almost empty middle, calculated with WENO5, CWENO5 or TENO7, and a contact at rest with
TENO6; there a rounding error at the start alone changes the results of the project itself by a similar amount.

What is different in steady flow:

- On curved or stretched meshes the values at the middle of a face stand for the whole face. The results are therefore of
  second order at most, also with WENO, CWENO and TENO. Their higher order shows in the smooth waves of a tube.
- *At strong shocks* the setting *Damped with HLL and lower order* mixes the HLL flux into every scheme beside strong shocks
  and weakens the reconstruction inside them, as in the suggested method. With *The chosen scheme alone* nothing is added;
  some schemes then show wiggles, a crooked shock or no steady end.
- The reconstruction with waves uses the directions of the mesh lines. In ducts there is one direction only.
- The low-speed terms of AUSM⁺-up and AUSM⁺-up2 (reference Mach number 0.1) need shorter time steps in slow flow; the
  solver takes care of that.
- JST takes its usual coefficients for steady flow, κ₂ = 1/2 and κ₄ = 1/32, and the largest pressure sensor of the four
  cells around a face. In tubes it keeps those of the project, κ₄ = 1/50 and two cells. With the latter the oblique shocks
  of ramps at Mach 3 to 6 and 15° to 20° swing for ever when the steps are explicit. The setting *Artificial viscosity*
  offers both.

The table shows the largest difference from the analytical states of all regions, on the suggested mesh and with all other
settings as suggested: for the ramp of Example 6–1 (Mach 2.5, 25°), for the shock of a 10° ramp at Mach 3.6 with its
reflection at a second wall, and for a cone with a half angle of 10° at M = 2. The last column is the mean error of the density
in a shock tube (air, 200 kPa against 5 kPa) with 400 equal, fixed cells and SSPRK3, in percent of the density
jump at the diaphragm.

| Scheme | Ramp | Reflected shock | Cone | Shock tube, density |
|---|---:|---:|---:|---:|
| **Numerical flux, with MUSCL and van Albada in steady flow, van Leer in the tube** | | | | |
| HLLC | 0.23 % | 0.39 % | 0.08 % | 0.16 % |
| Godunov (exact Riemann solver) | 0.22 % | 0.29 % | 0.08 % | 0.13 % |
| Roe, with entropy fix | 0.27 % | 0.31 % | 0.08 % | 0.13 % |
| Roe, without entropy fix | 0.27 % | 0.31 % | 0.08 % | 0.13 % |
| HLL (HLLE) | 0.29 % | 0.33 % | 0.08 % | 0.16 % |
| Rusanov (local Lax–Friedrichs) | 0.21 % | 0.51 % | 0.08 % | 0.21 % |
| Global Lax–Friedrichs | 0.23 % | 0.53 % | 0.08 % | 0.24 % |
| Van Leer flux splitting | 0.34 % | 0.34 % | 0.08 % | 0.13 % |
| Steger–Warming flux splitting | 0.31 % | 0.37 % | 0.08 % | 0.17 % |
| AUSM | 0.41 % | 0.43 % | 0.08 % | 0.12 % |
| AUSM⁺ | 0.33 % | 0.26 % | 0.08 % | 0.13 % |
| AUSM⁺-up | 0.32 % | 0.42 % | 0.08 % | 0.24 % |
| AUSM⁺-up2 | 0.38 % | 0.56 % | 0.08 % | 0.23 % |
| SLAU2 | 0.41 % | 0.60 % | 0.08 % | 0.15 % |
| Entropy conserving + Lax–Friedrichs | 0.21 % | 0.49 % | 0.08 % | 0.21 % |
| JST (central, artificial viscosity) | 0.14 % | 0.55 % | 0.07 % | 0.33 % |
| **Reconstruction, with HLLC** | | | | |
| First order (no reconstruction) | 0.56 % | 2.13 % | 0.72 % | 0.97 % |
| MUSCL, minmod | 0.24 % | 0.42 % | 0.09 % | 0.24 % |
| MUSCL, van Leer | 0.19 % | 0.31 % | 0.08 % | 0.16 % |
| MUSCL, van Albada | 0.23 % | 0.39 % | 0.08 % | 0.18 % |
| MUSCL, monotonized central | 0.21 %∗ | 0.23 % | 0.08 % | 0.14 % |
| MUSCL, superbee | 0.17 %∗ | 0.23 %∗ | 0.12 % | 0.10 % |
| MUSCL + THINC (BVD) | 0.20 %∗ | 0.32 %∗ | 0.07 %∗ | 0.13 % |
| ENO2 | 0.23 % | 0.42 % | 0.09 % | 0.24 % |
| WENO3-JS | 0.23 % | 0.30 % | 0.07 % | 0.22 % |
| WENO3-Z | 0.23 % | 0.24 % | 0.07 % | 0.19 % |
| WENO5-JS | 0.18 % | 0.21 % | 0.07 % | 0.14 % |
| WENO5-Z | 0.22 % | 0.23 % | 0.07 % | 0.12 % |
| WENO7-JS | 0.20 %∗ | 0.23 %∗ | 0.07 % | 0.11 % |
| CWENO3 | 0.23 % | 0.39 % | 0.07 % | 0.20 % |
| CWENO3, characteristic variables | 0.23 % | 0.40 % | 0.07 % | 0.21 % |
| CWENO5 | 0.19 %∗ | 0.42 % | 0.07 % | 0.13 % |
| CWENO5, characteristic variables | 0.20 %∗ | 0.27 %∗ | 0.07 % | 0.13 % |
| TENO3 | 0.17 %∗ | 0.12 %∗ | 0.07 % | 0.17 % |
| TENO5 | 0.28 %∗ | 0.23 %∗ | 0.07 % | 0.11 % |
| TENO6 | 0.34 %∗ | 0.91 %∗ | 1.95 %∗ | 0.10 % |
| TENO7 | 0.23 %∗ | 0.27 %∗ | 0.07 % | 0.10 % |
| DG P0 | – | – | – | 0.97 % |
| DG P1 | – | – | – | 0.10 % |
| DG P2 | – | – | – | 0.10 % |
| **Time steps, with HLLC and MUSCL** | | | | |
| Implicit (LU-SGS) | 0.23 % | 0.39 % | 0.08 % | – |
| Explicit, SSPRK3 (three stages) | 0.23 % | 0.39 % | 0.08 % | 0.16 % |
| Explicit, Heun (two stages) | 0.23 % | 0.39 % | 0.08 % | 0.16 % |
| Explicit, Euler (one stage) | 0.23 % | 0.39 % | 0.08 % | 0.19 % |

A marked value (∗) belongs to a run that kept swinging by less than 0.1 % instead of coming to rest.

Apart from first order and TENO6 the differences between the schemes are small in these flows: the regions between the
waves are uniform, and there the schemes find the same states. They differ in the width of shocks and contacts, in wiggles
beside them, in their losses in slow flow and in the time they need. First order needs a much finer mesh for the same
accuracy, and shocks in ducts with friction or heat then stand at another place. TENO6 has hardly any damping where the
flow is smooth and keeps swinging in steady flow. Euler steps are, as theory says, not stable together with superbee or a
reconstruction of high order, the sooner the larger the Courant number.

The page makes such a comparison for every case (*Compare schemes*): the runs stand in one list, their main results in one
table and their curves in the same charts. The number in the list is the one of this table: in steady flow the largest difference
of a state, in a tube the mean error of the chosen variable at the time shown, in percent of its range in the analytical
solution. For nozzles the analytical solution knows mean values of the sections only, so there the number does not rank the
schemes; the page says so.

## Place and width of a shock

A calculated shock is not a jump but a steep rise over a few cells. The page gives it a place and a width. The place is where
the pressure passes the middle between the states on both sides, and the width is the way from 10 to 90 % of the jump, both
with straight lines between the cells. Of the surface between two gases the density is measured in the same way, and of a fan
the pressure; there the analytical wave has a width too. The width of a shock comes from the mesh and the scheme only: in a
gas without viscosity it is zero.

Width in cells, from 10 to 90 %: on the suggested mesh for a normal shock at M₁ = 2 and for the shock in a nozzle with
Aₑ/Aₜ = 2 and a back pressure of 0.8 p₀ (on its axis), and in a shock tube (air, 200 kPa against 5 kPa) with 400 equal, fixed
cells at t = 6.5 ms:

| Scheme | Normal shock | Shock in a nozzle | Shock in a tube | Surface between the gases |
|---|---:|---:|---:|---:|
| HLLC, MUSCL | 1.2 | 1.3 | 2.5 | 7.3 |
| Roe with entropy fix, MUSCL | 1.5 | 1.3 | 2.4 | 7.0 |
| Rusanov, MUSCL | 2.9 | 2.8 | 2.5 | 8.4 |
| HLLC, MUSCL with superbee | 1.6 | 1.5 | 1.9 | 2.9 |
| HLLC, WENO5-Z | 1.6 | 1.5 | 2.3 | 5.0 |
| HLLC, first order | 2.2 | 2.4 | 6.3 | 30 |

A shock presses itself together and keeps its number of cells, so on a mesh with cells of half the size it is half as wide.
Nothing does that for the surface between the gases: it grows with time, and with most schemes a finer mesh makes it narrower
but spreads it over more cells (first order: 22 cells with 200, 30 with 400). In a nozzle the shock is bent. In the mean of the sections it
looks wider than in one row of cells, so the page gives the width on the axis as well.

## What comes from the analytical solution

The solver knows nothing of the analytical solution. That solution supplies the values for the comparison and helps to
choose the size of the calculated region. In a few cases it also gives an outlet pressure or the start of the run; the *CFD
setup* of the page then says so.

## Boundaries

| Name in the setup | What is given |
|---|---|
| Stream | The complete state. Where the flow is subsonic (far away from a NACA section) only what the waves carry inwards is taken from it |
| Reservoir | Total pressure, total temperature and flow direction. The wave that leaves the gas (p − ρcu) comes from inside |
| Back pressure | The pressure, as long as the flow is subsonic. Supersonic flow leaves freely, unless the pressure is high enough to push a shock into the outlet |
| Mass flow | The mass flow of the given inlet stream, at the outlet of subsonic ducts and behind normal shocks in straight ducts. It is reached slowly, and sound waves leave the duct |
| Open | Nothing; the gas leaves with the state of the last cell |
| Wall, symmetry | No flow through the face |

A normal shock may stand anywhere in a straight duct. When it has come to rest the whole field is moved along the duct so
that the shock lies in the middle. Behind the lip of an inlet the outflow is adjusted during the run so that the terminal
shock stays where the picture shows it; the states on both sides of it come out of the calculation.

## When a run ends

The mass error is the sum of the mass imbalances of all cells over the mass flow. A run ends when it is below 1e-7, or when
the outflow and the pressure force on the walls have come to rest: they change by less than 2e-4 in 200 steps at a mass
error below 1e-3, or, where the mass error itself no longer falls, by less than 1e-3 at a mass error below 3e-3. Around the
NACA sections the lift and the lowest pressure are watched instead. The page then says *Converged*. If the limit of steps
comes first (1500 on the last mesh in most cases, and a setting of the page), the page says so and names the change that is
left. Some of the other schemes keep swinging around their result for ever; when mass flow and wall pressure change by less
than 0.1 % in 200 steps and the mass error no longer falls, the run ends with *No further convergence*, or with *No steady
result* if the mass error is still above 0.3. A run that grows without bound ends with a sentence that says so.

The setting *End of a run* can ask for a mass error below 10⁻⁴, 10⁻⁵ or 10⁻⁶ as well; then the run goes on until both hold.
This is meant for comparisons of meshes, where all runs should end by the same rule. In 181 steady cases a limit of 10⁻⁵
changes the Mach numbers, pressures and temperatures of the tables by less than 0.02 % in 159 and by less than 0.1 % in 172.
The largest change is 1.8 %, in a nozzle whose throat is just sonic. Some cases come to the limit of steps first, and the page
says so.

A stream that cannot pass a narrow passage pushes a shock out of the inlet. The page notices this and repeats the run with
a passage that ends earlier and goes on level; the setup says so. If the passage is too narrow for every length, a sentence
tells the reason.

## Differences from the analytical solutions

Mach number, pressure, temperature, density and speed in all regions and stations of the tables. The columns for the three
meshes give the value that 90 % of the differences stay below. The state of the given inlet stream is not counted.

| Kind of case | Cases | Values | Coarse | Medium | Fine | Largest, medium mesh |
|---|---:|---:|---:|---:|---:|---|
| Normal shock | 4 | 20 | 0.02 % | < 0.01 % | < 0.01 % | < 0.1 %: weak shock, M₁ = 1.1, region 2 |
| Heat, friction, both; with nozzle and shock | 33 | 330 | 0.18 % | 0.08 % | 0.05 % | 0.7 %: Example 5–5, throat |
| Ramps, corners, walls | 26 | 105 | 0.74 % | 0.24 % | 0.08 % | 4.0 %: expansion by 60°, region 2 |
| Channels, shock and fan | 13 | 112 | 1.04 % | 0.46 % | 0.16 % | 2.3 %: channel with two diverging walls, outlet, near the upper wall |
| Crossing shocks | 12 | 74 | 0.59 % | 0.18 % | 0.12 % | 0.4 %: two strong shocks from one wall, region 3 |
| Inlets, spike | 14 | 138 | 1.59 % | 0.64 % | 0.40 % | 7.8 %: inlet whose first ramp turns away by 21.9°, region 2 |
| Airfoils, shock–expansion | 10 | 165 | 2.27 % | 0.70 % | 0.19 % | 3.3 %: Example 6–15, panel U2 |
| Wedges | 13 | 99 | 0.58 % | 0.41 % | 0.11 % | 3.8 %: wedge with an expansion at its base, region 3 |
| Cones | 3 | 30 | 0.18 % | 0.08 % | 0.06 % | 0.2 %: cone at M₁ = 3, region c |
| Nozzles | 27 | 284 | 0.77 % | 0.81 % | 0.80 % | 13.4 %: Example 8–2, throat |
| Nozzles with jet, jets | 24 | 191 | 2.74 % | 1.19 % | 0.96 % | 25.1 %: plane jet into a near vacuum (0.04 % of p₀), region 2 |
| Minimum-length nozzles | 5 | 45 | 0.55 % | 0.49 % | 0.47 % | 1.7 %: nozzle that starts at M = 1.5, region e |
| Tubes, pistons, valve | 10 | 93 | 0.16 % | 0.07 % | 0.03 % | 0.2 %: helium drives air, region 2 |

Wave angles in degrees, again the value that 90 % stay below:

| Kind of case | Angles | Coarse | Medium | Fine |
|---|---:|---:|---:|---:|
| Ramps, corners, walls | 35 | 0.28° | 0.13° | 0.03° |
| Channels, shock and fan | 41 | 0.47° | 0.23° | 0.06° |
| Crossing shocks | 48 | 0.49° | 0.26° | 0.06° |
| Inlets, spike | 79 | 0.73° | 0.47° | 0.42° |
| Airfoils, shock–expansion | 79 | 0.43° | 0.09° | 0.07° |
| Wedges | 44 | 0.42° | 0.09° | 0.03° |
| Cones | 9 | 0.06° | 0.06° | 0.06° |
| Nozzles with jet, jets | 14 | 0.15° | 0.09° | 0.32° |

Mass flow in and out differ by less than 0.024 % in 95 % of the runs on the medium mesh; the largest difference is
0.13 % (Converging nozzle with its jet, jet choked). 203 of 204 runs on this mesh ended as *Converged*.

Not every difference is an error of the calculation:

- **Nozzles.** The analytical solution knows only one Mach number per section. In a curved nozzle the Mach number at the
  wall and on the axis differ, and in a throat that is nearly sonic a change of the mass flow by 1 % changes the Mach
  number by about 10 %. These differences do not become smaller on finer meshes.
- **Linearized airfoil theory** is an approximation for thin airfoils at small angles. For the diamond airfoil of 10 %
  thickness the calculated lift is about 3 % higher, the drag about 3 % higher and the moment about 25 % smaller than its
  values, in agreement with the shock–expansion method.
- **Shock and expansion fan.** The analytical model treats the crossing with straight waves.
- **Jets into a near vacuum.** All gas between the fan and the edge of the jet comes from a strip beside the lip that is
  thinner than 1 % of the exit; its pressure is 25 % off on the medium mesh and 5 % on the fine one. The setup of the page
  says so.
- **Flow behind a shock that is slower than sound** is not uniform, although the analytical solution gives one value for the
  whole region. The setup of the page says so.

**Behind strong expansions** the calculation is less accurate. The gas between the fan and the wall is a thin layer with few
cells in it, and at the corner it loses some stagnation pressure. Where nearly all energy is energy of motion, this makes the
Mach number too low and the temperature too high. Error of the Mach number behind a single corner in air:

| M₁ | Angle of the corner | M₂, analytical | Suggested mesh | Twice the cells in both directions |
|---:|---:|---:|---:|---:|
| 2 | 58.6° | 6 | −1.7 % | −0.2 % |
| 2 | 69.2° | 8 | −9.6 % | −3.6 % |
| 3 | 49.6° | 9 | −10.5 % | −4.3 % |
| 5 | 25.4° | 10 | −14.9 % | −7.4 % |
| 7 | 15.9° | 12 | −10.5 % | −4.1 % |
| 10 | 9.2° | 15 | −3.6 % | −0.8 % |

Where the Mach number behind a fan comes out more than 3 % too low, the page says so above its table of results and names the
region. The setup also warns of every region above Mach 9.

## Two designs of a nozzle, and one effect of two

**Minimum-length nozzles.** The walls of both design methods are calculated with the same inlet, outlet, numbers of cells and
scheme. The table gives the difference of the Mach number from the design, as the mean of its size over the height of the exit,
and the largest angle between the flow and the axis there, on the coarse, medium and fine mesh.

| Nozzle, design Mach number, fan rays | Method | Mach number, mean difference | Largest flow angle | Angle of the wall at its end |
|---|---|---:|---:|---:|
| Example of the laboratory, 1.8, 20 rays | Point-to-Point | 0.45 / 0.37 / 0.36 % | 0.30 / 0.35 / 0.36° | 0.30° |
|  | Region-to-Region | 0.23 / 0.15 / 0.11 % | 0.61 / 0.61 / 0.61° | 0.61° |
| Anderson, 2.4, 30 rays | Point-to-Point | 0.37 / 0.29 / 0.28 % | 0.31 / 0.31 / 0.35° | 0.31° |
|  | Region-to-Region | 0.16 / 0.12 / 0.09 % | 0.61 / 0.61 / 0.61° | 0.61° |
| Supersonic start at 1.5, 2.4, 30 rays | Point-to-Point | 0.58 / 0.40 / 0.37 % | 0.30 / 0.24 / 0.25° | 0.21° |
|  | Region-to-Region | 0.31 / 0.11 / 0.04 % | 0.42 / 0.41 / 0.41° | 0.41° |
| NASA TM X-1502, 4.05, 330 rays | Point-to-Point | 0.42 / 0.13 / 0.04 % | 0.30 / 0.15 / 0.08° | 0.05° |
|  | Region-to-Region | 0.43 / 0.12 / 0.05 % | 0.35 / 0.21 / 0.14° | 0.11° |

With the Point-to-Point method and few rays the difference hardly becomes smaller on a finer mesh: it belongs to the design, not to
the calculation. Between 70 and 90 % of the height of the exit this wall lets the stream open by 0.2 to 0.3°, and the Mach number
is 0.3 to 0.6 % below the design there. The Region-to-Region wall keeps it within about 0.1 % over most of the exit (0.3 % at
half the height of the first nozzle); its last straight piece is steeper, and the stream turns only right beside it. With many
rays both walls are nearly the same, and what is left is the error of the calculation, which falls with the mesh. That nozzle is
64 half heights of its start long and has long cells at its end, so the angle in the last cell is the mean of a longer piece of
the wall.

**Heat only, friction only.** For a duct with heat and friction the page can leave one of the two out and keep the inlet. The
analytical solution then is that of Rayleigh flow with the same stagnation temperature along the duct, or of Fanno flow with
the same friction parameter. In seven ducts with heating and cooling, subsonic and supersonic, `cfd-versions.test.mjs` checks
these curves with a step-by-step integration of the balances of mass, momentum and energy (Mach numbers agree within 2·10⁻⁶).
In three of them it also runs the calculation: with 60 cells Mach number, pressure and temperature at both ends differ from
the curves by less than 0.03 %.

## Values along a line

A line that the user draws across a field runs through a row of cells. The chart has one point for every one of them, in the
middle of the way through the cell. Inside a cell the values are linear in eight triangles around its center: the center has
the value of the cell, the middle of a side and a corner have the mean of the cells that meet there. So the curve does not
make a shock or a wiggle smoother than it is in the calculation. The analytical curve follows from the waves of the solution
at the same places, with both values at a jump.

In 132 plane and axisymmetric cases, with up to 16 lines each through arbitrary places, the pressure on the medium mesh differed
from the analytical curve by 0.57 % of its range on average (median of the cases; less than 1.3 % in nine cases of ten). The
largest differences belong to jets and to the models that are listed above.

## Flows without an analytical solution in the lab

**Detached shocks.** The distance in front of the corner or tip in units of the length of the ramp or body, beside the
approximate theory of Moeckel [6], which assumes a hyperbolic shock and a straight sonic line. The last column checks
something that is exact: the gas along the surface has passed the shock where it is normal, so its stagnation pressure
must be the one behind a normal shock. The column gives the calculated value over the exact one, averaged from x = 0.2 to
0.6.

| Body | M₁ | Coarse | Medium | Fine | Moeckel | Drag coefficient (three meshes) | Stagnation pressure at the surface |
|---|---:|---:|---:|---:|---:|---:|---:|
| Ramp 44° | 5 | 0.096 | 0.092 | 0.089 | 0.063 |  | 0.933 / 0.936 / 0.988 |
| Ramp 44° | 3 | 0.352 | 0.351 | 0.352 | 0.340 |  | 0.976 / 0.985 / 0.992 |
| Ramp 44° | 2 | 1.079 | 1.079 | 1.085 | 1.028 |  | 0.981 / 0.988 / 0.994 |
| Ramp 40° | 1.5 | 2.524 | 2.551 | 2.548 | 2.197 |  | 0.979 / 0.987 / 0.993 |
| Ramp 20° | 1.5 | 0.443 | 0.451 | 0.451 | 0.387 |  | 0.980 / 0.986 / 0.989 |
| Ramp 12° | 1.3 | 0.482 | 0.485 | 0.489 | 0.390 |  | 0.988 / 0.990 / 0.992 |
| Ramp 30° | 1.2 | 7.449 | 7.539 | 7.355 | 5.097 |  | 0.972 / 0.980 / 0.988 |
| Ramp 10° | 1.2 | 1.038 | 1.062 | 1.017 | 0.862 |  | 0.991 / 0.992 / 0.996 |
| Ramp 8° | 1.1 | 3.733 | 3.590 | 3.258 | 2.645 |  | 0.993 / 0.995 / 0.997 |
| Ramp 5° | 1.05 | 6.384 | 5.899 | 4.964 | 4.951 |  | 0.998 / 0.998 / 0.999 |
| Wedge ±45° | 3 | 0.398 | 0.394 | 0.396 | 0.387 | 2.795 / 2.805 / 2.815 | 0.988 / 0.991 / 0.996 |
| Wedge ±25° | 1.6 | 0.535 | 0.540 | 0.547 | 0.495 | 0.957 / 0.958 / 0.960 | 0.985 / 0.987 / 0.991 |
| Wedge ±20° | 1.6 | 0.215 | 0.220 | 0.220 | 0.167 | 0.677 / 0.679 / 0.680 | 0.984 / 0.987 / 0.990 |
| Wedge ±15° | 1.3 | 0.835 | 0.861 | 0.869 | 0.752 | 0.406 / 0.406 / 0.406 | 0.988 / 0.991 / 0.993 |
| Wedge ±20° | 1.2 | 3.518 | 3.513 | 3.565 | 2.843 | 0.569 / 0.567 / 0.567 | 0.984 / 0.988 / 0.991 |
| Wedge ±20°, at 8° | 2 | 0.064 | 0.068 | 0.068 | 0 | 0.633 / 0.634 / 0.635 |  |
| Cone 60° | 3 | 0.213 | 0.220 | 0.220 | 0.147 | 1.397 / 1.410 / 1.417 | 0.984 / 0.995 / 0.996 |
| Cone 45° | 2 | 0.032 | 0.027 | 0.027 | 0 | 1.113 / 1.126 / 1.133 | 0.946 / 0.978 / 0.991 |
| Cone 35° | 1.5 | 0.037 | 0.028 | 0.028 | 0 | 0.854 / 0.864 / 0.869 | 0.963 / 0.981 / 0.989 |
| Cone 30° | 1.1 | 0.717 | 0.716 | 0.705 | 0.273 | 0.607 / 0.610 / 0.612 | 0.979 / 0.988 / 0.994 |
| Cone 40° | 1.05 | 2.391 | 2.328 | 2.302 | 1.520 | 0.701 / 0.702 / 0.705 | 0.985 / 0.992 / 0.997 |

The distances on the three meshes agree within a few percent down to about M₁ = 1.2. Closer to Mach 1 the shock in front of
a ramp moves far away and reacts to every small change; there the distance is uncertain by 10 to 25 %. For a body that is
only slightly thicker than an attached shock allows, the theory of Moeckel puts the shock at the tip (0), and the
calculation finds a small distance.

**Ducts that are too long.** A subsonic duct with a given friction length passes only as much gas as reaches Mach 1 at its
end. The calculated inlet Mach number on the medium mesh, beside the exact value:

| Friction length f L/D | 2 | 20 | 300 | 1000 | 5000 | 10000 |
|---|---:|---:|---:|---:|---:|---:|
| CFD | 0.4187 | 0.1743 | 0.0484 | 0.0267 | 0.0120 | 0.0085 |
| Exact | 0.4183 | 0.1741 | 0.0483 | 0.0266 | 0.0119 | 0.0085 |

In a supersonic duct that is too long a normal shock stands inside. Its place follows from the friction lengths before and
behind it; `cfd-beyond.test.mjs` checks it for M₁ = 2 and f L/D = 0.4 (within 0.02 of the length).

**Mach reflection.** Where a shock cannot be reflected regularly from a wall, a normal shock appears on the wall. The test
compares pressure and stagnation pressure behind it with the normal-shock relations (within 4 % and 2 %).

**Critical Mach number.** The Mach number of the stream is changed until the highest local Mach number on the surface is 1
(within 0.0015). The three estimates of the laboratory correct the pressure of incompressible flow.

| Section | Angle | Coarse | Medium | Fine | Prandtl–Glauert | Kármán–Tsien | Laitone |
|---|---:|---:|---:|---:|---:|---:|---:|
| NACA 0006 | 0° | 0.812 | 0.813 | 0.813 | 0.824 | 0.816 | 0.799 |
| NACA 0012 | 0° | 0.725 | 0.724 | 0.724 | 0.742 | 0.728 | 0.706 |
| NACA 0018 | 0° | 0.661 | 0.660 | 0.660 | 0.682 | 0.664 | 0.639 |
| NACA 0012 | 2° | 0.639 | 0.637 | 0.636 | 0.644 | 0.625 | 0.599 |
| NACA 2412 | 0° | 0.670 | 0.668 | 0.668 | 0.695 | 0.678 | 0.654 |
| NACA 2412 | 4° | 0.553 | 0.545 | 0.543 | 0.543 | 0.520 | 0.494 |
| NACA 4412 | 2° | 0.581 | 0.577 | 0.577 | 0.606 | 0.585 | 0.559 |
| NACA 23012 | 2° | 0.583 | 0.577 | 0.576 | 0.602 | 0.581 | 0.554 |

The drag of a subsonic airfoil must be 0 in this flow. The calculation gives drag coefficients of about 0.009, 0.0014 and
0.0001 on the three meshes (NACA 0012 at 0°), and up to 0.016, 0.004 and 0.0014 for the sections with lift.

**Normal shocks.** From M₁ = 1.0001 to 50 and γ = 1.01 to 2 the states behind the shock are right within 1 % on the
medium mesh, with one exception: very strong shocks in a gas with γ close to 1 (from about M₁ = 5 at γ = 1.01, 15 at γ =
1.05 and 25 at γ = 1.1) leave the duct during the run. The page then says that the shock is too strong for these meshes.

## Limits

- No boundary layers, no separation, no turbulence, no heat conduction. Wall friction exists only in the duct laboratories,
  where it is given.
- A shock is spread over two to four cells. Values are compared away from it.
- In the first cells behind a corner with an oblique shock the wall pressure swings around its value by up to 10 %, with
  every scheme. Behind a sharp corner where the gas expands, a thin layer at the wall keeps a small error of the entropy.
- Where the flow behind an attached shock is slower than sound, the end of the calculated region acts on the whole flow.
  The setup says so.
- Ducts with a friction length of thousands and a wall that is much hotter than the gas do not always reach a steady
  state. The page then says so instead of showing numbers.
- Some inlets with extreme angles do not become steady.

## Time

With the suggested method: median and longest time of a run in Node.js on one core of a busy server (Intel Xeon Gold
5118 of 2017, 2.3 GHz): 1.0 s and 8.8 s on the coarse mesh, 4.0 s and 55 s on the medium mesh, 18 s and 233 s on the
fine mesh. In Chromium on the same machines the usual cases took 0.2 to 12 s on the medium mesh, irregular passages up
to 18 s. Phones and tablets have not been measured.

WENO, CWENO and TENO need two to three times as long for a step, the exact Riemann solver up to four times. Explicit steps
towards a steady state took four to twelve times as long for a run in the cases of the table above. In harder cases, such
as detached and reflected shocks, a run on the suggested mesh took 30 to 90 s with them, and with WENO5-Z more than two
minutes. The page says so when the chosen settings can take several minutes.

## Checks in the repository

- `cfd-solver.test.mjs`: closed cells, a uniform stream on slanted cells, second order in smooth flow, jump of a normal
  shock, choked passages, sequence of meshes.
- `cfd-tube.test.mjs`: shock tube, pistons, valve and open ends against the exact waves; mass and energy.
- `cfd-accuracy.test.mjs`: sixteen cases of all laboratories against the analytical solution with a limit for each.
- `cfd-schemes.test.mjs`: every flux and reconstruction against recorded runs of the shock tube project, consistency and
  symmetry of each, every choice on the ramp, exact numbers of cells, wrong entries, fixed cells in a tube.
- `cfd-line.test.mjs`: values and places along a line against exact fields on slanted, round and mirrored meshes, and the
  analytical curve on it.
- `cfd-compare.test.mjs`: names, colours and order of the runs that are compared, and their differences against this text.
- `cfd-beyond.test.mjs`: detached shocks, merged shocks, Mach reflection, choked ducts and passages, strong normal shocks.
- `cfd-cases.test.mjs`, `cfd-worker.test.mjs`: every laboratory has a case, no value is missing, start, stop and messages of
  the worker.

## References

1. E. F. Toro, M. Spruce, W. Speares, Restoration of the contact surface in the HLL-Riemann solver, *Shock Waves* 4, 25–34 (1994).
2. A. Harten, P. D. Lax, B. van Leer, On upstream differencing and Godunov-type schemes for hyperbolic conservation laws, *SIAM Review* 25, 35–61 (1983).
3. B. van Leer, Towards the ultimate conservative difference scheme V, *Journal of Computational Physics* 32, 101–136 (1979).
4. G. D. van Albada, B. van Leer, W. W. Roberts, A comparative study of computational methods in cosmic gas dynamics, *Astronomy and Astrophysics* 108, 76–84 (1982).
5. S. Yoon, A. Jameson, Lower-upper symmetric-Gauss-Seidel method for the Euler and Navier–Stokes equations, *AIAA Journal* 26, 1025–1026 (1988).
6. W. E. Moeckel, Approximate method for predicting form and location of detached shock waves ahead of plane or axially symmetric bodies, NACA TN 1921 (1949).
7. P. L. Roe, Approximate Riemann solvers, parameter vectors, and difference schemes, *Journal of Computational Physics* 43, 357–372 (1981).
8. P. Chandrashekar, Kinetic energy preserving and entropy stable finite volume schemes for compressible Euler and Navier–Stokes equations, *Communications in Computational Physics* 14, 1252–1286 (2013).
9. B. van Leer, Flux-vector splitting for the Euler equations, *Eighth International Conference on Numerical Methods in Fluid Dynamics*, Lecture Notes in Physics 170, 507–512 (1982).
10. J. L. Steger, R. F. Warming, Flux vector splitting of the inviscid gasdynamic equations with application to finite-difference methods, *Journal of Computational Physics* 40, 263–293 (1981).
11. M.-S. Liou, C. J. Steffen, A new flux splitting scheme, *Journal of Computational Physics* 107, 23–39 (1993).
12. M.-S. Liou, A sequel to AUSM: AUSM⁺, *Journal of Computational Physics* 129, 364–382 (1996).
13. M.-S. Liou, A sequel to AUSM, Part II: AUSM⁺-up for all speeds, *Journal of Computational Physics* 214, 137–170 (2006).
14. K. Kitamura, E. Shima, Towards shock-stable and accurate hypersonic heating computations: a new pressure flux for AUSM-family schemes, *Journal of Computational Physics* 245, 62–83 (2013).
15. A. Jameson, W. Schmidt, E. Turkel, Numerical solution of the Euler equations by finite volume methods using Runge–Kutta time stepping schemes, AIAA Paper 81-1259 (1981).
16. Z. Sun, S. Inaba, F. Xiao, Boundary variation diminishing (BVD) reconstruction: a new approach to improve Godunov schemes, *Journal of Computational Physics* 322, 309–325 (2016).
17. G.-S. Jiang, C.-W. Shu, Efficient implementation of weighted ENO schemes, *Journal of Computational Physics* 126, 202–228 (1996).
18. R. Borges, M. Carmona, B. Costa, W. S. Don, An improved weighted essentially non-oscillatory scheme for hyperbolic conservation laws, *Journal of Computational Physics* 227, 3191–3211 (2008).
19. D. Levy, G. Puppo, G. Russo, Compact central WENO schemes for multidimensional conservation laws, *SIAM Journal on Scientific Computing* 22, 656–672 (2000); I. Cravero, G. Puppo, M. Semplice, G. Visconti, CWENO: uniformly accurate reconstructions for balance laws, *Mathematics of Computation* 87, 1689–1719 (2018).
20. L. Fu, X. Y. Hu, N. A. Adams, A family of high-order targeted ENO schemes for compressible-fluid simulations, *Journal of Computational Physics* 305, 333–359 (2016).
21. B. Cockburn, C.-W. Shu, Runge–Kutta discontinuous Galerkin methods for convection-dominated problems, *Journal of Scientific Computing* 16, 173–261 (2001).
22. S. Gottlieb, C.-W. Shu, E. Tadmor, Strong stability-preserving high-order time discretization methods, *SIAM Review* 43, 89–112 (2001).
