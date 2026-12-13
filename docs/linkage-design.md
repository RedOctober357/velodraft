# Full suspension and linkage design

[Build order](roadmap.md) · [Study files and checks](../research/horst/README.md) · [Current app coverage](coverage.md)

**Status · Research after RC11.** The desktop milestones remain stay diagnostics, calibration, component comparison, costing and fabrication tracking, in that order. This page lays out the sixth project. A separate offline experiment tests the calculations and comparison workflow. The desktop solver and MCP interface do not yet support rear suspension.

## The first bike

Start a new Horst four-bar from dimensions. In side view, place the main pivot, a chainstay pivot near the dropout, the seatstay-to-rocker pivot and the rocker pivot. Put the rear axle and brake mount on the seatstay. Attach one shock eye to the frame and one to the rocker. Keep the fork fixed until the rear motion has been checked.

The first question for a builder is what happens to the whole travel range when a pivot moves a few millimeters. Keep the original curve visible during an edit. A comparison should show what moved, how the shock length changed, where clearance is tightest and which shop drawings need to be checked again.

### Hard points at full extension

| ID | Point | Moves with |
| --- | --- | --- |
| A | Main pivot | Frame |
| B | Horst pivot by the dropout | Chainstay and seatstay |
| C | Seatstay to rocker | Seatstay and rocker |
| D | Rocker pivot | Frame |
| E | Frame shock eye | Frame |
| F | Rocker shock eye | Rocker |
| R | Rear axle | Seatstay |

Use millimeters with the BB at zero, X forward and Y up. Store pivot coordinates in the frame, at top-out. Store units, orientation, joint connectivity and the body carrying each axle, eye, idler and brake. Knowing only the number of links cannot tell the solver where the wheel is attached.

## What works in the experiment

The standalone **Horst four-bar** study uses the [public trail-bike example](https://github.com/Ogaralo/bike-suspension-kinematics/tree/967dca58abbb998df09705401ba2f22a8100e2b4). The example is fictional. Replace the seven coordinates to try your own layout. Choose **Edit at top-out** to drag a pin. **Set eye length** moves the frame eye E along EF. **Pin current** preserves a comparison curve while you change the bike. **Save study** writes an offline JSON file, separate from a Velodraft project. **Export curve CSV** includes the input assumptions alongside 401 positions.

- **Motion.** Compression shortens EF. Intersect circles around D and E to place F, carry C with the rocker and intersect circles around A and C for B. Carry the axle with the rigid seatstay. Use the signed areas at top-out to retain the assembly branch. Reject impossible closure, near toggles and sampled reversals in vertical motion. This is a numerical screening tool.
- **Leverage.** Differentiate the length constraints. The displayed ratio is vertical rear axle speed divided by shock compression speed. The mean is full vertical travel divided by stroke. Progression is 100 × (initial ratio − final ratio) / initial ratio. The axle plot uses positive X forward.
- **Drivetrain.** BB-to-axle distance change describes the change in rear center. Calculating pedal rotation also requires a chain routing, sprocket wrap and wheel or freehub assumption. The study deliberately reports the distance. Kickback is planned for a separate calculation.
- **Force lines.** Intersect extended AB and DC for the instantaneous center of the seatstay. For anti-squat, intersect the axle-to-center line with the upper chain tangent. Project from the rear contact through that intersection to the front contact vertical. For anti-rise with the specified brake mount, project through the instantaneous center instead. Divide each projected height above the front contact by the entered combined bike and rider center-of-mass height. Multiply by 100. Preserve negative values and values above 100%. Parallel links use the limiting direction. Undefined projections display a dash.
- **Reference.** Level ground follows the common tangent of the tires, including unequal radii. Fixed frame holds the original vertical and the front contact reference for the public benchmark. Motion and leverage use frame coordinates in both modes. CG height is an input held constant. The model assumes a 12.7 mm pitch chain, a single direct upper span, a stationary fork relative to the frame and only the rear brake applied.

The percentages reflect an idealized balance against load transfer. They cannot predict how much a real suspension moves on a trail. A rider moves, loads change, tires deflect and the shock supplies spring and damping forces. Frame outlines and link widths in the study are schematic. No collision, material strength, joint load, bearing, clearance or fabrication approval follows from a curve.

## Why the reference matters

David Weagle describes tuning the anti-squat response along the axle path in [US 7,048,292](https://patents.google.com/patent/US7048292B2/en). [US 7,128,329](https://patents.google.com/patent/US7128329B2/en) develops a force construction and discusses graphing squat relative to its peak. A [later patent publication, paragraph 0013](https://patents.google.com/patent/WO2020154800A1/en), credits Weagle with popularizing the application to mountain bikes. The broader concept predates that application.

For the center-of-mass scale used here, see the construction diagrams in [US 2011/0140387, figures 2 and 3](https://patents.google.com/patent/US20110140387A1/en) by Andal, Tolentino and Soriano, and the force-balance description in [syn.bike's definitions](https://syn.bike/docs/definitions). A curve whose own maximum is defined as 100% answers a different question from a percentage of load transfer. Preserve the convention in every comparison. These are engineering references. The study makes no patent clearance determination.

## Cross-check procedure

**Direct X3 agreement remains unverified.** The published [X3 manual](https://www.bikechecker.com/linkagedoc/using.htm) describes text export generally. The [edition comparison](https://www.bikechecker.com/details.php) reserves numerical text export for Professional and describes Personal as noncommercial. Verify applicable permissions before using X3 for paid work. The study runs independently. It does not call X3, decode protected projects, require a paid export or include vendor designs.

1. Start with an original or permitted example and the same linkage connectivity in both programs. Use the BB reference point. Check axis direction, wheelbase, both tire radii, actual eye spacing and stroke. Record the software versions. Leave fork compression at zero for this comparison.
2. Match vertical rear travel in the original frame. Avoid comparing a wheel-path distance ratio to a vertical ratio. [BikeChecker's diagram notes](https://www.bikechecker.com/linkagedoc/diagrams.htm) explain these quantities. Compare top-out first, then 25%, 30%, 50%, 75% and 100% of shock stroke, plus a position close to an extremum. For exact comparisons use millimeters. Wheel travel at 30% stroke can differ substantially from 30% of wheel travel.
3. Match front and rear tooth counts, mass height, brake mount, idler setting and reference orientation. [X3's FAQ](https://www.bikechecker.com/linkagedoc/faq.htm) distinguishes a chain-driven value, a value without drive and two vertical reference conventions. The default percentage reference follows the tire contacts. Confirm the actual channels and settings before interpreting a discrepancy. X3's horizontal display and its percentage reference are separate questions.
4. In **Check readings**, choose either shock compression or vertical wheel travel. Enter known fields only. A difference is the study value minus the recorded value. For percentages it is in percentage points. Preserve the original input set with the readings. The example predictions are not measured X3 output.
5. Compare geometry before forces. Resolve any incorrect frame of reference, sign reversal, smoothing or rounding discrepancy. For a numerical comparison aim for 0.1 mm in motion, 0.01 in leverage and 0.5 percentage points in the two force curves after matching definitions. These are initial investigation thresholds. For graph readings record the actual resolution, mark coarse data as approximate and do not infer precise agreement from a screenshot.

**Import policy.** New designs and independent verification come first. An optional mapper for documented, authorized result files can follow a verified sample. Keep field names, units, coordinate basis and unsupported rows visible. Native .LTX compatibility is deferred. Neither an executable analysis nor a project decoder is needed for the initial workflow.

## Numerical evidence

The [published result table](https://github.com/Ogaralo/bike-suspension-kinematics/blob/967dca58abbb998df09705401ba2f22a8100e2b4/results/results.csv) contains 201 positions. The study solves at the table's recorded compression, including its rounded values. The observed maximum absolute differences against the printed columns in fixed-frame mode are below the following bounds.

| Channel | Difference below |
| --- | ---: |
| Vertical travel and axle Y | 0.002 mm |
| Axle X | 0.0006 mm |
| Vertical leverage | 0.00051 |
| BB-to-axle distance change | 0.00068 mm |
| Anti-squat, 32 × 21 | 0.0013 percentage points |
| Instant center X and Y | 0.052 mm |

These bounds describe the comparison with a rounded digital reference. They are not physical tolerances. The source contains no anti-rise column. A separate calculation checks the pedaling projection against virtual work from the rear drive force and upper chain tension over four different gears. A finite-motion test locks a temporary point to the axle carrier at the rear contact and compares its instantaneous displacement with the braking construction.

The nominal 210 × 55 mm example measures **209.993619 mm** between its supplied eyes. Its reference table ends at **54.994 mm** compression. Comparing that row with a different endpoint creates an avoidable discrepancy. With the full 55 mm stroke, this study predicts 139.289 mm of vertical travel, 6.078 mm of maximum sampled rearward movement and a leverage ratio changing from 2.902 to 2.327.

| Example position in level-ground mode | Shock compression | Vertical travel | Anti-squat | Anti-rise |
| --- | ---: | ---: | ---: | ---: |
| 30% of shock stroke | 16.50 mm | 45.50 mm | 103.69% | 62.40% |
| 30% of wheel travel | 15.09 mm | 41.79 mm | 105.73% | 61.96% |

The sample uses a 1,230 mm wheelbase, 370 mm tire radii, 1,150 mm CG height and 32 × 21 gearing. These are example assumptions. Select a position explicitly when comparing graphs.

## Production milestones after the five shop projects

| Step | Build | Evidence before proceeding |
| --- | --- | --- |
| S1 · Editor | An optional linkage assembly in the project file. Label ground, moving bodies, revolute joints, shock eyes, axle and brake. Dimension locks, snapped point editing, undo and top-out geometry in the regular bike view. | A legacy hardtail opens unchanged. Moving the Horst pivot preserves the axle's rigid attachment to the seatstay. Incomplete or overconstrained layouts explain which constraint failed. |
| S2 · Motion | Move the validated position and derivative calculations into the shared Rust solver. Include a direct-pivot analytic test, the Horst branch, continuous checks for toggles, vertical and path-length plots, instant center and a synchronized scrubber. | Close rigid lengths through compression and extension, match the numerical fixture, recover top-out without a branch jump and match a separate X3 or independently measured case. |
| S3 · Forces | Support gear sweeps, constant or rider-position CG, alternative brake carriers, chain path and kickback with stated wheel and freehub assumptions. Add shock curves, progression and spring leverage. | Match the analytic and numerical checks, distinguish chain growth from rear center, and test small, middle and large cogs. Unknown hardware cannot silently substitute a direct chain path. |
| S4 · Whole bike | Combine fork sag with the rear pose, tire contacts and frame pitch. Check shock body and reservoir, bushing width, mounts, piggyback, rear tire, seat tube, dropped post, bridge, ring, cranks and hoses. | Sweep front and rear independently, refine near minimum distances and report the parts and travel at each limiting position. Test mixed wheels, full compression and deliberate conflicts. Account for both sides in 3D. |
| S5 · Build outputs | Add dimensioned pivot locations, bearing and spacer stacks, linkage stock, purchased parts, costs, setup records and a packet showing top-out, sag and bottom-out. Add a read-only AI analysis and a reversible pivot trial. | Desktop, CSV, PDF and AI agree from one solver. Track changes through the job checklist. Verify physical dimensions and motion in an independent mock-up. Keep fabrication for unresolved assemblies on hold. |
| S6 · Further layouts | Linkage-driven single pivots, short dual-link systems, high pivots with idlers, floating shocks, flip chips and then six-bar linkages. Add constrained optimization only after verifying each topology. | Separate fixtures for each topology, configurations with a fixed or moving idler, incompatible mount hardware and a deliberately infeasible set of optimization targets. |

## Other design tools reviewed

- [Kinema](https://www.kinema.bike/) and its [analysis workspace](https://www.kinema.bike/docs/analysis) illustrate synchronized graphs, saved alternatives, tracing and optimization. The first useful comparison in Velodraft is one pinned baseline with common axes.
- [David Rector's Linkage](https://blog.rectorsquid.com/linkage-mechanism-designer-and-simulator/) is a general mechanism editor, distinct from BikeChecker X3. The relevant ideas are editing and playing a mechanism in one view, constraining links and tracing a point.
- [BiKinematics](https://github.com/mark-bak/BiKinematics) and [4bar bike suspension analysis](https://github.com/remisalmon/4bar-bike-suspension-analysis) provide comparison points for topology, axle paths and instant centers. [Linkage Lab](https://github.com/KLDGH/linkage-lab) is a reference for later spring and setup work.
- [Oscar García Alonso's project](https://github.com/Ogaralo/bike-suspension-kinematics) provides the numerical test fixture. Its example and result table are credited with their [MIT notice](../research/horst/reference/NOTICE.txt). The study implements its own shock-driven solution. No vendor code, executables or private drawings are needed.
