# Design a rigid fork

[Workshop guide, pp. 30–33](framebuilders-guide.md#chapter-4) · [Practice packet](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Unicrown-practice-Letter.pdf) · [Practice DXF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Unicrown-practice.dxf) · [MCP setup](mcp-tools.md#fork_setup)

Open **Unicrown practice** from the example folder or press **9** on a working copy. **Fork builder** opens a preview on a bike with a catalog or simple fork. Select a construction, review the dimensions and choose **Start** for that style. The preview leaves the current fork in place until you start.

![Front and side views of the two blades, steerer, axle and tire](images/forkBuild.png)

## Choose the fork that matches your parts

| Construction | Blade end A | Blade end B | Additional work |
| --- | --- | --- | --- |
| Unicrown | Fork end | Shoulder bend and miter into the steerer | Check the shoulder die, cut depth, straight left after the cut and steerer extension |
| Segmented | Fork end | Blade extends past its crown tube by the cap allowance | Two crown tubes. Each starts at the steerer (A) and ends at the blade (B) |
| Socket crown | Fork end | Square end seated inside a measured crown | Enter the seat depth, insertion and underside. Check the actual sockets and the crown opening |

At the axle, choose a seated tip with its rise, forward shift and distance outside the hub face, or choose a round barrel. The barrel option produces a cut around a cylinder on the axle axis. Check barrel diameter, width and the position of each cut. An irregular casting or slotted dropout needs its own measurements.

The conversion starts from the current crown and axle. On a hardtail that includes the suspension fork’s design sag. On a bike with rear suspension it uses the topped-out reference. The new fork is rigid. Compare **Trail**, head angle, BB height and front-center before and after editing length or offset. Save a copy before converting. Returning to a simple rigid fork removes the fabrication details. Undo or reopen the original to restore the earlier suspension fork.

## Set up a unicrown

1. In **Layout**, set the wheel and axle interface. A 15 × 110 front end has a 15 mm axle and a 110 mm hub. Match the actual hub and dummy axle.
2. Set the race seat, upper and lower steerer diameters, extension below the race, top spacers and preload gap. The steerer cut includes the headset, head tube, spacers, stem stack, extension and gap. Recheck it after changing the cockpit.
3. Set the joint distance below the race and shoulder center spacing. **Drop** moves the shoulders below the joint. **Lead** moves them forward. Enter the desired angle **At steerer** to solve the corresponding drop. The result is the included angle of the local centerlines in space.
4. Set the shoulder centerline radius or select a saved die. Add a lower rake bend if needed. Its height is measured up from the lower blade datum. Its offset is measured forward from the steering axis. A positive lateral addition moves outboard on each side. The [Cobra blade setup](https://cobraframebuilding.com/product/fork-blade-bending-setup-6-radius/) is the reference for the nominal 6 in preset. Enter a measured radius for your stock and die.
5. In **Stock**, check both ends of the blade, wall schedule, stock length and crop. [Measured blade sections](stock-profiles.md) follow the developed blank. The left and right blades share stock settings. Their rotations and markings are handed. A segmented fork has a second shared profile for the crown tubes.
6. Toggle the tire and zoom in with **Crown** and **Fork ends**. Check the nearest gap and every hold. The front view places the rider’s right on your left. The drive-side view points forward to your right.

## Match a Cobra or custom fixture

The crown-race plane is the length reference. The two lengths follow [BikeCAD’s fork dimension convention](https://www.bikecad.ca/fork_length). Offset is perpendicular to the steering axis. Dimensions in this table come from **Unicrown practice**.

| Dimension | How to read it | Example |
| --- | --- | ---: |
| Parallel length | Distance along the steerer axis from the race to the axle plane | 506.21 mm |
| Offset | Perpendicular distance from the steering axis to the axle center | 44.00 mm |
| Direct A–C | Straight line from the center of the race to the axle center | 508.12 mm |

The direct length equals the square root of parallel length squared plus offset squared. The right triangle is in the side view. Hub width is a separate setting.

![Cobra fixture settings, race datum and both lengths](images/forkJig.png)

Open **Jig** and choose **Cobra Creator Fork Fixture** or **Custom fork jig**. Parallel is the initial reference. Compare your setup with [Cobra’s fixture resources](https://cobraframebuilding.com/creator-fork-resources/) and the actual fixture. The app makes no assumption about the zero on your ruler.

1. Under **Use a known fork**, enter measured length and offset and the respective readings on your fixture. Use one length convention throughout.
2. Select **Calculate corrections**. Each correction is the indicated reading minus the measured target. A known 450 mm parallel fork that reads 452 mm has a length correction of +2 mm.
3. Check a second known position and the direction of both scales. Enable **Checked on my jig** only if both agree. An additive correction cannot repair an inverted, tilted or nonlinear scale.
4. Print **Jig sheet**. Without the check, the sheet gives geometric targets only. Changing the reference or a correction clears the check. Corrections belong to the local workshop, independently of the frame fixture.

## From the bender to the vise

**Cut & bend** lists developed, tip-to-tip and root-to-root dimensions. Keep the cut list with the corresponding stock schedule and its lead and tail allowances. The bend records give each bend in its own plane. A side or front projection can foreshorten a bent blade.

![Blade bends with marks and a true view of each bend](images/forkBends.png)

In the example the shoulder turns **74.96°** on the bender. The joint at the steerer is **76.43° included** or **13.57° off square**. The straight portion between the end of the bend and the deepest cut is **12.08 mm**. Check the actual straight required by your tooling. These values describe this example alone.

![Marking each blade in the fixture and checking the stripe transfer](images/forkMarks.png)

Mark each blade while installed in the fixture. A is at the axle and B is at the crown. Keep the single and double marks distinct. As an orientation check, hold the named end nearest you with the **single on top**. The **pair is on your right at A** and **your left at B**. If the two ends need different marks, follow the transfer angle shown for that particular blade. Use its own sheet after flipping to the other side.

![Mill setup for a blade with a barrel and a steerer miter](images/forkMill.png)

For the mill, face the fixture as drawn with the vertical spindle on the left. Read **which end is at the saw**, **which way the free end tilts** and **where both marks go**. The local straight section next to the cut is the direction reference. The check with the single on top is a way to identify the marks. The actual mill position is on the setup card. Select **Included** or **Off square**, and select **Show clock** for optional numerical roll values. Click the illustration to hide the saw and inspect the projected cut.

## Print and share

- **Fork packet** collects the jig, dimensions, marking key, joint details, cut list, bend records, mill setups and eligible wraps, strips and full-size projections. Review the opening pages for any held or omitted work. A square end has no miter wrap.
- **1:1** produces tiled orthographic views. Print at actual size. Check both axes of the calibration square and tile registration before laying stock over a sheet.
- Use the fork DXF for front and drive-side projections in millimeters. The data export includes `fork.csv`. A projected centerline is different from a developed blank.
- Save the fork as a reusable preset in **Stock**. On another bike, compare the axle, race, steerer cut, tire clearance and trail again. Workshop rulers stay with the shop.
- Version 3 designs need RC13 or newer. To inspect with an assistant, preview `{"forkBuild":{"kind":"unicrown","lower":true,"dropout":"barrel"}}` on a private copy and call `fork_setup` after applying to that copy. [AI workflow](ai-start.md#check-a-unicrown-fork)

## Scope of the checks

A round tire envelope, simplified sockets and round barrels cannot represent the complete physical assembly. Measure tire knobs, mud clearance, headset and crown interfaces, spokes, rotor, caliper and mount, hose path and fixtures. Weights use modeled material and the hardware allowances you enter. The examples provide geometric layout and drawing checks only. They do not establish material suitability, strength, fatigue life, weld quality or ride safety.
