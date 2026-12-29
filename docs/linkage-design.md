# Full suspension and linkage design

[Build order](roadmap.md) · [Study files and checks](../research/horst/README.md) · [Current app coverage](coverage.md)

**Status · Windows 1.6.0.** Use the [desktop walkthrough](suspension.md) for the editor, study sheets and full-bike examples. Use the [MCP workflow](ai-start.md#design-a-horst-four-bar) for read-only analysis and reversible edits. This page also preserves the assumptions and evidence from the [original browser study](../research/horst/README.md). Its example geometry differs from the Horst practice desktop starter.

## Desktop implementation

| Phase | In 1.6.0 | Verification and boundary |
| --- | --- | --- |
| S1 · Editor | Optional version 2 linkage, lettered pivots, coordinate table, drag, point and length locks, UI undo, layout change and hardtail recovery | Round-trip saved copies, reject impossible moves, recover the original after a whole-table edit. Hardtails still use version 1. |
| S2 · Motion | Shared Rust position and velocity solver, top-out, sag, paired poses, vertical and path leverage, axle path, instant center, travel playback and pinned curves | Closed-form single pivot through compression and return. Check closure, branch continuity, singularities, independent differences and the 201-row fixture below. |
| S3 · Forces | Direct and idler chain runs, gear family, mass and brake references, kickback, spring force, wheel force and rate | Compare force work, carrier motion and finite displacement. Return missing values for unsupported paths. Local wheel rate uses the same interval at exact readings and across graph resolutions. |
| S4 · Whole bike | Paired geometry, ground tilt, tire, post, saddle, bridge, shock projection, reservoir box, paired rocker solids, crank, chainring and optional hose envelope checks, with 3D markers | Separate front and rear checks, refined minima and asymmetric tests. These are schematic sampled bounds. They cannot replace a physical sweep. |
| S5 · Outputs | Pivot centers on level ground and in the selected fixture axes, mount and bearing stacks, [rocker sections, face templates and profiles](rockers.md), [pivot board and checks](suspension.md#build-a-pivot-board), planning stock, parts, estimates, motion CSV, DXF, PDF, bench records and MCP | Desktop and AI use a shared solver. Check marker centers against CSV and PDF. Physical sign-off remains with the builder. [Moving arm mock-ups](moving-arms.md) support round stock and transverse cylinders. [Job packets](arm-work.md) preserve the measuring edge when the first joint changes and include both hands on a shared bar plan. |
| S6 · Alternatives | Single pivot, linkage driven, Horst, short dual link, high pivot, floating shock, six-bar, eye offset and bounded pivot trials | All seven starters exercise rigid-body and velocity invariants. Search limits, held points and undo are tested. [Published X3 readings](x3-checks.md) cover two Horst mechanisms. Live and physical checks remain. |

Source and checks are in [the solver](../src/linkage/mod.rs), [Rust tests](../tests/suspension.rs), [output and independent comparison tests](../tests/bench.ts) and [desktop exercises](../tests/build.mjs). The browser study and desktop application do not exchange native project files.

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
- **Drivetrain.** BB-to-axle distance change describes the change in rear center. Calculating pedal rotation also requires a chain routing, sprocket wrap and wheel or freehub assumption. The study deliberately reports the distance. For kickback and actual chain take-up, the desktop implementation now includes tangent and wrap effects and fixed, rolling and coasting references. See the [BikeChecker kickback note](https://www.bikechecker.com/linkagedoc/PedalKickbackCalculation.pdf) for the comparison assumptions to consider.
- **Force lines.** Intersect extended AB and DC for the instantaneous center of the seatstay. For anti-squat, intersect the axle-to-center line with the upper chain tangent. Project from the rear contact through that intersection to the front contact vertical. For anti-rise with the specified brake mount, project through the instantaneous center instead. Divide each projected height above the front contact by the entered combined bike and rider center-of-mass height. Multiply by 100. Preserve negative values and values above 100%. Parallel links use the limiting direction. Undefined projections display a dash.
- **Reference.** Level ground follows the common tangent of the tires, including unequal radii. Fixed frame holds the original vertical and the front contact reference for the public benchmark. Motion and leverage use frame coordinates in both modes. CG height is an input held constant. The model assumes a 12.7 mm pitch chain, a single direct upper span, a stationary fork relative to the frame and only the rear brake applied.

The percentages reflect an idealized balance against load transfer. They cannot predict how much a real suspension moves on a trail. A rider moves, loads change, tires deflect and the shock supplies spring and damping forces. Frame outlines and link widths in the study are schematic. No collision, material strength, joint load, bearing, clearance or fabrication approval follows from a curve.

## Why the reference matters

David Weagle describes tuning the anti-squat response along the axle path in [US 7,048,292](https://patents.google.com/patent/US7048292B2/en). [US 7,128,329](https://patents.google.com/patent/US7128329B2/en) develops a force construction and discusses graphing squat relative to its peak. A [later patent publication, paragraph 0013](https://patents.google.com/patent/WO2020154800A1/en), credits Weagle with popularizing the application to mountain bikes. The broader concept predates that application.

For the center-of-mass scale used here, see the construction diagrams in [US 2011/0140387, figures 2 and 3](https://patents.google.com/patent/US20110140387A1/en) by Andal, Tolentino and Soriano, and the force-balance description in [syn.bike's definitions](https://syn.bike/docs/definitions). A curve whose own maximum is defined as 100% answers a different question from a percentage of load transfer. Preserve the convention in every comparison. These are engineering references. The study makes no patent clearance determination.

## Cross-check procedure

**Published X3 comparisons are available for shock compression and leverage.** See [the two layouts and unresolved force differences](x3-checks.md#published-checks). A live comparison on Horst practice remains outstanding. The published [X3 manual](https://www.bikechecker.com/linkagedoc/using.htm) describes text export generally. The [edition comparison](https://www.bikechecker.com/details.php) reserves numerical text export for Professional and describes Personal as noncommercial. Verify applicable permissions before using X3 for paid work. The study runs independently. It does not call X3, decode protected projects, require a paid export or include vendor designs.

1. Start with an original or permitted example and the same linkage connectivity in both programs. Use the BB reference point. Check axis direction, wheelbase, both tire radii, actual eye spacing and stroke. Record the software versions. Leave fork compression at zero for this comparison.
2. Match vertical rear travel in the original frame. Avoid comparing a wheel-path distance ratio to a vertical ratio. [BikeChecker's diagram notes](https://www.bikechecker.com/linkagedoc/diagrams.htm) explain these quantities. Compare top-out first, then 25%, 30%, 50%, 75% and 100% of shock stroke, plus a position close to an extremum. For exact comparisons use millimeters. Wheel travel at 30% stroke can differ substantially from 30% of wheel travel.
3. Match front and rear tooth counts, mass height, brake mount, idler setting and reference orientation. [X3's FAQ](https://www.bikechecker.com/linkagedoc/faq.htm) distinguishes a chain-driven value, a value without drive and two vertical reference conventions. The default percentage reference follows the tire contacts. Confirm the actual channels and settings before interpreting a discrepancy. X3's horizontal display and its percentage reference are separate questions.
4. In **Suspension → Check data** on Windows, or **Check readings** in the browser study, choose either shock compression or vertical wheel travel. Enter known fields only. A difference is the study value minus the recorded value. For percentages it is in percentage points. Preserve the original input set with the readings. The example predictions are not measured X3 output.
5. Compare geometry before forces. Resolve any incorrect frame of reference, sign reversal, smoothing or rounding discrepancy. For a numerical comparison aim for 0.1 mm in motion, 0.01 in leverage and 0.5 percentage points in the two force curves after matching definitions. These are initial investigation thresholds. For graph readings record the actual resolution, mark coarse data as approximate and do not infer precise agreement from a screenshot.

**Import scope.** The desktop comparison accepts pasted numeric readings. Choose the matching growth definition, coordinate basis and units. Review ignored columns. Native .LTX import remains deferred.

## Numerical evidence

### Recheck the desktop starter

Run `python tests/check_horst_export.py "path/to/Horst-curves.csv"` with the **Horst practice** export or pass the portable ZIP. The [standalone calculation](../tests/check_horst_export.py) intersects the extended lower arm and rocker to find the carrier’s instant center. It projects the brake reaction through that point. For pedaling, it constructs the upper chain tangent from the two tooth counts and pitch. The calculation uses printed coordinates and setup values and shares no Rust solver code.

This checks 401 stroke positions and 12 gears, including 401 brake values and 4,812 gearing values. Each absolute numerical difference must be at most 0.00001 in the quantity’s units, with percentages compared in percentage points. These are internal consistency checks on a digital export. They cannot establish agreement with X3 or account for flex, movement at the bearings or tire deflection.

### Cross-check both percentages from drawn lines

Run `cargo test --locked --no-default-features --test suspension percentages_match -- --nocapture`. The test in [suspension.rs](../tests/suspension.rs) shares the solved pivot positions with the production calculation. It reconstructs the percentages independently of the solver’s velocities, contact points, chain tangents and instant centers.

For an axle on a swingarm, take the main pivot as its center. For a four-bar carrier, extend the lines through A–B and D–C to their intersection. With a floating brake arm, intersect the axle-to-center line with the line of the brake anchor. Project from the rear contact through the brake center to the front contact vertical for anti-rise. For anti-squat, construct the common upper tangent of the cog and driving pitch circles and intersect it with the axle-to-center line. Project through that intersection instead. Normalize both heights using the defined mass reference.

Seven mechanisms × 101 stroke positions × two brake mounts × two reference directions × two mass conventions × three gears give **16,968 cases**. The example uses unequal tire radii and moves the fork over 96 mm. Each difference must be below 0.000001 percentage point. This is an internal mathematical cross-check. Comparison with published X3 results and physical validation remain separate.

### Compare the separate public example

The desktop [Horst reference exercise](suspension.md#compare-linkage-x3-or-independent-readings) also passes through the coordinate table and CSV parser. It compares eight channels at each position, with 1,608 readings within the stated comparison limits.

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

### NormCalc cross-check

[NormCalc](https://normcalc.com/en/calculators/full-suspension-kinematics) provides a public calculator, a built-in example and a downloadable curve table. On December 14, 2026 we tested two **synthetic** Horst mechanisms against its numerical export. This is a separate exercise from the 201-row *Horst reference* data above. It also covers anti-rise.

1. In the calculator choose a Horst layout. Load its example for the first exercise. For the second, use the rounded Horst practice inputs below. The points are pixel pairs, X right and Y down, at 2 mm per pixel. They are coordinates in the calculator, before translating to Velodraft’s BB origin. Do not use the pixels of a resized screenshot.
2. In both cases set mass height to 1,100 mm, a 32-tooth ring, a direct chain, equal tires, fully extended fork and brake on the carrier. Use the single cog indicated below. Run the analysis and export CSV. Keep the original column names and precision. No private designs are needed.
3. Run [the comparison script](../tests/check_normcalc.py) against the local files. It invokes the same engine as the Windows build and does not access the network. Point `--engine` at another build of the command-line engine if needed. The optional `--save-trial name.velo` writes a new copy with the exact practice coordinates.
4. To inspect that trial in the desktop, open it and choose **Suspension → Check data → NormCalc · rear contact**. Open the same CSV. Compare once by shock mm, then once by vertical wheel mm. Do not use percentages for these two cases. Their stroke intervals differ from the original input limits.

| Input in the calculator | Synthetic example | Rounded practice |
| --- | --- | --- |
| Rear axle, front axle, BB | (210, 400), (835, 400), (430, 417.5) | (210, 400), (823, 400), (437.5, 406) |
| Main A, near-dropout B | (422.5, 385), (232.5, 417.5) | (416.5, 378), (226, 410.5) |
| Moving C, fixed D | (390, 255), (437.5, 270) | (333.5, 254.5), (414, 270.5) |
| Driven eye F, fixed eye E | (460, 257.5), (475, 385) | (423.5, 226.5), (495.8, 302.6) |
| Wheelbase / radius / cog | 1,250 mm / 370 mm / 50 T | 1,226 mm / 372 mm / 21 T |
| Requested travel / available stroke | 150 / 65 mm | 140 / 55 mm |
| Last reported travel / compression | 150 / 47.289313 mm | 138.6 / 54.436783 mm |
| Exported positions | 101 | 100 |

```powershell
cargo build --locked --no-default-features --bin engine
python tests/check_normcalc.py synthetic "path/to/example.csv"
python tests/check_normcalc.py practice "path/to/rounded.csv" --save-trial "Rounded check.velo"
```

**Matching the interval.** The first trial uses a 47.3 mm analysis interval to bracket all reported solutions. The calculator stops when its requested wheel travel is reached. A larger shock limit is irrelevant to these readings. The second trial changes E to (116.6, 206.8) mm and moves the front axle to (771, 12) mm to reproduce the rounded inputs. Its requested 140 mm target would exceed 55 mm compression. The last actual sample is 138.6 mm. We compared only the samples supplied, without extrapolating a final point.

**Matching the forces.** Keep the main frame fixed. Use the initial height above the rear contact minus vertical wheel travel for the divisor, the instantaneous horizontal wheelbase for projection and `2.024 × tooth count` mm for the sprocket radius. This convention is local to the comparison. A call to `suspension_report` with `"normcalc":true` adds `normcalc.squat` and `normcalc.rise` to each position for the chosen rear cog. The usual bike forces, spring, gear grid and saved settings remain unchanged. The option is available for Horst, direct, linkage-driven and short dual-link layouts under the stated conditions. Only the two Horst examples here have external table checks.

| Match by | Positions | Maximum absolute distance error | Anti-squat | Anti-rise | Leverage |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compression | 201 | < 0.000001 mm wheel | < 0.000001 pp | < 0.000001 pp | < 0.000001× |
| Vertical travel | 201 | < 0.000001 mm shock | < 0.000001 pp | < 0.000001 pp | < 0.000001× |

That is 804 values in each direction from the same two exports. For a negative control, the normal bike settings flag 142 of the 400 values on the rounded example when matching by travel. This is a convention difference. Matching numerical outputs does not validate hardware, other software or an actual bike. The [published X3 study](x3-checks.md) records a separate comparison.

### Check the actual paper models

[The sample checker](../tests/check_paper_models.py) uses `pypdf` and `ezdxf`. It reads the release ZIP or extracted Samples folder directly. With those Python modules available, run the following command from a source checkout.

```powershell
python tests/check_arm_models.py "path/to/Velodraft-1.6.0-Windows-x64.zip"
python tests/check_paper_models.py "path/to/Velodraft-1.6.0-Windows-x64.zip"
```

The check reads vector paths in millimeters and compares the printed sample centers with the coordinate tables. It checks the two-axis grid and gauge, tile coverage, shock stops and link distances over three positions. It also reads both hands of the rocker drawing, the rounded aperture and 12 DXF corner arcs. For [Hardware practice](axle-trials.md) it reconstructs six stacks, four grips, shaft lengths, heads, blind receiver floors and projection positions from the actual cross-section rectangles and CSV. Separate analytic tests check each C head against the tire and each F stand-off against the simple shock. A digitally correct file can still be rescaled or cropped in a printer driver. Check the physical output with a ruler.

The [arm checker](../tests/check_arm_models.py) reads the packaged DXF, CSV, Letter and A4 PDFs and binary STL halves without running Velodraft. It checks pivot spacing, lead and tail, each arc interval and the measured length of both stock projections. Each paper edge is rolled into its own mill frame with both stripe angles. The radius, trim extrema and face margins must match the nominal cylinder. The same calculation checks 720 points on each printed guide and verifies both closed halves against the matching raw mark in the combined PDF.

## Other design tools reviewed

- [Kinema](https://www.kinema.bike/) and its [analysis workspace](https://www.kinema.bike/docs/analysis) illustrate synchronized graphs, saved alternatives, tracing and optimization. The first useful comparison in Velodraft is one pinned baseline with common axes.
- [David Rector's Linkage](https://blog.rectorsquid.com/linkage-mechanism-designer-and-simulator/) is a general mechanism editor, distinct from BikeChecker X3. The relevant ideas are editing and playing a mechanism in one view, constraining links and tracing a point.
- [BiKinematics](https://github.com/mark-bak/BiKinematics) and [4bar bike suspension analysis](https://github.com/remisalmon/4bar-bike-suspension-analysis) provide comparison points for topology, axle paths and instant centers. [Linkage Lab](https://github.com/KLDGH/linkage-lab) is a reference for later spring and setup work.
- [Oscar García Alonso's project](https://github.com/Ogaralo/bike-suspension-kinematics) provides the numerical test fixture. Its example and result table are credited with their [MIT notice](../research/horst/reference/NOTICE.txt). The study implements its own shock-driven solution. No vendor code, executables or private drawings are needed.
