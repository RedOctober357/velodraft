# Frame family

Open **Geometry → Frame family**, or search for **Size run**. Use this workspace to make a series of separate bikes with the same components. The master stays open throughout.

1. Assign the open bike to a base size. The labels start at XS through XL. Select a tab to rename that size, exclude it from the run, or edit its measurements.
2. In **Change per size**, enter the amount added for each step. For a 445 mm M with 20 mm per step, S is 425 mm, L is 465 mm and XL is 485 mm. Excluding L leaves XL at 485 mm. Changing the base size changes which tab uses the master geometry.
3. To hold L at 473 mm, select **L** and edit **Reach** on the right. Its reset arrow restores growth. Fixed values follow the tab and take effect when that tab is away from the base. Saving the master saves these rules. Use Undo to revert edits.
4. Check the overlaid centerlines at the bottom bracket and scroll down to **Checks** and **Size chart**. The diagram shows frame datums with schematic connections at the hardware. Read the solved measurements in the table. A moving rear end is shown at full extension.
5. **Save size as new bike** writes a separate project. **Export bikes** creates a ZIP with individual projects and a CSV. **Size chart CSV** includes review messages, length data in mm, angles in degrees and individual tube blanks where available. The normal toolbar exports the master.

A held size has a solver error, mismatched constraint, empty label or duplicate name. Its row remains in the CSV for review. Only solved sizes, including those with warnings, are written as bikes. A review warning still requires your attention. Check the tube stock, miter previews, fit and clearances of each bike before proceeding.

## What carries across

The source stays in its original input modes, including front-center, seat C–C or direct contact coordinates. Each new non-base size uses reach and stack, seat C–T, BB drop, chainstay length, seat angle and saddle height. All start from the same solved bike. The active riding setup supplies the equipment. The new bike is independent and unlocked. It has no additional riding setups and does not include the master's growth rules.

Rider dimensions, bags, mounting positions, hardware, pedals, wheels, decals, graphics, annotations, tube stock, fork and suspension parts carry over without scaling. Review their fit in each copy. In particular, a linkage can constrain the rear center, and imported reference geometry can have its own coordinates. Frame family does not synthesize a new rear linkage or re-fit the rider.
