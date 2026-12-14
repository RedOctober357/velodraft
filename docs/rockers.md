# Two plates with bearings in the plates

[Practice sheets](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Rocker-practice-Letter.pdf) · [Suspension bench packet](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Suspension-bench-Letter.pdf) · [Nominal outlines](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Rocker-practice.dxf) · [Centers and sections](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Rocker-practice.csv) · [Bearing list](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Bearing-banks.csv) · [Shock comparison](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Shock-fit.csv)

Open **Rocker practice** with **Ctrl+K** and save a working copy. Choose **Suspension → Rockers**. The practice frame is a Horst four-bar. Each of the two matching plates has two bearing seats and one shock hole. The plate section, motion study and paper mock-up use the same pivots.

Keep the original **Horst practice** for [independent curve comparisons](suspension.md#compare-linkage-x3-or-independent-readings). The rocker example adds part choices and a shock drawing to the same starting geometry. Files with these settings need RC14 or newer.

## Read a pair

![Rocker plate view and local center coordinates](images/rockerPair.png)

For another linkage, open the preview and choose **Use matched plates** to include the new pair. The direct single pivot has no rocker. The six-bar has two pairs, DCJ and GHF, and a connecting link. Check the two gaps, central supports and moving ends separately.

| Joint in the Horst example | Function | Opening in each plate | Remaining through hole |
| --- | --- | --- | --- |
| D | Frame support, 6902 | 28 mm diameter, 7 mm deep | 25 mm |
| C | Moving arm, 3802 | 24 mm diameter, 7 mm deep | 21 mm |
| F | Shock mount | Through | 8 mm |

These are nominal diameters. An 8 mm plate with a 7 mm deep seat leaves a 1 mm floor. A radial land of 1.5 mm takes 3 mm off the diameter. If you recess the bearing, check the remaining floor again. A through bore has no shoulder. The model does not establish a retaining method, bearing fit or tolerance.

### Orient the plate

1. Mark the drive and non-drive pieces and identify the face that opens toward the center of the bike. Look at the selected face. Use D as the origin and point the D-to-C line to the right.
2. Compare F with the table. Turning one plate over reverses the sign of its height and changes which pockets face you. The pocket openings on the two installed pieces can face one another even though the blanks match.
3. Check all three center distances on a paper pair. They are invariant under a flip. D–C is 164.15 mm, D–F is 90.03 mm and C–F is 188.51 mm. The side and face still matter.

| Face up | D in mm | C in mm | F in mm |
| --- | --- | --- | --- |
| Drive outside, or non-drive inside | 0, 0 | 164.15, 0 | −1.48, −90.02 |
| Drive inside, or non-drive outside | 0, 0 | 164.15, 0 | −1.48, +90.02 |

On the complete bike, BB coordinates are X forward and Y up at full extension. For comparison D is (−47, 271), C is (−208, 303) and F is (−28, 359) mm. The local plate table uses its own origin and angle. Recheck the values after moving a pivot or applying a different chip.

## Add a through opening

[Letter example](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Open-rocker-Letter.pdf) · [DXF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Open-rocker.dxf) · [Seat and center coordinates](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Open-rocker.csv) · [Corner centers](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Opening-corners.csv)

Start with **Rocker practice → Suspension → Rockers**. Enable **Through opening** on the matched pair. The opening goes all the way through both plates. A bearing pocket still has its own depth and face. A six-bar can use an independent opening on its other pair.

![Matched rocker with an opening, seat clearances and local corner labels](images/rockerWindow.png)

- Set the minimum outside rim, the material to retain around every seat or hole, and the inside corner radius. The defaults are **14, 7 and 7 mm** for this exercise. They describe nominal geometry only.
- Check each seat independently. Select a W label to read the arc center. Follow the label when changing sides or faces. Read its X and Y in the selected local coordinate system. Reflections change the Y direction and the order around the outline.
- Verify the silhouette and the remaining material in the 3D and exploded views. The estimate deducts the rounded area from **each** plate. The moving clearance check keeps the outer solid envelope, so it can still flag an object that might enter the opening.
- The extra PDF sheet lists arc centers for both hands. Verify gauges before using the final full-size sheets. The nominal DXF uses a separate `_WINDOW_THROUGH` layer and true circular arcs. The corner table repeats area, perimeter and pair savings on its rows. Count the savings only once per pair.
- If the cut cannot fit, review the hold and the solid-stock fallback. Resolve all holds before using full-size sheets or CAD. Confirm bearing fit, assembly access, structure and fatigue separately.

A design that retains an opening, even on an inactive pair, needs **RC15 or newer**. Save a copy before changing an older project.

## Check the stack from behind

![Section through the pivot showing the drive and non-drive spaces](images/rockerSection.png)

The drive side is on the right in the section. **Gap** is the free distance between the inner plate faces. Two 8 mm plates with a 76 mm gap span 92 mm from outside to outside.

- The D support is 58 mm wide. With flush inward-facing seats, the centered stack leaves (76 − 58) / 2 = **9 mm on each side**. Shift the support 2 mm toward drive. Its drive spacer becomes 7 mm and the other spacer becomes 11 mm.
- At C the example needs **8.5 mm on each side**. Moving the bearing, changing its width or changing the lug changes the result. Choose an inboard or outboard connection to match the intended joint.
- F uses the shock mount stack. The example has a 23 mm standoff on each side between the plate pair and the narrower mount assembly. Review the eye hardware separately. A standoff and an eye spacer represent different interfaces.

![Exploded view of the matching plates and hardware](images/rockerStack.png)

Inspect both sides of each pivot and the exploded assembly. The grip covers the assembled stack. Enter the axle, caps, shims, external receiver and support dimensions from the actual parts. Confirm thread form, shoulders, seal clearance and retention separately. A negative spacer means two surfaces occupy the same space. Resolve the overlap in the design. Do not round it away.

## Measure the axle stack

Use **Hardware practice → Rockers → Axles & shims** for [the complete walkthrough](axle-trials.md). Set ring projections in **Plate pair** first. Check both spacers independently, then compare the bolt from under its head, the receiver thread and the tip against the floor. Read the clearance study separately. Keep **Rocker practice** for the simpler flush-ring example.

## Choose a bearing from evidence

[Six-page bearing study](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Pivot-bearings.pdf) · [All placements CSV](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Pivot-bearings.csv) · [Method and manufacturer references](../research/pivots/README.md)

![Bearing study filtered by model, dimensions and position](images/bearingStudy.png)

1. Choose **Bearing study**. Filter by **upper** for an upper link or rocker question. Search for a model or dimensions. The survey counts each frame configuration once for each size present. The inventory count collapses frames with identical size and quantity lists. A repeated platform can greatly affect the first count.
2. Read the model source and location. The Yeti SB140 example uses 3802 in the upper link. Santa Cruz Hightower 4 and Bronson 5 include 6900 and 6902 in the upper assembly. These are examples from different mechanisms. A supplier relationship does not confirm every fitted part. Confirm seals, number of rows, width and loading on the chosen part.
3. Choose a supported preset or enter the measured ID, OD and width. In **Pivot bearings**, check the count across the entire joint. Each plate in this example holds one bearing per bearing pivot. A measured mass is for one bearing. Recheck that value after changing size. The hardware estimate identifies measured, catalog and scaled masses.
4. Review the changes to the seat, remaining floor, web, edge, spacers, plate mass and swept clearance. The plate estimate assumes a solid outline minus the nominal holes and pockets. An unfinished or held blank may use a conservative mass. Check purchased hardware separately.

## Compare the shock positions

![Four orientation trials and their nearest surfaces](images/shockFit.png)

Choose **Suspension → Hardware → Compare shocks**. The practice file uses a transverse FLOAT X2 projection. Inspect the [drawing references and assumptions](../research/shocks/README.md) for the specific part. A product family can cover several mounting and stroke options.

1. Select the head at E or F. Rolling 180° reverses the projected reservoir direction and swaps the lateral reaches. Enter both measured reaches at the original roll. Replace orange trial dimensions using the actual unit. Check the mount type, width, stroke and installed eye spacing.
2. Read the tightest case for the reservoir and body separately. A small positive clearance can be below your target. Inspect the named surface and travel position. Review other warnings even after the shock itself fits.
3. Use **Use this setup** for the chosen trial. In Clearances, inspect the witness points in 3D. The dashed reservoir box shows the conservative volume checked by the solver. Hiding the box changes its visibility only. Shock position trials leave the force law and linkage dimensions intact.
4. Check the complete assembly through travel. The sweep treats the rotating plates as solid through their holes. Fasteners, tool access, hose routing, adjustment knobs, manufacturing variation, flex, debris and real spring envelopes require separate checks.

## Print a mock-up

Use **Plate PDF** for a short set. For a combined print choose **Workshop packet → Suspension bench**. The options **Rocker plates & stacks** and **Rocker plate pairs · 1:1** control the records and full-scale patterns independently.

- Review [Packet check](packet-review.md) for holds and excluded sheets. A held seat or stack can suppress a pattern or the CAD export. Never infer a missing side from a remaining template.
- Print at actual size. Check the printed axes and 100 × 50 mm reference rectangle. Align the tile marks and compare all center distances before assembling a paper model. Check the face at each opening.
- The DXF uses nominal outlines, through circles and pocket layers. A back-face feature belongs on the opposite face. Establish manufacturing fits, tools and processes separately. These outputs support mock-ups. They carry no strength, load, fatigue or machining approval.

For an assistant, try the [worked MCP example](ai-start.md#test-a-paired-rocker-without-editing) and [input definitions](design-inputs.md#matched-plates-and-shock-projections). A trial computes on a copy. Use **Packet check** separately to share only a print review.
