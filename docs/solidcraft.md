# Take a bike or frame into SolidCraft

[Guide](README.md) · [Tube sections](stock-profiles.md) · [Custom forks](custom-forks.md) · [What the model includes](coverage.md)

Use this export to lay out a fixture, check a new part against the frame or build around the tubing in another CAD program. Keep the original .velo file for edits to frame geometry, bend schedules and tube stock.

## Choose a format

| What you want | Choose |
| --- | --- |
| A complete bike, including the illustrated hardware, wheels, tires, fork and components | **3D bike (GLB)** |
| Just a rolling chassis, the rear end or a few selected parts | **3D bike (GLB)** and the part checkboxes |
| Individual hollow tubes and editable solid faces in a CAD program | **3D STEP** |
| A paper notch, drill strip, shop traveler or printable guide | Use the corresponding workshop output in Velodraft |

## Open an example in SolidCraft

These files were exported with **Complete bike** from the two included practice drawings. The pictures below are SolidCraft 0.75.0 snapshots of the saved files. Both examples use the default riding position.

| [Klunker practice · 46 parts · GLB](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Klunker-practice.glb) | [Bikepacking practice · 49 parts · GLB](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Bikepacking-practice.glb) |
| --- | --- |
| ![Two extra tubes in the orange Klunker frame](images/solidcraft-klunker.png) | ![Blue bike with a bar roll, frame bag, bottle and pump](images/solidcraft-bikepacking.png) |
| Look for **Frame → Extra tube 1** and **Extra tube 2**. Try the [joint layout](extra-tubes.md) on a copy. | Only the pump row has bosses. The bottle is still a [mock-up](cargo.md#insert-bottle-bosses). |

## Save a complete bike or selected parts

1. Set up the pose in **3D** and click **Export 3D view to SolidCraft**. From the drawing, use **Export → CAD → SolidCraft · 3D bike (GLB)**. Searching for **SolidCraft** also offers both file types.
2. Choose **Start with**. Current 3D view uses the visible pose. The other starting points are Complete bike, Bare frame, Wheels & frame, Rear end and Front end.
3. Under **Parts to include**, clear **Drivetrain** to remove the whole group, or expand it to pick individual parts. Try **None**, then tick just the frame and rear hardware. Check the selected count and preview before exporting.
4. Review the separate controls for cable routing, hidden bottles and bags, artwork and imported shapes. Local dropout contours require a separate opt-in. A placed model and its artwork can identify a design. Remove private geometry before sharing.
5. Select **Save GLB**. Open the file in SolidCraft, check the wheelbase and rotate to the rear of the bike. On a slider the inserts face the hub. The brake plate is on the non-drive side.

![A 3D bicycle assembly with the drivetrain excluded and three bags visible](images/assembly-selection.png)

[See a per-part selection](images/assembly.png) with the drivetrain and one rear adjuster excluded.

The file contains named mesh parts at the displayed pose. It can include forks, suspension members, a shock, stays, frame tubes, dropouts, inserts, yokes, bottle mock-ups, bags, cockpit, wheels, brakes, cables and drivetrain according to your design and selections. The coordinates use the glTF convention of meters with Y up. SolidCraft converts to millimeters. The bottom bracket is the origin. Compare a known dimension before using the model as a reference.

The mesh represents the display model. Suspension motion, constraints, saved setups, editable stock and manufacturing history remain in your Velodraft drawing. Hardware, routes and accessories include simplified shapes. Decals and head badges use sampled surface colors. A generic hardware preview does not supply a machining drawing. A held cut must still be resolved in the editor.

## Save a STEP file

1. Press **Ctrl+K**, type **SolidCraft** and choose the export. You can also open **Export → CAD → SolidCraft · 3D STEP**.
2. Under **Include**, select the whole fixed frame, the stays, a custom fork or one tube. The menu follows your design. On a suspension frame the file excludes the rear linkage and moving stays.
3. Leave **Hollow tubes** on to include wall thickness, butts and transitions. Turn it off if all you need is the outside shape for space planning.
4. Leave **Trim tube joints** on to cut solved tube intersections. Turn it off for square construction ends. An individual tube can still be trimmed to its receiver even when you leave the receiver out of the file.
5. Wait for **STEP reopened and checked**. Orbit the model and check the number of solids and trims. Read any warning about square ends, then choose **Save STEP**. Changing an option cancels the previous model and starts a fresh check.
6. In SolidCraft choose **Open** for a new design or **Insert** to bring the STEP into your existing model. Select the BB shell and confirm its width against your design.

![Frame tubes in the SolidCraft export window with hollow profiles and joint trimming enabled](images/solidcraft.png)

### Compare the Klunker files

Open **Klunker practice**, export **Frame tubes** with both switches on, then compare the result with the [complete GLB above](#open-an-example-in-solidcraft). In the 1.2.0 example, SolidCraft opened eleven closed solids. The mid tube and connector each have their own trimmed ends. You can select them separately. The gap at the rear axle is expected because the dropout hardware belongs to the GLB.

![SolidCraft view of the eleven hollow frame solids, including the two extra tubes](images/solidcraft-klunker-step.png)

## Check the handoff

| Item | What to expect |
| --- | --- |
| File | STEP AP242, 1:1, millimeters regardless of editor display units |
| Datum | Center of the bottom bracket. X forward, Y toward the rider’s left, Z up. The drive side is on negative Y. |
| Structure | Each tube is a separate named solid. A basic hardtail has nine, including the shell, both chainstays and both seatstays. |
| Cross sections | Round, oval and box sections, including changes along a tube. Straight round sections use cylinders or cones. Bends and changing non-round profiles follow sampled sections. |
| Fork | Custom fork steerer, blades and any modeled crown tubes. Manufactured forks and solid crown hardware are excluded. |
| Ends | Trims use the outside shape of the receiving tube. Hardware, held cuts and missing receivers can leave square ends. Individual tube bodies remain separate. |
| STEP exclusions | Purchased parts, dropouts, yokes, hardware drawings, suspension links, moving stays, dents and reliefs, fittings, artwork and personal project notes. |
| Editing | Solid geometry only. Reopen the .velo file to change constraints or re-solve. Re-export after editing. Set the material in the destination before using its mass estimate. |

Velodraft checks solid validity and compares the count and volumes after reading the STEP back. This test cannot establish real clearances or release cuts. Check **Notching**, **Hardware fit** and the actual parts before machining. A held end remains on hold.

### If something looks wrong in STEP

- **Missing parts**. Check **Include** and the exclusions above. On a full-suspension bike the front triangle can be exported separately. Use [Moving arms](moving-arms.md) for its stay drawings.
- **Unexpected square end**. Check the trim switch and the solved receiver in Notching. A preset hood preview is a drawing aid. It does not provide a receiver solid.
- **An export stops**. The message names the member or stage that failed. Resolve bend overruns and check the smallest section against the wall thickness. Try just the affected tube, then outside solids or square construction ends to isolate the issue. A failed check disables saving.
- **Slow first import**. A trimmed pair of hollow bent stays can take longer to import than a straight frame tube. Choose just the group you need.
- **Tolerance warning**. SolidCraft 0.75.0 reported five edges within their tolerances on the nine-tube trail sample. It reported nine edges within tolerance on the Klunker. The largest deviation across both was 0.000000785 mm. Normal import returned nine and eleven closed solids respectively. Each volume agreed with the source calculation to within 0.000001%. The optional strict mode rejects any warning. Check each new file on its own merits.

See the [SolidCraft file guide](https://docs.solidcraft.io/guide/files.html) for import options. The desktop export runs locally. No SolidCraft installation, account or AI connection is needed to write the file.
