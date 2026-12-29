# Custom dropouts and yokes

[Sidewinder BB fit](#fit-a-sidewinder-to-the-bb) · [Trace an arc](#trace-a-round-hood) · [Measure a joint](#measure-a-plug-or-socket) · [Print at 1:1](#print-a-full-size-hardware-check) · [Locate a part](framebuilders-guide.md#topic-hardwarepoints) · [Land a stay](framebuilders-guide.md#topic-hardwarefit) · [Plug or socket](framebuilders-guide.md#topic-hardwareends) · [AI workflow](#ai-workflow)

In a **hardtail** open **Stays → Joints → Hardware fit**. End **A** is the dropout. End **B** on a chainstay is the yoke when enabled. Select **Chainstay A**, **Seatstay A** or **Yoke B**, then **Drive** or **Non-drive**. You can work from dimensions alone. To locate the part from CAD first, open **Stays → Joints → Locate hardware points**.

| What the tube meets | Choose | What to measure | What changes |
|---|---|---|---|
| A curved flange | Hood | Cylinder OD or twice its radius, center, usable width, wall, arc and clock | A fishmouth follows the actual terminal straight. The saw matches the measured cylinder diameter. |
| A male spigot | Plug | OD, length from shoulder to tip, shoulder gap and axis | A square tube slides over the plug. The tightest bore along the overlap limits the fit. |
| A female counterbore | Socket | Bore ID, wall, usable depth to the stop, bottom gap and axis | A square tube slides inside the bore. The largest outside section along the overlap limits the fit. |
| A construction center | Point only | Three coordinates for the stay end | Lays out a centerline. A point alone supplies no joining surface. |

## Fit a Sidewinder to the BB

Use a copy of the bike for the first trial. In **Frame → Yokes**, pick the model. Turn on **Use two yokes** for separate drive and non-drive arms on a reversible part. V19 fits the drive side only. Check the preview before choosing **Use yoke**. To change just the number of arms later, choose **Apply layout**. The previous contacts are retained when you switch back.

![A pair of V9 arms with separate BB seats and parallel plug ends](images/sidewinder-v9.png)

1. Open **Inspect in 3D → Top**. Turn **Show BB** on and **Show stays** off. The curved end bears on the shell. The two plugs point rearward, each square to the BB spindle. A bend in a chainstay cannot turn the machined end of a stock yoke.
2. Switch to **Side**. The arm can rotate about the spindle. A new selection locks the initial pitch at the BB. In **Fit yoke to stays → Yoke B**, use **Lock yoke to BB** and **Rearward pitch** to compare against the fixture. An older drawing may still follow the stay. Check the setting on each arm.
3. Measure the shell **outside diameter** at the joint. For a stock pre-mitered arm, set **F · front to BB** to zero. **X + F** locates the shoulder along the selected axis. **Z** measures outward from the frame center plane. Verify both and the rise. On V19, the plug centerline passes 6 mm below the BB center in the local yoke plane.
4. For a finished V18 or a part you have re-cut, turn on **Measured BB miter** and enter the diameter actually cut. Recheck the shoulder position. Changing the frame shell later keeps that measurement. Check **Copy this joint across** before entering different cuts on drive and non-drive arms.
5. Turn **Show stays** on or use **Position** in Hardware fit. The green dashed line follows the plug, the tinted tube follows the stay. Compare **Plug axis** with **Into stay**. Zero splay is square to the spindle in plan. A difference means the last straight approaches at an angle. Check the actual bend and dropout landing. Reserve **Override plug axis** for a measured modification.
6. Confirm shoulder to tip, tube ID, straight length, stop gap and clearance on the hardware. **Trial PDF** shows the two axes in section. The **1:1 check** draws the web dashed for orientation. Use solid interfaces and the scale bars to check placement. The web illustration is unsuitable as a machining template.

![V19 with its offset plug axis and the curved cut on the BB](images/sidewinder-v19.png)

### Sidewinder starting dimensions

All dimensions are in millimeters. Shoulder run is the distance from BB center along the plug direction, excluding the projecting plug. Values are starting references from the linked product information and available solid models. Confirm the revision in your hands. An imported drawing keeps its saved shoulder positions.

| Model | Shell cut OD | Shoulder run | Stay OD | Plug OD × projection |
| --- | ---: | ---: | ---: | ---: |
| [V9](https://cobraframebuilding.com/product/sidewinder-single-side-chainstay-yoke-v9/) | 38.1 | 95 | 19 | 17.15 × 6 |
| [V10](https://cobraframebuilding.com/product/sidewinder-v10-single-side-chainstay-yoke-titanium/) | 38.1 | 95 | 22.2 | 20.32 × 6 |
| [V11](https://cobraframebuilding.com/product/sidewinder-v11-single-side-chainstay-yoke-titanium/) | 50.8 | 101.35 | 22.2 | 20.32 × 6 |
| [V12](https://cobraframebuilding.com/product/sidewinder-single-side-chainstay-2-miter-yoke-v12/) | 50.8 | Measure | 19 | 17.1 × measure |
| [V16](https://cobraframebuilding.com/product/sidewinder-v16-single-side-gravel-chainstay-yoke-1-5-miter-4130-steel/) | 38.1 | 116 | 19 | 17.15 × 6 |
| [V17](https://cobraframebuilding.com/product/sidewinder-v17-single-side-gravel-chainstay-yoke-2-miter-4130-steel/) | 50.8 | 122.35 | 19 | 17.15 × 6 |
| [V18](https://cobraframebuilding.com/product/sidewinder-v18-single-side-gravel-chainstay-yoke-no-pre-miter-4130-steel/) | Uncut | 99.488 blank length | 19 | 17.15 × 6 |
| [V19](https://cobraframebuilding.com/product/sidewinder-v19-single-side-chainstay-yoke-offset-1-5-miter-4130-steel/) | 38.1 | 95 | 19 | 17.15 × 6 |

V12 uses the bike's existing shoulder position. Its profile is an estimate. V18 starts with a flat end. Measure the finished cut and locate the part before confirming fit. For a nominal 50.8 mm cut on a 50 mm shell, the app reports the difference and holds the fit for review. Changing the displayed shell size alone cannot verify the real joint.

For an older imported drawing with saved points and no joint definitions, **Use imported references** in **Hardware fit** can add draft plugs at the existing locations. Compare drive and non-drive separately, especially if the source used two individual yokes. Keep the draft flag until the physical part and the fitted stay agree.

## Trace a round hood

Open **Stays → Joints → Locate hardware points**. Choose **Try a round hood** for the blue and orange exercise or open [Round-hood-tracing.dxf](../packaging/Round-hood-tracing.dxf) from **Samples**. The example has two separate 36 mm outer surfaces. These are training dimensions.

1. Set the direction of the front wheel. Verify millimeters or mark both ends of a known distance. Click the center of the axle bore at the left. Set the slot position on the bike to match the drawing.
2. Choose **Trace a hood → Chainstay**. For DXF, click the lower **outer** arc or select it in **DXF arc**. The outer diameter should read 36 mm. Selecting the 32 mm inner edge would give the wrong saw. To pick by hand, click one end, a point along the outside and the opposite end. Hold Alt for a free pick. The middle point determines which way around the arc runs.
3. If the diameter is known, select **Hold a known diameter**. This uses the two endpoints and the middle witness to choose a circle of that diameter. Check **Center moved** and **Largest miss**. Up to 29 extra points test the edge without changing the circle. A chord longer than the specified diameter cannot fit.
4. For the practice chainstay enter 28 mm usable width, 2 mm wall and −23 mm inner edge. This places the inner edge 23 mm toward the wheel from the hub face. **Through center** starts the stay through the cylinder center at mid-width. **Keep points** preserves existing construction coordinates and depth.
5. Click **Use traced hood**. Use **Place on arc** or **Center** in the chainstay row. Recheck the actual landing, width and arc margins and any red marks. Repeat for the upper seatstay hood. Choose **Both** only when both stays meet the same cylinder.
6. Use **Apply & review fit** to inspect the draft before accepting measurements. The source drawing and pick history stay local to the measuring window. Save a copy of the source yourself for later comparison.

![An exact DXF outer arc and calibrated axle reference](images/traceHood.png)

The **DSO-22** shortcut fills the nominal 34.925 mm diameter, 22 mm width and 2 mm wall. Measure the arc endpoints, depth and actual available material independently. Changing a slider position requires checking the axle datum against the source view again.

### Flat DXF scope

Use a text DXF up to 4 MB, with the installed side view in model space. Verify the file unit hint against a second known dimension or calibrate two points manually. Use LINE, CIRCLE, ARC, LWPOLYLINE and ordinary 2D POLYLINE geometry. A curved polyline segment can turn either way, including more than half a circle. Check the import notes. Explode blocks and flatten tilted geometry in your CAD program if needed. Paper space, hidden layers, annotations and unsupported entities can be left out. Binary DXF and DWG require conversion first.

The reader follows Autodesk’s [arc angle and plane convention](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-0B14D8F1-0EBA-44BF-9108-57D8CE614BC8.htm), [vertex bulge definition](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-0741E831-599E-4CBF-91E1-8ADBCFD6556D.htm), [lightweight polyline fields](https://help.autodesk.com/cloudhelp/2020/ENU/AutoCAD-DXF/files/GUID-748FC305-F3F2-4F74-825A-61F04D757A50.htm) and [drawing units](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-DXF/files/GUID-A85E8E67-27CD-4C59-BE61-4DC9FADBE74A.htm).

## Measure a plug or socket

For a dropout choose the stay first. For a yoke select **Chainstay yoke**. In the built-in **Try a socket** exercise, click the BB bore center on the right, select **Measure plug or socket**, then pick the blue and orange centers.

| Joint | First point | Second point | Diameter | Where the cut is |
|---|---|---|---|---|
| Plug | Shoulder | Tip | Outside of plug | Shoulder toward tip by the stop gap |
| Socket | Mouth | Bottom | Inside of bore | Bottom back toward mouth by the stop gap |

Type exact forward and up dimensions in the table. Enter the diameter from the part or choose **Pick diameter on drawing** and mark opposite straight edges. The perpendicular distance across the centerline is used even when the two picks are staggered. Bevels and perspective change the apparent width. For a socket, measure wall thickness separately.

A side view cannot give sideways depth. Use **Across the bike** to tell the app whether the second point is in the same plane, closer to the center or farther out. Enter the actual sideways change, or edit the second lateral coordinate. On a dropout, **In from face** is positive toward the wheel. On a yoke, **From center** is positive outward. **Swap** exchanges both centers including their lateral coordinates.

The practice plug is 17.938 mm long in the side view and 18 mm on axis. The practice socket shows 13.952 mm in projection and is 14 mm deep. In each case true length is the square root of projected length squared plus sideways change squared. Compare the cut center with the first and second points. **Use measured plug** or **Use measured socket** stages the measurement. Check for any existing joint it will replace. A measured yoke is fixed to the BB. Check both hands in Hardware fit before confirming.

![Edit mouth and bottom coordinates and inspect the physical cut center](images/traceJoint.png)

## Move a stay sideways

Choose **Hardware fit → Top**. The front wheel points right and the shaded axle indicates the wheel side. Drag **C** for the chainstay or **S** for the seatstay. If the projections overlap, drag the labeled boxes on the right. This changes only lateral depth. **Ref** is the construction point. **Land** is the centerline intersection with the hood. **Cut** is the center of a square tube end. These readings can differ.

![Move references in from the hub face and inspect both landings](images/hardwareTop.png)

With two plug or socket ends on one dropout, **Tube pair** checks the two first straights from their physical cuts. It covers the engagement plus up to 25 mm, limited by available straight length. A separating plane gives a conservative lower bound on the gap. A red X identifies a point inside both modeled round tube walls. Both stays are held. The two distances locate that point along each tube. If the straight sections cannot be separated and no overlap is proven, check the fit manually. Oval and formed stock get outer bounds only. Near tangencies can fall between samples.

This local check excludes the remaining tubes, hardware body, welds and tool access. For two stays on the same hood, check the unrolled footprints and neighbor gap in **Map**. Different hoods still need an independent assembly check.

## Print a full-size hardware check

In **Hardware fit**, **1:1 check** prints the current trial without applying it. For an applied design choose **Export → Hardware checks · 1:1** or include that section in a workshop packet. **Trial PDF** and **Dropouts & yokes** contain the dimensions and section views.

- Print at actual size. Verify 100 mm horizontally and 50 mm vertically. If tiled, match the crosses. Keep both scale checks with the drawing.
- Set the part outside face up. The drive side has the front to the right. The non-drive view is mirrored, with the front to the left. The top view always has the front to the right.
- Match the axle and hub face, or BB and frame center plane. Check the insert position. The ring is a reference or face and the dot is the actual landing or cut. The sheet shows measured interfaces. Sidewinder arms also include a dashed outline for orientation. Use it to compare placement only.

| Example | Letter | A4 |
|---|---|---|
| Hood and plug | [Four pages](https://github.com/RedOctober357/velodraft/releases/download/v1.5.0/Hood-check-Letter.pdf) | [Four pages](https://github.com/RedOctober357/velodraft/releases/download/v1.5.0/Hood-check-A4.pdf) |
| Hood and socket | [Four pages](https://github.com/RedOctober357/velodraft/releases/download/v1.5.0/Socket-check-Letter.pdf) | [Four pages](https://github.com/RedOctober357/velodraft/releases/download/v1.5.0/Socket-check-A4.pdf) |

## Try the fitted examples

1. Press **Ctrl+K**, type **Hood practice** and press **Enter**. Save a working copy with **Ctrl+Shift+S**. Both example bikes have bent seatstays on a shared hood. Their 36 mm hood and 40 mm BB bore are synthetic training geometry.
2. Open **Hardware fit → Seatstay A → 3D landing**. Click the green area. Change **Angle on hood** to move around the radius or **Landing out from hub** to move across the width. The dropout body stays put. On the **Map** view you can also drag C or S, or click on the unrolled surface.
3. Read **Footprint**, the edge and arc margins and the gap to the other stay. Set your required **Minimum edge margin**. **Find a centered landing** searches for a better minimum clearance while holding the other stay fixed. Check both stays again. This search is not a guarantee of a global optimum.
4. Choose **Chainstay A → Match yoke axis**. With the yoke locked to the BB and its axis fixed, the solver moves the dropout landing while retaining the bend schedule. If the fixed axis misses the usable pad, revise the hardware position or bends. Centering the footprint and matching a fixed yoke are different trials.
5. Compare **Path now**, **Trial path** and **Tip to tip**. Check the actual tube and all contact limits. Confirm measured ends only after review. **Trial PDF** prints the current trial including draft warnings. Apply the layout in one edit or cancel it. For the applied design choose **Export → Dropouts & yokes** or include hardware in the shop packet.

![Pick a point on the shared hood and inspect the two stay footprints](images/hardwareFit.png)

The hood check traces 720 samples around the cutting edge. Width is measured from the inner to the outer edge. The arc margin measures distance along the cylinder to the nearer arc end. Different stays on the same cylinder can fit the two boundaries individually and still overlap each other. The neighbor check uses both outlines on the unrolled surface, including across the angular seam. Different cylinders, welds and arbitrary nearby solids need separate review.

## Understand the two square joints

Open **Socket practice → Stays → Joints → Hardware fit → Yoke B → Section**. The example bore measures 19.20 mm for a 19.00 mm round tube. The 0.20 mm difference is **on diameter**, giving 0.10 mm per side when concentric. Compare **Hood practice**, where a 17.04 mm plug enters a nominal 17.20 mm bore. These numbers explain the drawing. Choose the fit for the real part independently.

![Socket depth, physical cut, stop and axis in section](images/hardwareEnds.png)

- **Picked point** tells the solver what your coordinates mean. Choose **Square cut** to leave the existing cut plane fixed and infer the part position. Choose **Plug shoulder** or **Socket mouth** to fix the part and move the tube cut.
- A 14 mm socket with a 0.20 mm gap takes 13.80 mm of tube past its mouth. A plug of the same length and gap puts the cut 0.20 mm away from the shoulder with 13.80 mm of plug inside. The example assumes square end faces and straight cylindrical engagement.
- Enter the actual stop gap, dimensions and, when available, the limiting measured tube ID or OD. Check the straight available after any opposing overlap or miter. Butt changes and section transitions in the overlap count. A round envelope for shaped stock can only screen the fit.
- **Fixed hardware axis** measures from the part into the tube. Elevation is from forward at A, rearward at B. Splay is positive outward on either side. A reversed axis can point 180° away from the stay. Correct which end is the shoulder or mouth. Changing the hardware axis to match the stay edits the assumption and cannot rotate a machined seat.
- Inspect **Notching → 3D cutaway**. Compare the fitted, cutaway and separated views. These ends have no hole saw, wrap or miter angle. A missing diameter, insufficient straight, bad bend or unresolved axis holds the affected shop outputs. Check the opposite end and stock before treating any length as a cut instruction.

## Use an imported drawing

Open a copy of a source drawing. In **Hardware fit**, choose **Use imported references** when offered. The importer adds provisional interfaces only where the drawing has an unassigned end. It keeps the existing points, inclinations, tube specifications and defined contacts. An active socket source supplies initial depth and wall. Verify the actual bore. To deliberately start over, choose a hardware preset. A preset replaces the associated positions.

The C and S coordinates locate the chainstay and seatstay. The hub seating face sets the lateral reference. In this editor X is forward and Y is up in the dropout body. On a slider X follows the slot. Positive Z points outward on each hand. In the point picker, positive **inset** points inward. Check the insert, axle position and which face the measurement starts from.

| Starting point | Nominal values in mm | Still required |
|---|---|---|
| [Strato DSO-22](https://stratocycles.com/products/strato-dso-22-dropouts) | C (44, −13, 19), S (45, 17, 18) in the body frame. 20 travel, 22 usable width, 90° arc, 2 wall. 1 3/8″ saw, equivalent to 34.925 mm. | Check the insert and slot datums. Cylinder center, lateral bounds and midpoint clock are estimates. Confirm the actual surface and both landings. |
| [Strato MTB yoke](https://stratocycles.com/products/strato-mtb-yoke) | X 95.583, Z 48, F = (shell OD − 38.1) ÷ 2 | Plug OD, projection, actual axis and shoulder position for your version. |
| [Strato Gravel yoke](https://stratocycles.com/products/strato-gravel-yoke) | X 107.88, Z 41, F = (shell OD − 38.1) ÷ 2 | The same measurements on the actual gravel part. |

The C/S and X/Z positions are initial layout references. Manufacturer pages describe the hood and tube compatibility. The 19 mm × 0.9 mm tubing callout on the yokes supplies neither the actual plug OD nor the engagement length. Zero plug OD or engagement means unknown in the starter. No listed part is treated as a confirmed fit.

## Set the yoke BB offset

For Strato, [Follow BB OD](starters-and-workshop.md#follow-the-bb-shell) calculates F from the actual shell diameter. **Yoke clearance** checks the modeled arms and bridge. Disable tracking to keep a custom F when changing the OD.

1. In **Frame → Yokes**, choose the actual yoke. On a saved bike, keep the installed model to retain your measurements. You can also reach **BB offset (F)** in **Stays → Joints** or the yoke end of **Hardware fit**.
2. Enter the offset and press Enter. A positive number moves the shoulder toward the rear axle along the yoke axis. A negative number moves it back toward the BB. **Zero offset** returns to the original front reference. Each entry replaces the previous value.
3. Check **BB to shoulder**. This is the distance along the axis, equal to the base length X plus F. It can differ from a horizontal dimension when the yoke is pitched. Z measures out from the bike center plane. Changing F leaves X, Z and the shell size alone.
4. Check **Fit yoke to stays → Position** and the stay hardware sheet. Recheck the available straight, plug engagement and measured axis before using the new stay lengths. Print fresh sheets after a change.

[![Hardware fit with a Strato yoke in plan and side view, F at +6.35 mm and both stay lengths](images/strato-yoke-fit.png)](images/strato-yoke-fit.png)

[See the same setting under the yoke selector](images/strato-offset.png).

### Worked example

A Strato MTB at X = 95.583 mm with F = +6.35 mm (¼ in) places the shoulder at 101.933 mm, displayed as 101.93 mm at two decimals. The Gravel starting distance is 107.88 + 6.35 = 114.23 mm. These are editable layout examples. A change from 38.1 to 50.8 mm outside diameter adds 6.35 mm to the radius. Measure the actual part and shell. The BSA 73 shell preset starts at 40 mm OD, giving +0.95 mm. A 50 mm OD gives +5.95 mm. Shell width and thread name alone cannot establish F.

**Previously saved drawing** — Check the distance first. If you already included 6.35 mm in the length, keep that distance. Adding it a second time would shorten the stay again. Opening an older bike preserves its placement. With **Follow BB OD** on, an OD change replaces any manual F. Turn tracking off before changing diameter if you need the saved F. An imported yoke with an unrecorded shell can show “Imported.”

**Separate arms** — Split the left and right yoke geometry to edit each side independently. A drive-only yoke leaves the other stay on the BB. Lock the yoke to the BB to set pitch independently of the stays. Check pitch and the separate rise when registering a part. A hand-registered mesh keeps its BB placement when you move the design point. Recheck its registration and the actual miter.

## Pick surfaces on STEP parts

The Windows package contains three practice models under **Samples**. In **Locate hardware points**, open one at a time. The practice parts use XY, with +X forward and +Y up. Choose the listed feature from **STEP cylinder**, then assign its role. Check that the origin, front wheel direction and depth correspond to your part.

| Practice STEP file | Registration | Contact |
|---|---|---|
| Practice hood.step | Use the 12 mm bore as axle center. With the inner datum, set **Datum from hub** to −14 mm. | Pick the 36 mm outer cylinder, width 25. Assign it to both stays. |
| Practice plug yoke.step | Choose **Chainstay yoke**. Set the BB center on the 40 mm bore. Use the complete yoke, mid-depth on the center plane. | Pick the outer Ø17.04 projection on the positive Z side. Select the end at the shoulder, close to the BB. |
| Practice socket yoke.step | Use the same BB and complete yoke references. | Choose the Ø19.20 bore on the positive Z side. Put the mouth at the end toward the axle. The practice wall is 1.90 mm. |

Verify the yoke shoulder or mouth at 96 mm behind the BB, 12 mm up and 48 mm out. In the examples the yoke is locked at zero pitch. If the arrow points through the body correct the shoulder or mouth. Check real wall thickness independently. Partial cylinders, slots, counterbores and fillets can make a highlighted surface larger than the available material.

Use **Keep 3D model** to embed a triangle copy and **Preview in 3D** to inspect it. Check the scale and side, then **Apply & review fit**. For other dimensions and drawings see the point workflow below.

![A practice dropout with the axle and both stay centers marked](images/hardwarePoints.png)

## Try the dropout example

1. Open **Pine Ridge 29** and save a working copy. Choose **Try a practice dropout**. Leave **Front →** and **Use SVG page size** on for this drawing.
2. Pick the axle center at left, then the chainstay at lower right and seatstay at upper right. Each target has a crosshair. The labels **0**, **C** and **S** identify the picked centers. SVG circles and ellipses snap at their centers within ten screen pixels. Hold **Alt** for a free pick. Use the zoom controls and scroll at higher magnifications.
3. In millimeters the chainstay should be **27 forward, 3 down**. The seatstay should be **13 forward, 23 up**. Edit the **Forward** and **Up** numbers in the table to use exact dimensions. Pick a label to move a point or use its trash icon to leave that stay unchanged.
4. Try **−3.25 mm** for the chainstay inset and **1.25 mm** for the seatstay inset. Inset measures from the hub face toward the bike center. A negative value goes outward. On a 148 mm hub these examples put the centers 77.25 and 72.75 mm from the center plane. Enter measured offsets for actual parts.
5. Compare centerline lengths before and after. This is the length along the tube path. Find the finished tips and stock allowance under **Tube lengths**. Check the scope in the lower left. Mirrored stays change together. For a different left dropout, first enable **Independent left stays** in **Joints**, select **Left · non-drive** and repeat with the appropriate drawing.
6. Confirm the scale, side and depth. Choose **Apply points**. If the solver reports a conflict, **Apply as layout** lets you adjust other design inputs next. Clear every outstanding issue and inspect both joints before making shop sheets. **Ctrl+Z** restores both previous points.

A flange on a changed dropout end goes back to draft for a fresh contact check. Use **A · Dropout → Dropout flange** to enter the measured round seating surface, width, thickness and usable arc. Marking a stay center does not establish where its edge contacts the flange. On a sliding dropout the stay point is relative to the current axle. The flange uses the fixed body datum. Match the axle position in both drawings.

## Register a yoke point without a model

Select **Chainstay yoke**. Pick the center of the BB, then the center of the chainstay socket at its joint. Enter **From center plane** as the positive lateral distance. With the practice drawing expect **108 mm behind the BB and 10 mm up**. The fitted length and rise use the stay axis and include the existing **Rise at BB** setting. Check them again if you change the axle or dropout.

Shared yoke settings apply to both chainstays unless **Drive side only** is on. Split the yoke to enter separate positions. With independent stays, the selected side sets the length and rise. The other side uses those values on its own axis. A drive-only yoke always uses the drive side. Review the gap to the tire, chain, chainring and crank. Open **Hardware fit → Yoke B** to specify the actual plug or socket. An arbitrary machined surface cannot be used as a miter.

## Bring a reference from CAD

| Source | Preparation |
| --- | --- |
| STL or OBJ | Use a single part or a registered assembly. Choose the horizontal and vertical axes that show the hardware as installed. **Invert up** changes the model's vertical direction. **Front →** or **← Front** identifies the bike's forward direction. Recheck scale after changing axes. |
| Outlined SVG | Keep visible geometry as simple vector paths, circles and ellipses. Convert labels to outlines or remove them. Verify any physical page size shown in the app. |
| PNG, JPEG or WebP | Export a flat side view without perspective. Include two identifiable points a known distance apart. Avoid oblique camera photos. |
| STEP or STP | Keep the local occt-wasm.wasm beside Velodraft.exe. Use the CAD unit scale and verify a second known distance. |
| DXF | Use a flat text [model-space view](#flat-dxf-scope), with the correct units and the arc outside edges visible. |
| PDF | Export a supported side view or mesh first. Keep the axle or BB origin visible. |

- Choose **1 model unit = 1 mm** only after checking units and the displayed overall size. Otherwise type **Known distance** in millimeters and pick both ends of that span. A long reference reduces sensitivity to click position. Check a second dimension independently.
- STL accepts binary or ordinary ASCII facets. OBJ uses vertex positions and triangle or quad faces, including relative indices. Materials and external files are ignored. Export triangles for complex faces. The import limits are 16 MB and 200,000 triangles, 512 KiB for static SVG and 12 MB for an image. Simplify dense meshes before importing.

### What stays with the drawing

- **Keep 3D model** is off by default. Turning it on saves a normalized triangle copy inside the .velo file. File names, paths, STEP feature trees, colors and OBJ materials are omitted. Anyone who receives the file can recover the stored geometry. Remove confidential parts before sending a project. Hiding a model keeps it in the file.
- The maximum is 200,000 triangles per part and 350,000 retained triangles in the whole drawing. For STEP use a complete plain-text file up to 16 MB. The local importer stops after 45 seconds and lists up to 384 cylindrical faces before joining compatible fragments. For a large assembly, export the one part you are locating.
- **Placed hardware** controls visibility, translation, rotation and depth direction of each reference. These edits move the reference alone. Correct stay dimensions in **Hardware fit**. A hidden model is omitted from the comparison. The hardtail data remains stored while a suspension layout is active. Use **Suspension → Arms** for moving members.
- The side illustration and line drawing use projected outlines. The 3D view shows the actual retained triangles. A visible reference can be compared to 720 hood-edge samples or five rings of 96 samples on a plug or socket. The check looks up to 0.15 mm along the local surface normal for a nearby face. Check interrupted surfaces and coarse facets. It may miss thin features between samples. This is a model comparison, separate from fit tolerance, tool access and structural assessment.
- Purple marks in the landing view indicate samples without a matching face. Hardware sheets repeat the warning. Hidden, missing or overly complex models cannot clear the measured contact. Verify the real surface even when every sample matches.

## Reuse hardware

In **Library → My presets** choose **Dropout pair**, **Chainstay yoke** or **Stay set**. Use a name that includes the part revision. The first two keep the opposite end on the destination bike. A stay set also brings the stay profiles and bends. Check which hand and slider position apply.

**Store model with preset** keeps an optional copy in the local hardware library. On the destination bike **Include saved model** starts off. Choose it if you want the triangles too. Review every contact again, including the opposite leg and any asymmetric dimensions. **Ctrl+Z** undoes the transfer.

## AI workflow

RC21 includes two read-only measurement previews. Start with a private copy. For calibrated side points, call [trace_hood](mcp-tools.md#trace_hood) and check the fitted body coordinates against the measured loss at each witness. At a slot, use the actual insert position. For two 3D centers, use [trace_joint](mcp-tools.md#trace_joint). This tool accepts coordinates in millimeters. The AI host reads the source drawing or obtains the measurements from the builder.

For example, a yoke shoulder at (−96, 12, 48) and plug tip at (−108, 16, 51) give a length of 13 mm. A 0.25 mm gap leaves 12.75 mm of engagement. The shoulder is 96 mm behind the BB. This is an independent arithmetic example, separate from the 18 mm practice part.

Inspect the returned hand scope, replacement list and draft patch. A positive Z is outward from the hub face at A or outward from the frame center at B on either hand. The editor's **In from face** field uses the opposite sign. For two square ends inspect the optional `pair` result in `hardware_fit`. A `point` indicates tube wall overlap and both distances are measured along the straight from the respective cuts. A `gapBound` is a lower bound for the reported spans only. If neither is available, flag the pair for review.

Use `get_design` with `{"group":"stayJoints"}` to read both arrays and any source socket measurements. Ask `hardware_fit` with `{}` to see the current state. Check `referenceA` and `referenceB` against the resulting `a` and `b`. A draft can have a developed length while its tip span is withheld.

For a hardtail with an existing shared round hood, try one of these **separate** `hardware_fit` requests. No design data changes until you preview and apply the returned patch.

```json
{"landing":{"id":"ss","center":true}}
```

```json
{"landing":{"id":"cs","angle":-20,"out":1.5,"back":12}}
```

```json
{"landing":{"id":"cs","matchYoke":true}}
```

The last request needs a locked yoke with a defined axis. `back` locates the construction point behind the physical landing along the first straight. Inspect `hood.fit.coverage`, `edge`, `arcMargin` in degrees, `neighbor`, form, `fits` and `issues`. Trials do not include a mesh comparison. Live AI sharing omits retained reference triangles. The desktop retains the local model while reviewing dimensional proposals.

For a fresh hardtail without other joints, these `preview_changes` arguments try two example plug shoulders. They are deliberately drafts. Use measured values for real parts.

```json
{
  "patch": {
    "g": {
      "yoke": true, "yokeFixed": true, "yokePitch": 0,
      "yokeLength": 96, "yokeOffset": 0, "yokeRise": 12, "yokeWidth": 48
    },
    "stayJoints": [
      {"id":"cs","end":"B","kind":"plug","datum":"part","diameter":17.04,"depth":18,"gap":0,"draft":true},
      {"id":"csL","end":"B","kind":"plug","datum":"part","diameter":17.04,"depth":18,"gap":0,"draft":true}
    ]
  }
}
```

Use `datum:"cut"` when a point is already the physical cut. A measured axis is `{"elevation":7.5,"splay":4.75}` in degrees. Omitting the axis follows the solved straight. For a socket, `diameter` means bore ID. Also supply `wall`. `tubeLimit` can tighten the calculated tube limit. Arrays replace previous rows, so merge with existing `stayJoints` and `hoods` by ID and end. Keep unrelated entries. Do not set a measurement confirmation on the builder's behalf.

### Set construction points only

Use `read_open_bike` for an explicitly shared design or `load_project` for a saved copy. The following `preview_changes` request reproduces the practice coordinates for a mirrored pair on a hardtail with no saved flanges. Check dimensions with the builder. Do not send private part drawings to an external service without permission.

```json
{
  "patch": {
    "g": {
      "csEndX": 27, "csEndY": -3, "csInset": -3.25,
      "ssEndX": 13, "ssEndY": 23, "ssInset": 1.25
    }
  },
  "tube": "cs",
  "workshop": true
}
```

For independent left points use `leftCsX`, `leftCsY`, `leftCsInset` and their `leftSs` counterparts. For a yoke read `csShift` first, then review `yoke`, `yokeDs`, `yokeLength`, `yokeRise` and `yokeWidth`. Only use lengths and offsets in the correct basis. An image-space X coordinate is not a yoke length.

Review existing `hoods` before changing ends. If present, preserve the entire array and mark affected entries `draft: true` in the preview. Arrays replace all rows. Use `preview_flange` with measured data to review the available arc. Recheck bends and clearances on both sides, then apply the approved changes to the private copy using `patch_design`. See [the review process](ai-start.md) before offering changes back to the desktop.
