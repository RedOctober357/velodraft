# Design a rear suspension in Velodraft

[Start here](README.md) · [Practice lessons](framebuilders-guide.md#chapter-10) · [Engineering references](linkage-design.md) · [AI workflow](ai-start.md#design-a-horst-four-bar) · [Coverage](coverage.md)

**Hardware exercise** — [Check the three pivot stacks](axle-trials.md) on **Hardware practice**. Inspect the through bolt at D, lug bolts at C and the warning next to the shock shaft at F.

**First exercise** — Open **Horst practice** from the Example designs folder. Save your own copy. Open **Suspension**, click **Pin**, select B near the rear dropout, and change X from −423 to −420 mm. At **Sag**, inspect the axle, the plot overlays and the minimum gaps on both sides. Undo once to return B to its original position.

![Editable Horst mechanism, full bike datum and live plots](images/linkage.png)

## Start from your dimensions

Choose **New bike → Rear suspension** and set the standards first. The starter gives you a mechanism to edit. On an existing bike choose **Suspension** to preview a conversion. Check the drawing, then apply. Switching to a different layout replaces the old linkage settings. Use **Save As** to keep alternatives.

| Starter | Key relationship | MCP layout |
| --- | --- | --- |
| Horst four-bar | Main pivot A to lower joint B near the dropout. B, C and rear axle R share the carrier. | `horst` |
| Single pivot | The axle and driven eye ride on the arm rotating about A. | `direct` |
| Linkage-driven pivot | The axle rides on the arm. A separate rocker drives the shock. | `driven` |
| Short dual link | Two short links constrain a rigid axle carrier. | `twin` |
| High pivot | A raised pivot and an idler change the axle path and upper chain run. | `high` |
| Floating shock | Both eyes move. E is on the lower arm. | `floating` |
| Six-bar | A coupler and second rocker drive the shock. G, H and J identify the additional joints. | `six` |

The editor uses millimeters from the BB at **full extension**. X points forward, Y up and Z toward the drive side. Drag a letter or select it to edit X and Y. Lock a pivot to keep its location, or lock an adjacent length to constrain a move. With two locked lengths the solver selects the nearest possible intersection. When a lock or mechanism prevents a change, read the message and review the starting pose and stroke.

**Enter coordinates** previews a set of changes together. Paste rows from a spreadsheet. For example, these are the Horst practice points rounded for display. The editor’s initial table preserves the full precision. Use that table to avoid changing a locked dimension by rounding.

```csv
ID,X,Y
A,-42,56
B,-423,-9
C,-208,303
D,-47,271
E,116.691170342,206.801231197
F,-28,359
R,-455,12
Stroke,55
```

- Supply only the rows you want to change. A decimal comma needs tab or semicolon separators. The optional **Stroke** row contains a single length.
- E and F set the actual eye spacing. Changing the eye-to-eye field moves E along the eye axis. Lock EF to retain the distance when placing one eye.
- R belongs to the frame geometry. Moving it sets horizontal rear center and BB drop. Recheck the entire bike after a move.
- Choose **Preview coordinates** and inspect the numbers, full-bike preview and warnings. **Pin current & apply** records the entire trial as one change. Ctrl+Z reverses it.
- The pin is a working reference for this view. Save a separate project if you want to keep a design. Classic hardtails use version 1 and linkage projects need version 2 or later. A [custom fork](custom-forks.md) or [measured tube sections](stock-profiles.md) on either bike require at least version 3 and RC13 or newer. A matched pair specification, bearing override or shock drawing increases that to version 4 and RC14 or newer. A retained rocker opening requires version 5 and RC15 or newer. Saved axle trials and extended rings need version 6 and RC17 or newer. Custom moving arms and non-drive arm cable anchors need version 7 and RC18 or newer. Adding a stock number to either hand requires version 8 and RC19. [Rehearse a bend, plan stock and print the job](arm-work.md). Restoring a hardtail brings back its stored stay specifications. Recheck their fit and the joint holds against any frame changes.

## Compare curves

![Plots and a common cursor with gear and ground controls](images/response.png)

Select **Curves**. Match the horizontal coordinate before reading the pinned and current designs. Double-click a plot for a larger trace. Use **Top**, **Sag** and **Bottom**, play the stroke or drag the cursor. The main drawing has separate extended, sagged and bottom-out poses that pair both ends.

| Horst practice result | Reading |
| --- | ---: |
| Shock eye length × stroke | 210 × 55 mm |
| Vertical wheel travel | 139.865 mm |
| Axle path length | 140.699 mm |
| Mean vertical leverage | 2.543 |
| Leverage progression between endpoints | 21.13% |
| 30% shock sag | 16.500 mm shock and 45.621 mm vertical travel |
| 30% vertical wheel sag | 15.126 mm shock and 41.959 mm vertical travel |
| Anti-squat and anti-rise at shock sag | 107.55% and 55.80% |

These are calculated values for the unchanged trail starter. Its force calculation uses a 32-tooth ring, 21-tooth cog, fixed 1,100 mm combined mass height, level tire contacts, an extended fork, direct upper chain run, carrier-mounted rear brake and locked hub reference. The separate paired sag row compresses the fork to its own sag. Changing a reference can change the percentages without moving a pivot.

**Reading the channels**

- Vertical leverage is vertical rear axle displacement per unit of shock stroke in the original frame coordinates. Path leverage follows the length of the axle path. Average vertical leverage divides total vertical travel by stroke. Progression is 100 × (start leverage − end leverage) / start leverage.
- Anti-squat and anti-rise compare idealized rear suspension reactions with load transfer. Keep the sign and values over 100%. Choose the intended brake support. A floating brake adds M and N. Turning off the rear brake removes its anti-rise value. See [force references and comparison conventions](linkage-design.md#why-the-reference-matters).
- The cage, lower chain and clutch are outside the upper-run calculation. **BB to axle Δ** is a distance change. **Chain growth** adds the tangent-length and wrap changes, including idler motion if present. Set the analysis cog deliberately. An off-cassette cog is identified as a trial.
- Positive kickback is backward crank rotation. Locked holds the hub reference, rolling includes relative rear wheel rotation with a longitudinally fixed front contact, and coasting leaves kickback unavailable. Missing results display a dash. A schematic chain in the parts illustration cannot establish the freehub response.
- A coil uses rate and preload. A measured table interpolates force between points. Wheel rate uses the change in calculated wheel force over local wheel movement. The calculation samples a quarter percent of stroke on either side, limited by the stops. At a change in slope it spans both sides. The report excludes damping, friction, chassis flex, traction and rider dynamics.

## Check real hardware

![The 3D witness view marks the surfaces at the closest sampled position](images/movingGaps.png)

Use **Rocker practice** to try [a matched rocker pair](rockers.md). Choose the drive or non-drive side and which face is up before reading coordinates. Use the section for mounting gaps. Choose **Compare shocks** to test the head at E and F with either roll. Check holds, measured dimensions and nearby components on the complete bike. See the [shock drawing references](../research/shocks/README.md).

1. **Hardware.** Enter shock body dimensions, body end, shaft, reservoir and offsets. Check each mount’s type, bushing width, gap, spacers and fasteners. Review bearing banks, drive and non-drive offsets, link stock, flare and bridge assumptions. Check the gap again after each change.
2. **Clearances.** Select a pair. Read the side, shock compression, fork compression, wheel travel and closest points. Switch to 3D and look along the two marked surfaces. The default sweep starts with 61 rear positions, includes separate front checks and refines near minima. A sampled minimum can miss an interference.
3. **Components → Drivetrain → Arm shape & boots.** Review both arm envelopes. Enter measured inside offsets as positive distances from the center plane on each side. Include each boot once. The two views can reach their minima at different compression positions. Save **Both sides PDF** for a bench comparison.
4. **Targets.** Try a bounded move on one unlocked point. Read the achieved values and rejected trials. Check eye length and clearance before applying. A flip chip repositions E and adjusts the pose while retaining the eye distance. Record the reverse offset. A nearby search can miss a feasible solution outside its grid.
5. **Build tools → Fabrication.** Use the linkage mock-up entries to record actual pivot datums, mount stack, sweep and independent review. An edit can flag earlier steps. A simulated sweep cannot record physical completion.

## Shape the moving tubes

Open [Moving arm practice](moving-arms.md). **Arms** edits tube shape between pivots. **Layout** moves the pivots themselves. The AB and BC parts at B belong to different bodies. Check each hand and each target. Positive outward goes away from frame center on either arm. A custom end shift changes the tube only. Use **Clearances** to adjust the original planes and inspect the sweep. [Open the 3D setup and placement example](moving-arms.md#put-the-correct-end-at-the-saw).

## Build a pivot board

[Letter board and paper pieces](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Horst-board-Letter.pdf) · [Pin positions](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Horst-board.csv) · [MCP example](mcp-tools.md#pivot_board)

Open **Horst practice → Suspension → Pivot board**. Run the slider and stop at **Sag**. The model keeps the front triangle fixed. It shows how each rigid piece rotates and which joints it shares. Select a piece and choose **Paper piece** to read its individual pin layout. Those local coordinates use its first pin as zero and the second pointing right. The entire assembly uses the BB as zero.

![Horst pivot board with the rear axle and three rigid bodies](images/pivotBoard.png)

### Make the model

1. Choose **Board PDF**. The whole set includes the assembly key, fixed grid, rigid pieces and an eye-to-eye gauge. Reprint individual groups as needed. For a larger job include the pivot board in the print packet.
2. Print at 100% or actual size. Use a ruler on the 100 mm scale and check the 50 mm grid in both directions. Join the fixed tiles using their registration marks. Recheck the longer pin distances across seams. A good single tile does not rule out a bad join.
3. Keep the printed sides toward you. In this example A, D and E are fixed. Pivot AB around A. The axle belongs on the rigid **BCR** card with the Horst pin B and seatstay pivot C. Attach the **DCF** rocker to D, join C and read the shock gauge between E and F. Other layouts have their own cards. A floating shock has two moving eyes.
4. Start at full extension and compare the paper axle to the top-out mark. Move slowly to the indicated eye lengths for sag and bottom-out. Check both moving points and assembly direction if the card crosses to a different branch. Loose holes, print shrinkage or a torn card can affect measurements. These pieces represent kinematics. They omit stock profiles, bearing fits and real clearance.

### Record measured points

Use **Check a pin**. Eye is the actual eye-to-eye distance. Shock is shortening from full extension. Travel is vertical axle rise with the front triangle fixed. Measure X and Y from the BB with positive forward and up. On Horst practice try this **synthetic** table with **Paste table**.

```csv
Point,Axis,At,X,Y
R,shock,0,-455,12
R,eye,193.5,-458,54
```

The second reading lies 0.86 mm forward and 3.62 mm down from the predicted point, a 3.72 mm separation. Here the difference is **measurement minus prediction**. Compare it with the clicked pin and the entered eye length. The model uses the exact end stop if the two-decimal printed position rounds just beyond it. A genuinely out-of-range reading is rejected.

![A measured axle compared with the solved position at 193.5 mm between the eyes](images/pivotMeasure.png)

Save the readings CSV before leaving the board or editing the design. The temporary list holds up to 64 rows and can read its own CSV. **Pin CSV** is a separate export of the model. A measurement changes neither the drawing nor a job record.

## Compare Linkage X3 or independent readings

### Check your design

Choose **X3 worksheet** and **Save check kit** for an undistorted side picture, points and settings. Enter the positions and only the independent readings you have, compare them and save the kit again to include the differences. See [step-by-step instructions and the published comparisons](x3-checks.md). The new worksheet follows your current design. The older files below only match the unedited practice layout.

### Record an X3 comparison for Horst practice

[Interactive offline worksheet](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-Horst-check-RC13.html) · [Fillable Letter PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-Horst-check-RC13-Letter.pdf) · [Fillable A4 PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-Horst-check-RC13-A4.pdf)

These supplemental files match the **unchanged desktop Horst practice** starter. The browser experiment uses different pivot locations and a different mass height. If you edited the bike, take its actual coordinates and settings from its own study sheets.

1. Open the downloaded HTML file in a browser. Set up the same top-out bike in the comparison program using the diagram and coordinates on the sheet. Keep the fork extended and check the gear and brake mounting.
2. Pick **Shock · mm** or **Vertical travel · mm**. The blue cells are positions in the chosen units. You can adjust them to the positions you actually read. Enter the available values in white cells. Leave an unknown blank and enter a measured zero as `0`. The two axes keep separate entries while this page stays open.
3. Click **Copy readings**. In Velodraft open **Horst practice → Suspension → Check data**, choose the same **Match by** axis, paste and press **Compare readings**. Save both your input CSV and the differences before leaving. The worksheet exports only the active table, skips empty rows and does not upload or retain data after closing.
4. On paper or in the PDF, record readings at the seven indicated shock positions. To paste them into Velodraft, use the printed header and enter one row per position. For example, `16.5,,,108,,` means that only anti-squat was read at 16.5 mm. The 108% value here illustrates the format. The worksheet’s last table gives Velodraft predictions only.

### Repeat the independent data check

Open **Horst reference** and choose **Suspension → Check data**. This example uses the [public reference fixture](../research/horst/reference/NOTICE.txt) and deliberately shows physical conflicts with the host frame. Its geometry differs from Horst practice. Do not build it.

1. Choose **Shock · mm** and **BB to axle Δ** for the growth channel. Use **Open CSV** to select `Samples/Horst-reference.csv` or paste its contents including the header. Click **Compare readings**. Expect **201 rows, 1,608 readings, 0 to review** against this rounded example.
2. For your own design, match pivot ownership, axes, full-extension coordinates, wheel sizes, fork position, gear, idler, center of mass, ground and brake conventions. Record a few readings in X3 where available. Use the [cross-check procedure](linkage-design.md#cross-check-procedure). Native Linkage project import is unavailable.
3. Choose shock or **vertical** wheel travel in mm or percent. Use a header for a subset, such as `at,travel,dx,lr,squat,rise` when matching by shock. Enter up to 512 rows. Leave unavailable cells blank. A `fork` column in mm fixes front compression for each row.
4. Pick the definition of growth used by the source. Verify the recognized channels and units. A difference is Velodraft minus reference. Percentage differences are in **percentage points**. The thresholds help find discrepancies. They are numerical comparison limits only.
5. Save **Differences CSV** before leaving the tab. **Load self-check** exercises the comparison using the current solver. The supplied independent example has no anti-rise column. The separate [published X3 checks](x3-checks.md#published-checks) have limited precision. A physical mock-up still needs verification.

![Matched Horst reference values, comparison position and selected growth definition](images/checkData.png)

### Read an exported graph

[BikeChecker’s edition guide](https://www.bikechecker.com/details.php) lists graph export to BMP and JPG in Personal and numerical export in Professional. Check the license for your intended use. No Linkage project, installation or sign-in is needed for this exercise.

1. In **Horst practice → Suspension → Check data**, select **Trace a graph → Practice graph**. The blue curve is a synthetic exercise, independent of the orange Horst prediction. Its horizontal axis is **shock compression in percent**. Its vertical axis is **vertical leverage**.
2. Select two labeled X values, then two labeled Y values. For the practice picture the values are 0 and 100, then 2.0 and 3.2. Click the matching vertical grid lines, then the horizontal ones. The bottom-left corner works twice. Use widely separated ticks on straight linear axes. A tilted photo, perspective error or a log scale invalidates that calibration.
3. Move the magnifier along the blue curve to 50%. The exact practice value is 2.600×. Use the arrow keys for one pixel, Shift with an arrow for a tenth, then Enter to mark. Enable **Show model curve** and check the difference against the dashed orange curve. Different sample positions may give different results.
4. Set a realistic pixel allowance for the line thickness. The check varies the two calibration clicks and the traced point on each axis. It evaluates the model at the central X and both range limits. **Close** means the central difference meets the numerical threshold. **Pixel limit** means these samples reach the threshold. **Review** means none do. Look for a clipped span at top-out or bottom-out. A local peak can occur between samples.
5. Save **Graph CSV** before leaving. Use the numeric data for the final check when you can. Match gearing, brake attachment, mass reference and horizontal measure before interpreting any discrepancy.

![Practice graph, four calibration marks, orange prediction and sampled readings](images/traceGraph.png)

For your own graph, open a local PNG, JPEG or uncompressed 24/32-bit Windows BMP, or paste a screenshot. The size limits are 16 MB, 24 million pixels and 64–10,000 pixels per side. Up to 128 points are evaluated per graph. Neither the picture nor a path is saved to the bike, sent to the server or included in CSV. The [MCP example](mcp-tools.md#check_graph) accepts tick and mark coordinates only.

### Check a public force table

For a [NormCalc comparison](linkage-design.md#normcalc-cross-check), set **Force reference → NormCalc · rear contact**. Only anti-squat and anti-rise in Check data change. This option assumes the fork is extended, both wheel radii agree, the chain runs directly, the brake belongs to the axle carrier and the mass height is referenced to the rear contact. Check the actual ring and cog. Unsupported combinations show a message. Keep the default **Bike settings** for other comparisons.

Open a CSV, TSV or plain text export up to 4 MB, or paste a table. UTF-8 and UTF-16 with a byte order mark are supported. Use **Clear** before replacing the text. Choose the same axis as the file and compare. Each chart gives the signed peak by magnitude and the mean absolute difference for the values that could be calculated. Its shaded band is the review threshold for that channel. Select a card to filter the details. Missing calculated values still count for review. Saved comparison CSVs label the alternate force convention.

The two [public calculator](https://normcalc.com/en/calculators/full-suspension-kinematics) exercises give 201 positions in total. They include an independent anti-rise column. A match on those inputs says nothing about an untested gear, a different suspension layout or a physical frame.

## Print or export

| Output | Use |
| --- | --- |
| Suspension → PDF | Full-extension, sag and bottom-out diagram, pivot table, reference settings, plots, paired geometry, gaps and hardware |
| Print packet → Suspension study & sweep | Include the study with frame, fixture and eligible front triangle drawings. Add both crank clearances separately. |
| Suspension → Arms | Records, layouts and strips, wraps, placement cards, tracing kit, 2D DXF and CSV for the current custom tubes |
| Print packet → Arm tracing guides & STL | Include placement cards and optionally save the PDF with matching meshes. Arm records, layouts, strips and wraps are separate selections. |
| Suspension → CSV | 401 shock positions with motion, selected gear, available gear traces and settings |
| Export → Data → Bundle all | Includes `curves.csv`, `pivots.csv`, `board.csv`, an optional `openings.csv`, link stock segments and closest locations |
| Export → CAD → Frame with linkage | Side layout in mm at full extension. Pivot crosses are center marks. No bore diameter or cutting allowance is implied. |

Bike coordinates and [fixture coordinates](fixture-systems.md) share the BB origin and use positive forward and up. The jig table follows the selected fixture axes before corrections. R1 reads positive **backward** on an X/Y tower or along the arm on a Type 2. Use the fixture page for the actual scale settings and check any custom stop or adapter separately.

**Planning limits** — Mount supports in the drawing are schematic. Round link and tire envelopes, bearing spans, shock dimensions, hose chords and mass estimates cannot verify the complete physical assembly. Review motion, end stops, clearances, load paths, welds, fasteners and fatigue independently. A mock-up cannot certify the design. [GLB export](solidcraft.md) captures a fixed pose. It does not export the motion solver or control a machine.

## Attach a yoke to the assembly

1. Open **Suspension → Clearances → Yoke clearance**. Choose a trial catalog part or **From frame** for the rigid setup's yoke. A placed reference model takes precedence over the corresponding illustrated surface. The rigid hardware and its measured interfaces remain available separately.
2. Set **BB · fixed** for a frame-mounted reference. To follow the linkage, use **Pivot A · moves**. Choose A–B or B–C where available. The direct single pivot uses A–R. Either endpoint can be the anchor. A change of anchor reuses the offsets at the newly selected point.
3. At top-out, X is forward and Y is up from the chosen datum. Positive rotation is counterclockwise in the drive-side view. Both the offset and the yoke rotate with the host. On the coupler the origin also moves. Select **Link** in the preview to see the assembly, anchor letter and displaced origin. Scrub the stroke and check each limiting gap. The surrounding frame is context. The yoke study measures only the listed tire, crank and chainring envelopes.
4. Choose **Attach to bike** and save the bike. The placement reopens with the file. **Update attachment**, **Remove attachment** and undo are available. Closing the dialog without applying a trial leaves the stored placement alone. A changed suspension layout hides the old placement until you review the new host and apply it again. Returning to a rigid rear end shows its own hardware.
5. Check both **Summary PDF** and **All positions CSV**. The main 2D drawing, line view, suspension diagram, 3D assembly and GLB follow the displayed pose. The frame and jig sheets and frame DXF show the reference at full extension. In 3D and the GLB dialog, hide **Placed hardware models** to show illustrations instead. The DXF outline is a layout reference only.

A saved placement can include a collision. Reopen the clearance study after changing a pivot, tire, crank, registered model or its placement. Inspect the bridge, individual sides and the full range of travel. This reference does not trim a moving arm, add a bearing seat, update the weight or establish a working pivot attachment. The fixed-tube STEP export excludes the suspension assembly. Check the real mount, stops and component clearance in a mock-up.
