# Design and check a moving rear end

[16 pages on Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arms-Letter.pdf) · [16 pages on A4](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arms-A4.pdf) · [Full workshop packet](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arm-packet-Letter.pdf) · [Split STL kit](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arm-guides.zip) · [CSV](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arms.csv) · [DXF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arms.dxf)

Press **Ctrl+K** and open **Moving arm practice**. Save a working copy with **Ctrl+Shift+S**. Go to **Suspension → Arms**. The four tubes, six bends and eight joints are invented examples for a mock-up. See pages 88–91 of the [illustrated guide](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.19/Velodraft-Quick-Start-RC19.pdf).

## Read the letters first

**AB** is the lower tube between the main pivot and the Horst pivot. **BC** runs from the Horst pivot to the rocker and carries the rear axle in this layout. At B the two parts rotate relative to one another. They need separate landing surfaces and clearance to move. Use the letter printed on the selected part, even if a different part also has a B end.

| On the paper or guide | Tube | Side | Joint at the saw |
| --- | --- | --- | --- |
| ABD A | Lower | Drive | Main pivot, start |
| ABD B | Lower | Drive | Horst, finish |
| BCN B | Axle carrier | Non-drive | Horst, start |
| BCN C | Axle carrier | Non-drive | Rocker, finish |

D or N after the two joint letters identifies the side. The letter after the space names the end. A start has one band and a finish has two. Keep each part with its card.

## Make the hands different

1. Select **AB → Drive → Shape → Overlay other side**. The sample keeps the drive and non-drive inputs separate. In a new study use **Start straight** or round the existing sharp flare with a measured centerline radius.
2. Set OD, wall, density, lead and tail. **Independent sides** copies the starting values when first enabled. Sharing again replaces the non-drive inputs with the drive set after confirmation. Each side still uses its own joint planes.
3. Drag a numbered point. **Side** controls rise and **Outward** controls the offset away from the center plane. The horizontal station is shared between the two views. This point is the intersection of the extended straights. The actual bend starts before the intersection and ends after it.
4. Choose a die for each bend or enter its radius. Keep up to six points in order. Use **Layout** to move the pivots. Editing bends between them leaves their axle path unchanged.
5. Open **Joint planes & bridge** for the main offsets. In **Ends & wraps**, the individual end shift moves that tube along the transverse joint axis. Positive is outward on either side. A housing can follow its end or stay a measured distance from frame center.

![Side and outward views of two separate AB paths with tangent limits](images/movingArms.png)

See [Four moving tubes from the rack to the vise](arm-work.md) to rehearse turns, assign stock, record each hand and print the job on Letter or A4.

### Which length goes on the stock?

Use **Lengths** to compare every custom hand. Values below are for the AB drive tube in the original example, in mm.

| Reading | Value | What it measures |
| --- | ---: | --- |
| Pivot line | 386.50 | Spacing in the bike side view |
| 3D chord | 387.19 | Direct distance between the two end centers, including their lateral offset |
| Developed | 390.04 | Centerline between the virtual joint axes, following every arc |
| Tip to tip | 363.07 | Developed length left between the longest points of the two lips |
| Root to root | 353.99 | Developed length left between the deepest points |
| Center trim | 356.49 | Developed length between contacts on the tube axis |
| Blank | 429.04 | Developed length plus 24 at A and 15 at B, displayed to the nearest hundredth |
| **Rough cut** | **429.05** | Unrounded blank rounded up to the next hundredth for the rack. Keep the extra at B. |

The long tips can be on different stripes. A caliper across the bent part may read a different distance. Gross mass here is 156.69 g for the axis-to-axis tube before trimming. Lead, tail and separate hardware are excluded from this value.

## Mark and turn the stock

Measure all bend starts, arc ends and guide backs on the straight blank from **raw A**. For BC use raw B. Label both ends before the first bend. The die clock in this example is 3 o’clock. Keep that die position fixed for the following turns.

![Bender table with separate start marks, feed, direction of turn and radius](images/armBends.png)

Stand at A looking toward B. Put the single stripe on top and apply each **Turn stock** from the previous position. The last two columns show the desired bend in the finished tube.

| Hand and bend | Start from raw A | End from raw A | Turn stock | Bend | CLR |
| --- | ---: | ---: | --- | ---: | ---: |
| Drive 1 | 110.76 | 136.75 | 179.41° counterclockwise | 14.65° | 101.6 |
| Drive 2 | 272.68 | 284.12 | 88.48° clockwise | 6.45° | 101.6 |
| Non-drive 1 | 118.72 | 144.78 | 18.68° counterclockwise | 14.70° | 101.6 |
| Non-drive 2 | 269.14 | 272.54 | 19.83° counterclockwise | 1.92° | 101.6 |

**Feed** is a second way to locate a bend. The first reading starts at the raw edge. The 135.93 mm drive feed for bend two starts at the end of bend one. Do not add it to the second raw mark. **Single stripe** gives the absolute check after the turn.

The example uses a custom radius. It has no calibration for your bender. The desktop can use a saved [die and test setup](framebuilders-guide.md#topic-offcuts) to show the corrected pointer and stop. Check the stock, profile, tested angles, plane, clamp room and limits. If the settings do not match, the nominal calculations remain separate from the correction. Verify the actual released bends on scrap.

## Put the correct end at the saw

Use **Ends & wraps**. Enter the outside diameter and face width of the **cylinder that touches the tube**. A bearing bore, bolt or spacer elsewhere in the assembly is a different dimension. If the cutter differs from the actual target, the computed rim no longer describes that cut.

1. Put the named joint at the left under the vertical spindle. The stock extends right with the drive side up. Use **Faces** to read the marks. **Top** points toward the spindle, **You** toward the operator, **Vise** down toward the table and **Away** away from the operator. **Clock** looks from the saw along the adjacent straight.
2. Pick **3D check → At mill**. The blue arrow ends at the first bend. It follows the straight in the vise, even if the free end points the other way. Switch **Included** to **Off square** to change the zero. Both read the same setup.
3. **Swap to B**. Confirm both stripe marks and the local slope again. Hide the saw to inspect the true cut. Compare **From saw**, **Joint detail** and **On bike**. After dragging the model, double-click to restore the selected reference view. Return to **At mill** for setup.

| AB drive | Nominal saw | Included | Off square | Straight to the right | Single | Double |
| --- | ---: | ---: | ---: | --- | --- | --- |
| A | 34 mm | 75.64° | 14.36° | Rises | Away | Top |
| B | 32 mm | 89.60° | 0.40° | Rises | You | Top |

![At B the straight rises to the right and the other tip dips](images/armEnds.png)

For a paper check choose **Arm PDF → End wraps**. Keep the printed face outside. Both wraps run from the start toward the finish. Match the stripes. Check both scales with a ruler on a print at actual size before wrapping. Check the real saw sweep, grip, insertion depth and vise clearance separately.

## Trace with a printed guide

Under **Guides**, use **Fit ring only** first. Try it on an offcut with the same OD and surface finish. A radial gap of 0.25 mm gives a 19.50 mm bore on a 19 mm tube. The wall and clearance controls are shared with Notching.

![Placing a guide back on the original tube before bending](images/armGuides.png)

Choose **Place on tube**. With 30 mm grip, mark the two flat backs on AB drive at **73.98** and **367.97 mm** from raw A, before bending. The first is 49.98 mm into the stock from the A axis. The second is 46.07 mm into the stock from the B axis. The grip starts past the deepest part of the lip. Changing the grip changes the mark.

- A sleeve must slide onto the tube. A split guide can be placed around it. Match the raised ID, band count and both ribs. Aim the shaped edge toward the named joint. Hold the halves clear of the lip and trace the inside edge. Remove the guide before cutting.
- **Guide kit · this tube** groups both ends. **All arm guides** includes the other hands. The [example ZIP](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arm-guides.zip) contains Workshop.pdf, eight placement notes and sixteen split STL halves. Print at 100% in mm, flat back on the bed. Check each half before tracing.
- A kit can shorten the grip to fit the available straight. Read the placement card for that exact export. A grip below 20 mm needs a hand-written ID. Less than 5 mm cannot take the shaped guide.

## Print a set or a single replacement

**Arm PDF** can print records, shape layouts, bend strips, end wraps or tracing cards. Filter to one hand, the pair or all active tubes. In the [combined example](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arm-packet-Letter.pdf) the arm details sit beside the frame, suspension, rocker, crank and fixture sheets. To include guide cards, enable **Arm tracing guides & STL** in the packet. Save the kit when you need the actual meshes.

**CSV** supplies one record per tube, bend and end with dimensions in mm. **DXF** shows side and outward projections in mm. Read the [AI workflow](ai-start.md#check-a-moving-tube) for the same study and guide coordinates.

## Understand a hold

- **Layout only** means one or both target surfaces are missing. The software does not infer a housing from a pivot bearing.
- **Hold** can mean overlapping tangent arcs, a cut reaching a bend, a contact outside the target width or an inconsistent support. Match any paired rocker lug to its measured width and center. A shared centered cylinder needs the same dimensions on both hands. Leave separation between the two moving bodies at B. Resolve the cause before using a template.
- **Mock-up** identifies a complete nominal pair of end contacts. Review the separate **Clearances** sweep at every reported minimum. A clear end does not guarantee a clear assembly. The study uses sampled positions, rounded tube envelopes and simplified parts. Check travel, tires, controls, chain, fasteners, bearings, joints, flex and stops on the physical assembly.
- Moving tube cuts assume constant round stock and transverse cylindrical surfaces. They omit weld preparation, springback without matched tooling, bridge miters, stepped clevises, strength and fatigue analysis. Keep separate drawings for your actual supports. Check the physical load path and mounting hardware independently.

Save a new copy before adding custom arms or non-drive cable anchors. Those projects require RC18 or later. A supplier number on either hand requires RC19 and project version 8. Previous versions can still open the original drawing.
