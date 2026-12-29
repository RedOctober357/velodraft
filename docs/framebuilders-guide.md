# Framebuilder’s guide

[Documentation](README.md) · [Illustrated PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-Quick-Start-1.6.0.pdf) · [AI workflows](ai-start.md) · [Limits](coverage.md)

These 135 lessons follow the Windows 1.6.0 guide. Page numbers refer to **Quick start.pdf**. Open **Pine Ridge 29** with **Ctrl+K** and save a working copy with **Ctrl+Shift+S**. Use the named practice bikes where indicated. The figures and readings below belong to the examples. Measure your own parts and tooling.

## Contents

| Chapter | Lessons | PDF pages |
| --- | --- | --- |
| [Getting started](#chapter-1) | [Open a practice frame](#topic-library) · [Project overview](#topic-overview) · [Choose the driving dimensions](#topic-new) · [Compare saved frame revisions](#topic-revisions) · [Compare setups on one frame](#topic-ridesettings) · [Check the stock at both ends](#topic-tubes) · [Stock planner](#topic-rack) · [Cut several stays from one bar](#topic-barcuts) · [Inspect the assembled bike](#topic-three) | 3–11 |
| [Components and fit](#chapter-2) | [Fit a OneUp V3](#topic-post) · [Try a bar before trimming](#topic-bars) · [Compare stems](#topic-stemfit) · [Choose what stays fixed](#topic-frontfit) · [Compare suspension forks](#topic-forks) · [Compare fork positions](#topic-sag) · [Compare drivetrains](#topic-drivepicker) · [Check crank arms](#topic-arms) · [Find the tightest local gap](#topic-gap) · [Place cable guides and ports](#topic-routes) · [Sketch a hose on the bike](#topic-routesketch) · [Repeat a row of fittings](#topic-rows) · [Place bottle and cargo bosses](#topic-mounts) | 12–24 |
| [Stay layout and bending](#chapter-3) | [Find the marks on the blank](#topic-cs) · [Check the blank before bending](#topic-blank) · [Choose the right stay view](#topic-ss) · [Compare stay options](#topic-joints) · [Inspect both stays on the bike](#topic-installed) · [Save your Cobra die rack](#topic-dies) · [Calibrate on an offcut](#topic-test) | 25–31 |
| [Custom rigid forks](#chapter-4) | [Build a unicrown fork](#topic-forkbuild) · [Set the fork jig](#topic-forkjig) · [Lay out both blades](#topic-forkbends) · [Match blade marks to the vise](#topic-forkmarks) | 32–35 |
| [Build tools](#chapter-5) | [Review a stay pair](#topic-pairs) · [Read the cut lengths together](#topic-tubetable) · [Check a bender on scrap](#topic-offcuts) · [Compare bends across stock lots](#topic-repeats) · [Model square and oval stock](#topic-tubesections) · [Measure finish weight](#topic-scalelog) · [Compare finish weight](#topic-finishes) · [Compare complete builds](#topic-assemblies) · [Prepare a customer quote](#topic-costs) · [Save prices and operation times](#topic-rates) · [Track fabrication by part](#topic-traveler) · [Record actual shop costs](#topic-jobcosts) · [Compare costs across jobs](#topic-jobcompare) | 36–48 |
| [Bender rehearsal and printing](#chapter-6) | [Rehearse each turn](#topic-bend) · [Feed from the opposite end](#topic-feed) · [Lay out a stay relief](#topic-relief) · [Print the stay at true size](#topic-stay-pdf) | 49–52 |
| [Notching and tracing](#chapter-7) | [Locate both stays together](#topic-slayer) · [Choose a hole saw](#topic-saws) · [Read the setup from the vise](#topic-operator) · [Mark the near end first](#topic-mill-a) · [Turn the top tube end for end](#topic-mill-b) · [Read a setup at the machine](#topic-floor) · [Use setup cards and log readings](#topic-phonecards) · [Check each pass before changing ends](#topic-passes) · [Check a relief pass](#topic-clock) · [Wrap a paper contour](#topic-wrap) · [Print a tracing sleeve](#topic-guide) · [Read the ID on the printed guide](#topic-raised) | 53–64 |
| [Rear ends and fixtures](#chapter-8) | [Match a dropout and inserts](#topic-framehardware) · [Fit a chainstay yoke](#topic-frameyoke) · [Move the axle along the slot](#topic-slider) · [Verify the dropout surface](#topic-flange) · [Set the fixture references](#topic-jig) · [Calibrate your own jig](#topic-profiles) · [Set independent X and Y](#topic-levelxy) | 65–71 |
| [Export and recovery](#chapter-9) | [Make a revision packet](#topic-packet) · [Check a packet before printing](#topic-packetcheck) · [Print by tube or operation](#topic-checklist) · [Reprint changed sheets](#topic-changes) · [Printer profiles](#topic-printers) · [Save a PDF with matching STLs](#topic-kit) · [Back up the shop setup](#topic-backup) · [Connect your AI](#topic-connectai) · [Ask AI for a trial](#topic-codex) · [Review a sourced component](#topic-partreview) · [Estimate frame and bike weight](#topic-weights) · [Review a supplier tube drawing](#topic-tubereview) · [App updates](#topic-updates) | 72–84 |
| [Rear suspension](#chapter-10) | [Design rear suspension](#topic-linkage) · [Read the suspension curves](#topic-response) · [Find the tightest moving gap](#topic-movinggaps) · [Plan shock and pivot hardware](#topic-shockkit) · [Compare four shock positions](#topic-shockfit) · [Draw matching rocker plates](#topic-rockerpair) · [Open the center of a rocker](#topic-rockerwindow) · [Check spacers on both sides](#topic-rockerstack) · [Read an extended inner ring](#topic-racefit) · [Match spacers and shims](#topic-axlefit) · [Check bolt and receiver](#topic-threadfit) · [Shape a moving tube](#topic-movingarms) · [Mark and turn the stock](#topic-armbends) · [Check the straight at the saw](#topic-armends) · [Place both tracing guides](#topic-armguides) · [Assemble a pivot board](#topic-pivotboard) · [Compare a measured pin](#topic-pivotmeasure) · [Look up a pivot bearing](#topic-bearingstudy) · [Try a pivot or flip chip](#topic-tuning) · [Check independent readings](#topic-checkdata) · [Trace an exported graph](#topic-tracegraph) · [Rehearse the arm bends](#topic-armrehearse) · [Read one length for each side](#topic-armlengths) · [Share a bar between moving arms](#topic-armstock) · [Keep each arm with its job](#topic-armjob) | 85–109 |
| [Tools and artwork](#chapter-11) | [Find workshop shortcuts](#topic-familiar) · [Import a down tube logo](#topic-decal) · [Apply a head badge](#topic-badge) · [Locate hardware points](#topic-hardwarepoints) · [Move a stay on a hood](#topic-hardwarefit) · [Fit a plug or socket](#topic-hardwareends) · [Trace a hood from a drawing](#topic-tracehood) · [Measure a plug or socket](#topic-tracejoint) · [Move stays and check at 1:1](#topic-hardwaretop) | 110–118 |
| [Feedback](#chapter-12) | [Report a bug or suggest a change](#topic-feedback) · [Track feedback and share with AI](#topic-feedbackinbox) | 119–120 |
| [Frame layouts and CAD](#chapter-13) | [Add a mid tube or connector](#topic-extralesson) · [Compare stay bend plans](#topic-derivelesson) · [Choose a saddle](#topic-saddlelesson) · [Fit a pump or B-RAD mount](#topic-carrylesson) · [Draw and save a custom bag](#topic-baglesson) · [Export the bike to SolidCraft](#topic-bikelesson) · [Export separate tube solids](#topic-steplesson) | 121–127 |
| [Workshop and fit studies](#chapter-14) | [Fit a welded front triangle](#topic-jigreadings) · [Check cut tubes or a built frame](#topic-shopinspection) · [Recover a partly bent blank](#topic-trialbending) · [Measure and section a model](#topic-partinspection) · [Check cable travel in 3D](#topic-hosetravel) · [Make a frame in several sizes](#topic-gradeframes) · [Lay out a tandem](#topic-tworiders) · [Plan paint and transfers](#topic-tubecolors) · [Pack and remove a bottle](#topic-packingcheck) · [Set up the workspace](#topic-deskprefs) | 128–137 |

> [!WARNING]
> If your shop sheets came from RC1–RC4, regenerate blank lists, bend records, marking strips and related packets. [Read the reprint note](../CHANGELOG.md). Check any hold before relying on an output.

<a name="chapter-1"></a>

## 1. Getting started

<a name="topic-library"></a>

### Open a practice frame

**Project menu → Browse design folder** · PDF p. 3 · [Contents](#contents)

Open Pine Ridge 29 first. Its geometry matches the sample PDFs, DXFs and tracing guide.

1. **Find the folder** — Press Ctrl+B and choose Example designs beside Velodraft.exe. Select a card to see its dimensions.
2. **Keep a working copy** — Open Pine Ridge 29 and press Ctrl+Shift+S. Give your copy a new name and place it in your own project folder.
3. **Find a similar frame** — Try the Table view. Search for `hub=148 reach>=440` to see frames that satisfy both conditions.

> **Remember** — Importing a drawing brings in the supported measurements. Save to a new .velo file. Keep the original for comparison, including any drawing notes and unsupported parts.

<a name="topic-overview"></a>

### Project overview

**Overview** · PDF p. 4 · [Contents](#contents)

Start the day with the current drawing, shop checks and shortcuts to the next task.

1. **Open Overview** — Review the drawing name and revision before changing anything. The dimensions are for this design.
2. **Check the tight spots** — Open a highlighted clearance to see the affected tube. Look at the stock and actual part before changing the layout.
3. **Make a working set** — Press Ctrl+Shift+P for the workshop packet. Use Ctrl+K to find a page or tool.

![Project overview](images/home.png)

> **Remember** — Only the active drawing feeds the workshop packet. Save a named revision before exporting the drawings you plan to use.

<a name="topic-new"></a>

### Choose the driving dimensions

**New → Geometry** · PDF p. 5 · [Contents](#contents)

Choose a frame type, wheels, hub spacing and fork before setting geometry. For a kids’ layout search Dirt Hero or Early Rider Charger.

1. **Pick standards** — Try a mixed-wheel build. Check the bead seat diameters, actual tire heights and front and rear spacing. Boost rear sets the hub to 148 mm.
2. **Set the front pair** — Choose reach and stack, front-center and head tube, or another available pair. Enter the two measurements you want held.
3. **Set the other references** — Choose how you measure rear length, BB position and seat length. Check the preview before creating the bike.

> **Remember** — Changing the driving pair first converts the current dimensions. Parts that affect axle height can still move dependent points. Review the frame after a fork or tire change.

<a name="topic-revisions"></a>

### Compare saved frame revisions

**Project menu → Compare designs** · PDF p. 6 · [Contents](#contents)

See how a small change to the included angle can reverse the free end in the mill. Try this with a working copy of Pine Ridge 29.

1. **Capture the reference** — Choose Compare, Capture current, then Done. In Geometry change the seat tube’s Center to center from 385 to 425 mm. Open Compare again and select Set current to B.
2. **Check the direction** — Choose Miters and Top tube. At end B the free end switches from down to up. The included angle changes only from 88.03° to 88.17°. Read the two stripe clocks looking into B.
3. **Keep a record** — Use Cut list to compare the last edit or a snapshot. Check changed ends and jig moves. Export Cut changes PDF. Use Reprint changes with your previous packet to check the real set.

![Compare saved frame revisions](images/revisions.png)

> **Remember** — Previous saves previews local backups. Check older name-only copies carefully. Restore snapshot changes the editor only. Undo reverses it. Save deliberately to replace a file.

<a name="topic-ridesettings"></a>

### Compare setups on one frame

**Drawing → New setup** · PDF p. 7 · [Contents](#contents)

Try a different fork or rear wheel without moving the welded joints. Each setup has a name, equipment and sag settings.

1. **Name the trial** — Click New setup above the drawing. Enter a name and choose a rear wheel or fork. Check the geometry changes and click Create setup.
2. **Try sag** — Click Adjust sag and move the fork slider. On a suspension frame you can also set shock sag. Compare the ground line and the dashed outline.
3. **Switch back** — Open the setup name to switch. Use Overlay to choose a comparison or turn it off. Save the bike to keep the setups together.

![Compare setups on one frame](images/rideSettings.png)

> **Remember** — New setups lock the frame. Unlock to edit the shared frame. Review every setup after changing tube positions.

<a name="topic-tubes"></a>

### Check the stock at both ends

**Frame → Tubes** · PDF p. 8 · [Contents](#contents)

Describe the tube that is on the bench. A profile change can affect both the miter and clearance.

1. **Read the end labels** — Select a tube and check which joint is A. The stock drawing runs from A to B. Keep the same labels on your blank.
2. **Define the sections** — Enter measured outside sizes, oval orientation and taper. Make sure the stock profile still matches after trimming.
3. **Check the butts** — Set the wall and stock transitions. Review the remaining butt at each end in Individual stock reports under Export.

> **Remember** — Tube mass is an estimate. Confirm the material, stock length and wall schedule independently. This program does not analyze fatigue life or structural strength.

<a name="topic-rack"></a>

### Stock planner

**Frame → Tubes → Stock planner → Blanks** · PDF p. 9 · [Contents](#contents)

Position the rough cut so each notch leaves enough full wall. Start with the top tube in Stock practice.

1. **Check the ends** — A is the seat tube. B is the head tube. On this blank, 700 mm minus 3 mm of unusable ends leaves 697 mm.
2. **Choose the reserve** — Enter 10 mm for Minimum butt as a practice value. It sets the full wall you want left past the deepest part of each notch.
3. **Place the cut** — Select Balance butts. The A crop moves to about 53.54 mm. Each end retains 41.44 mm. Change the crop to 3 mm and check the warning.

> **Remember** — A crop runs to the finished tip. The rough blank starts earlier. Check tool grip, stock orientation and the actual butt transitions. The minimum applies across the shop.

<a name="topic-barcuts"></a>

### Cut several stays from one bar

**Stock planner → Tube rack → Bar layout** · PDF p. 10 · [Contents](#contents)

Try the four straight-gauge stays in Stock practice. All four use the same round 19.05 mm section and 0.9 mm wall.

1. **Measure one bar** — Choose the drive chainstay and Add to rack. Enter one piece, 2000 mm raw with 5 mm unusable. Save the lot.
2. **Enter the saw width** — Set Saw kerf to 2.1 mm for this exercise. Under Bar layout, the four blanks leave a 239.16 mm remnant with zero extra allowances.
3. **Mark from one end** — Measure every start and end from the same usable zero. Label A, B and the member before separating the pieces. Read Feed for bender orientation.

> **Remember** — Print Stock PDF or turn on Stock planner in the workshop packet. Counts stay unchanged until you edit them. Use a dedicated blank for each butted or tapered tube.

<a name="topic-three"></a>

### Inspect the assembled bike

**Design → 3D** · PDF p. 11 · [Contents](#contents)

Open 3D above the drawing. View the frame along an axle, from above or in orbit. Choose Bare frame for a closer look at the joints.

1. **Inspect one cut** — In Frame → Tubes choose Inspect cuts in 3D. Select A or B and drag to turn the end. Show receiver brings the mating tube back. A held end stays square.
2. **Change your viewpoint** — Drag to orbit and use the wheel to zoom. Try the top view to see the rear triangle around the tire.
3. **Take the design into CAD** — Search for SolidCraft. Choose the 3D bike GLB for a parts assembly or STEP for the frame tube solids. Check a known dimension after opening the file.

> **Remember** — Hardware is schematic. Verify material gaps with dimensions in Clearance, fork comparisons and actual parts. The 3D pose does not certify freedom from contact.

<a name="chapter-2"></a>

## 2. Components and fit

<a name="topic-post"></a>

### Fit a OneUp V3

**Design → Components → Seatpost** · PDF p. 12 · [Contents](#contents)

Use your pedaling rail height, finished bore and measured insertion depth to compare travel options.

1. **Set the rider first** — Establish the saddle and rail position. Check the collar lip and the rail height above the clamp at full extension.
2. **Measure usable room** — Enter the first real obstruction, routing space and the frame minimum insertion. Check bends, bottle hardware and the actuator.
3. **Compare the lengths** — Choose Compare OneUp V3 sizes. Check insertion and remaining clearance for each travel and shim option. Apply an acceptable row.

> **Remember** — Use the post’s exact diameter and generation. Check the post and frame minimums, then measure the actual housing bend. Do not use a passing row as a substitute for a test fit.

<a name="topic-bars"></a>

### Try a bar before trimming

**Design → Components → Compare bars & cuts** · PDF p. 13 · [Contents](#contents)

The picture shows a 50 mm rise bar with a proposed 760 mm width. Compare the hand position before saving.

1. **Choose a starting bar** — Set the bar model, original width and clamp diameter. Match the stem and spacer arrangement on the bike.
2. **Try the finished width** — Enter the total width across both ends. Check the indicated cut per side, minimum width and available control space.
3. **Check hand position** — Review the resulting reach and height. Change rise, stem length or roll and compare again before using the setup.

> **Remember** — The bend origin is an estimate unless measured. Use the actual bar profile, manufacturer markings, control lengths and clamp limits before deciding on a cut.

<a name="topic-stemfit"></a>

### Compare stems

**Components → Cockpit → Stem & spacers** · PDF p. 14 · [Contents](#contents)

Compare stems on this bike. Reach and stack locate the bar center relative to the steerer.

1. **Select a stem** — Press Ctrl+K and choose Compare stems. Pick OneUp, ENVE IN-Route, Generic or a saved or local stem. Try another length.
2. **Read the changes** — Check the change in bar position and steerer length below the sketch. If the hands or bar position drive the frame, check the frame dimensions too.
3. **Use the part** — Check the bar clamp, cover, hose routing and steerer fit. Choose Apply stem. Undo restores the previous setup.

![Compare stems](images/stemFit.png)

> **Remember** — Verify the High Rise clamp height on the part before cutting. A stem with tabulated reach and stack uses project version 10. Open it in RC22 or later.

<a name="topic-frontfit"></a>

### Choose what stays fixed

**Geometry → Front triangle** · PDF p. 15 · [Contents](#contents)

Choose the front triangle dimensions in Geometry. Your choice determines which dimensions stay put when you change a cockpit part.

1. **Hold the frame** — Choose Reach + stack. In Components, change the stem length. The bars move while reach and stack stay fixed.
2. **Hold a rider position** — Choose Handlebar X + Y or BB to hands + angle. Try the stem change again. Watch the head tube move to keep the target.
3. **Compare** — Inspect the frame in Geometry and the rider in Fit. Undo the experiment before leaving the example.

![Choose what stays fixed](images/frontFit.png)

> **Remember** — Use Lock frame to preserve welded joints during component changes. Unlock before choosing a different front triangle method.

<a name="topic-forks"></a>

### Compare suspension forks

**Components → Fork → Compare suspension forks** · PDF p. 16 · [Contents](#contents)

See what changes with a different fork, including length, offset and front hub requirements.

1. **Select a chassis** — Choose a model, wheel, travel and offset. For FOX, Factory gives gold stanchions. RST F1RST 16 and Manitou Mezzer Expert start with a rear arch.
2. **Check the dimensions** — Switch Fork arch between Auto, Front and Rear. Check the brake, tire and crown through travel. Arch shape is illustrative.
3. **Decide what stays fixed** — Apply fork solves with the active driving dimensions. Review fixed-frame swap keeps joint positions on an existing frame.

![Compare suspension forks](images/forks.png)

> **Remember** — The drawing illustrates the chassis. Verify the axle-to-crown reference, offset, crown envelope, wheel fit and travel against your fork and model year.

<a name="topic-sag"></a>

### Compare fork positions

**Design → Components → Fork** · PDF p. 17 · [Contents](#contents)

Compare a candidate fork and wheel at full extension, sag and bottom out. Start with the measured axle-to-crown length.

1. **Choose a candidate** — Open Compare travel positions. Match the offset, travel and wheel sizes to the exact fork and tires you have.
2. **Read each position** — Watch head angle, BB height and trail through travel. Choose Review swap for a comparison PDF at sag.
3. **Check the real envelope** — Check rim settings, crown, tires, down tube and pedal clearance. Apply swap keeps the welded frame fixed.

> **Remember** — The preview uses level ground and a rigid rear end. Verify the real envelopes through steering and travel. Changed pose uses reach, stack, horizontal rear-center, BB drop and saddle height. Undo restores all inputs.

<a name="topic-drivepicker"></a>

### Compare drivetrains

**Components → Drivetrain → Compare drivetrains** · PDF p. 18 · [Contents](#contents)

Try the cranks, cassette and derailleur together. Side by side keeps the original setup visible.

1. **Try the rear drive** — Filter by Wireless or Cable. Pick a cassette and try different cogs. Check the freehub and hanger message.
2. **Compare the cranks** — Open Cranksets. Choose a model or try the suggested pair. Compare both arm gaps, the ring gap and chainline.
3. **Check the shift line** — Apply once to keep the combination. Wireless can leave unused shift fittings in the drawing. Review or disable them.

![Compare drivetrains](images/drivePicker.png)

> **Remember** — The cage, battery, chain path and guards are illustrations. Confirm actual clearances and battery access. Use the maker’s instructions to size the chain.

<a name="topic-arms"></a>

### Check crank arms

**Components → Drivetrain → Arm shape and boots** · PDF p. 19 · [Contents](#contents)

Inspect the swept inside faces of the left and right arms independently.

1. **Choose a reference** — Review the covered radius and the active Q factor. Check whether the selected preset has arm data.
2. **Enter measured stations** — Record radius from the bottom bracket axis. Use a positive inside distance from the bike center plane on each side.
3. **Allow for boots** — Enter boot thickness only if missing from the measurements. Compare the two sides and save Both sides PDF.

> **Remember** — The SRAM drive-side W5 estimate covers the outer region only. Check the root, guard, spider and bolts on the part. Replacing the crank can reset the measured stations.

<a name="topic-gap"></a>

### Find the tightest local gap

**Clearance** · PDF p. 20 · [Contents](#contents)

Read each side separately. The smallest tire gap and the closest chainring point can occur at different stations.

1. **Select the pair** — Pick a row for the tire, ring or crank. The drawing marks the local section and its position on the bike.
2. **Use measured sizes** — Replace estimated ring diameter and tire dimensions with measurements at the intended rim and pressure.
3. **Check both sides** — Open Yoke clearance to check the arms and bridge through slider travel. Compare both sides again after a change to spacing, axle position or bends.

> **Remember** — The estimated crank envelope cannot describe every forging. Set your own gap targets and verify real components through travel and rotation.

<a name="topic-routes"></a>

### Place cable guides and ports

**Design → Components → Cable guides** · PDF p. 21 · [Contents](#contents)

Locate hose guides, port centers and single bosses on a specific tube. Cable practice.velo has four guides and a dropper port.

1. **Set the first center** — Choose the tube, end and position. Side view keeps a projected distance. Along tube uses the developed length.
2. **Check the clock** — Set the face looking into A. Read either clock after bending. On blank follows the stripe from your chosen feed end.
3. **Print the layout** — Copy at a pitch or mirror to the opposite side. Save Layout PDF for the schedule and eligible bands. Apply layout to keep it.

> **Remember** — Print at actual size. Verify the hardware and cable path. The cross marks a center. The dashed envelope does not specify a drill size. Seat tube ports can limit post insertion.

<a name="topic-routesketch"></a>

### Sketch a hose on the bike

**Cable routing → Select a run** · PDF p. 22 · [Contents](#contents)

Open Cable practice. The main canvas starts with cables hidden. Use Layers → Cables to see them while fitting parts.

1. **Pick a service** — Select a hose, remote or shift line. Wireless shifting keeps the saved shift path available for a later mechanical build.
2. **Place and adjust** — Choose Point, then click a tube. Drag a numbered point or change its order. Alt-click places a free point. Esc finishes placement.
3. **Specify a fitting** — Select the point and choose Make guide or Make port. Check the tube, clock, insertion room and marks before printing.

![Sketch a hose on the bike](images/routeSketch.png)

> **Remember** — Print routing sheets for the projected path. Use the fitting schedule for marks. Check real hose length through full steering and travel.

<a name="topic-rows"></a>

### Repeat a row of fittings

**Components → Cargo or Cable guides → Add a bottle boss row** · PDF p. 23 · [Contents](#contents)

Place a set of bosses or guides at a chosen pitch. Try a mirrored pattern on paired stays.

1. **Locate the first mark** — Select the tube, end and fitting type. Set the distance along the centerline. Clock the mark from the indicated end.
2. **Build the row** — Choose count and pitch. On stays, Both stays mirrors the clock across the frame. Check the direction and end clearances.
3. **Keep and verify** — Choose Keep row. Inspect every mark, then Apply layout. Review the fitting map and blank references on paper.

> **Remember** — Straight cylindrical sections can use paper bands. Check the tube, insertion envelope and reinforcement needs on the actual frame before drilling.

<a name="topic-mounts"></a>

### Place bottle and cargo bosses

**Design → Components → Cargo** · PDF p. 24 · [Contents](#contents)

Start with Add water bottle to try a bottle without adding holes. Choose Place bosses instead if you already have measured attachment points.

1. **Set the row** — Choose the tube, face and end. Drag the load along the tube or enter the first center, pitch and count. Copy to opposite face adds another row.
2. **Check fit** — Select a bottle size or enter your measurements. Check the bottom offset, cage lift and slide-out space. Review the gap and the remaining seatpost room.
3. **Make the holes part of the drawing** — Apply layout keeps previews separate. Select a mock-up and choose Insert Bottle Bosses to commit it. Check All previews only if you want every active row.

> **Remember** — The boss sheet gives center positions. Check the side, fitting size, welds, local wall, bore and bolt depth. Resolve a held row before using the pitch strip.

<a name="chapter-3"></a>

## 3. Stay layout and bending

<a name="topic-cs"></a>

### Find the marks on the blank

**Design → Stays → Chainstays → Bends** · PDF p. 25 · [Contents](#contents)

For the drive chainstay on Pine Ridge 29, A is the dropout and B is the bottom bracket. Read one column at a time.

1. **Start from one end** — Use the example settings from A with zero lead. The first bend starts at 80.00 mm and ends at 86.02 mm. Its centerline arc uses 6.02 mm.
2. **Read the next straight** — Feed straight is the distance since the previous bend ended. Add 230.00 mm to 86.02 mm to get the second start at 316.02 mm.
3. **Check the total** — Bend 2 ends at 348.14 mm. The 75.98 mm straight tail includes 4.00 mm to cover tip B. The blank is 424.12 mm.

![Find the marks on the blank](images/cs.png)

> **Bench check** — Pine Ridge 29 has a 417.78 mm chord and a 420.12 mm developed centerline. Mark the longer blank. Include extra lead and tail for your actual tooling and finishing.

<a name="topic-blank"></a>

### Check the blank before bending

**Export → Tube cut list** · PDF p. 26 · [Contents](#contents)

Read the finished tip length and the blank with allowances separately. Match both to the chosen feed direction.

1. **Set the reference** — In Feed & datum, choose joint datum or longest miter tip. Set lead at the feed end and tail at the other end.
2. **Check projecting tips** — If a tip reaches beyond a joint datum, Velodraft extends that blank edge just enough to cover it. The bend record shows the actual allowances.
3. **Leave room for tools** — A minimum extension only covers the tip. Include extra stock for workholding, facing and cleanup. Check both butt positions.

> **Bench check** — Regenerate old strips and schedules. Start the ruler at the blank edge on the selected feed end. A hold means the cut length is unresolved.

<a name="topic-ss"></a>

### Choose the right stay view

**Design → Stays → Seatstays** · PDF p. 27 · [Contents](#contents)

A seatstay has its own bend schedule. A is still the dropout. B goes toward the seat cluster.

1. **Read the side view** — The drawing levels the line from A to B. The rise or fall on the assembled bike is shown separately.
2. **Read the top view** — Look down on the leveled stay with the drive side below. Follow the A and B marks even if you normally feed from B.
3. **Check the other side** — Switch between drive and non-drive stays. Use the correct side’s feed, rotation and section. Check any bridge location.

![Choose the right stay view](images/ss.png)

> **Bench check** — A projected angle can look smaller than the true bend or almost disappear. Read the finished angle and rotation from the bend record. Keep independent drawings for asymmetric stays.

<a name="topic-joints"></a>

### Compare stay options

**Stays → Joints → Compare stay options** · PDF p. 28 · [Contents](#contents)

Inspect a held end and try a different joint position before editing the frame.

1. **Look into B** — Keep the single stripe up and the double stripe at 9. A dashed arc shows which part of the rim needs review. Its length runs around the rim.
2. **Compare positions** — Set the minimum straight left after the deepest cut. Compare the nearest closed position with one that meets the gap target. Check the tire on both sides, the chainring and the crank.
3. **Check the other side** — Switch between Drive and Non-drive. Save a comparison PDF or choose Custom to try another position. Apply only the changes you want. Undo restores the previous drawing.

![Compare stay options](images/joints.png)

> **Bench check** — A joint check is for inspection. Confirm the receiver, tooling and stock before using new mill and bender sheets.

<a name="topic-installed"></a>

### Inspect both stays on the bike

**Design → Stays → Installed** · PDF p. 29 · [Contents](#contents)

Choose Side to inspect the miters. Top shows both stays around the tire. For a dashed hood, use Check landing to review the flagged side.

1. **Start at the tread** — Select Tread and look at the indicated station. The section shows the stay pair and tire at the same plane.
2. **Move the section** — Move through the area around the closest point. Compare left and right tube heights, lateral positions and section shapes.
3. **Confirm the limiting gap** — Check the local section against Clearance. Return to Bends for changes, then check the assembled pair again.

![Inspect both stays on the bike](images/installed.png)

> **Bench check** — Orange dashes flag a draft or preset. Red dashes flag an incomplete landing. An uncut end can mean the cutter misses the tube. Verify the flange before cutting.

<a name="topic-dies"></a>

### Save your Cobra die rack

**Design → Stays → Manage dies** · PDF p. 30 · [Contents](#contents)

Keep a named entry for each die, groove and stock combination you actually use.

1. **Choose the form and groove** — Open Add from Cobra. Choose the form, nominal or converted radius and the groove sizes. Add the selected tools to the list.
2. **Use your measured values** — Check the released centerline radius with scrap. Use Find radius for a measured chord and rise, or type the verified radius.
3. **Assign the defaults** — In Defaults, choose the die for each bend and enable Apply to new bikes if desired. Choose Save dies. Recheck the new bike preview.

> **Bench check** — Saved and imported designs keep their existing radii. From open bike collects radii without changing those designs. Match each die deliberately before applying a correction.

<a name="topic-test"></a>

### Calibrate on an offcut

**Manage dies → Test bends** · PDF p. 31 · [Contents](#contents)

The example measurements demonstrate the calculation. They are not settings for your machine.

1. **Record the released bend** — Select the actual die. Enter the indicated scale reading and the angle after release, using the same stock and setup.
2. **Add a second test** — Use two distinct bends to estimate how correction changes with angle. Check the result at another angle in the working range.
3. **Check the pointer** — Compare the pointer reading and the observed start from one datum. Apply to this die, then save the die rack.

> **Bench check** — An indicated setting, a released bend and an arc radius describe different things. Mark the real start position on scrap. Recheck after changes to stock, tooling or setup.

<a name="chapter-4"></a>

## 4. Custom rigid forks

<a name="topic-forkbuild"></a>

### Build a unicrown fork

**Fork builder → Layout** · PDF p. 32 · [Contents](#contents)

Open Unicrown practice. On your own bike, press 9 to preview a rigid fork between the current axle and crown.

1. **Choose construction** — Unicrown blades meet the steerer. Segmented forks have separate crown tubes. For a socket crown, measure the seats and insertion.
2. **Set the upper joint** — Measure down from the crown race. Set the shoulder centers and drop or enter the included angle at the steerer. Lead moves both shoulders forward.
3. **Match the fork ends** — Choose a seated tip or a round barrel. Confirm spacing, axle, hub faces and tire size. Zoom in with Crown and Fork ends.

![Build a unicrown fork](images/forkBuild.png)

> **Bench check** — On a hardtail the conversion uses the fork at design sag. Suspension frames use full extension. Verify the crown seat and tire with the actual parts.

<a name="topic-forkjig"></a>

### Set the fork jig

**Fork builder → Jig** · PDF p. 33 · [Contents](#contents)

Parallel length runs along the steering axis from the crown race to the axle plane. Direct axle to crown is the diagonal. Offset is perpendicular.

1. **Pick a reference** — Choose the Cobra Creator or a custom jig. Check which length the ruler measures. The two targets describe the same fork.
2. **Check both zeros** — Seat a measured fork. Under Use a known fork, enter its known dimensions and your ruler readings. Calculate corrections and verify them before selecting Checked on my jig.
3. **Print the jig sheet** — Confirm the hub spacing and both length targets. Check the steerer cut against the actual bearing stack, spacers, stem and top cap gap.

![Set the fork jig](images/forkJig.png)

> **Bench check** — Readings include the local corrections only after you confirm them. Changing reference clears the check. Verify the wheel is centered.

<a name="topic-forkbends"></a>

### Lay out both blades

**Fork builder → Cut & bend** · PDF p. 34 · [Contents](#contents)

The stock settings apply to both sides. Each leg has its own bender record. The practice fork has a lower rake bend and a separate shoulder bend.

1. **Enter the stock** — Open Stock to set the taper, wall and profile. Change the material or enter measured sections. Save the fork as a preset to reuse the layout.
2. **Define the bends** — Set the shoulder die or radius. For a lower bend, enter its tangent intersection from A. Check your measured radius and the straight left after cutting.
3. **Read each record** — Select Drive or Non-drive. Mark each start from the printed blank edge. View stock turns from the feed end. Compare each bend to its own 1:1 plane.

![Lay out both blades](images/forkBends.png)

> **Bench check** — A side projection can hide a large bend. Verify take-up, springback, grip, remaining stock and both blade orientations before cutting.

<a name="topic-forkmarks"></a>

### Match blade marks to the vise

**Fork builder → Marks** · PDF p. 35 · [Contents](#contents)

Label the left and right legs. A is at the fork end, B at the crown. On a separate crown tube A is at the steerer and B at the blade.

1. **Find the installed marks** — Stand the steerer upright. Rear faces the frame. At each local straight use the indicated direction. Check the new single mark after bending.
2. **Check the pair** — Hold the named end nearest you and put the single on top. At A the pair belongs on your right. At B it belongs on your left.
3. **Use the mill card** — Select Miters. The saw is on the left. Match both stripes and check the tilt and cutter. Fork packet groups both legs with wraps and full-size templates.

![Match blade marks to the vise](images/forkMarks.png)

> **Bench check** — The marking rings identify the stripes. The mill card shows the actual roll. Check the printed scale, joint fit and setup on spare material.

<a name="chapter-5"></a>

## 5. Build tools

<a name="topic-pairs"></a>

### Review a stay pair

**Design → Stays → Joints → Review pair** · PDF p. 36 · [Contents](#contents)

Try both ends of two stays on a working copy. Read the cause of a held notch before moving the first bend.

1. **Start with Joint practice** — Select the chainstays. Compare drive and non-drive at the same scale. A is at the dropout and B is at the frame.
2. **Test a change** — Choose a suggested shift or enter a trial. Check straight length, both contours, blank length, tire, crank, ring and bridge.
3. **Keep the better fit** — Save the comparison sheet. Cancel to leave the drawing alone or apply the proposal and use Ctrl+Z to restore the prior pair.

![Review a stay pair](images/pairs.png)

> **Bench check** — An unmodeled dropout needs a measured receiver. A better gap on one side can still leave the other side held.

<a name="topic-tubetable"></a>

### Read the cut lengths together

**Frame → Tubes, Stays or Notching → Tube lengths** · PDF p. 37 · [Contents](#contents)

Choose a tube in the table. Follow its A and B labels from the diagram to the stock and mill sheets.

1. **Compare the axes** — Chord connects the joint centers directly. Developed follows the centerline through every bend.
2. **Compare the cuts** — Tip to tip spans the two longest projections. Miter to miter uses the deepest cut at each end. Check one stripe to measure along the same line.
3. **Select stock** — Use the rough length for a blank with the selected allowances. Check the actual tips, butt stock and any held cuts.

![Read the cut lengths together](images/tubeTable.png)

> **Bench check** — A single modeled end uses the other end datum. Verify an unmodeled dropout, tab or yoke on the actual part.

<a name="topic-offcuts"></a>

### Check a bender on scrap

**Build tools → Test bends** · PDF p. 38 · [Contents](#contents)

Group real readings by die, stock and bend plane. Preserve the raw observations even if a correction changes.

1. **Identify the setup** — Match the machine, groove, tube size, wall, material, stock lot and orientation. Measure the pointer mark and lead.
2. **Measure springback** — Enter the angle under load, then the released angle and measured centerline radius. Repeat at another angle covering your work.
3. **Test independently** — Choose Fresh check and record another bend. Compare the suggested feed and setting with your offcut before saving and linking.

![Check a bender on scrap](images/offcuts.png)

> **Bench check** — Use the fit only within the observed range and with matching hardware. Retire questionable readings. The workshop backup includes this log.

<a name="topic-repeats"></a>

### Compare bends across stock lots

**Build tools → Test bends → Repeatability** · PDF p. 39 · [Contents](#contents)

Compare repeated offcuts on one tool. A change between batches is easier to see when the machine inputs stay the same.

1. **Identify each batch** — Enter a stock lot and a consistent measurement method. Keep the material, wall, groove, plane and feed end fixed.
2. **Repeat a setting** — Keep the loaded angle and pointer mark identical. Record fresh results on two or more offcuts per lot. Use Repeat setup to recall the inputs.
3. **Compare the spread** — Choose a setting and reference lot. Switch between release, springback, CLR and mark minus lead. Review the raw readings in Setup CSV.

![Compare bends across stock lots](images/repeats.png)

> **Bench check** — A single reading has no spread. Missing lot numbers stay separate from named lots. Only fit readings from the same lot and method inform a correction.

<a name="topic-tubesections"></a>

### Model square and oval stock

**Frame → Tubes → Profile → Section editor** · PDF p. 40 · [Contents](#contents)

Open Section practice and select Chainstay. Choose Edit 6 sections. The small end sits at the dropout.

1. **Orient the stock** — Read from usable end A. Height is visible from the side. Width runs across the bike. R is the outside corner radius.
2. **Inspect the transition** — Select section 3. The 23 × 15 mm oval is taller than it is wide. Swap its axes to see both the plan and side views change.
3. **Check the cut** — Adjust A to finished tip. Check the remaining stock at B, then print Stock report. The second page gives distances from both ends.

![Model square and oval stock](images/tubeSections.png)

> **Bench check** — Measure each position before bending. Repeat a size to keep a straight section. A shaped transition through a notch can put the cut on hold.

<a name="topic-scalelog"></a>

### Measure finish weight

**Build tools → Scale log** · PDF p. 41 · [Contents](#contents)

Use the same scale and the same parts for two readings. A difference can represent finish only when the underlying frame is unchanged.

1. **Weigh bare metal** — Record the frame with its date, revision and the attached hardware. Tick everything on the scale.
2. **Weigh it again** — Repeat after finishing. Match both the frame and the hardware. A hanger attached only on the second pass invalidates the difference.
3. **Apply a measurement** — Confirm the pair. Apply the finish allowance or use the finished total. Record complete-bike readings separately.

![Measure finish weight](images/scaleLog.png)

> **Bench check** — A complete frame weight replaces all frame estimates, including finish. The local log remains private when you share a bike file.

<a name="topic-finishes"></a>

### Compare finish weight

**Build tools → Scale log → Compare finishes** · PDF p. 42 · [Contents](#contents)

Measure how much weight the finish added to several frames. Use one shop ID per physical frame.

1. **Weigh bare metal** — Enter the frame ID and scale ID. Check every item on the scale. Use the same scale and checklist after finishing.
2. **Record the coating** — Select Finished frame. Name the finish process and record the new reading. A lower finished weight needs investigation.
3. **Review matched frames** — Filter by design, process or scale. The median counts the latest finished reading per serial once. Compare the gain with the allowance at weigh-in.

![Compare finish weight](images/finishes.png)

> **Bench check** — Use Finish CSV for a private review. A reading from another frame cannot replace the open frame’s weight. Keep a record of the scale conditions.

<a name="topic-assemblies"></a>

### Compare complete builds

**Build tools → Compare builds** · PDF p. 43 · [Contents](#contents)

Pin the starting frame and change several parts together. Check the result before applying a whole build.

1. **Choose the comparison** — Keep the welds fixed to try new hardware on a frame. Choose a redesign to allow frame geometry to change. Pick a sag convention.
2. **Swap parts** — Change the fork, wheel, tire, crank, dropper or bars. Decide which old weight readings are still valid for the new parts.
3. **Read the limiting gaps** — Check both sides and the worst position. Export the difference, save a variant or apply a compatible build as one undoable edit.

![Compare complete builds](images/assemblies.png)

> **Bench check** — An unavailable check needs review. Confirm fork, wheel, axle, brake, hub and post interfaces with actual parts.

<a name="topic-costs"></a>

### Prepare a customer quote

**Build tools → Estimate** · PDF p. 44 · [Contents](#contents)

Price a frame or complete build. Keep internal costs and supplier notes private when you share the quote.

1. **Price the stock** — Review the drawing revision. Charge for purchased lengths or allocated stock, then account for offcuts, allowances and waste.
2. **Add your time** — Enter operation hours, labor rates, supplies and outside work. Resolve blank prices. Pick markup or target margin.
3. **Freeze the quote** — Choose Review quote and check the customer details. Freeze the total for that revision. Use Actuals for later costs and hours.

![Prepare a customer quote](images/costs.png)

> **Bench check** — Send only the customer PDF. The estimate CSV and the workshop backup include private information. Check all public text before sharing.

<a name="topic-rates"></a>

### Save prices and operation times

**Build tools → Estimate → Rates** · PDF p. 45 · [Contents](#contents)

Keep supplier history separate from a live bill. Save a price, an operation time or both, then preview matching values on the next job.

1. **Capture an offer** — Choose Record rates. Pick starting values, an effective date and supplier. Enter prices per listed unit or times in decimal hours.
2. **Keep the evidence** — Select the visible rows to save. Record the invoice in the note. In History, click an item to compare offers from one supplier.
3. **Review the next bill** — Open Use rates. Check the spec, currency and units. Select rates and times independently. Review the proposed cost, then apply.

![Save prices and operation times](images/rates.png)

> **Bench check** — An older offer needs individual review. Custom items match by description, category and unit. Confirm the SKU. Rate history is private.

<a name="topic-traveler"></a>

### Track fabrication by part

**Build tools → Fabrication** · PDF p. 46 · [Contents](#contents)

Create one job from a saved design and the physical setup. Keep the current operation and drawing revision together.

1. **Identify the part** — Enter a job number and choose the tube or linkage mock-up. Confirm the first end, shop settings and physical label.
2. **Record the work** — Read the setup before starting. Record a measurement, a hold or rework. Mark a step done only after checking the physical part.
3. **Handle revisions** — Compare changed steps and replacement sheets. Keep previous entries for reference. Print a part traveler for the bench.

![Track fabrication by part](images/traveler.png)

> **Bench check** — Check both sides independently. An earlier completion on an old setup does not prove the current operation was performed.

<a name="topic-jobcosts"></a>

### Record actual shop costs

**Build tools → Fabrication → Job costs** · PDF p. 47 · [Contents](#contents)

Track stock used and time spent on one physical frame. An estimate pinned to the saved setup provides the original quantities and rates.

1. **Keep a baseline** — Price the bill in Estimate, save the drawing and start a job with the estimate checked. An unpriced setup can accept one estimate later.
2. **Record a running total** — Select an item in Usage. Enter quantity, decimal hours or hours and minutes such as 2:15. Confirm the planned rate or enter the rate paid.
3. **Check the overrun** — Review Breakdown. It separates extra quantity or time, rate changes and the original stock allowance. Corrections stay in History.

![Record actual shop costs](images/jobCosts.png)

> **Bench check** — Leave unknowns open. Use zero for unused items. Cost entries never sign off shop work. Private CSVs include supplier and receipt details.

<a name="topic-jobcompare"></a>

### Compare costs across jobs

**Build tools → Fabrication → Job costs → Compare jobs** · PDF p. 48 · [Contents](#contents)

See which stock, operations and parts changed between two builds. Each job setup keeps its own measurements and costs.

1. **Choose both setups** — Pick a job and setup. Open Compare jobs and choose a reference with the same currency, stock accounting and scope.
2. **Read differences** — Changes are selected minus reference. Look for added stock, time and changed unit rates. Finish recording both setups to see total differences.
3. **Check unmatched items** — Review Unmatched for new or changed parts. Repeated custom labels remain separate. Export the comparison as a private CSV.

![Compare costs across jobs](images/jobCompare.png)

> **Bench check** — A new setup starts with no costs recorded. Earlier totals stay with the setup where they were recorded. Compare before combining quantities.

<a name="chapter-6"></a>

## 6. Bender rehearsal and printing

<a name="topic-bend"></a>

### Rehearse each turn

**Design → Stays → Rehearse bends** · PDF p. 49 · [Contents](#contents)

For Pine Ridge 29, try the drive chainstay from A with the fixed die center at 12 o’clock.

1. **Look along the feed** — Start with the single stripe at 12. Read the direction looking from A toward B. Match the on-screen die clock to your bender.
2. **Follow the index** — For this example step 1 turns 90° counterclockwise. With the single stripe at 9, the double stripe should be at 12.
3. **Advance one bend** — Step 2 calls for a 180° flip from step 1. Check the single at 3 and double at 6. Read the finished angle and any corrected setting.

![Rehearse each turn](images/bend.png)

> **Bench check** — Rehearsal is an ideal path. Confirm material twist, springback, clamp room and tool interference with the real bender. Refresh the sheet after changing the die clock.

<a name="topic-feed"></a>

### Feed from the opposite end

**Rehearse bends → From B** · PDF p. 50 · [Contents](#contents)

Reversing the feed keeps the physical A and B labels. Velodraft recomputes the approach from the other end.

1. **Preserve the labels** — Keep the original A and B marks. From B, the first start on Pine Ridge 29 is 75.98 mm including the automatic 4.00 mm lead.
2. **Change your viewpoint** — Choose Along feed. Look from B toward A now. Use the new clock and sequence, including any roll at the first bend.
3. **Regenerate the record** — Use the Bender PDF or marking strips for this direction. Check the origin and pull the superseded sheet off the bench.

> **Bench check** — On a compound stay the original list cannot simply be read in reverse. The near straight, side of approach and carried stripe can all change.

<a name="topic-relief"></a>

### Lay out a stay relief

**Design → Stays → Bends → Stay reliefs** · PDF p. 51 · [Contents](#contents)

In Relief practice.velo select relief 2 on the outside of the drive chainstay. Both edges have their own length on a curved stay.

1. **Locate the mark** — A is the dropout. B is the forward joint. Read along the blue edge. Change From to A and watch the distance change while the dot stays put.
2. **Compare the span** — Width is the chord on a flat edge. Read Edge span to see what happens on a bend. The dashed line shows the original profile.
3. **Check the other side** — Select the other reliefs. A hold omits that stay from the full-size relief sheets and DXF. Apply reliefs to keep the layout.

> **Bench check** — This is a projected outline. The clearance model still uses the full tube. Check the formed sample, reinforcement and end cuts separately. The ordinary bend sheet shows the unmodified stay.

<a name="topic-stay-pdf"></a>

### Print the stay at true size

**Design → Stays → Stay PDF** · PDF p. 52 · [Contents](#contents)

For a simple chainstay drawing choose drive side, both views, a bend record and the paper loaded in your printer.

1. **Verify the printer first** — Export Printer scale check. Print at Actual size or 100%. Turn off Fit and Shrink. Measure the 100 mm box on both axes.
2. **Print the matching tiles** — Save the stay PDF. Match revision, side, paper and scale. Use the tile map to reprint just a damaged sheet.
3. **Assemble the overlap** — Align matching crosses over a light source and tape away from the outlines. Check the assembled length and a second reference.

> **Bench check** — The record is a dimensioned sketch. Only pages marked 1:1 are full size. Blank marking strips use the same overlapping coordinates. Join J1 to J1 without adding the overlap twice.

<a name="chapter-7"></a>

## 7. Notching and tracing

<a name="topic-slayer"></a>

### Locate both stays together

**Design → Stays → Joints → Cobra Stay Slayer** · PDF p. 53 · [Contents](#contents)

Check the pair and end. Shading shows saw travel. Defaults use actual dropouts on the dummy axle and a pinned round grabber for seatstays.

1. **Set the reference** — Use the level pointer center as zero. The dummy axle uses the projected distance to that center. Only the rod option adds a half-diameter.
2. **Check the operator view** — For seatstays, check A up or down and the drive face. Read either the spindle position or the opposite table movement. Never apply both.
3. **Verify the support** — For the BB shell, read each side of the spacer at the stated station. For the A ends, supply measured flange axes and actual diameters.

![Locate both stays together](images/slayer.png)

> **Bench check** — Measure your hardware first. The initial pivot geometry comes from a builder’s example. Confirm by indicating the pointer at a known angle. Resolve all holds and verify on a test piece.

<a name="topic-saws"></a>

### Choose a hole saw

**Notching → Mill setup** · PDF p. 54 · [Contents](#contents)

The size next to each operation comes from the receiving surface on that pass. A 35 mm round seat tube takes a 35 mm nominal cut.

1. **Check both edges** — A taper shows the minimum and maximum at the contact plus the midpoint target. Compare a smaller saw or save your measured sizes.
2. **Read the effective angle** — On this example the tilt reverses at B. The setup already accounts for the setback. Confirm actual dimensions and saw runout on a test cut.
3. **Use the finished shape** — The plot estimates material left along the tube, clockwise into the cut end. Use the paper wrap or tracing sleeve and hand file the remaining stock.

![Choose a hole saw](images/heldRim.png)

> **Bench check** — The calculation samples the tube skin. It does not include runout, contact across wall thickness or irregularities in the actual part. A profile cut needs a separate approach.

<a name="topic-operator"></a>

### Read the setup from the vise

**Notching → Mill setup** · PDF p. 55 · [Contents](#contents)

Face the mill with the vertical spindle on the left. Read the colored end label at the saw before adjusting tilt or turning the tube.

1. **Identify both ends** — Use the at-saw label and follow the arrow toward the free end. Level, up and down refer to the free end.
2. **Find the stripes** — Top faces up, You faces the operator, Away faces the opposite side and Table faces down. Show clock adds the angular positions.
3. **Inspect the cut** — Click the picture to hide the saw. Compare the lips and the target contour. Check the recommended saw diameter and any cleanup note.

![Read the setup from the vise](images/operator.png)

> **Bench check** — A 3° tilt and an 87° included angle describe the same departure from square. Verify both marks again after turning the tube.

<a name="topic-mill-a"></a>

### Mark the near end first

**Notching → Check orientation** · PDF p. 56 · [Contents](#contents)

In this view the spindle is vertical on the left and the free stock extends to the right. Start with the top tube.

1. **Label the installed faces** — A is the seat tube. B is the head tube. Put one continuous stripe on top and a double stripe on the drive face. Label both ends.
2. **Read the absolute tilt** — At A in this example, 80.95° included equals 9.05° off square. Read Free end up separately. A square cut reads 90° or 0°.
3. **Look into A** — Look from the cut end into the stock. The single stripe reads 12 o’clock and the double stripe reads 3. Cross-check the clock and side view.

![Mark the near end first](images/mill-a.png)

> **Bench check** — First rehearse with a marked scrap and the machine stopped. The tilt describes the adjacent straight. Do not infer the direction from an old signed angle or a mirrored side drawing.

<a name="topic-mill-b"></a>

### Turn the top tube end for end

**Notching → Check orientation → Turn to B** · PDF p. 57 · [Contents](#contents)

The tube turns around a vertical axis. Keep its upper face identified throughout the change of ends.

1. **Follow the turn prompt** — Choose Turn to B. This example needs no additional roll. Other profiles can call for a specific roll after the turn.
2. **Look into B** — The single stripe stays at 12. The double stripe is now at 9 because you face the other end. Stop and check if either mark disagrees.
3. **Read the new angle** — At B the taper puts the free end down at 1.97° off square, or 88.03° included. The centerline alone would put the free end up. Follow the effective setting.

> **Bench check** — A round joint shows the matching hole saw. For a tapered head tube, read the local minimum and maximum, then check the effective angle, proposed saw and cleanup estimate. Use the wrap for the finished shape.

<a name="topic-floor"></a>

### Read a setup at the machine

**Workshop → Shop floor** · PDF p. 58 · [Contents](#contents)

Choose a tube to see its bender marks and mill passes. Use the step list or Next step. Read dimensions in millimeters and degrees.

1. **At the bender** — Choose the feed end. Check the mark, pointer, die and stripe rotation. Compare the loaded angle with the released target.
2. **At the mill** — Identify the end at the cutter. Switch between Included and Off square. Match both stripe positions and the free end direction.
3. **Rehearse the move** — With a straight tube, choose Move from the previous cut. Click Play or drag the slider. Watch both end labels and the clock.

![Read a setup at the machine](images/floor.png)

> **Bench check** — The animation shows detached stock, clear of the machine. A bent tube needs a separate orientation check on each local straight.

<a name="topic-phonecards"></a>

### Use setup cards and log readings

**Shop floor → Phone card** · PDF p. 59 · [Contents](#contents)

Save the bike to track exported cards and readings on this PC. Phone cards show one step and stay fixed when the design changes.

1. **Send a step** — Scan Phone card with the phone camera. The link contains the step settings. Anyone with it can see them. The viewer needs internet.
2. **Print a set** — Choose Tube cards PDF or select Shop cards & QR codes in Print packet. Match each code with the desktop drawing before use. Replace older sheets.
3. **Check actuals** — Open Measurements, pick a target and enter the actual reading. Record it locally or export the log. A comparison on the phone stays there.

![Use setup cards and log readings](images/phoneCards.png)

> **Bench check** — Measurements do not approve a cut or edit the design. The PC tracks the latest PDF for each step of the saved file. Older copies still need checking.

<a name="topic-passes"></a>

### Check each pass before changing ends

**Notching → Down tube → Pass order** · PDF p. 60 · [Contents](#contents)

Open Pine Ridge 29. With the vertical spindle at left, read the tilt from the operator side. Read the clock looking into the cut end.

1. **Start with A1** — On this practice tube the BB pass is level. Enter A, single at 9, double at 12 and Level. Compare the readings with the diagram.
2. **Go to A2** — Choose Next pass for the seat tube relief. A stays at the cutter. The model shows a 90° clockwise roll looking into A. The free end points up.
3. **Turn to B** — Choose Next pass. The double stripe moves from 3 to 9 as the viewpoint changes. No extra roll on this tube. The free end now points down. Try B with 6 and 3 to see the upside-down warning.

![Check each pass before changing ends](images/passes.png)

> **Bench check** — A match checks the directions you entered. Confirm the angles, tool and offsets with the full mill sheet and test on scrap. Pass order PDF follows your starting end. A packet starts at A when available.

<a name="topic-clock"></a>

### Check a relief pass

**Notching → Into end** · PDF p. 61 · [Contents](#contents)

Try the down tube on Pine Ridge 29 after practicing the top tube. There are two passes at end A.

1. **Choose the BB pass** — Select Down tube and the BB shell at A. The first pass is square. Look into A and match single at 9, double at 12.
2. **Stay at the same end** — Select the seat tube relief. At A, the example rotates 90° clockwise to single at 12 and double at 3. The free end points up.
3. **Check B independently** — Only then review the head tube end. For this bike B needs 24.20° off square with the free end down. Look at the profile warning.

> **Bench check** — Compare the clock with page 3 of Mill-and-wraps-Letter.pdf. Confirm the receiver before changing ends. On bent stock mark both end faces as installed.

<a name="topic-wrap"></a>

### Wrap a paper contour

**Notching → Paper wrap** · PDF p. 62 · [Contents](#contents)

Align the tube labels, the lengthwise stripes and one axial measurement before tracing.

1. **Choose the right outline** — In Wrap PDF, choose A only, B only or Both ends. Check the tube, end and receiver on each sheet, then verify the scale and circumference.
2. **Orient the sheet** — Keep print facing out. On separate wraps start both blue edges at the single stripe. A full-length wrap can move the seam to clear fittings.
3. **Set the axial position** — Use Back from joint or Back from tip as labeled. The shaped edge faces the marked joint. Keep the shaded material.

![Wrap a paper contour](images/wrap.png)

> **Bench check** — For straight, constant sections try Full-length wrap. Join the crosses before trimming. Check tip-to-tip length. Select a center to read its clock from both ends. A tapered wrap has curved reference edges.

<a name="topic-guide"></a>

### Print a tracing sleeve

**Notching → 3D guide** · PDF p. 63 · [Contents](#contents)

The tracing rim follows the modeled tube. Use a ring to check the nominal bore before printing the whole guide.

1. **Check the fit** — Choose the correct section. Radial clearance is per side. Print a test ring in millimeters at 100% and try it on the real stock.
2. **Choose the body** — Use a sleeve for a free end or Split pair for a trapped end. Place the flat back on the print bed. The zip includes Placement.txt.
3. **Align and trace** — One rib matches the single stripe, two match the double. One base band means A, two mean B. Position the back and trace the inside rim.

![Print a tracing sleeve](images/guide.png)

> **Bench check** — Remove the guide after tracing. Use it only for layout. Keep it clear of machines, cutters, clamping loads and heat. Verify the profile and trial fit on scrap.

<a name="topic-raised"></a>

### Read the ID on the printed guide

**Notching → 3D guide → Read raised ID** · PDF p. 64 · [Contents](#contents)

Open Tracing practice and select the drive seatstay. Read the code with the flat back on your left.

1. **Match the tube** — SSR A means seatstay, right or drive side, end A. SSL means the left stay. CS marks a chainstay. Both halves of a pair carry the same code.
2. **Check the section** — The bore changes with the local taper. Check stock height and width at the guide back. Fit split guides from the sides.
3. **Watch the grip** — Stop before a bend or profile change. The guide can offer a shorter grip. Label grips below 20 mm by hand.

![Read the ID on the printed guide](images/raised.png)

> **Bench check** — The example has synthetic flanges. Confirm the profile, stripe and actual contact. A changing oval can only be approximated on flat paper.

<a name="chapter-8"></a>

## 8. Rear ends and fixtures

<a name="topic-framehardware"></a>

### Match a dropout and inserts

**Frame → Dropouts** · PDF p. 65 · [Contents](#contents)

Pick a body first. Conventional sliders offer matched drive and brake inserts. For a rocker or another supported family, open Body fitting.

1. **Find a model** — Search the maker, DSO-22 or hooded. Select by use or part number. Open Inspect in 3D to rotate the body.
2. **Check both sides** — Switch between drive and non-drive sides. Use Hub side for the plate. Hide the insert to see the slot. Turn on Show stays to check the hood landings.
3. **Inspect the fit** — Choose Use dropout. Measure each landing in Fit stays to body. A dashed draft miter stays on hold. Check the axle range.

![Match a dropout and inserts](images/frameHardware.png)

> **Bench check** — Verify physical stops and hanger clearance. The 9 mm start for the UDH pair is an estimate. Paragon recommends its own conventional bodies.

<a name="topic-frameyoke"></a>

### Fit a chainstay yoke

**Frame → Yokes** · PDF p. 66 · [Contents](#contents)

The yoke meets the chainstay at end B. Change BB offset (F) to move the joint along the yoke axis while keeping length X.

1. **Choose the yoke** — Select the correct miter and choose Use yoke. For paired Sidewinders, enable Use two yokes. Inspect in 3D with Top and Show BB.
2. **Set BB offset (F)** — Strato uses half the difference between shell OD and 38.1 mm. At 50.8 mm, F is +6.35 mm toward the axle. X + F gives the total along the axis.
3. **Measure the engagement** — Open Fit yoke to stays. Compare both hands in Position. Verify the plug, straight section, stop gap and actual shell before cutting.

![Fit a chainstay yoke](images/frameYoke.png)

> **Bench check** — Turn off Follow BB OD to keep F through shell changes. Use zero on stock pre-mitered Sidewinders. V19 is drive only. V18 starts uncut.

<a name="topic-slider"></a>

### Move the axle along the slot

**Design → Stays → Joints → Sliding dropouts** · PDF p. 67 · [Contents](#contents)

Open Slider practice.velo. It has an invented 20 mm slot, a single-speed drivetrain and four round practice pads.

1. **Choose the actual slot** — Select the dropout and confirm its axis, travel, height and current position. Measure custom geometry from your part.
2. **Try another position** — Move Trial position to 12 mm. Compare rear-center, BB drop and the tire gap. Check the closest point over the full range.
3. **Compare fixed loops** — For a single speed or belt, inspect the length suggestions. They assume zero slack. Set the real tensioning allowance separately.

> **Bench check** — Applying a new axle position keeps the welds fixed and can change the driving dimensions. Review the proposed geometry and bridge settings, then use Undo to return.

<a name="topic-flange"></a>

### Verify the dropout surface

**Design → Stays → Joints → Dropout flange** · PDF p. 68 · [Contents](#contents)

With Slider practice open, select Seatstays. Review the modeled contact between the tube rim and the finite pad.

1. **Measure the pad** — Check the center, diameter, width, inner offset, thickness and arc on the actual side. Treat preset estimates as drafts.
2. **Examine the entire rim** — Check contact all the way around the tube. Resolve short edges, unsupported sectors, bends in the cut and open contours.
3. **Retain the evidence** — Use Trial PDF to review. Save draft until you have measured the part. Confirm the joint and orientation again before layout.

> **Bench check** — The exercise uses fictitious circular pads. A different forging, hood or edge needs its own measurements. A closed contour verifies geometric contact only.

<a name="topic-jig"></a>

### Set the fixture references

**Fixture → Setup** · PDF p. 69 · [Contents](#contents)

Choose the fixture system first. Cobra uses a vertical head axis. Level fixtures give separate rear and head positions from BB zero.

1. **Choose the viewing side** — Check the viewing side, scale signs and head support. For a rear arm, use actual length and angle. For X/Y, use the horizontal length and height.
2. **Check the tool stack** — Open Tooling. Verify shell widths, blank and finished faces, adapters, hub spacing and any inserts. Keep hub and bare-frame spacing distinct.
3. **Compare independent spans** — Measure BB to rear axle and BB to lower head on the fixture. Compare the rear-to-head span before committing the setup.

> **Bench check** — Your jig may be patterned after a Creator and still have different zeros, adapters or direction signs. Measure each scale and save a profile for the physical setup.

<a name="topic-profiles"></a>

### Calibrate your own jig

**Fixture → My fixtures** · PDF p. 70 · [Contents](#contents)

Record the true distance and the observed scale reading at the same position.

1. **Start with a named setup** — Choose an existing profile or Factory zero. Give the new profile a name that identifies the jig, orientation and adapters.
2. **Enter signed readings** — Use the direction shown beneath each scale. A 200.00 mm reference reading 201.00 mm produces a +1.00 mm scale correction.
3. **Confirm a second point** — Check the result at another known distance. Set travel limits and save the profile only after you understand any discrepancy.

> **Bench check** — Corrections change the scale readings. The actual design distances remain the same. An offset cannot correct an inaccurate scale factor, flex or poor squareness.

<a name="topic-levelxy"></a>

### Set independent X and Y

**Fixture → Fixture system** · PDF p. 71 · [Contents](#contents)

For a level jig, choose Independent or the matching fixture family. The bottom bracket is the origin.

1. **Set the rear axle** — Check width, side and dummy axle hardware. Use R1 and R2 for the rear reference. Anvil 2 uses its own arm readings.
2. **Locate the head** — Select the head datum. Compare H1 and H2 with the physical face or tooling center. H3 is the head angle.
3. **Calibrate and save** — Use Calibrate to enter measured corrections. Save the fixture profile and recheck a known frame before printing.

![Set independent X and Y](images/levelXY.png)

> **Bench check** — The level readings are geometric references. Confirm the model, scale zeros and tooling. A Creator-style fixture uses a vertical head axis.

<a name="chapter-9"></a>

## 9. Export and recovery

<a name="topic-packet"></a>

### Make a revision packet

**Print packet → Workshop packet** · PDF p. 72 · [Contents](#contents)

Give the frame a name and revision. Press Ctrl+Shift+P to combine the selected drawings in a single PDF.

1. **Pick the sections** — Try Setup sheets only for geometry, jig, cut list, saws, paired stays, bender and mill records. Complete adds full-size templates.
2. **Review the first page** — Check holds and omissions first. Click a section or choose it below the preview. Verify the revision and paper size.
3. **Reuse the setup** — Name a custom set with the folder button. Remember selection sets the default. Save PDF or Open to print.

> **Remember** — Open the Setup, Workshop, Stay-bench or Mill-by-tube sample PDF to compare the options. Print 1:1 sheets at Actual size. Check the scale in both directions.

<a name="topic-packetcheck"></a>

### Check a packet before printing

**Print & export → Workshop packet → Packet check** · PDF p. 73 · [Contents](#contents)

Review the actual pages and printer settings. Start with Rocker practice, then choose the Suspension bench packet.

1. **Confirm the range** — Check each included section, skipped tiles and the orientation of each full-size sheet. Print a gauge for each orientation you intend to use.
2. **Resolve holds** — Jump to the relevant page. Omitted templates are intentional when dimensions conflict. Correct the underlying setup before printing again.
3. **Ask for a second look** — Optional. Select Share checks with AI, then ask Codex to run packet_review. Changing or closing the preview ends this temporary share.

![Check a packet before printing](images/packetCheck.png)

> **Remember** — Only checklist codes, sheet ranges and printer status are shared. AI cannot measure the printer, sign off a build or mark shop work complete.

<a name="topic-checklist"></a>

### Print by tube or operation

**Print packet → Stay bench** · PDF p. 74 · [Contents](#contents)

Make one packet for the rear triangle, a pair of stays or a single tube. The checklist follows the sheets you choose.

1. **Select the scope** — Choose Stay bench. Use Tube sheets to pick the rear triangle, just the chainstays or an individual stay.
2. **Choose the order** — By tube keeps each part together. By operation groups bender records and mill sheets separately. Paired setups show both sides.
3. **Follow the links** — Use the checklist button or a contents row. Blue page numbers take you to the individual setups. A sheet header returns to the cover.

![Print by tube or operation](images/checklist.png)

> **Remember** — Mark a box after checking the work. A dash means no modeled operation or sheet. Resolve holds separately. Skipping a tile updates the saved page references.

<a name="topic-changes"></a>

### Reprint changed sheets

**Print packet → Reprint changes** · PDF p. 75 · [Contents](#contents)

Start with an RC6 or newer workshop PDF. The short code above each title lets you check pages already at the bench.

1. **Save a reference** — Choose Stay bench and save the full PDF. Change From A to From B in Feed & datum. The bend order changes on the templates too.
2. **Check the old cover** — Select Reprint changes. Match the previous code to your old cover. You can reopen an earlier PDF and restore its layout.
3. **File the new sheets** — Save changes PDF. Read Binder for the final page position. Keep an old page only if its code matches. Replace a full tile set together.

> **Remember** — Save from the whole packet. A single sheet, a partial tile selection and Open to print do not update the local list. Check holds and remove old copies.

<a name="topic-printers"></a>

### Printer profiles

**Print & export → Printer profiles** · PDF p. 76 · [Contents](#contents)

Save a paper setup and find out how far a small printing error could move a mark on a long blank.

1. **Name the setup** — Name the printer and choose paper, margin and overlap. Use Print notes for the viewer and tray. Select the actual printer in Windows.
2. **Measure both sheets** — Select Save both tests. Print at Actual size. Measure between line centers on X and Y for portrait, then do the same for landscape.
3. **Check the difference** — A width of 99.4 mm on the 100 mm square means a 500 mm span prints about 3 mm short. Fix the print settings, reprint and measure again.

> **Remember** — Save and use applies the paper setup without rescaling the drawing. New page settings need new readings. Verify the 100 mm ruler on the sheets you actually use.

<a name="topic-kit"></a>

### Save a PDF with matching STLs

**Print packet → Tracing guides** · PDF p. 77 · [Contents](#contents)

Use one ZIP to keep every label, placement sheet and printable part with the right frame revision.

1. **Choose the tubes** — For one tube, select Guide kit in the 3D guide view. For a batch, press Ctrl+Shift+P. Select Tracing guides or add 3D tracing guides to another packet.
2. **Review the grip** — Check the guide fit and the count of parts. The kit shortens excessive grips and splits narrowing bores. A held end has no STL.
3. **Save the kit** — Choose PDF + STLs (.zip). Extract it and open Workshop.pdf. Match each guide ID to its folder and placement notes.

> **Remember** — Include bend marking strips in the same packet to get G-A and G-B marks for the flat backs. Read the green marks from the feed end printed on the ruler.

<a name="topic-backup"></a>

### Back up the shop setup

**Settings → Shop backups** · PDF p. 78 · [Contents](#contents)

Back up dies, corrections, jig profiles, packet presets and print settings after calibration. Keep a dated copy outside the machine.

1. **Save a backup** — Press Ctrl+comma and open Shop backups. Review the listed contents. Choose Save backup and give it a recognizable date.
2. **Review before restoring** — Check the die count, assignments, fixture and named packets. Older backups without packet settings keep your local presets.
3. **Keep projects separately** — Store .velo files with the project records. If offered a recovery draft, inspect it and use Save as before replacing a good drawing.

> **Remember** — Workshop backups exclude project files and original source drawings. Back up those folders separately. Use a known reference to recheck a restored setup.

<a name="topic-connectai"></a>

### Connect your AI

**AI access → Connect your AI** · PDF p. 79 · [Contents](#contents)

Choose an AI app that can start a local MCP server on this Windows PC. You can try it without sharing a bike.

1. **Copy the command** — Choose your AI app. Copy the path or configuration for velodraft-mcp.exe. To help a friend, use Copy setup link instead of sending a path from your PC.
2. **Start the server** — In your AI app, add a local STDIO server named velodraft. Follow the instructions for your app. A URL field needs a different type of connection.
3. **Test it** — Restart the AI app. Use Copy prompt and paste it in a new chat. Check that list_standards ran and reported 148 mm for the rear Boost spacing.

![Connect your AI](images/connectAI.png)

> **Remember** — Use the server in the same folder as Velodraft.exe. The optional Share this design switch controls access to the open bike. Your AI provider may receive the data it reads.

<a name="topic-codex"></a>

### Ask AI for a trial

**Share with AI → Share this design** · PDF p. 80 · [Contents](#contents)

Use the Velodraft connection to review a bike or try changes on a working copy.

1. **Share one window** — Click Bike AI off, then enable Share this design. Workshop settings are a separate choice. Keep the window open.
2. **Request a bounded change** — Try “Compare OneUp V3 options at this saddle height. Show insertion and reserve. Leave the design unchanged.”
3. **Review any edits** — Ask your AI to submit a proposal. Compare the values in Velodraft, accept or reject, then save the design separately.

> **Remember** — Turn sharing off when finished. Details returned to your AI enter the conversation. The AI projects folder holds separate files you choose to make available.

<a name="topic-partreview"></a>

### Review a sourced component

**Share with AI → Review proposed changes** · PDF p. 81 · [Contents](#contents)

Share a copy and name an exact part and variant. Ask the AI for a custom component preview and the manufacturer's source.

1. **Confirm identity** — Review the part number and interfaces. Similar names can have different stack heights or crown races.
2. **Read the changes** — Inspect the values that will change. Retained settings come from this bike and stay out of the new preset.
3. **Choose where to use it** — Save to library leaves this bike alone. Apply once changes only this drawing. Save & apply does both.

![Review a sourced component](images/partReview.png)

> **Remember** — Check the physical part independently. A headset proposal leaves frame tubes untouched. Verify the finished bores and fit.

<a name="topic-weights"></a>

### Estimate frame and bike weight

**Overview → Estimated weight → View breakdown** · PDF p. 82 · [Contents](#contents)

Read the bare frame and complete build in kilograms and pounds. Each item in the breakdown uses grams.

1. **Check the frame** — Review the tube profiles and notch allowances. Add measured dropout, filler and paint weights, or enter a whole frame weight to replace the frame rows.
2. **Check the build** — Search for a part and enter its weight in grams. Zero excludes the item. The curved arrow restores the automatic value. Check your entries after a parts swap.
3. **Share the totals** — Choose Print / PDF or CSV. Add Estimated weight to a workshop packet, or open Components → Weight to copy the complete total to Fit once.

![Estimate frame and bike weight](images/weights.png)

> **Remember** — Estimates include pedals by default, entered bag weights and mounted loads. Rider and unweighed contents are excluded. Published values use matching presets. References use a similar component. Check your actual build on a scale.

<a name="topic-tubereview"></a>

### Review a supplier tube drawing

**Share with AI → Review tube profile** · PDF p. 83 · [Contents](#contents)

Ask a PDF-aware assistant to open the product page and check the exact drawing. Only transcribed dimensions go to the local MCP tool.

1. **Confirm the reference** — Check the part code, units and page. If the drawing starts at B, both station distances and butt ends reverse for the table.
2. **Identify gaps** — Ask for missing callouts. Check taper lengths, oval locations, outside corner radii and the finished wall. A missing value needs a measurement.
3. **Save a reusable profile** — Check the proposed crop and remaining stock. Save to library, or apply to the active tube. The bike keeps its bend layout.

![Review a supplier tube drawing](images/tubeReview.png)

> **Remember** — The Columbus example lists thickness before tapering. The finished wall is an estimate. Save designs with measured sections for RC13 or later.

<a name="topic-updates"></a>

### App updates

**Settings → App updates** · PDF p. 84 · [Contents](#contents)

A pop-up shows new releases at startup. Review the changes or choose Later for this session.

1. **Check the release** — Open Settings → App updates to return after Later, check manually or turn startup checks off. Keep a local ZIP and .zip.sig together.
2. **Verify the package** — Choose Download & verify. The new version runs a startup test with a temporary profile. Changed package files stop the update.
3. **Restart when ready** — Save any drawing changes. Choose Install & restart to back up and update this copy. Restart your AI app to refresh the tools.

![App updates](images/updates.png)

> **Remember** — If you see “The previous app was restored,” save your work and check again for a newer release. App backups opens earlier versions. Keep separate copies of your drawings.

<a name="chapter-10"></a>

## 10. Rear suspension

<a name="topic-linkage"></a>

### Design rear suspension

**New bike → Rear suspension → Horst four-bar** · PDF p. 85 · [Contents](#contents)

Start a new mechanism or choose Suspension on an existing frame. The seven layouts share the same BB origin at full extension.

1. **Find the pivots** — In Horst practice, A and D are frame pivots. B is near the dropout. C joins the carrier and rocker. R rides on the carrier.
2. **Enter your dimensions** — Drag a point or type its coordinates. Use Enter coordinates to paste several points at once. Lock a center or a link length to constrain movement.
3. **Set the shock** — Check eye spacing, stroke and shock sag. Pin the current version before moving B. Play the travel and watch the axle path.

![Design rear suspension](images/linkage.png)

> **Remember** — Positive X points forward and Y points up. Moving R changes the horizontal rear center and BB drop. Undo restores the previous layout.

<a name="topic-response"></a>

### Read the suspension curves

**Suspension → Curves** · PDF p. 86 · [Contents](#contents)

Match the gear, center of mass, chain path, freehub, fork and brake reference before comparing anti-squat or anti-rise.

1. **Choose a position** — Select Top, Sag or Bottom. The cursor follows the shock. Compare vertical wheel displacement with distance along the axle path.
2. **Read the response** — Compare leverage, progression and rearward motion. Switch gears to see changes in anti-squat, chain take-up and kickback.
3. **Check both ends** — Read paired geometry at extension, sag and bottom-out. Set a coil rate or measured force table. Use CSV for the full sweep.

![Read the suspension curves](images/response.png)

> **Remember** — Thirty percent of shock stroke can give a different percentage of wheel travel. Verify both before transferring a sag setting.

<a name="topic-movinggaps"></a>

### Find the tightest moving gap

**Suspension → Clearances** · PDF p. 87 · [Contents](#contents)

Check both sides through the stroke. A collision can occur between top-out, sag and bottom-out.

1. **Set your target** — Enter the minimum gap. Review tire, frame, shock, crank and ring checks. Select a pair to display the closest position.
2. **Inspect in 3D** — Orbit around the highlighted points. Read shock, fork and wheel positions. Check the side and the two named surfaces.
3. **Repeat on a mock-up** — Open Yoke clearance. Try a frame placement or moving link and select Link to view the anchor. Attach to bike saves this reference. Check the actual assembly with the saddle down, hoses moving and room for flex, welds and mud.

![Find the tightest moving gap](images/movingGaps.png)

> **Remember** — These checks use sampled envelopes and simplified shapes. A positive gap alone cannot establish safe travel or structural strength.

<a name="topic-shockkit"></a>

### Plan shock and pivot hardware

**Suspension → Hardware** · PDF p. 88 · [Contents](#contents)

Use the actual shock and bearing dimensions to check the mounting stack. Record center distances separately from physical link lengths.

1. **Place the body** — Choose the body end. Set the shaft and can dimensions, then check any reservoir, lateral offset and collapsed space.
2. **Review the mounts** — Enter mount widths, tabs and spacers. Review the residual at both eyes. Check bearing count, pivot banks and the available gap.
3. **Print the study** — Use PDF for the pivot table, loads, limiting gaps and stock plan. The two column pairs use level ground and a vertical head tube.

![Plan shock and pivot hardware](images/shockKit.png)

> **Remember** — Jig coordinates are measured from the BB before scale offsets. Pivot marks in CAD are layout references. Independently verify fasteners, structure and tooling.

<a name="topic-shockfit"></a>

### Compare four shock positions

**Suspension → Hardware → Compare shocks** · PDF p. 89 · [Contents](#contents)

Open Rocker practice. Choose a projection and compare which part comes closest to the moving assembly in each position.

1. **Read the drawing** — E and F are the mounts. The reservoir starts at the chosen end. The 180° roll reverses the reservoir direction and swaps the two lateral reaches.
2. **Measure the unit** — Blue values use published dimensions. Orange means a trial value. Enter both reaches at the initial roll. Verify the spring stack or the sleeve length on the actual part.
3. **Inspect the result** — Select a card, choose Use this setup and open its minimum gap. Switch to 3D to inspect the reservoir box. The eye length, stroke and force curve stay unchanged.

![Compare four shock positions](images/shockFit.png)

> **Remember** — The sweep uses simplified solids. Confirm hardware, controls, spring, tire and frame clearance on a physical mock-up throughout travel.

<a name="topic-rockerpair"></a>

### Draw matching rocker plates

**Suspension → Rockers → Plate pair** · PDF p. 90 · [Contents](#contents)

Open Rocker practice for a paired Horst layout. On your own linkage choose Use matched plates after reviewing the proposed layout.

1. **Set the pair** — Set thickness, inside gap, edge allowance and minimum web. Each plate carries one bearing at D and C. F is the driven shock mount.
2. **Choose a face** — Read the side and face together. Place D at zero and point toward C. Turn the plate over and the height of F changes sign. Check all three center distances.
3. **Print a mock-up** — Choose Plate PDF. Read the packet checks and verify the printed scale before transferring centers. DXF uses nominal profile, through and pocket layers.

![Draw matching rocker plates](images/rockerPair.png)

> **Remember** — Use RC14 or later to reopen. Holds can suppress full-size patterns and DXF. Confirm fits, bearing retention, hardware, load paths and fatigue independently.

<a name="topic-rockerwindow"></a>

### Open the center of a rocker

**Suspension → Rockers → Plate pair** · PDF p. 91 · [Contents](#contents)

Open Rocker practice. Inspect the solid pair first. Enable Through opening to preview a rounded cut in both plates.

1. **Leave material** — Enter the minimum rim, web around each bearing seat or hole, and inside corner radius. A six-bar may use different values on its second pair.
2. **Check both faces** — Read each W label with the side, face and local axes. The same corner keeps its label after a flip. Inspect both plates in 3D.
3. **Make a paper copy** — Choose Plate PDF. Compare the rounded opening on the scale sheets with the corner table. Resolve holds before exporting DXF.

![Open the center of a rocker](images/rockerWindow.png)

> **Remember** — Use RC15 or later to reopen. Weights account for the opening. The motion sweep keeps a solid envelope. Verify structure independently.

<a name="topic-rockerstack"></a>

### Check spacers on both sides

**Suspension → Rockers → Plate pair** · PDF p. 92 · [Contents](#contents)

On Rocker practice choose D for the frame pivot, C for the moving arm or F for the shock eye. Read each section across the bike.

1. **Compare both sides** — At D the example has a 76 mm gap and a 58 mm boss. The two clearances are 9 mm each. A 2 mm shift toward drive changes them to 7 and 11.
2. **Check the faces** — Verify the opening face of every pocket. Review through bore, land, remaining floor and recess. Resolve an overlap by changing the fit.
3. **Inspect the assembly** — Choose Plate in 3D, Assembled or Exploded. In Clearances review the closest pose for each face, especially with a second rocker.

![Check spacers on both sides](images/rockerStack.png)

> **Remember** — Exploded distances are visual. Read the numerical section for the actual stack. Measure the specific bearing, seals, spacers and retention system.

<a name="topic-racefit"></a>

### Read an extended inner ring

**Suspension → Rockers → Plate pair** · PDF p. 93 · [Contents](#contents)

Open Hardware practice. The two D bearings have a 7 mm body and span 10 mm across the inner ring. The 7 mm body sets the pocket.

1. **Inspect D** — Choose Edit projection. Each ring projects 3 mm toward bike center. The two parts face opposite ways on the bike.
2. **Try a flip** — Choose Away from bike center. The required spacers change from 4.5 and 7.5 mm to 7.5 and 10.5 mm. Cancel to leave the example unchanged.
3. **Verify the part** — Measure both faces, projecting OD and relief. Enter Both faces for a split. See Bearing study for service data and the separate Enduro sizes.

![Read an extended inner ring](images/raceFit.png)

> **Remember** — Practice dimensions only. A suffix or shared part size cannot confirm the installed ring, seal, orientation or fit.

<a name="topic-axlefit"></a>

### Match spacers and shims

**Suspension → Rockers → Axles & shims** · PDF p. 94 · [Contents](#contents)

Open Hardware practice. D has one through bolt. C uses a separate bolt at each lug. F separates the shock mount from its stand-offs.

1. **Read D across the bike** — At D the boss shifts 1.5 mm toward drive. The drive side needs 4.5 mm and the other needs 7.5 mm. The total alone can hide an error.
2. **Find a shim** — Remove the 0.2 mm drive shim. In Find a combination enter 0.1 0.15 0.1. Two 0.1 mm pieces fill the gap. Use combination adds both.
3. **Check each side** — Use Match both sides only with matched parts. A blank length leaves the stack unmeasured. Enter zero for shims alone.

![Match spacers and shims](images/axleFit.png)

> **Remember** — An entered tolerance compares readings only. Check both contact faces, the bore, seals and hardware through travel on a physical mock-up.

<a name="topic-threadfit"></a>

### Check bolt and receiver

**Suspension → Rockers → Axles & shims** · PDF p. 95 · [Contents](#contents)

Open Hardware practice. Choose D and scroll to Thread overlap. Grip runs from under the bolt head to the receiver face.

1. **Read the intervals** — The example grip is 94 mm. The bolt threads run from 89 to 102 mm. Usable receiver threads run from 95 to 103 mm. They share 7 mm.
2. **Test the floor** — The tip has 0.5 mm left. Shorten the drive spacer by 0.6 mm on a copy. Compare the measured stack. Its tip would pass the floor by 0.1 mm. Undo.
3. **Keep the setup** — Plate PDF adds a sheet per configured axle. Review both sides and the closest pose. A measured set weight counts once for the whole pivot.

![Check bolt and receiver](images/threadFit.png)

> **Remember** — The target is an example. Confirm thread type, usable engagement, retention, preload and loads independently. This model assumes an external receiver.

<a name="topic-movingarms"></a>

### Shape a moving tube

**Suspension → Arms → Shape** · PDF p. 96 · [Contents](#contents)

Open Moving arm practice. AB joins the main and Horst pivots. BC carries the axle. Both reach B on separate pieces.

1. **Compare sides** — Choose AB and Overlay other side. Drag a numbered point in Side to change rise. Use the other view for outward distance.
2. **Watch the hand** — Independent sides keeps the drive and non-drive bends separate. Leave it on in AB. With shared inputs, edits affect both sides.
3. **Compare lengths** — Choose Lengths. The original drive tube follows a 390.04 mm path. The blank adds 24 mm at A and 15 mm at B for 429.04 mm total.

![Shape a moving tube](images/movingArms.png)

> **Remember** — Use Undo after a trial move. Check Clearances through travel. Round tubes and housings are nominal shapes. Verify the assembly on a mock-up.

<a name="topic-armbends"></a>

### Mark and turn the stock

**Suspension → Arms → Bender** · PDF p. 97 · [Contents](#contents)

Open Moving arm practice. Choose AB, Drive and Bender. Mark the A edge on your blank. Keep that edge for every measurement.

1. **Find the marks** — From raw A, mark 110.76 and 272.68 mm. Feed for the second bend is 135.93 mm from the end of bend one. Use one method at a time.
2. **Read the turn** — Start with the single stripe on top. Sight from A toward B. Turn 179.41° counterclockwise for bend one. Turn 88.48° clockwise from there for bend two.
3. **Check the other hand** — Switch to Non-drive. The second turn is 19.83° counterclockwise. Follow that side’s marks. Print the separate strips in Arm PDF.

![Mark and turn the stock](images/armBends.png)

> **Remember** — These are nominal bends. Match material, wall, diameter and die. Calibrate the pointer and stop on scrap. Check clamp room and any previous bends.

<a name="topic-armends"></a>

### Check the straight at the saw

**Suspension → Arms → Ends & wraps** · PDF p. 98 · [Contents](#contents)

Open Moving arm practice. Choose AB, Drive and 3D check. In At mill the saw is on the left. The blue arrow follows the straight in the vise.

1. **Start at A** — With the 34 mm saw, the single stripe faces Away. The double is on Top. Check the 75.64° included angle against 14.36° off square.
2. **Swap to B** — The 32 mm saw takes the opposite end. The single stripe faces You. The double stays on Top. The local straight rises 0.40° to the right even as the far tip dips.
3. **Check the rim** — Hide the saw to see the cut. Compare From saw and On bike. Double-click after rotating to recover the selected view. Return to At mill before setup.

![Check the straight at the saw](images/armEnds.png)

> **Remember** — Use the local straight and both stripes. Verify actual saw diameter, setup, travel and vise clearance. The drawing cannot check your machine.

<a name="topic-armguides"></a>

### Place both tracing guides

**Suspension → Arms → Guides** · PDF p. 99 · [Contents](#contents)

Open Moving arm practice. Choose AB, Drive and Guides. Set 30 mm grip and 0.25 mm radial clearance. Choose Place on tube.

1. **Keep one zero** — Mark the flat backs 73.98 and 367.97 mm from raw A before bending. Use the B end selector for the second mark. Never reverse the ruler.
2. **Identify the part** — ABD means AB drive. ABN means AB non-drive. The final letter names the joint. One band marks the start and two mark the finish.
3. **Try a fit** — Check a test ring on scrap. Print the split guides at actual size. Line up both ribs with the stripes and the back with its mark. Trace the inside lip.

![Place both tracing guides](images/armGuides.png)

> **Remember** — Remove the guide before cutting. Each kit has its own placement cards. Recheck the marks if you change the grip, stock, path or end dimensions.

<a name="topic-pivotboard"></a>

### Assemble a pivot board

**Suspension → Pivot board → Board PDF** · PDF p. 100 · [Contents](#contents)

Open Horst practice. The fixed board uses the bottom bracket as zero. Paper pieces show which pins move as a group.

1. **Identify the links** — Select a piece and choose Paper piece. On BCR the axle R sits 0.87 mm left and 38.27 mm above B with the card in its printed orientation.
2. **Print at actual size** — Print the complete set. Verify both gauge axes. Join the fixed tiles on their marks. Check the pin distances on the joined board and each card.
3. **Close the mechanism** — Match A–B, B–C–R and D–C–F to their pin labels. The shock gauge spans E and F. Match the top-out pose before checking sag and bottom-out.

![Assemble a pivot board](images/pivotBoard.png)

> **Remember** — Use a paper model to check motion. Keep it flat, confirm the branch and never force a joint.

<a name="topic-pivotmeasure"></a>

### Compare a measured pin

**Suspension → Pivot board → Check a pin** · PDF p. 101 · [Contents](#contents)

Use the BB as zero with forward and up positive. On Horst practice choose Sag, inspect R, then choose Check a pin.

1. **Choose a position** — Use the actual eye distance or switch to shock compression, travel or a percentage. Shock sag and wheel sag are different positions.
2. **Try a reading** — For the example enter 193.5 mm between the eyes, X −458 and Y 54. Choose Compare reading. The example is 0.86 mm forward and 3.62 mm down.
3. **Keep the observations** — Use Paste table for several observations. Save CSV before changing the bike or leaving. A check never moves a pivot.

![Compare a measured pin](images/pivotMeasure.png)

> **Remember** — These are practice readings. Loose pins, paper distortion and measurement error can all affect the result.

<a name="topic-bearingstudy"></a>

### Look up a pivot bearing

**Suspension → Rockers → Bearing study** · PDF p. 102 · [Contents](#contents)

Open Rocker practice. Pick a pivot and search the offline service drawings and frame specifications by brand, bearing code or dimensions.

1. **Read the evidence** — Compare the number of builds with distinct parts lists. A repeated kit may cover multiple frames. Use the source links to check the exact location and seal suffix.
2. **Set one pivot** — Choose a family with verified dimensions or enter the measured ID, OD and width. Check the total count. Reference-only variants need their exact drawing.
3. **Review the result** — Open Pivot bearings to check both banks and the weight estimate. Replace estimates with measured grams per bearing. Export Bearing CSV from the data tables.

![Look up a pivot bearing](images/bearingStudy.png)

> **Remember** — A common size is a starting point. Counts do not establish load capacity or specify the brand on your bike. Check fits, sealing, alignment and loads.

<a name="topic-tuning"></a>

### Try a pivot or flip chip

**Suspension → Targets** · PDF p. 103 · [Contents](#contents)

Compare small, bounded changes with a pinned baseline. Keep the original drawing available while you inspect each result.

1. **Define the search** — Select an unlocked pivot. Enter the search range, target and tolerance. Start with one metric such as wheel travel.
2. **Read the alternatives** — Choose Find candidates. Inspect leverage, progression, clearance and geometry at sag. A nearby solution can miss a target.
3. **Try a chip** — Use Flip chip for an eye displacement. Review frame rotation and the reverse offset. Choose Pin current & apply only after comparing.

![Try a pivot or flip chip](images/tuning.png)

> **Remember** — The search samples a finite grid. No result does not prove the design is impossible. Check full travel after each change.

<a name="topic-checkdata"></a>

### Check independent readings

**Suspension → Check data** · PDF p. 104 · [Contents](#contents)

Use X3 worksheet for your own layout, or open Horst reference with Samples / Horst-reference.csv for a numerical example.

1. **Match the setup** — In X3 worksheet, choose Save check kit. Open pins.jpg as the picture, then match top-out.csv, radii, stroke, gear, fork and mass settings. Record only the channels you read.
2. **Paste the numbers** — Copy the CSV text including headers. Match by Shock · mm. For the example choose BB to axle Δ as the Growth channel.
3. **Review differences** — Choose Compare readings. Inspect unavailable and outlying rows. Save the differences CSV before leaving this tab.

![Check independent readings](images/checkData.png)

> **Remember** — A self-check only tests entry. X3 worksheet saves the active table and its differences in the ZIP. Published X3 graphs support limited motion checks. Force conventions and a physical build still need independent checks.

<a name="topic-tracegraph"></a>

### Trace an exported graph

**Suspension → Check data → Trace a graph** · PDF p. 105 · [Contents](#contents)

On Horst practice start with Practice graph. For your own reference, open a local PNG, JPEG or BMP, or paste a screenshot. Use straight linear axes.

1. **Calibrate both axes** — Set the horizontal measure and channel. Enter two well-separated X ticks and two Y ticks. Click the corresponding grid lines in order. Check the magnifier.
2. **Read the curve** — Click the reference line at known positions. Use arrow keys for fine movement and Enter to mark. Dashed orange shows this bike.
3. **Review differences** — Check the pixel allowance and match both definitions of travel, force and gearing. Save Graph CSV before leaving. Use a numerical table if one is available.

![Trace an exported graph](images/traceGraph.png)

> **Remember** — A picture limits precision. The practice curve is synthetic and intentionally different. Images stay in the view and never enter the project.

<a name="topic-armrehearse"></a>

### Rehearse the arm bends

**Suspension → Arms → Bender → Rehearse** · PDF p. 106 · [Contents](#contents)

Use Moving arm practice. Follow AB on the drive side from raw A toward B. Leave the die in one position while you turn the stock.

1. **Choose Step 2** — Before turn shows the end of the last bend. Align the new mark after feeding the listed straight.
2. **Read both stripes** — Indexed shows the rotation looking along the feed. The single and double stripes have separate destinations. Compare both with the stock.
3. **Check the result** — Select Bent. Orbit to see the previous leg, then compare Non-drive. Read that side’s own turn and feed.

![Rehearse the arm bends](images/armRehearse.png)

> **Remember** — The view shows ideal bends. Check clamps, clearance and springback on an offcut before using the actual tube.

<a name="topic-armlengths"></a>

### Read one length for each side

**Frame → Tubes → Tube lengths → BC · Non-drive** · PDF p. 107 · [Contents](#contents)

Open Moving arm practice. Compare the front triangle and each moving member in millimeters. Pick BC on the non-drive side to see its reference edges.

1. **Find the raw end** — Follow raw B at zero toward C. Keep that reference even if the mill starts at C.
2. **Read the row** — Use the developed path for the centerline. Compare the long tips and deepest points with the rough length, which includes the end allowances.
3. **Check the stock** — The sample needs a 419.78 mm rough cut. Choose Edit arm to check the selected side, or open Stock planner for the bar layout.

![Read one length for each side](images/armLengths.png)

> **Remember** — If a joint is unresolved, correct it before sizing the blank. The straight distance between pivots cannot replace the developed length.

<a name="topic-armstock"></a>

### Share a bar between moving arms

**Tube lengths → Stock planner → Bar layout** · PDF p. 108 · [Contents](#contents)

In Moving arm practice, add one lot for AB and another for BC. Use 1,000 mm bars and 10 mm total unusable length. Enter the measured saw kerf.

1. **Match each lot** — Choose Blanks, review a hand and choose Add to rack. Check OD, wall, material and supplier number before saving the lot.
2. **Read from the usable edge** — For a 2.125 mm kerf the layout reserves 2.13 mm per cut. BC drive starts at 0. BC non-drive starts at 421.91 mm.
3. **Check the remainder** — The BC bar has 146.18 mm left after both cuts. Stock CSV records the two hands and the layout kerf.

![Share a bar between moving arms](images/armStock.png)

> **Remember** — Unassigned blanks remain on the list. A trial layout is a usable arrangement with no guarantee of the best yield. Verify the actual bar.

<a name="topic-armjob"></a>

### Keep each arm with its job

**Build tools → Fabrication → Physical part** · PDF p. 109 · [Contents](#contents)

Use Moving arm practice. Give the job a number, save the drawing and choose BC on the non-drive side. Compare the guide and the first joint before starting.

1. **Choose C first** — Select Arm guide cards & STL if needed. Start the job. The saw order is C then B. The raw measuring edge stays at B.
2. **Review one operation** — Select the C joint. Check the side, end at the saw, angle and stripe positions. Record the actual result or mark it for rework.
3. **Print the bench copy** — Use Traveler + templates PDF for one hand. Print → All arms PDF includes the full set and the rack layout.

![Keep each arm with its job](images/armJob.png)

> **Remember** — Keep the latest job revision with the parts. Stop on any rework notice. Print at actual size and measure both scale axes.

<a name="chapter-11"></a>

## 11. Tools and artwork

<a name="topic-familiar"></a>

### Find workshop shortcuts

**Find a page or tool → Task shortcuts** · PDF p. 110 · [Contents](#contents)

Press Ctrl+K, type dropout and press Enter to open Frame → Dropouts. Choose Guides & examples to read instructions or Task shortcuts to browse common jobs.

1. **Start with geometry** — Choose the controlling dimensions under Geometry. Select a tube in the side drawing to edit it. Use Tube lengths to compare lengths.
2. **Shape the rear end** — Stays shows the bend marks and rotations. On a suspension bike, open Arms for moving members. Route brakes or shifting under Cable routing.
3. **Move to the bench** — Find miter templates under Notching. Fixture gives jig readings. The print packet puts selected drawings in one PDF.

![Find workshop shortcuts](images/familiar.png)

> **Remember** — When importing a drawing, review the warnings and save a .velo copy. Check the converted dimensions and parts before working from that copy.

<a name="topic-decal"></a>

### Import a down tube logo

**Finish → Decals → Down tube** · PDF p. 111 · [Contents](#contents)

Try Samples / Ridge.svg or your own outlined SVG. The artwork travels with the design. Switching back to Text restores the wordmark.

1. **Choose your file** — Choose Import SVG decal. Supply a static SVG up to 512 KB with a viewBox or fixed dimensions. Outline text and expand linked objects.
2. **Set the size** — Type a width or height in millimeters. The other dimension follows. File size restores matching physical dimensions. From BB sets the center. Rotate adjusts the angle.
3. **Choose a finish** — Keep SVG colors or use One color to match Lettering. Check the drive side in 3D. Use Export → Image for a color PNG or SVG.

![Import a down tube logo](images/decal.png)

> **Remember** — The tube clips the artwork. The line drawing leaves decoration out. Check the decal against the actual curved surface before making a transfer.

<a name="topic-badge"></a>

### Apply a head badge

**Finish → Decals → Head badge** · PDF p. 112 · [Contents](#contents)

Start with the Ridge logo on the down tube. Choose Head badge and import Samples / Crest.svg to add a separate mark to the head tube.

1. **Start at the front** — The sample measures 34 × 44 mm. Set Center from top in millimeters. The relative position follows any later change in head tube length.
2. **Check the wrap** — Inspect badge in 3D looks straight at it. Drag to check both edges. Show whole frame brings the rest of the bike into view.
3. **Try a photo** — Replace head badge also accepts a PNG, JPEG or WebP. Use a transparent PNG to keep the frame color visible. One color needs an outlined SVG.

![Apply a head badge](images/badge.png)

> **Remember** — The side drawing shows the visible portion of the badge. This models a decal. Allow for curvature and check an actual badge separately.

<a name="topic-hardwarepoints"></a>

### Locate hardware points

**Design → Stays → Joints → Locate hardware points** · PDF p. 113 · [Contents](#contents)

Try a practice dropout. Import a side drawing, STEP, STL or OBJ. Choose a projection that shows the part upright as installed.

1. **Check the scale** — Set the direction of the front wheel. Mark a known span or verify the SVG size or mesh units. A circle in a vector drawing can snap to its center.
2. **Pick the attachment points** — Mark the axle or BB and the stay centers. For STEP choose a cylinder, then a hood, plug shoulder or socket mouth. Verify depth.
3. **Review the change** — Keep 3D model saves a copy of the triangles in the bike file. Preview the fit. Check the lengths, side and bends. Undo restores the previous layout.

![Locate hardware points](images/hardwarePoints.png)

> **Remember** — Verify actual part dimensions in Hardware fit. Leave Keep 3D model off if the project will travel without the part geometry.

<a name="topic-hardwarefit"></a>

### Move a stay on a hood

**Design → Stays → Joints → Hardware fit** · PDF p. 114 · [Contents](#contents)

Open Hood practice. The blue chainstay and orange seatstay share a curved face. Position each tube without moving the hood.

1. **Set the surface** — Check the measured diameter, width, clock and usable arc. Choose Use imported references to keep the original points. A DSO-22 starter needs measurements.
2. **Choose a landing** — Select 3D landing and click the green area. Adjust the angle and distance from the hub. Find a centered landing considers the neighboring stay.
3. **Read the footprint** — Check the entire cut, edge reserve, gap and change in length. Match yoke axis moves the chainstay to line up with a locked yoke. Inspect both sides.

![Move a stay on a hood](images/hardwareFit.png)

> **Remember** — Check the surface against the actual part. Sampled points can miss slots. Confirm measured contacts only after checking the real fit.

<a name="topic-hardwareends"></a>

### Fit a plug or socket

**Design → Stays → Joints → Hardware fit → Yoke B** · PDF p. 115 · [Contents](#contents)

In Socket practice choose Yoke B and Section. The tube enters the bore. In Hood practice the chainstay slides over a plug.

1. **Choose the joint** — End A is at the dropout. End B is at the yoke. Use the shoulder or mouth to place the part. Square cut keeps an existing tube end fixed.
2. **Check the full overlap** — Set diameter, length or depth and gap at the stop. Compare the tightest tube section, clearance on diameter and straight length before the bend.
3. **Confirm both ends** — Verify the axis, stock and opposite end. Review the 3D cutaway. Trial PDF gives the current hardware sheets. Apply changes saves the edit to the design.

![Fit a plug or socket](images/hardwareEnds.png)

> **Remember** — A plug or socket needs a square cut here. Verify the required clearance, overlap and stop on the real hardware. Check every draft before printing for the bench.

<a name="topic-tracehood"></a>

### Trace a hood from a drawing

**Design → Stays → Joints → Locate hardware points** · PDF p. 116 · [Contents](#contents)

Choose Try a round hood or import Samples → Round-hood-tracing.dxf. The example has two separate 36 mm cylinders.

1. **Set the axle** — Check scale and front direction. Mark the axle at the left bore. Trace a hood starts a chainstay or seatstay measurement.
2. **Follow the outside** — Click the lower outer DXF arc or pick the three blue dots in order. Extra points check the edge. Hold a known diameter if you measured it.
3. **Place the stay** — In this exercise enter width 28, wall 2 and inner edge −23 mm. Choose Through center and Use traced hood. Center the landing, then try the other stay.

![Trace a hood from a drawing](images/traceHood.png)

> **Remember** — Keep points preserves the original construction reference. Read the actual landing and check the footprint. Verify the angle, width and depth on the part.

<a name="topic-tracejoint"></a>

### Measure a plug or socket

**Design → Stays → Joints → Locate hardware points** · PDF p. 117 · [Contents](#contents)

Choose Chainstay yoke and Try a socket. Mark the BB center on the right. Select Measure plug or socket.

1. **Pick the axis** — Click blue at the mouth and orange at the bottom. On a plug start at the shoulder and finish at the tip. Adjust the center coordinates below the drawing.
2. **Measure across** — Enter the bore ID or plug OD. To measure on the drawing, pick opposite straight edges at the green marks. Enter the wall for a socket.
3. **Check the depth** — Use a top view to set the lateral change. In the example, a 13.952 mm side projection corresponds to a 14 mm bore. Check the stop gap and cut center.

![Measure a plug or socket](images/traceJoint.png)

> **Remember** — Use measured socket stores a draft. Confirm the scale, side and depth before applying it. Use Hardware fit to check engagement and confirm measured ends.

<a name="topic-hardwaretop"></a>

### Move stays and check at 1:1

**Design → Stays → Joints → Hardware fit → Top** · PDF p. 118 · [Contents](#contents)

Open Hood practice and select Top. C is the chainstay and S is the seatstay. The front of the bike points right.

1. **Move one reference** — Drag C or S up or down, or drag its box. In moves toward the wheel. The forward and vertical coordinates stay fixed. Compare the reference and landing.
2. **Compare both views** — Select Map to see the two hood footprints. For a plug or socket, select Position. A red X marks intersecting tube walls on paired square ends.
3. **Check against the part** — Use 1:1 check. Print at 100%. Check 100 mm across and 50 mm vertically. Lay each part outside face up on its own sheet. Check both views.

![Move stays and check at 1:1](images/hardwareTop.png)

> **Remember** — The plug and socket pair check stops at the end of the available straight or 25 mm past engagement. Check the remaining assembly separately. Placement only.

<a name="chapter-12"></a>

## 12. Feedback

<a name="topic-feedback"></a>

### Report a bug or suggest a change

**Status bar → Feedback → Ctrl+Shift+K** · PDF p. 119 · [Contents](#contents)

Keep the problem on screen, even in a dialog. Press Ctrl+Shift+K. Drag a rectangle over the detail or select Text only.

1. **Point to the problem** — Drag a box or arrow. Use Cover to hide names and private measurements. Paste a snip with Ctrl+V. Undo works until you save.
2. **Write a short note** — Choose Bug, Confusing or Idea. Give the last step and what you expected. Flag anything that could affect a cut. Add your name if you want the maintainer to recognize you.
3. **Choose where it goes** — Ctrl+Enter saves locally. Check the note and final image before sending. AI review starts checked. Clear the box for human review only, then select Send privately.

![Report a bug or suggest a change](images/feedback.png)

> **Remember** — Only the app window is captured. A private GitHub issue tracks the receipt and progress. Your note and image stay out of GitHub.

<a name="topic-feedbackinbox"></a>

### Track feedback and share with AI

**Status bar → Feedback → My feedback** · PDF p. 120 · [Contents](#contents)

Open My feedback to see this PC’s notes and receipts. Search by the report code or a word from your note.

1. **Follow a fix** — Select Check status. You can turn on checks at launch. Follow the release number to Settings and App updates. Reopen a report if a fix did not work.
2. **Control your copies** — Use Remove hosted content before deleting a receipt. The hosted note and image are available for up to 90 days. Your local copy stays until you delete it.
3. **Ask an AI for help** — Select approved reports, share the selection and copy the prompt. Keep the app open. Stop sharing when done. The review expires after 30 minutes.

![Track feedback and share with AI](images/feedbackInbox.png)

> **Remember** — Feedback sharing is separate from bike sharing. Before sharing, consider whether an AI provider should see the selected notes and pictures.

<a name="chapter-13"></a>

## 13. Frame layouts and CAD

<a name="topic-extralesson"></a>

### Add a mid tube or connector

**Design → Frame → Add extra tube** · PDF p. 121 · [Contents](#contents)

Start with Mid tube. Drag A along the seat tube and B along the down tube. Use the fields for exact centerline stations.

1. **Choose the receivers** — Measure each point from either end of its receiving tube. A connector can attach to an earlier extra member. A free end uses a chord length and angle.
2. **Set up the actual tube** — Choose the outside diameter. Apply & edit profile opens stock, wall and bend settings for the selected tube. Read any warnings on the other members.
3. **Print the joint map** — Include the cut list in your packet. The extra tube sheets give both receiver distances and the X and Y coordinates from the bottom bracket.

> **Remember** — Use the letters on the receiver to locate the joint. Use the letters on the new member for cutting. Resolve any held cuts and verify weld access before marking.

<a name="topic-derivelesson"></a>

### Compare stay bend plans

**Stays → Bends → Derive stay bends** · PDF p. 122 · [Contents](#contents)

On a hardtail, select a chainstay or seatstay. Set your clearance targets, available dies and minimum straight lengths.

1. **Search the available dies** — Choose up to five saved dies or enter a measured centerline radius. Try Auto or specify one to three bends. Select Find bend plans.
2. **Check both sides** — Compare the proposed curves with the current stay. Switch between hands. Check the smallest gaps, straight sections and end cuts.
3. **Rehearse the bends** — On a matched plan, open Bender preview. Check the feed, roll and bend values. Apply only after checking which stays will change.

> **Remember** — A closest result can still miss your target. A trial with a held cut stays on hold. Check the bending die, stock and finished shape on a sample.

<a name="topic-saddlelesson"></a>

### Choose a saddle

**Design → Components → Saddle** · PDF p. 123 · [Contents](#contents)

Compare a mountain, road or triathlon saddle at the current rider position. The plan view shows the outline, including split noses.

1. **Start from a size** — Choose the model and width. Check the dimensions in the panel against the exact saddle you have. Check the selected rails and measured depth.
2. **Keep the fit point** — Use Saddle rail layout to review clamp position. Check the nose reference when switching between short, long and split designs.
3. **Check the whole bike** — Review the rider position and post insertion. If there is a saddle bag, inspect clearance at the lowered saddle and through rear travel.

> **Remember** — Deck shape is illustrative. Verify clamp limits, rail cross section, the manufacturer's permitted clamping area and the actual contact point.

<a name="topic-carrylesson"></a>

### Fit a pump or B-RAD mount

**Components → Cargo → Add accessory** · PDF p. 124 · [Contents](#contents)

Position a strapped load, tool keg, stuff sack or pump on existing or proposed bottle bosses. The dashed outline includes space for removal.

1. **Set the mounting face** — Choose a tube and face. Enter the size of your load. Locate the bottom relative to the first bolt and choose which end faces the top.
2. **Shift the load** — Choose a B-RAD base and change Load shift. The bolt centers stay put. Check the carrier, bolt access and removal path on the actual mount.
3. **Choose what to save** — Apply layout keeps a mock-up. Insert Bottle Bosses commits the selected preview or reuses a matching empty row. All previews is optional.

> **Remember** — The weight estimate counts installed loads. Enter payload in grams and check the selected hardware. Unweighed contents and cages need your input.

<a name="topic-baglesson"></a>

### Draw and save a custom bag

**Frame Bags → Shape** · PDF p. 125 · [Contents](#contents)

Open Bag designer practice. Juniper is a frame bag. Divide sits on the bar. Headwater fits both fork legs.

1. **Shape a panel** — Drag corners or handles and set depth in Dimensions. For a handlebar bag, draw from the front and use Side profile for a taper or sloped lid. Check steering and travel in 3D.
2. **Plan the build** — Drag the attachment dots along the tube. In Appearance, choose fabric, piping and zippers. Click the pull end first. Use My bags to keep a reusable copy.
3. **Share with a maker** — Use Export for a drawing, fit template or CAD. Choose which details and images to include. Apply bags saves the layout to this bike.

> **Remember** — Use a paper mock-up to check fit. Measure the 100 mm bar. Outlines show finished panels without seam allowances.

<a name="topic-bikelesson"></a>

### Export the bike to SolidCraft

**Export → CAD → SolidCraft · 3D bike (GLB)** · PDF p. 126 · [Contents](#contents)

Select the components that belong in a full-size display model. Open from the 3D view to start with the visible assembly.

1. **Choose the assembly** — Select a starting model. Clear Drivetrain to omit the whole group or expand a group and choose individual parts. Orbit to inspect the result.
2. **Check what leaves the drawing** — Review artwork, placed models and any optional local dropout contours. Exclude private shapes before sharing the file.
3. **Save GLB** — Open the saved assembly in SolidCraft. Check a known dimension and inspect the parts. Keep the original Velodraft design to edit the geometry.

> **Remember** — GLB contains display meshes. For separate frame tube solids choose 3D STEP. Review the shop drawings and actual parts before cutting.

<a name="topic-steplesson"></a>

### Export separate tube solids

**Export → CAD → SolidCraft · 3D STEP** · PDF p. 127 · [Contents](#contents)

Use STEP to bring the fixed frame, stays, custom fork tubes or a single member into another CAD design.

1. **Choose the stock** — Leave Hollow tubes enabled for walls and butt transitions. For a simple space check you can use outside solids.
2. **Review trims** — Leave Trim tube joints enabled for solved tube intersections. Read the warnings for square ends, missing receivers and unsupported cuts.
3. **Check the readback** — Wait for the preview. Compare the number of solids with the chosen members. Save STEP, open in CAD and confirm the shell width in millimeters.

> **Remember** — Each tube is a separate solid. Bends use sampled sections. Choose the 3D bike GLB for hardware, wheels and moving parts. A successful readback cannot verify a real miter.

<a name="chapter-14"></a>

## 14. Workshop and fit studies

<a name="topic-jigreadings"></a>

### Fit a welded front triangle

**Workshop → As built → Front welded** · PDF p. 128 · [Contents](#contents)

Compare the rear axle settings that preserve your head angle, BB drop or reach on a rigid frame.

1. **Identify the references** — In Fixture, check the jig, head face and zeros. On a head-vertical jig, S1 is the seat angle minus the head angle.
2. **Record the front end** — Enter the head and seat readings. Use Change ± for differences from the drawing. Leave unknowns blank.
3. **Compare the choices** — Select Keep head angle. Check both rear scales, the resulting reach and the fit errors. Compare Keep BB drop.

> **Remember** — Save readings keeps a partial set on this PC for the same saved bike and fixture. Save as new bike makes a separate drawing. Use Alignment table to measure physical head and seat lean, twist, rear offset, spacing and axle skew. Enter projected spans. Save dated inspections on this PC.

<a name="topic-shopinspection"></a>

### Check cut tubes or a built frame

**Workshop → As built → Build stage** · PDF p. 129 · [Contents](#contents)

Use the same joint references on the part and in the comparison. Keep the source drawing as the baseline.

1. **Before welding** — Choose As mitered. Enter a finished tip span, root span or center chord under Measured tubes. Include any fixed angles.
2. **After welding** — Choose As built. Record both ends of the frame. For a tilted jig, enter the actual clamping angle where requested.
3. **Read the errors** — Check each entered value against the fitted value. Resolve missing readings and holds. Keep a CSV or Report PDF.

> **Remember** — A finished bike gets an inspection only. A fitted length cannot tell you if both miters seat. Check clocking, contact, twist and spacing separately.

<a name="topic-trialbending"></a>

### Recover a partly bent blank

**Stays → Bender → Recover bends** · PDF p. 130 · [Contents](#contents)

Choose a bent rigid stay, top tube or down tube. If both ends are uncut, keep the original feed direction and reference edge. For a finished miter, feed from that end with the longest tip as zero.

1. **Measure the stock** — Record the developed blank length and completed bend count. Enter actual marks, relaxed angles, turns and radii. For a finished miter, enter the minimum straight your grip requires on each side of the remaining bends.
2. **Compare the trials** — Compare continuing as drawn with changing only future bends. Read both tip allowances, the span miss and any holds.
3. **Check both ends** — Confirm the actual end condition and stripe. Review the trial PDF or CSV. Save a new bike and regenerate only the cuts still to make. Never repeat a finished miter.

> **Remember** — This search explores a limited set of adjustments. Verify the first stripe, clamping room, die, springback and fit on offcuts before using new settings.

<a name="topic-partinspection"></a>

### Measure and section a model

**Design → 3D → Inspect** · PDF p. 131 · [Contents](#contents)

Look inside the model or measure the straight distance between two points on visible surfaces.

1. **Choose the part** — Click the part or choose Selected part. Use Isolate to remove other surfaces from the picking area.
2. **Measure a span** — Choose Measure and pick two points. Orbit to reach the far face. Check the selected parts and the change on each axis.
3. **Look inside** — Use Section and move the cutting plane. Reverse the visible side to check the opposite face. Restore the full view when done.

> **Remember** — Measurements follow the displayed triangles. Illustrations, simplified hardware and gaps between bodies can affect a pick. Use the dimensioned drawing for machining.

<a name="topic-hosetravel"></a>

### Check cable travel in 3D

**Cable routing → 3D travel** · PDF p. 132 · [Contents](#contents)

Set a hose guide in depth and check how much path length the model uses as the bike steers and compresses.

1. **Choose a service** — Select the front brake. Place a point on the fork in Side sketch. Choose Follow lower leg for a guide that moves with the axle.
2. **Inspect depth** — Switch to 3D travel. Select the blue point and use Set 3D depth. Positive values are toward the drive side.
3. **Sweep the poses** — Set steering and suspension positions. Try Longest sample. Compare the model with your available length and save a CSV.

> **Remember** — The longest sampled curve can miss intermediate poses. Check hose bend radius, fittings, steering lock and moving clearances on the actual bike.

<a name="topic-gradeframes"></a>

### Make a frame in several sizes

**Geometry → Frame family** · PDF p. 133 · [Contents](#contents)

Compare a size run against the current bike, then make independent drawings for the sizes that pass your checks.

1. **Choose the master** — Start with a saved bike and the intended riding setup. Select Frame family to see the size chart.
2. **Adjust one size** — Change its reach or another field. Watch which values follow the master and which remain fixed for this size.
3. **Review the results** — Open the checks for each size. Save a single size as a new bike, or use the ZIP for the available sizes and the CSV for comparison.

> **Remember** — A held size stays in the comparison and is left out of the bike files. Reopen each variant and recheck fit, stock, joint locations and clearances before printing.

<a name="topic-tworiders"></a>

### Lay out a tandem

**Geometry → Tandem layout** · PDF p. 134 · [Contents](#contents)

Start with a rigid rear triangle. Study a second bottom bracket, two riders and a timing drive independently of the single bike.

1. **Place the shells** — Set BB spacing X and review the height of the second shell. Compare the suggested frame layouts.
2. **Check both riders** — Turn on Riders. Set the captain and stoker measurements. Check post extension, cockpit clearance and crank phasing.
3. **Use a common datum** — Choose the shell that the jig will reference. Compare both sets of coordinates. Review timing centers, then export the study.

> **Remember** — Choose Fabrication to set tandem stock, define the second shell and resolve brace or lateral crossings. Review held ends in Checks. Shop files prints tandem cuts and wraps. Use the regular packet for the single-rider master.

<a name="topic-tubecolors"></a>

### Plan paint and transfers

**Finish → Paint & masking** · PDF p. 135 · [Contents](#contents)

Lay out color bands, splits and fades along the developed length of a tube. Use Complete bike to see the paint.

1. **Set the reference** — Choose a tube and add a layer. Pick end A or B, then set the distance and width. Check which end receives the color.
2. **Check the layers** — Move or duplicate the layer. For a stay, inspect the opposite side after copying. Compare the 2D and 3D views.
3. **Prepare transfers** — Open Print masks & decals. Read the placement or wrap status for each item. Check the scale on a plain-paper print first.

> **Remember** — Use full-size strips only on supported straight, constant round sections. Bent or shaped portions need a separate layout check on the actual tube.

<a name="topic-packingcheck"></a>

### Pack and remove a bottle

**Components → Cargo → Edit layout** · PDF p. 136 · [Contents](#contents)

Check a straight bottle pull on a mock-up before committing mounting holes. Compare loadouts using separate gear and contents weights.

1. **Set the loadout** — Choose Bike only, Empty or Packed. Enter the weight of an empty accessory separately from its contents.
2. **Test access** — Choose Edit layout and Check removal. Enter a test distance. Play the motion or move to the limit to inspect the first contact.
3. **Keep hardware separate** — Move the bottle and retest. Use Insert Bottle Bosses only after checking the proposed holes. Check the drawing again.

> **Remember** — A side-entry cage or angled pull needs a physical trial. In Frame Bags, use Attachments for mirrored handlebar wraps and the minimum separation along a support.

<a name="topic-deskprefs"></a>

### Set up the workspace

**Settings → Appearance and shortcuts** · PDF p. 137 · [Contents](#contents)

Choose an interface theme, set keys for common workshop pages and keep frequently used components easy to find.

1. **Choose a theme** — Select Light, Dark or Windows. Check the controls and charts. The drawing and printable pages keep their original colors.
2. **Change a shortcut** — Open Keyboard shortcuts. Select an action and press a key. Clear an existing assignment before reusing its key.
3. **Keep preferred parts** — Star a component near its selector. Search for Favorite components or Recent components to return to the list.

> **Remember** — These choices stay on this PC. Ctrl+K opens search. Use Ctrl+Shift+K for feedback, including from a dialog. Review the screenshot and optional screen details before sending.

Continue with [connecting your AI](connect-ai.md), [tested practice tasks](ai-start.md) or the [tool directory](mcp-tools.md).
