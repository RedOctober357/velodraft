# Starter frames and workshop checks

[Documentation](README.md) · [All 14 starter frames](standards.md#starter-bikes) · [Release checks](reviews/1.5.0.md)

## Start a kids’ bike

[Download both starter designs and drawings](https://github.com/RedOctober357/velodraft/releases/download/v1.5.0/Velodraft-starters-1.5.0.zip). Open the `.velo` files in Velodraft to edit them. The ZIP includes a comparison PDF, two `.glb` models and separate geometry and coordinate tables for each bike. Both designs are also built into the app.

Press **Ctrl+K**, search for **Dirt Hero** or **Early Rider Charger** and press **Enter**. This opens **New bike** with the starting layout selected. You can also use **New bike → Frame type**. Give the design a name, check **Layout**, **Drive**, **Cockpit** and **Geometry**, then choose **Create bike**. Save your own copy with **Ctrl+Shift+S**.

| Dimension or choice | Kids · 12″ balance | Kids · 16″ hardtail |
| --- | ---: | ---: |
| Wheel, front and rear | 12 × 2.2 | 16 × 2.2 |
| Bead seat diameter | 203 mm | 305 mm |
| Wheelbase | 612 mm | 778.6 mm |
| Head angle | 66° | 66.5° |
| Seat angle | 65° | 72° |
| Head tube | 83 mm | 90 mm |
| Seat tube to top | 155 mm | 210 mm |
| Chainstay | 267 mm | 287 mm |
| Stack | 312 mm | 396.6 mm |
| Fork travel | Rigid | 60 mm |
| Crank and gearing | No drivetrain | 90 mm, 26/15 single speed |
| Rotor diameter | Rear 140 mm | 140 mm front and rear |

These editable layouts use public measurements and working estimates. Treat the tube profiles, wheel builds, interfaces and component illustrations as starting values. Verify fit and have the structure, brake system and materials checked before fabrication or riding. The drawings do not certify a frame or reproduce a manufacturer's production drawing.

### Balance bike

[![12-inch balance bike with a rear disc and footrest](images/balance12.png)](images/balance12.png)

The origin is the center of the **top** of the footrest. The starting point puts that surface 105 mm above the ground and the saddle at about 325 mm. In **Geometry → Footrest & datum**, change its width across the bike, length fore and aft and depth below the datum. The example uses a 112 × 78 × 12 mm envelope, leaving 93 mm under the platform. Set width to zero to hide it. Recheck tire gaps after a change. Enter the actual platform mass as an extra. Model the supports independently.

**Frame → Tubes** has the bottom bracket off. The model omits the cranks, chain and front brake. The footrest remains a layout surface in the drawing and 3D view. A tube terminating at the datum needs its actual receiving surface defined before cutting.

In **Fit → Ground**, enter **Saddle above ground** to move the seatpost along its axis while holding the seat angle. This switches an X/Y saddle reference to the equivalent fixed seat angle. Compare saddle height with the measured inseam, then check actual ground contact and post insertion. The side view places flat soles under the hips. It cannot account for leg spread around the saddle.

[![Seated rider with feet flat and vertical saddle height](images/balance-fit.png)](images/balance-fit.png)

Open **Fixture → Tooling**. The support must locate the top center of the footrest. Saved BB adapters and shell widths have no role on this frame. The rear axle still uses the chosen dummy axle and inserts. Confirm the locator and offsets on your jig before relying on the readings.

[![Footrest reference and dummy axle on a Cobra fixture](images/footrest-jig.png)](images/footrest-jig.png)

The [Kids Ride Shotgun Dirt Hero](https://kidsrideshotgun.com/products/dirt-hero-off-road-balance-bike) informed the wheel, seat and brake choices. The frame uses [Singletrack’s 12-inch geometry table](https://singletrackworld.com/2023/03/kids-ride-shotgun-dirt-hero-off-road-balance-bike/). The separate handlebar and stem approximate the combined cockpit. Confirm hub widths, the installed tire diameter and saddle adjustment on your parts.

### Small hardtail

[![16-inch hardtail with 60 mm suspension and a single-speed chain](images/charger16.png)](images/charger16.png)

The [Early Rider Charger 16](https://earlyrider.com/products/charger-16-kids-mountainbike-age-4-6) inspired this layout. It starts at fork top-out with 285 mm reach, 396.6 mm stack, 450 mm standover, a 35 mm stem and a 500 mm bar. The solved horizontal top tube is about 415.7 mm. The published value is 413.8 mm. This design holds the published reach and stack, leaving about 1.9 mm difference in the horizontal top tube.

The starter uses the [RST F1RST 16](https://rstsuspension.com/products/f1rst-2/) with a 325 mm axle-to-crown length, 38 mm rake, 30 mm stanchions and 15 × 100 mm axle. Its 140 mm front rotor falls within the 140–160 mm range in the **16-inch** column. Check the exact OEM fork and mount. The headset stack and rear hub spacing are estimates. Measure shoe, pedal and tire envelopes. The **Sag** control lets you inspect riding height after confirming the fork.

## Choose the fork arch

In **New bike → Layout** or **Components → Fork**, open **Fork arch**. **Auto** follows the selected preset. The label shows the resulting side. **Front** puts the bridge ahead of the lower legs. **Rear** puts it behind them, also called a reverse arch. On a rigid or inverted fork, the lower arch and its control disappear.

Use **mm** or **in** at the top of **Compare suspension forks**. The current and preview dimensions, travel indicator and fit limits use that unit and your display precision. Catalog model names keep their published sizes. Changing units leaves the selected fork and bike geometry in place.

The bike faces right in both previews. Only the bridge over the tire changes sides. The front example shows the manual override on the same drawing so you can see the difference.

| Auto on the 16-inch starter · rear | Front override · for comparison |
| --- | --- |
| ![Reverse bridge between the tire and the down tube](images/fork-arch-rear.png) | ![Forward bridge extending toward the front of the bike](images/fork-arch-front.png) |

[![Fork comparison showing the rear setting](images/fork-arch.png)](images/fork-arch.png)

- **RST F1RST 16** has [50 and 60 mm versions](https://rstsuspension.com/products/f1rst-2/). The 60 mm version is selected on the hardtail. Both illustrations start with a rear arch.
- **Manitou Mezzer Expert 29** uses a [reverse arch, 37 mm stanchions and a 15 × 110 mm axle](https://eu.hayesbicycle.com/products/mezzer-expert-29). Choose 140–180 mm of travel in 10 mm steps and 44 or 51 mm of offset. The catalog width limit assumes no fender. With a fender, check the 69 mm limit.
- **FOX 32 Step-Cast and 32 TC** retain their rear arches in Auto. For other models, inspect the exact year and casting and choose the side yourself.

Use **Compare suspension forks** to check the side at full extension, design sag and bottom-out. Switching the arch alone moves only the bridge. It keeps the axle, crown, offset, brake mount, bag stations and steering geometry in place. A new preset resets the choice to Auto. An explicit override stays with the saved drawing.

The illustrative casting follows the lowers in the 2D drawing, rider and geometry sheets, 3D view and GLB export. Use the actual fork to check clearance to a tire, fender, bag or frame through steering and travel. The silhouette and mesh are unsuitable as manufacturing surfaces.

## Follow the BB shell

Use **Frame → Yokes** or **Stays → Joints**. Select the yoke that matches the actual part. For Strato MTB and Gravel the design reference is always **1½ inches, or 38.1 mm outside diameter**. Follow BB OD starts enabled on these parts.

**F = (actual shell outside diameter − 38.1 mm) ÷ 2**. The distance along the yoke to the shoulder is **X + F**. Positive F moves toward the axle. A pitch changes the projected horizontal distance.

| Shell OD | F | MTB shoulder from BB, X = 95.583 mm |
| ---: | ---: | ---: |
| 38.10 mm | 0.00 mm | 95.583 mm |
| 40.00 mm | +0.95 mm | 96.533 mm |
| 50.00 mm | +5.95 mm | 101.533 mm |
| 50.80 mm | +6.35 mm | 101.933 mm |

1. Check **BB to shoulder** on the current drawing. Opening an existing design preserves its saved dimensions.
2. Under **Frame → Tubes → BB shell**, choose the shell or edit its measured OD. Width alone leaves F unchanged. The BSA 73 preset uses 40 mm OD. A custom T47 shell may differ from the 50.8 mm example.
3. Inspect the updated offset and each shoulder. The two hands keep their own X, lateral position and pitch. Returning to a prior OD gives the same F without accumulating previous changes.
4. For a permanent custom position, turn **Follow BB OD** off. If it stays on, a manual F lasts until the next diameter change. Turning it back on recalculates from the Strato reference.
5. Check **Hardware fit**, including the miter, shoulder angle, plug engagement, reference face and stop gap. A new shell fit reopens yoke checks. Recheck any placed model against its physical datum.

Other yokes start with their own settings. On a part with no reference OD, enabling tracking applies half the **change** in shell diameter to the previous F. Keep a stock miter seated on its intended shell. See [hardware measurements](custom-hardware.md#set-the-yoke-bb-offset).

## Inspect yoke clearance

Search for **Yoke clearance** or open it from **Frame → Yokes**, **Clearance** or **Suspension → Clearances**.

1. Choose **On bike** for installed surfaces, or try a catalog model. Trial parts leave the drawing and registered models unchanged. A part that needs measured shoulder positions must be set up in the drawing first.
2. Select a tire, chainring or crank row under **Minimum by surface**. Each row goes to that pair’s tightest sampled position. Use **Limiting gap** to return to the overall result. Check the bridge as well as both arms.
3. Switch between **Top**, **Side**, **Rear** and **3D**. **Detail** centers the nearest points. Negative clearance means modeled overlap. A positive distance can still fall below your gap target. **Unresolved** means the numerical search could not finish within its bound.
4. With sliders, inspect the forward and back stops and the design position. The welded frame stays fixed. Sample spacing is at most 0.5 mm along the slot.
5. On a linkage, choose the frame at the BB, the moving lower link at A or the coupler at B. Set the anchor, X, Y and rotation at top-out. X is forward and Y is up. Use **Link** to check the position against the frame. [Attach it to the bike](suspension.md#attach-a-yoke-to-the-assembly) to keep the placement. Verify actual mount and pivot construction separately.
6. **Summary PDF** records the minima and assumptions. **All positions CSV** keeps the sampled coordinates from the BB, with Z toward the drive side. Both exports use millimeters.

[![Yoke bridge and tire at sag in a temporary moving-link study](images/yoke-study.png)](images/yoke-study.png)

In this example the selected **bridge to tire** gap is 3.76 mm at sag. The same pair reaches **2.33 mm at top-out**. The arms alone would suggest about 8 mm. Neither value is a measurement of an actual yoke.

**What the numbers cover.** A visible registered model supplies its placed surfaces. A whole model can include a real bridge. Placing separate arms supplies no bridge between them. Hidden models are excluded. Catalog and unmeasured surfaces are illustrations. Verify the selected surfaces, units, registration, crank profile, chainring diameter and tire dimensions.

The tire uses a round section. The ring check covers the tooth band. Crank readings cover the indicated radial interval through a full revolution. Check the root, spider, chain, bolts and shoe separately. Motion uses 61 stroke samples plus sag if distinct. Contact can occur between samples. Physical checks must account for flex, welds, tolerances, debris and the actual mounts.

## Compare cut lists

Open **Frame → Tubes → Cut list changes**, **Tube lengths → Cut changes** or **Compare → Cut list**. The search term **Cut list changes** goes directly to the tool.

1. For a single change, use **Before last edit**. To try several edits, choose **Compare → Capture current**, close Compare and edit the drawing. Reopen **Compare → Cut list**. You can switch between **Snapshot** and **Before last edit** without losing the saved reference.
2. Use **Previous saves** to inspect a backup, or **Open reference** for another file. Comparison leaves the working bike unchanged. Both sides use the shop settings currently on this PC.
3. Read the new lengths in bold. Deltas are new minus reference. A positive value requires more length. Select a row to inspect rough cut, tip to tip, miter to miter, developed length, 3D chord and the two ends. **Show all** includes unchanged members.
4. Review **Bends**, **End A**, **End B**, **Fittings** and **Stock**, even if lengths match. **Reorient** calls out a tilt or stripe change. **Workshop details** opens the full changes for that member. A hold withholds finished cut lengths. A joint datum needs a measured receiver before treating it as a finished cut.
5. Read the jig table below the members. On the Cobra Creator, both head and rear positions use the head-vertical axes. On independent X/Y fixtures, a head-angle edit alone can leave the rear readings unchanged. Use the new reading as the final setting. Each move is calculated before display rounding.
6. Save **Cut changes PDF** for the changed members and fixture moves, or **All members CSV** for the full comparison. The exports use millimeters and degrees. Refresh the current setup sheets before cutting. For a packet you printed earlier, [compare and reprint the affected sheets](../README.md#reprint-just-the-changes). For welded or shortened tubes use [As built](as-built.md).

[![Last-edit example showing both chainstays, both seatstays and rear scales on a Cobra jig](images/cut-changes.png)](images/cut-changes.png)

**Try it.** Start a Trail hardtail and change the chainstay from 450 to 448 mm. All four stays change. On a fresh copy, change the seat tube center-to-center from 385 to 425 mm. Check top-tube end B. The free end changes from down to up even though the two included angles differ by less than a degree.

## Use an MCP client

Start a private copy with `new_bike` and `{"bike":"balance12"}` or `{"bike":"charger16"}`. For the built-in options use `list_standards` with `{"category":"bikes"}`. Check `get_design` and `measurements` before selecting parts. See [AI workflows](ai-start.md).

For an installed Strato yoke, inspect `g.yokeFollowBb`, `g.yokeOffset`, `g.yokeLength` and `tubes.bb.h`. Preview a switch to T47 with `preview_changes` and `{"patch":{"choices":{"shell":"t4773"}}}`. Leave explicit offset and length keys out of that patch to let the automatic rule apply. Verify the change on a private copy and run `hardware_fit` on both sides. The surface viewer, moving-placement study and printable cut comparison run in the editor. The generic stay clearance reading covers a different surface.
