# Design a rear suspension in Velodraft

[Start here](README.md) · [Practice lessons](framebuilders-guide.md#chapter-10) · [Engineering references](linkage-design.md) · [AI workflow](ai-start.md#design-a-horst-four-bar) · [Coverage](coverage.md)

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
- The pin is a working reference for this view. Save a separate project if you want to keep a design. Classic hardtails use version 1 and linkage projects need version 2 or later. A [custom fork](custom-forks.md) or [measured tube sections](stock-profiles.md) on either bike require at least version 3 and RC13 or newer. A matched pair specification, bearing override or shock drawing increases that to version 4 and RC14 or newer. Restoring a hardtail brings back its stored stay specifications. Recheck their fit and the joint holds against any frame changes.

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
3. **Parts → Drivetrain → Arm shape & boots.** Review both arm envelopes. Enter measured inside offsets as positive distances from the center plane on each side. Include each boot once. The two views can reach their minima at different compression positions. Save **Both sides PDF** for a bench comparison.
4. **Targets.** Try a bounded move on one unlocked point. Read the achieved values and rejected trials. Check eye length and clearance before applying. A flip chip repositions E and adjusts the pose while retaining the eye distance. Record the reverse offset. A nearby search can miss a feasible solution outside its grid.
5. **Build tools → Fabrication.** Use the linkage mock-up entries to record actual pivot datums, mount stack, sweep and independent review. An edit can flag earlier steps. A simulated sweep cannot record physical completion.

## Compare Linkage X3 or independent readings

### Record an X3 comparison for Horst practice

[Interactive offline worksheet](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-Horst-check-RC13.html) · [Fillable Letter PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-Horst-check-RC13-Letter.pdf) · [Fillable A4 PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-Horst-check-RC13-A4.pdf)

These supplemental files match the **unchanged desktop Horst practice** starter. The browser experiment uses different pivot locations and a different mass height. If you edited the bike, take its actual coordinates and settings from its own study sheets.

1. Open the downloaded HTML file in a browser. Set up the same top-out bike in the comparison program using the diagram and coordinates on the sheet. Keep the fork extended and check the gear and brake mounting.
2. Pick **Shock · mm** or **Vertical travel · mm**. The blue cells are positions in the chosen units. You can adjust them to the positions you actually read. Enter the available values in white cells. Leave an unknown blank and enter a measured zero as `0`. The two axes keep separate entries while this page stays open.
3. Click **Copy readings**. In Velodraft open **Horst practice → Suspension → Check data**, choose the same **Match by** axis, paste and press **Compare readings**. Save both your input CSV and the differences before leaving. The worksheet exports only the active table, skips empty rows and does not upload or retain data after closing.
4. On paper or in the PDF, record readings at the seven indicated shock positions. To paste them into Velodraft, use the printed header and enter one row per position. For example, `16.5,,,108,,` means that only anti-squat was read at 16.5 mm. The 108% value here illustrates the format. The worksheet’s last table gives Velodraft predictions only.

### Repeat the independent data check

Open **Horst reference** and choose **Suspension → Check data**. This example uses the [public reference fixture](../research/horst/reference/NOTICE.txt) and deliberately shows physical conflicts with the host frame. Its geometry differs from Horst practice. Do not build it.

1. Choose **Shock · mm** and **BB to axle Δ** for the growth channel. Open `Samples/Horst-reference.csv` in a text editor, copy its contents including the header and paste. Click **Compare readings**. Expect **201 rows, 1,608 readings, 0 to review** against this rounded example.
2. For your own design, match pivot ownership, axes, full-extension coordinates, wheel sizes, fork position, gear, idler, center of mass, ground and brake conventions. Record a few readings in X3 where available. Use the [cross-check procedure](linkage-design.md#cross-check-procedure). Native Linkage project import is unavailable.
3. Choose shock or **vertical** wheel travel in mm or percent. Use a header for a subset, such as `at,travel,dx,lr,squat,rise` when matching by shock. Enter up to 512 rows. Leave unavailable cells blank. A `fork` column in mm fixes front compression for each row.
4. Pick the definition of growth used by the source. Verify the recognized channels and units. A difference is Velodraft minus reference. Percentage differences are in **percentage points**. The thresholds help find discrepancies. They are numerical comparison limits only.
5. Save **Differences CSV** before leaving the tab. **Load self-check** exercises the comparison using the current solver. The supplied independent example has no anti-rise column. Agreement with X3 and with a physical mock-up is still unverified.

![Matched Horst reference values, comparison position and selected growth definition](images/checkData.png)

## Print or export

| Output | Use |
| --- | --- |
| Suspension → PDF | Full-extension, sag and bottom-out diagram, pivot table, reference settings, plots, paired geometry, gaps and hardware |
| Print packet → Suspension study & sweep | Include the study with frame, fixture and eligible front triangle drawings. Add both crank clearances separately. |
| Suspension → CSV | 401 shock positions with motion, selected gear, available gear traces and settings |
| Export → Data → Bundle all | Includes `curves.csv` and `pivots.csv`, link stock segments and closest locations |
| Export → CAD → Frame with linkage | Side layout in mm at full extension. Pivot crosses are center marks. No bore diameter or cutting allowance is implied. |

Bike coordinates and [fixture coordinates](fixture-systems.md) share the BB origin and use positive forward and up. The jig table follows the selected fixture axes before corrections. R1 reads positive **backward** on an X/Y tower or along the arm on a Type 2. Use the fixture page for the actual scale settings and check any custom stop or adapter separately.

**Planning limits** — Mount supports in the drawing are schematic. Round link and tire envelopes, bearing spans, shock dimensions, hose chords and mass estimates cannot verify the complete physical assembly. Review motion, end stops, clearances, load paths, welds, fasteners and fatigue independently. RC14 omits moving-link machining, strength certification and full-bike 3D export.
