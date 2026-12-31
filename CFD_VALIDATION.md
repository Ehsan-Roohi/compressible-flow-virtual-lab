# CFD view: method, checks and limits

The CFD view solves the case of an experiment on a mesh, in the browser, and shows the result beside the analytical
solution. This page describes the method and lists how far its results are from the analytical ones. The numbers come from
204 cases that cover all laboratories with a flow field, each calculated on the coarse, the medium and the fine mesh
on 31 December 2026.

## Equations and scheme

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
- The run begins on the coarse mesh. Its result is the start on the medium mesh, and so on. Each mesh has cells of half
  the size of the one before.
- Free edges of jets are followed by the mesh.

Ducts with friction or heat, and the normal shock, use the same solver with one cell per section, because the analytical
solutions describe mean values of the section too. Friction and wall heat are source terms that are taken implicitly. The
heat from the wall follows from the friction (Reynolds analogy), as in the analytical model.

Tubes (`cfd-tube.js`): the unsteady equations in one direction, second order in space and time, on a mesh that moves with
the pistons and with the surface between the two gases of a shock tube. The fastest wave limits the time step.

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
comes first (1500 on the last mesh in most cases), the page says so and names the change that is left.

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
- **Regions behind strong expansions.** The stagnation pressure reacts strongly to small errors of the Mach number. At
  Mach numbers above 9 the temperature does too, because nearly all energy is energy of motion. In a jet into a near vacuum
  all gas between the fan and the edge of the jet comes from a strip beside the lip that is thinner than 1 % of the exit;
  its pressure is 25 % off on the medium mesh and 5 % on the fine one. The page adds a remark above Mach 9 and for such
  jets.
- **Flow behind a shock that is slower than sound** is not uniform, although the analytical solution gives one value for the
  whole region. The setup of the page says so.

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

**Normal shocks.** From M₁ = 1.0001 to 50 and γ = 1.01 to 2 the states behind the shock are right within 1 % on the medium
mesh, with one exception: very strong shocks in a gas with γ close to 1 (from about M₁ = 5 at γ = 1.01, 15 at γ = 1.05 and 25
at γ = 1.1) leave the duct during the run. The page then says that the shock is too strong for these meshes.

## Limits

- No boundary layers, no separation, no turbulence, no heat conduction. Wall friction exists only in the duct laboratories,
  where it is given.
- A shock is spread over two to four cells. Values are compared away from it.
- Behind a sharp corner where the gas expands, a thin layer at the wall keeps a small error of the entropy.
- Where the flow behind an attached shock is slower than sound, the end of the calculated region acts on the whole flow.
  The setup says so.
- Ducts with a friction length of thousands and a wall that is much hotter than the gas do not always reach a steady
  state. The page then says so instead of showing numbers.
- Some inlets with extreme angles do not become steady.

## Time

Median and longest time of a run in Node.js on one core of a busy server (Intel Xeon Gold 5118 of 2017, 2.3 GHz):
1.0 s and 8.8 s on the coarse mesh, 4.0 s and 55 s on the medium mesh, 18 s and 233 s on the fine mesh. In Chromium on the same machines the usual cases took 0.2 to 12 s on the medium mesh, irregular passages up to
18 s. Phones and tablets have not been measured.

## Checks in the repository

- `cfd-solver.test.mjs`: closed cells, a uniform stream on slanted cells, second order in smooth flow, jump of a normal
  shock, choked passages, sequence of meshes.
- `cfd-tube.test.mjs`: shock tube, pistons, valve and open ends against the exact waves; mass and energy.
- `cfd-accuracy.test.mjs`: sixteen cases of all laboratories against the analytical solution with a limit for each.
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
