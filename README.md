# Velodraft

Design a bicycle, check how the parts fit and take the same measurements to the bench. Velodraft is an independent Windows application for framebuilders. It runs locally and imports measurements from supported drawings.

**[Download 1.6.0 for Windows 11 x64](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-1.6.0-Windows-x64.zip)** · [Illustrated guide PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-Quick-Start-1.6.0.pdf) · [All releases](https://github.com/RedOctober357/velodraft/releases)

**[Start here](docs/README.md)** · [135 workshop lessons](docs/framebuilders-guide.md) · [Bikes and components](docs/standards.md) · [Coverage and limitations](docs/coverage.md) · [Changelog and reprints](CHANGELOG.md) · [Roadmap](docs/roadmap.md)

## New in 1.6.0

**[Try six workshop exercises](docs/workshop-practice.md)** · [Download the five practice bikes and shop files](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-workshop-1.6.0.zip) · [Upgrade notes](docs/updates.md#updating-to-160) · [Test record](docs/reviews/1.6.0.md)

| At the bench | Where to start |
| --- | --- |
| One end is already mitered. Can this tube still fit? | [Stays → Bender → Recover bends](docs/as-built.md#recover-a-blank-with-one-finished-miter). Choose A or B to preserve the existing contour. Check grip and stock at the open end. |
| The rear spacing is right but the axle sits to one side. | [As built → Alignment table](docs/as-built.md#check-frame-alignment). Compare head and seat lean, rear center, yaw and height on two dates. |
| I need both bottom brackets on my tandem setup sheet. | [Geometry → Tandem layout → Fabrication](docs/tandems.md#fabricate-the-two-bays). Choose the reference shell, inspect the tubing, then print the cut list, mill setups and full-size wraps. |
| The bridge moves with the lower link. | [Yoke clearance](docs/suspension.md#attach-a-yoke-to-the-assembly). Attach the yoke at a pivot and follow it through travel. |
| I want to keep this measurement with the drawing. | [3D → Inspect → Measure](docs/drawing-studio.md#measure-in-the-3d-model). Name it and save. The label hides when a surface needs a new pick. |
| I want to compare two suspension calculations. | [Suspension → Check data → X3 worksheet](docs/x3-checks.md). Export a picture with point coordinates and record independent readings. See where the published comparisons agree and where they differ. |

[![The Two Pines tandem in Fabrication with the rear diagonal selected and the stoker shell at zero](docs/images/tandem-fabrication.png)](docs/workshop-practice.md#3-set-up-a-tandem)

## New in 1.5.0

**Start with a kids’ frame.** In **New bike → Frame type**, choose **Kids · 12″ balance** or **Kids · 16″ hardtail**. Search **Dirt Hero** or **Early Rider Charger** with **Ctrl+K**. [Download both editable bikes, drawings and 3D models](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-starters-1.6.0.zip). [See the dimensions, references and estimates](docs/starters-and-workshop.md#start-a-kids-bike).

| [12-inch balance bike](docs/images/balance12.png) | [16-inch hardtail](docs/images/charger16.png) |
| --- | --- |
| ![Balance bike with rear disc and footrest](docs/images/balance12.png) | ![Hardtail with a 60 mm suspension fork and single-speed drivetrain](docs/images/charger16.png) |

- **[Fork arch](docs/starters-and-workshop.md#choose-the-fork-arch)** lets you choose a front or rear arch. The RST F1RST 16 and Manitou Mezzer Expert 29 presets use a reverse arch automatically.
- **[Follow BB OD](docs/starters-and-workshop.md#follow-the-bb-shell)** keeps the Strato reference at 38.1 mm. Change the shell OD to 50.8 mm and the shoulder moves out 6.35 mm from that reference.
- **[Yoke clearance](docs/starters-and-workshop.md#inspect-yoke-clearance)** checks both arms and the bridge against the tire, chainrings and cranks. Review the tightest sampled position and save the results.
- **[Compare → Cut list](docs/starters-and-workshop.md#compare-cut-lists)** shows what changed on each tube, which end to recheck and how to adjust the fixture. Compare with the last edit, a snapshot or a saved design.

[Update an existing installation](docs/updates.md#updating-to-150) · [Release checks and limitations](docs/reviews/1.5.0.md)

## New in 1.4.2

[Set the BB offset](docs/custom-hardware.md#set-the-yoke-bb-offset) right under the yoke selector. A **50.8 mm OD** shell moves a Strato shoulder **+6.35 mm (¼ in)** toward the rear axle from its 38.1 mm reference. **BB to shoulder** shows the result. In 1.4.2 the T47 presets started there and BSA started at zero. In 1.5.0 the measured shell OD controls the initial offset. [Open an existing bike](docs/updates.md#updating-to-142) to check its saved position before making a change.

[![Frame, Yokes with a Strato MTB T47 yoke, 6.35 mm BB offset and 101.93 mm shoulder distance](docs/images/strato-offset.png)](docs/custom-hardware.md#set-the-yoke-bb-offset)

## New in 1.4.1

**Frame → Yokes** now seats Cobra Sidewinders on the BB. Turn on **Use two yokes** for a pair of separate arms. In **Inspect in 3D**, hide the stays to see the shell cut. **Hardware fit → Position** shows the plug axis and the stay approach separately. [Check a Sidewinder at the bench](docs/custom-hardware.md#fit-a-sidewinder-to-the-bb) or [update a saved bike](docs/updates.md#updating-to-141).

[![Two separate V9 arms, shown from above with the BB shell](docs/images/sidewinder-v9.png)](docs/custom-hardware.md#fit-a-sidewinder-to-the-bb)

## New in 1.4.0

**Recheck a frame after filing or welding.** Open **Workshop → As built** on a rigid rear frame. Enter the measurements you have. Compare keeping the head angle, BB drop or reach, or see the closest fit. On a head-vertical jig, each trial shows both axle scales. Independent X/Y and rear-arm fixtures use their own readings. Save a partial set on this PC, print the comparison or save a new bike. [Try a worked example](docs/as-built.md#try-a-welded-front-triangle).

[![A welded front triangle with four fit choices and two rear axle settings](docs/images/jigReadings.png)](docs/as-built.md)

| Task | Where to start |
| --- | --- |
| Check a bend before cutting either end | [Stays → Bender → Recover bends](docs/as-built.md#recover-an-uncut-blank) |
| Pick, isolate, measure and section a part | [3D → Inspect](docs/drawing-studio.md#measure-in-the-3d-model) |
| Follow a hose through steering and travel | [Cable routing → 3D travel](docs/cable-routing.md#check-steering-and-travel-in-3d) |
| Generate a size run or lay out two riders | Geometry → [Frame family](docs/size-run.md) or [Tandem layout](docs/tandems.md) |
| Place color bands, fades and graphic transfers | [Finish → Paint & masking](docs/finish-planner.md) |
| Mirror straps, set gaps, compare loads and test a bottle pull | [Frame Bags](docs/bag-designer.md) and [Components → Cargo](docs/cargo.md) |
| Set a theme or shortcut and save favorite components | [Appearance](docs/appearance.md) and [Keyboard shortcuts](docs/workspace-tools.md) |

The Dropouts and Yokes lists group models under distinct manufacturer headings. [Feedback](docs/feedback.md) works with screen details from either picker. See the [1.4.0 checks and limits](docs/reviews/1.4.0.md) and [project compatibility notes](docs/updates.md#updating-to-140).

## New in 1.3.2

**Frame Bags → Attachments** now shows where the next strap will land. Choose a tube under **Add to** and click **Add** repeatedly. Each strap gets its own space. If an older bag has stacked straps, select one of the flagged groups and choose [**Move to open space**](docs/bag-designer.md#fix-an-overlap-in-a-saved-bag).

[![Five straps spaced along a custom bag with the next position above the editing controls](docs/images/attachment-spacing.png)](docs/bag-designer.md#add-straps-lacing-or-bosses)

## New in 1.3.1

**Right-click the 2D drawing** to open the part you want. Use **Choose a part** when several overlap. You can [hide one item, bring it back or restore a whole layer](docs/drawing-studio.md#right-click-the-drawing).

**Frame Bags** is directly below **Fork builder**. Choose **Draw → Handlebar** for a custom front shape, then [set the depth at several heights](docs/bag-designer.md#shape-a-handlebar-bag). Drag a strap or hold **Ctrl** to move its group. The status bar and **Feedback** stay available.

| [Edit the selected part](docs/drawing-studio.md#right-click-the-drawing) | [Shape a handlebar bag](docs/bag-designer.md#shape-a-handlebar-bag) |
| --- | --- |
| [![Right-click a bag in the main drawing](docs/images/drawing-menu.png)](docs/images/drawing-menu.png) | [![Side profile and depth controls on the Divide practice bag](docs/images/bag-side-profile.png)](docs/images/bag-side-profile.png) |

### Try the bag designer

Open **Bag designer practice** with **Ctrl+K**. Try the frame bag, the front view at the bars and the matching fork bags. [Follow the walkthrough](docs/bag-designer.md) or download the [maker ZIP](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Juniper-maker-kit.zip).

| [Draw a custom bag](docs/bag-designer.md#draw-the-finished-shape) | [Place the zippers](docs/bag-designer.md#place-more-than-one-zipper) |
| --- | --- |
| [![Juniper, a six-point bag with a curved top](docs/images/bag-outline.png)](docs/images/bag-outline.png) | [![Two of four zippers in the inch editor](docs/images/bag-inches.png)](docs/images/bag-inches.png) |

- Fit a bag to a frame, handlebar or fork. Add straps, lacing, cages and optional physical bosses. Save it in **My bags** for another build.
- Choose fabrics, artwork and up to 16 zippered openings per bag. Send a maker PDF, a full-size fit template, DXF, SVG, STEP, STL or GLB.
- [Switch between mm and inches](docs/units.md) in the inspector and measuring tools. Set 0–4 decimal places in Settings or Drawing. New profiles start at two. Type a different unit or a fraction in a length box.
- See [what we tested and what still needs a physical check](docs/reviews/1.3.2.md).

## More workshop tools

| [Build a mid tube or connector](docs/extra-tubes.md) | [Take the bike to SolidCraft](docs/solidcraft.md) |
| --- | --- |
| [![A mid tube between the seat tube and down tube](docs/images/extra-tubes.png)](docs/extra-tubes.md) | [![A bike exported with its bags and without the drivetrain](docs/images/assembly-selection.png)](docs/solidcraft.md) |

- Compare [stay bends](docs/derive-stays.md) with your saved dies. Inspect the [drive and non-drive inserts](docs/rear-hardware.md#check-which-face-the-insert-sits-on) separately.
- Try [bottles, pumps, B-RAD mounts and bags](docs/cargo.md). Commit only the bosses you want. Choose from [26 saddle sizes and models](docs/standards.md#presets-saddle).
- Save a whole or partial **GLB** assembly, or separate **STEP** solids for the fixed tubes. Print station maps for up to eight extra frame members.
- See your version in the status bar. Add a name to [feedback](docs/feedback.md) if you want the maintainer to recognize you. New reports offer AI review by default. You can clear that choice.
- Read the [1.2.0 release checks](docs/reviews/1.2.0.md) and the [two-shell layout and fabrication guide](docs/tandems.md). The [name shortlist](docs/name-ideas.md) is open for future ideas.

**Previously in 1.1.2** · A [startup pop-up](docs/updates.md#see-what-changed-at-startup) shows the changelog when an update is available. Choose **Later** or **Download & verify**. Find **Stays** directly below **Frame** in Design. In **Stays → Installed**, [check the stay landing](docs/rear-hardware.md#check-the-stay-landing) from the side or above. Use **Check landing** to review a flagged end. [Check older single-end wraps](docs/rear-hardware.md#print-the-correct-miter) against the intended joint before cutting.

**Previously in 1.1.1** · [Inspect rear hardware in 2D and 3D](docs/rear-hardware.md#inspect-the-junction). In **Frame → Dropouts** or **Frame → Yokes**, choose **Inspect in 3D** and turn on **Show stays**. Check the hardware from each side before applying the selection.

| Dropout and insert | Yoke at the shell |
| --- | --- |
| ![Strato DSO-22 with a geared insert and two stay ends](docs/images/dsoMounted.png) | ![Strato MTB yoke, both shoulders and the bottom bracket](docs/images/yokeMounted.png) |

**Also in 1.1** · [Search and open pages](docs/drawing-studio.md#find-the-familiar-tools) · [Lock a frame and compare setups](docs/frame-setups.md) · [Pick a dropout body and matched inserts](docs/rear-hardware.md) · [Use Shop floor and phone cards](docs/shop-floor.md).

**Already running Velodraft?** Save the drawing and use [Settings → App updates](docs/updates.md#recover-from-a-restart-timeout). The 1.0.1 restart fix is included. Keep an earlier copy before saving a bike with named setups for the first time.

**In the stable release** · [Compare stems](docs/stems.md) from OneUp, ENVE and the generic range, along with your own presets. Private feedback automatically creates a tracking issue. Notes and screenshots stay out of GitHub.

**Feedback** · Press **Ctrl+Shift+K** to [mark a screenshot and report a problem](docs/feedback.md). Save it locally or review it and send privately without signing in. Track a fix in **My feedback**. Share selected reports with a connected AI while bike sharing stays off.

**AI setup** · In **Bike AI off → Connect your AI**, copy the setup for this PC or send the [one-page instructions](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-Connect-your-AI.pdf) to another builder.

**RC21 hardware** · [Measure a custom dropout or yoke on a drawing](docs/custom-hardware.md#trace-a-round-hood). Open **Stays → Joints → Locate hardware points**. Try the [practice DXF](packaging/Round-hood-tracing.dxf) or a socket. Drag the stays in **Hardware fit → Top**. Compare the [1:1 Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Hood-check-Letter.pdf) or [A4 check](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Hood-check-A4.pdf) against the practice hardware.

**Fitting hardware** · [Move a stay on a hood, fit a tube to a plug or socket and check both ends](docs/custom-hardware.md). Open **Hood practice** or **Socket practice**. In **Stays → Joints → Hardware fit**, try **3D landing** and **Match yoke axis**. See the [plug sheets](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Hood-practice-Letter.pdf) or [socket sheets](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Socket-practice-Letter.pdf).

![Check the landing of a bent seatstay and a chainstay on a shared hood](docs/images/hardwareFit.png)

**Custom parts** · Use **Locate hardware points** to import a STEP, STL, OBJ, text DXF, SVG or side image. Register the axle or BB and check the physical fit. A saved .velo file can include the triangles. Keep the entire extracted Windows folder together. The local STEP reader uses facilities of the Open CASCADE Technology software. [Corresponding source and build notes](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-STEP-source-5.27.0.zip).

**Drawing tools** · [Find workshop shortcuts, inspect a miter in 3D and add a down tube logo or head badge](docs/drawing-studio.md). Try **Ctrl+K → Task shortcuts** or **Finish → Decals → Down tube** with the included [Ridge.svg](packaging/Ridge.svg).

![Fitted edges at the seat tube, head tube and bottom bracket](docs/images/joints-detail.png)

**At the bench** · [Track four moving tubes from two bars to the vise](docs/arm-work.md). Rehearse the turns and print by hand or as one job. [Letter job PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Moving-arm-job-Letter.pdf) · [A4 job PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Moving-arm-job-A4.pdf) · [Stock CSV](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Moving-arm-stock.csv)

**RC18 moving tubes** · [Shape and check a moving rear end](docs/moving-arms.md). Compare both sides, mark each bend from the same edge and swap ends in the 3D mill view. [Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arms-Letter.pdf) · [A4](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arms-A4.pdf) · [Split STL guides](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arm-guides.zip) · [Complete workshop PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.18/Moving-arm-packet-Letter.pdf)

**RC17 hardware** · [Check an assembled rocker](docs/axle-trials.md). Try extended inner rings, unequal spacers, loose shims and measured axle hardware. [Practice PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.17/Axle-practice-Letter.pdf) · [Axle CSV](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.17/Axle-stacks.csv)

**RC16 workshop tools** · [Compare offcut batches, finish weights and job costs](docs/shop-data.md). Review a supplier offer before using it on another build. Earlier setups and quotes keep their own values.

**Using an AI assistant?** [Connect your AI on Windows](docs/connect-ai.md), then [try a practice prompt](docs/ai-start.md). Give your assistant the [plain-text reading list](https://raw.githubusercontent.com/RedOctober357/velodraft/main/llms.txt) for all 64 tools, tested examples and design inputs.

**[Build a unicrown fork](docs/custom-forks.md)** · [Cable routing](docs/cable-routing.md) · [Tube lengths and shapes](docs/stock-profiles.md) · [Frame fixtures](docs/fixture-systems.md)

**[Design a Horst four-bar](docs/suspension.md)** · [Follow a build in the shop](docs/framebuilders-guide.md#chapter-5) · [Check an independent example](docs/suspension.md#compare-linkage-x3-or-independent-readings)

![Pine Ridge 29 practice design with editable geometry and setup dimensions](docs/images/home.png)

## Open the Windows app

1. On [Releases](https://github.com/RedOctober357/velodraft/releases), expand **Assets** under the newest build and choose the file ending in **Windows-x64.zip**.
2. In Downloads, right-click the ZIP and choose **Extract All**. Keep the extracted files together.
3. Open the Velodraft folder and double-click **Velodraft.exe**. The bundled **Quick start.pdf** walks through a practice frame.

The portable app uses Microsoft Edge WebView2. The Windows ZIP and the package inventory are signed for in-app updates. The executables have no Windows Authenticode certificate. No programming tools or GitHub account are required. Only use the separate `velodraft-mcp.exe` with an MCP client. This page describes the current source. See the release notes for the contents of a specific build.

**Updating an older copy?** If you have RC21 or earlier, extract 1.6.0 into a new folder once. Keep your existing folder and designs. In RC22 or RC23, open [Settings → App updates](docs/updates.md) and choose **Check for updates** once. Download and verify the release, save your changes and restart. From 1.0.0 onward the app checks at startup unless you turn this off. App backups are separate from project backups.

Find the installed build and compare versions in **Settings → What’s new**. Choose a previous version to see the changes since then. The ZIP includes **Changelog.txt** for offline reference. Earlier versions displayed 1.0.0, so use the original ZIP name to identify RC1 through RC7.

Press **Ctrl+K** to [jump to a page](docs/drawing-studio.md#find-the-familiar-tools). Type *dropout* and press **Enter** for **Frame → Dropouts**. Click a row once or use **↑** and **↓** to pick another result. Try *down tube*, *fork sag* or *drivetrain*. **Guides & examples** keeps your search open for instructions. Search for **Pine Ridge 29** to practice with the example used throughout the included **Quick start.pdf**. **Slider practice** uses a fictional housing and four test pads. **Cable practice** includes hose guides and a dropper port. **Full wrap practice** matches the tiled template with seven center marks and a shifted seam. Keep all exercises separate from real designs.

| Task | In the app |
| --- | --- |
| Design a Horst, single pivot, short link, high pivot, floating or six-bar bike | New bike → Rear suspension, then Suspension |
| Compare a shifted boss with measured spacers, bolts and receivers | [Suspension → Rockers → Axles & shims](docs/axle-trials.md) |
| Draw two matching plates, choose bearings and check spacers | [Suspension → Rockers](docs/rockers.md) |
| Check a miter with and without the receiving tube | [Frame → Tubes → Inspect cuts in 3D → A or B](docs/drawing-studio.md#look-at-the-joint-from-both-sides) |
| Place stay ends from a drawing, STEP, STL or OBJ | [Stays → Joints → Locate hardware points](docs/custom-hardware.md) |
| Fit a separate SVG, PNG, JPEG or WebP head badge | [Finish → Decals → Head badge → Inspect badge in 3D](docs/drawing-studio.md#apply-a-head-badge) |
| Put a logo on the down tube | [Finish → Decals → Down tube → Import SVG decal](docs/drawing-studio.md#add-your-own-down-tube-decal) |
| Print a job with both hands and stock cuts | [Build tools → Fabrication → Print → All arms PDF](docs/arm-work.md) |
| Compare both moving tubes and trace the ends | Suspension → Arms → Bender, Ends & wraps, Guides and Lengths |
| Compare reservoir positions | Suspension → Hardware → Compare shocks |
| Review a packet with an AI assistant | [Workshop packet → Packet check](docs/packet-review.md) |
| Compare leverage, axle path, anti-squat and anti-rise | Suspension → Curves, then Check data |
| Review both rear stays, both ends and the bridge | Stays → Joints → Review pair |
| Compare repeated bends or finish gains | [Test bends → Repeatability or Scale log → Compare finishes](docs/shop-data.md) |
| Compare component choices and save a variant | Build tools → Compare builds |
| Reuse a supplier offer and compare prices | [Build tools → Estimate → Rates](docs/shop-data.md#keep-a-rate-book) |
| Track labor and stock against the saved bill | [Build tools → Fabrication → Job costs](docs/shop-data.md#record-actual-usage) |
| Compare the frame and full build on the scale | Overview → Estimated weight → View breakdown |
| Open the frame in SolidCraft | [Export → CAD → SolidCraft · 3D STEP](docs/solidcraft.md) |
| Save clean vector outlines | Line drawing → Export → Image → SVG |
| Lay out a rigid fork | Fork builder (9) → Layout, Stock and Jig |
| Place hose guides on the bike | Cable routing (8) → Pick a run → Click a tube |
| See all tube lengths together | Tubes, Stays or Notching → Tube lengths |
| Fit square, rectangular, oval or tapered stock | Frame → Tubes → Section editor |
| Set independent rear axle and head support coordinates | Fixture → Fixture system |
| Adjust the seat clamp | Components → Seatpost → Collar OD, Clamp depth and Clamp lip |
| Set wheel sizes, spacing and driving dimensions | New bike, then Geometry |
| Import an existing design | Ctrl+O or drop a drawing on the window |
| Search designs or reuse a tube layout | Ctrl+B or drop a folder |
| Review a whole folder, then jump to a specific warning | Ctrl+B → Workshop review → Open & check |
| Review the frame at the bench | Stays, then Installed, Joints or Rehearse bends |
| Compare inside and outside cutout outlines | Stays → Bends → Stay reliefs |
| Switch between 90° square and 0° off square | Notching, then Angle reference |
| Check orientation at a vertical mill | Notching, then Check orientation |
| Check the end, roll and free-end tilt | Notching → Pass order → Check my marks |
| Get a template or tracing sleeve | Paper wrap or 3D guide |
| Save labeled guides with their setup PDF | 3D guide → Guide kit, or Print packet → Tracing guides |
| Enter die corrections and fixture zeros | Manage dies or My fixtures |
| Fit a measured tube or lay out shared cuts | Ctrl+K → Stock planner |
| Remember printer settings and check scale | Print & export → Printer profiles |
| Check why a joint is held | Notching → Mill setup → Joint check PDF |
| Compare attachment changes on both sides | Stays → Joints → Compare stay options |
| Replace changed sheets in a binder | Print packet → Reprint changes |
| Print or export the current view | Ctrl+P |
| Assemble one linked workshop PDF | Ctrl+Shift+P |
| Check paired stays and the pivot offset | Stays → Joints → Cobra Stay Slayer |
| Save a separate design file | Ctrl+Shift+S |
| Compare against an earlier revision | Compare → Previous saves |
| Spot a change to the end in the vise | Compare → Workshop → Miters |
| [Compare stems](docs/stems.md) | Components → Cockpit → Stem & spacers |
| [Set up a local AI assistant](docs/connect-ai.md) | Bike AI off → Connect your AI |
| [Install a future release](docs/updates.md) | Settings → App updates |
| See what changed between app versions | Settings → What’s new |

### Build a custom fork

Open **Unicrown practice** or press **9** on a copy of your bike. Compare the crown and axle in the front and side views. Set blade spacing, the included angle at the steerer, the upper and lower dies, the end seats or barrels and the steerer cut. Choose **Jig** for a Cobra Creator or custom fixture. Check both rulers with a known fork. The initial sheet gives targets for parallel length, direct axle to crown and offset.

![Custom rigid fork with the front and side sections and dimensions](docs/images/forkBuild.png)

The [fork walkthrough](docs/custom-forks.md) covers unicrown, segmented and socket styles. Compare the [example workshop PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Unicrown-practice-Letter.pdf) and [DXF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Unicrown-practice.dxf). At the mill, confirm **which end is at the saw**, **where the free end points** and **where both stripes go**. A bend turn and a joint angle describe different operations.

![Blade end A and B in the vertical spindle fixture](docs/images/forkMill.png)

### Sketch the hoses and cables

Choose **Cable routing**. Select a run and drag or add points. A sketch point can follow a member. A guide or port also goes on the physical fitting schedule. Cables start hidden on the main drawing. Use **Show cables on bike** when you want to see them. The [routing sheets](docs/cable-routing.md) list projected paths. Allow separately for steering, travel and lateral routing.

### Start a rear suspension design

Try the [moving paper model](docs/suspension.md#build-a-pivot-board). **Horst practice → Suspension → Pivot board** shows which pins move together. Print [the Letter board](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.15/Horst-board-Letter.pdf) at actual size, compare a measured axle position and save the differences. In **Check data**, [trace an image](docs/suspension.md#read-an-exported-graph) or open a CSV. The [independent comparisons](docs/linkage-design.md#normcalc-cross-check) now include anti-rise.

![Horst paper links and gauge](docs/images/pivotBoard.png)

Open **Moving arm practice → Suspension → Arms**. On AB, select **Overlay other side**. In **Ends & wraps → 3D check**, swap from A to B. The spindle stays on the left. Only the straight by the saw sets the vise tilt. The tip can point the other way. [Follow the example](docs/moving-arms.md) or use pages 88–91 of Quick start.pdf.

![AB drive tube at joint B with a vertical spindle and a local arrow for the vise](docs/images/armEnds.png)

Open **Hardware practice → Suspension → Rockers → Axles & shims**. The two matching plates take different spacer stacks at D. Inspect the grip across both plates, the separate bolts at C and the shaft clearance at F. See pages 85–87 in the guide and the [worked example](docs/axle-trials.md).

![Rocker section with the bearing projections and a separate spacer for each side](docs/images/axleFit.png)

For the **Rocker practice** bike, open **Suspension → Rockers** to see a pair of matching plates, check both sides of each bearing and compare spacers. Try **Hardware → Compare shocks** for four positions of the same shock. Use the [walkthrough](docs/rockers.md), [bearing study PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Pivot-bearings.pdf) or [sample rocker sheets](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.14/Rocker-practice-Letter.pdf). The paper templates and DXF show nominal mock-up geometry. Establish fits, loads, retention and fatigue limits independently.

![Drive and non-drive rocker plates with the chosen bearing stack](docs/images/rockerStack.png)

The [RC13 comparison worksheets](docs/suspension.md#record-an-x3-comparison-for-horst-practice) include a local readings table and fillable Letter and A4 sheets. Use them with the original **Horst practice** drawing before trying your own pivots.

Open **Horst practice** and click **Suspension**. Select **Pin**, move the pivot near the dropout and compare the axle path, leverage and force curves at sag. For your own drawing use **Enter coordinates** to paste the full set of points. Save it as a new .velo file. Classic hardtails use version 1. Rear suspension needs version 2 or later. Custom forks and measured tube sections require at least version 3 and RC13 or newer. Projects with plate settings, bearing overrides or a shock drawing need version 4 and RC14 or newer. A [through opening](docs/rockers.md#add-a-through-opening) retained in either rocker needs version 5 and RC15 or newer. [Extended bearings or axle measurements](docs/axle-trials.md) require version 6 and RC17 or newer. Custom moving arms or non-drive arm cable anchors need version 7 and RC18 or newer. A [supplier number on a moving tube](docs/arm-work.md) raises this to version 8 and RC19 or newer. [Plug and socket contacts, fixed or split yokes, a nonzero F or a hood reserve](docs/custom-hardware.md) use version 9 and RC20 or newer. [Measured stem coordinates](docs/stems.md) require version 10 and RC22 or newer. Save a copy before editing.

![Horst four-bar editor with a draggable pivot, stroke control and pinned comparison tools](docs/images/linkage.png)

The [suspension walkthrough](docs/suspension.md) explains the seven layouts, gear and brake assumptions, paired sag, spring curves, swept gaps, bearing stacks, targets, chip offsets, PDFs and CAD layout. [Check data](docs/framebuilders-guide.md#topic-checkdata) compares readings by shock or vertical wheel travel. **Horst reference** includes a [public numerical comparison](research/horst/reference/NOTICE.txt). The [X3 worksheet](docs/x3-checks.md) creates a pin image and an observation kit. Two published X3 studies provide limited motion comparisons. Force and kickback differences remain.

The [arm sheets](docs/moving-arms.md) cover round tubes against measured transverse cylinders. Stock, supports and clearances are planning estimates. Verify actual motion, stops, fasteners, structure and tooling independently.

### Follow a build in the shop

1. Open **Joint practice**. Use [Review pair](docs/framebuilders-guide.md#topic-pairs) to inspect both chainstays, compare a trial and print the before and after sheet.
2. Open [Build tools](docs/framebuilders-guide.md#chapter-5). Record offcuts and scale readings. Use **Compare builds** to choose between hardware sets without committing the first trial.
3. Use **Estimate** to price the frame or complete build. Freeze the quote for a revision. Review the customer PDF before sharing. The estimate CSV and shop backups contain private information.
4. Save the design and open **Fabrication**. Select the part and first end, start the job and check each operation on the physical piece. A change in the setup can bring steps back for review.

![Fabrication log with steps, mill order and physical part setup](docs/images/traveler.png)

### Estimate the weight of a build

**Overview → Estimated weight** shows the bare frame, components and complete bike in kg and lb. Open **View breakdown** or **Components → Weight**. Enter the grams for a weighed item or use zero to exclude it. The restore arrow returns to the automatic estimate. If you have weighed the finished frame, enter that reading once at the top. It replaces the tubing and frame hardware rows.

[See the weight breakdown](docs/framebuilders-guide.md#topic-weights) · [How it is calculated](docs/coverage.md#weight-estimates) · [Ask Codex about a parts change](docs/ai-start.md#compare-weights)

### Show a collar or export a line drawing

**Components → Seatpost** sets the seat clamp separately from the dropper seal. Clamp depth extends below the tube rim and clamp lip extends above it. Enter the outside diameter of the band without the bolt. Zero estimates it. In RC10 and earlier, **Seat tube → Collar OD** changed the stem. Older drawings keep that stem value. Check **Components → Cockpit → Stem collar OD** if you used the old field.

[See the seat clamp](docs/images/collar.png) · [Check the 3D view](docs/images/collar-3d.png) · [See a line drawing](docs/images/line-drawing.png)

Try [Crest.svg](packaging/Crest.svg) under **Finish → Decals → Head badge**. The example measures 34 × 44 mm. Use **Inspect badge in 3D** for the front view.

![Crest on a tapered head tube with its own size and center controls](docs/images/badge.png)

For an outlined logo, open **Finish → Decals → Down tube**. Import [Ridge.svg](packaging/Ridge.svg) or a static SVG of your own. Try **SVG colors**, **One color** and **Text**. [See the sizing and export steps](docs/drawing-studio.md).

![Drive side in 3D with a custom decal](docs/images/decal-3d.png)

Choose **Line drawing** on the canvas or in **Export → Image** for unpainted outlines. SVG and PNG use the same drawing. Image exports omit dimensions, grid, reference photos and editing tools.

### Compare two versions of a frame

Use [Compare → Cut list](docs/starters-and-workshop.md#compare-cut-lists) to check the last edit or a saved reference before printing. Expand a tube to see both ends, including orientation changes at equal blank length.

1. On a working copy of **Pine Ridge 29**, choose **Compare → Capture current**, then **Done**. Set the seat tube’s **Center to center** measurement to 425 mm. Open **Compare** again and choose **Set current to B**. This edits the label in memory. Save when ready.
2. Choose **Miters** and **Top tube**. With end B at the cutter, the included angle changes by only 0.14°. The free end now points up. Both views use the same end at the cutter. Match the single stripe, double stripe and tip before using the current mill sheet.
3. **Revision PDF** and **Changes CSV** follow the workshop filters. Try the worked example in **Samples → Revision-practice-Letter.pdf**. The optional sheet estimate covers the whole selected packet. Open **Reprint changes** with your earlier workshop PDF to confirm your printed set.

![Top tube B with two similar included angles but opposite free-end directions](docs/images/revisions.png)

**Previous saves** previews the last saved project during editing and copies kept before overwriting a .velo file. New backups distinguish same-named files in different folders. Check the name, dimensions and picture on older copies. **Use as reference** keeps the working drawing intact. **Restore snapshot** replaces the drawing in the editor. Undo reverses it. **Open reference** also accepts another project or a supported drawing.

### At the bender

Follow the blank from the dropout or the opposite end. The rehearsal separates the feed distance, the mark from your chosen datum, the turn of the stock and the finished bend angle.

**Upgrading from RC1 through RC4?** Regenerate cut lists, bender records, strips and related packets. A finished miter can project past a joint datum. Earlier builds could start or end the blank too close to the joint when the corresponding allowance was smaller than the projection. Recheck the first bend if feeding from a projecting end.

At **Joint datum**, lead and tail are minimum distances from each joint. Velodraft extends either end just enough to cover a projecting tip and updates every mark from that blank edge. If a 4.13 mm projection is already covered by 10 mm of lead, the lead stays at 10 mm. At **Longest miter tip**, the allowances start beyond the tips. Allow enough extra material for gripping, test cuts and finishing. The head tube and bottom bracket shell use finished lengths. A missing end contour can leave the schedule on hold.

![Bender rehearsal with the mark, turn direction and both stripe clocks](docs/images/bend.png)

### Read tube lengths and profiles

**Tube lengths** in Tubes, Stays and Notching puts the chord, developed length, tip-to-tip, miter-to-miter and rough blank in one place. Select a row for the end diagram. For a supplier’s drawing open **Section practice** and use **Frame → Tubes → Section editor**. The [profile guide](docs/stock-profiles.md) covers section positions, square and oval ends, taper, wall transitions and AI review of a dimension table.

### Plan the tubing

Press **Ctrl+K** and type **Stock planner** to open the planner. Search for **Stock practice** for a worked example. The planner uses the feed allowances for the current job. Verify your dies, grip and finishing allowance before choosing the blanks.

- **Blanks** shows both ends. Measure the usable raw stock after end preparation. For a butted blank, record each full wall and its transition from the corresponding usable end. Choose your minimum wall reserve beyond the deepest notch. **Balance butts** finds the cut that maximizes the smaller reserve. A linked stay pair needs a common position. Check the taper by hand.
- **Tube rack** holds measured lengths on this PC. The name and count stay in the workshop. **Apply measured blank** changes the tube dimensions in the drawing, including the A crop. Undo restores the drawing. Verify the actual lot, material and gauge before use.
- **Bar layout** shares uniform stock. Leave the drawing's stock length at zero for shared cuts. On the practice chainstay, add a 2000 mm bar with 5 mm of unusable material. Set **Saw kerf** to 2.1 mm. With zero extra allowances, four blanks leave 239.16 mm. Measure the start and end of every cut from the same usable zero. The feed letter is a separate instruction.
- Export **Stock CSV**, **Stock PDF**, or select **Stock planner** in a workshop packet. Compare **Samples/Stock-practice-Letter.pdf** with the matching CSV. After cutting, edit the quantity and enter usable remnants. Printing never consumes inventory.

### Check your printer

In **Print & export**, open **Printer profiles** and name the setup. Choose paper, margin and overlap. **Save both tests** creates a two-page PDF. Print at Actual size on the device you plan to use. Measure the 100 mm square between line centers, and record X and Y separately for portrait and landscape. You can check both diagonals as well.

A width of 99.4 mm would shorten a 500 mm span by about 3 mm. Check the viewer and driver settings, reprint, then measure again. Saving applies only the page setup in Velodraft. Choose the physical printer in Windows. Check the current sheets even after you have saved test results.

### One PDF for the shop

Press **Ctrl+Shift+P** or select **Print packet**. The section list, tube selection and sheet order all apply to the same PDF.

| Preset | What goes in the packet |
| --- | --- |
| Setup sheets only | Geometry, frame jig, cut list, hole saws, Stay Slayer, bend records and mill setups |
| Workshop records | Setup sheets plus a bench checklist, specifications, gearing, rider fit, gaps, installed stays and applicable fittings |
| Suspension bench | Pivot coordinates, shock fit, rocker sheets and eligible full-size templates, frame jig and moving clearances |
| Stay bench | Rear triangle records and 1:1 drawings grouped by stay |
| Mill and wraps | Saw list, mill drawings and full-length wraps where possible, with separate ends for other profiles |
| Tracing guides | Checklist, cut list, saws, guide cards and optional STL files by tube |
| Complete | Workshop records, stock and both arm checks, guide cards, full-scale frame, wraps, strips and stay templates |

1. Use **Tube sheets** to select the whole frame, a triangle, a stay pair or a single tube. Frame-wide reports remain complete. A Stay Slayer setup always includes its mate.
2. Choose **By tube** to keep the drawings for each part together. Choose **By operation** to collect all bend sheets or all mill sheets together.
3. Turn sections on or off. Save a named combination with the folder button. **Remember selection** sets the default for the next packet. The shop backup includes both.
4. Check the cover for holds and omitted work. Choose a blue page number on the checklist or a cover row. The sheet header returns to the index. In a PDF viewer use the grouped bookmarks.
5. Use **Save PDF** or **Open to print**. After skipping tiles, the saved packet recalculates ranges, checklist references, bookmarks and links. Use Actual size for templates and verify both axes on paper.

![A checklist with links to the correct bend and mill sheets for all four stays](docs/images/checklist.png)

### Reprint just the changes

1. In **Print packet**, choose your sections and **Save PDF**. The short code above the title on the cover identifies the set. Each following code identifies one binder sheet. Save a new full reference when upgrading from a build without these codes.
2. Make your changes. Select **Reprint changes**. Match the earlier cover code or select **Open previous PDF**. The app can restore its layout while keeping the current frame, dies and jig settings.
3. **Save changes PDF** includes a list and the replacement pages. Use the **Binder** column for the slot and **PDF page** for the position in this smaller file. Select an entry to open it. Keep a sheet only when the code also matches. Discard removed or superseded pages. Replace a changed template as a set.
4. Start the next comparison from the last set you actually assembled. You can use its update PDF as the reference. If you cannot match the earlier packet, print the full current set. Check every hold and both print scales.

**Samples** includes **Stay-bench-Letter.pdf** and **Stay-bench-changes-Letter.pdf** for practice. The change reverses the feed and sets 15 mm lead and 25 mm tail. Saved full packets and updates keep up to 24 lightweight references on this computer. Open **On this PC** in the comparison view to turn that off or clear the list. Opening a preview and saving a single sheet or partial tile selection leaves the list alone.

### Trace a notch with a printed guide

Open **Tracing practice** from Ctrl+K to try both round and changing oval stays with synthetic dropout pads. Extract the sample **Tracing-practice.zip** for a complete example.

1. In **Notching**, select the tube and end, then **3D guide**. Check **Read raised ID** with the flat back on the left. One band at the base marks A and two mark B. R and L on a stay identify drive and non-drive sides. Mark short grips under 20 mm by hand.
2. For both ends, choose **Guide kit**. For a batch, press **Ctrl+Shift+P** and choose **Tracing guides** or include guides with any packet. Add the bender records and marking strips for the flat-back stations G-A and G-B where available.
3. Check the grip length, wall and radial clearance. A grip can shorten before a bend or profile change. A taper that narrows behind the cut requires two halves. A held end has no STL. Check the review and the count before saving.
4. **PDF + STLs (.zip)** includes Workshop.pdf, an index and one folder per eligible end with placement instructions and the matching solid or halves. **Save PDF** saves only the sheets. A single-sheet export includes guides on that sheet only.
5. Print in millimeters at 100% with the flat back down. Check the fit on scrap. Match the single stripe and the pair of ribs to the end-on clock on the card, then check the flat-back distance from the indicated edge. Trace the inside lip and remove the guide. It is a marking tool only.

![Reading a raised guide ID on a tapered seatstay](docs/images/raised.png)

### Try modern components

- **Components → Fork → Compare suspension forks** covers FOX, RockShox and Wren. Choose chassis, wheel, travel and offset. FOX Factory uses gold stanchions. Use **Review fixed-frame swap** to inspect a new fork on an existing bike.
- **Components → Drivetrain → Compare drivetrains** compares cranks, cassette and derailleur next to the current build. Select a cog and check the chainline and three clearance values. Review any proposed hanger change. Choose cable, wired or wireless. Keep, disable or restore old shift fittings independently.
- **Arm shape & boots** compares swept crank offsets on the two sides. Use a reference or enter measurements. The separate **Both sides PDF** is also available as a packet section.
- **Components → Cargo** adds bottle rows. **Cable guides** places bosses, ports and guides, including repeated rows and mirrored patterns on stays. The placement schedule preserves mark IDs when printing selected tubes.

![FOX fork browser showing model years, geometry changes and stanchion finish](docs/images/forks.png)

![Side-by-side cassette, cage and rear derailleur comparison](docs/images/drivePicker.png)

### Resolve a held stay joint

Open **Joint practice** for a drawing with deliberate holds. In **Notching**, choose the drive chainstay. Look into B with the single stripe at 12. The dashed arc shows where the modeled cut extends past the BB face. The clock interval and distance run around the rim. Use the revised mill sheet to orient stock in the vise.

![Chainstay inspection showing where the rim goes beyond the BB shell](docs/images/heldRim.png)

Choose **Compare stay options**. In this practice design, moving the attachment from 34 to 28.5 mm from center closes the outline but leaves just 0.11 mm of chainring clearance. At 22.5 mm the estimate is 5.02 mm. Click **Non-drive** to check the other stay. **Custom** lets you try a position yourself. **Comparison PDF** records the original and proposed values without applying anything.

![Two candidate chainstay positions and a before/after comparison](docs/images/joints.png)

A proposal can move a shared attachment and optionally reposition bends. The default search uses a 0.5 mm step, a 32 mm range and a 20 mm minimum straight inside B after trimming. Change those settings to match the job. Verify both ends, actual tooling and gap targets. Only **Apply** changes the design. One undo restores it. Recheck the other joints and regenerate affected shop paperwork.

### Choose the frame fixture axes

Select **Fixture → Fixture system**. The Creator rotates the bike to a vertical head axis. Independent X/Y systems keep the BB at zero and locate the rear axle and head support separately. [Read the conventions](docs/fixture-systems.md) for the Anvil, Arctos, Pithy, Sputnik, Engin and Benchmark options, including how to set your own contact faces and offsets.

### At the mill

Use the illustrated setup to see how the selected saw diameter, tube size, axial angle and offset affect the cut. Click to hide the saw. With the cutter on your left, the end view uses **Top**, **You**, **Table** and **Away**. Dashed marks face away from you. Select **Show clock** for numeric clock positions.

Try **Pine Ridge 29 → Notching → Down tube → Pass order**. The left list keeps both A passes together. Look into the named end for the clock and stand on the operator side for the tilt. The drawing puts the vertical spindle on the left.

| Practice pass | Change from previous pass | Single / double | Free stock at right |
| --- | --- | --- | --- |
| A1 · BB shell | Align the marks | 9 / 12 | Level |
| A2 · Seat tube relief | Keep A at the cutter. Roll 90° clockwise looking into A. | 12 / 3 | Up |
| B · Head tube | Change ends about a vertical axis. No extra roll on this tube. | 12 / 9 | Down |

In **Check my marks**, choose B and try 6 and 3. Both marks are upside down. Try 12 and 9 with **Up** to see a different warning. Those clocks agree and the free end is on the wrong side of level. These are example readings for this practice bike.

![Comparing a half-turn error against the spindle and clock on the practice bike](docs/images/passes.png)

**Pass order PDF** uses the starting end you choose. Compare pages 2 and 3 of **Samples/Pass-order-Letter.pdf** to see two alternative down tube sequences. For a batch, turn on **Pass order** in **Print packet**. Packets begin at A where available. Keep **Mill setups** selected for the full dimensions.

Select a pass to see the receiving diameter. For a tapered head tube, the saw selection starts at the midpoint of the two contact-edge diameters and rounds down to whole millimeters. You can choose sixteenths of an inch, compare ideal sizes, or enter measured cut diameters. A straight cutter is an approximation. The effective angle and shift are calculated from the modeled contour. Check the free end, which can reverse direction on a taper. Setback is included once. Trace the finished contour, check a test piece, then hand file to fit.

The **Cobra Stay Slayer** view uses the dummy axle with actual dropouts. The optional rod-edge reference adds half the rod diameter. The paired fixture has a separate angle from a single stay. Check the pin, level pointer center, post height, tilt travel, axial stack and actual spacer fit before using the settings. The printed spindle shift and equivalent table movement describe the same correction. Use only one.

Choose included angle or degrees off square. Keep track of the free end and both stripes when you turn the tube around. Print a wrap or export an STL tracing guide to test on a sample.

![Top tube in a tilting fixture with a vertical spindle and the free end up](docs/images/mill-a.png)

### Before using the drawings

Match revision, side, tube, A/B labels, single and double stripes, the selected feed end and the clock viewpoint. Check the tilt direction independently of its magnitude. Use Actual size for 1:1 sheets, then measure both axes. Verify stock, dies, clearances, orientation and setup with real components and scrap. A finished bend angle differs from the compensated reading for a particular machine. A tracing sleeve is for marking only.

This application calculates design geometry. It does not assess material integrity, fatigue, weld strength or the safety of an assembly. It does not control a machine. Review every hold and approximation, particularly when a bend crosses a joint, a receiver is shaped or a dropout is modeled from a provisional measurement.

### Compatibility

The importer reads supported XML drawing properties into a new model. It leaves the original file untouched. Keep originals and compare important dimensions and profiles. A .velo file saves the editable design as JSON. Velodraft saves edits in its own format. [STEP export](docs/solidcraft.md) includes fixed frame tubes and custom fork tubes. [GLB export](docs/solidcraft.md#save-a-complete-bike-or-selected-parts) includes the selected mesh components and the current rear assembly pose. Locally available supported component files can be browsed without copying the source library into this repository. See [coverage and limitations](docs/coverage.md).

**One continuous tube wrap** is in Notching → Paper wrap → Full-length wrap. It combines both end contours on straight round or oval tubes of constant section. The seat tube can have a square top. An automatic seam shift keeps reference marks clear where possible. Look into A with the single stripe up, then look back from B without rolling the stock. The double stripe changes sides. Select a mark to see the clock from each end. The 1:1 tiled PDF includes a placement key when marks are present. In CAD → Full-length tube wrap, the layer names CUT_A and CUT_B identify the end contours. Reference crosses locate centers only. Confirm reinforcement and actual fitting geometry before making an opening.

**Stay reliefs** supports circular cutout references from either end, measured along the chosen leveled edge. Open **Relief practice** from Ctrl+K. Compare the flat chord with the actual distance along a curved edge. Each stay has independent marks. Use the reference sheet, 1:1 layout or CAD drawing separately from the unmodified bend setup. Clearance and mass estimates retain the complete stay.

**Imported drivetrains** use the saved arm position to locate the outer chainring center. On multi-ring cranks the displayed chainline is the middle of the set. Clearance → Chainring allows the saved tooth profile estimate or a generic outside diameter of pitch diameter plus 8 mm. Measure the actual OD and thickness for your hardware. A previous importer treated belts as chains and placed the outer ring half its thickness too far inward. Existing .velo values stay as saved. Compare a fresh import before using earlier shop drawings.

**Workshop review** reads the saved files under the selected folder. Filter the reports by operation, filename or warning text. PDF gives a grouped list and CSV has one row per finding. A hold applies to the affected modeled check or shop output. Correct the tube shape first and refresh after saving changes. Partial clearance readings exclude stays that fail the bend check. Inspect both sides and verify the actual fittings. An empty warning list only describes the checks the program knows how to perform.

The application stores settings, recovery drafts, older versions, feedback receipts, local notes, optional AI projects and temporary sharing state in `%LOCALAPPDATA%\Velodraft`. Back up project folders separately from the shop backup. A project can contain user notes and a reference photo.

## Optional AI connection

Use the bundled stdio MCP executable with a compatible local client, then explicitly share one design from the editor. The AI client edits a separate copy and can send a proposal for review. See the [MCP guide](docs/mcp.md) for connection steps, example prompts and the file boundary. The [tool directory](docs/mcp-tools.md) shows the effects and results of each operation. The [design input guide](docs/design-inputs.md) explains how to select constraints and change a profile.

## Development

The application uses Rust, TypeScript, React and WebView2. For a local Windows x64 build use a current Rust toolchain supporting edition 2024 and the MSVC target, Visual Studio C++ Build Tools, the Windows SDK, Node 22+ and npm. The runtime uses Microsoft Edge WebView2. Packaging also uses Python 3.11+ and an installed Chromium browser. The executable uses the compiled assets in `dist`.

```powershell
npm ci
npm run build
cargo build --locked --bin velodraft --bin velodraft-mcp --bin engine
cargo run --locked --bin velodraft
```

`npm test` builds the shared solver, runs Rust integration tests, checks TypeScript, bundles the interface, checks geometric invariants and exercises the UI with the Rust engine. The Playwright harness uses a disposable headless browser. Set `BROWSER_PATH` if Chrome and Edge are installed outside their usual folders. The optional server smoke test needs the Python `mcp` package in a development environment. The reference checker also uses `jsonschema`. It reads a temporary, isolated server session. Use `--write` to refresh the checked-in tool and design references.

```powershell
npm test
cargo build --no-default-features --bin velodraft-mcp
python tests/mcp_smoke.py target/debug/velodraft-mcp.exe
python packaging/reference.py target/debug/velodraft-mcp.exe
python packaging/windows.py --out dist/Velodraft-Windows-x64.zip
python tests/check_horst_export.py dist/Velodraft-Windows-x64.zip
python tests/check_stay_hardware.py dist/Velodraft-Windows-x64.zip
```

The packager uses locked release dependencies, remaps local compiler paths, produces synthetic designs, composes the guide from captured UI states and generates drawings through the shipping exporters. It creates third-party notices, tests a clean extraction in an isolated data directory, and emits a SHA-256 checksum. Pass `--mcp-python` with a Python interpreter containing the SDK to also test the extracted MCP server. The package builder expects a new output file. The [Horst export check](tests/check_horst_export.py) accepts this Windows ZIP or its `Samples/Horst-curves.csv` file. It uses only the Python standard library.

The STEP reader adds a replaceable WebAssembly file to the package. To redistribute a release with this module, include its notices and the corresponding source archive alongside the application. Use `python packaging/kernel-source.py --help` for the pinned source bundle and retain its build instructions.

For an official portable release, follow the [update signing and testing steps](docs/updates.md#building-and-testing-releases) on the release host. To regenerate the one-page setup sheet with ReportLab and fontTools, run `python packaging/ai-handout.py` after `npm ci`. No signing key or build tools are needed for a user to connect an AI client.

### Testing feedback

The default tests use temporary profiles, synthetic notes and a simulated delivery service. The Windows self-test also captures an isolated WebView, writes a local note, verifies a report ZIP and ends the review. It never submits a report. The public app includes only the client for the [private service](docs/feedback.md#privacy-and-removal). The ignored release tests for live intake and private issue sync are for the authorized maintainer. They are never part of a normal build.

### Maintaining the changelog

Update the package version and lockfiles for each new build. Add a new entry to `ui/releases.json` with its release date in UTC, changes and a bench note. Run `node packaging/history.mjs --write` and commit the generated `CHANGELOG.md`. Run the same command without `--write` to verify it. The app's offline history and portable changelog use the same data. The Windows packaging check compares the packaged app version to the newest entry.

### Keeping the manual and AI reference current

After updating `ui/lessons.json`, run `node packaging/guide-index.mjs --write` to synchronize the GitHub guide. Check the captured images and run `node packaging/guide-index.mjs` to verify the lesson count, picture paths and anchors.

1. Check [the feature map](docs/README.md#feature-map), [coverage](docs/coverage.md), [roadmap](docs/roadmap.md), release links and [AI index](llms.txt) against the new build. Move shipped ideas out of the proposed list.
2. Match [the online lessons](docs/framebuilders-guide.md) to the order in `ui/lessons.json`, the packaged guide pages and the sample filenames. Compare the [preset index](docs/standards.md) with `list_standards`.
3. Start the **packaged** MCP executable in an isolated data directory. Refresh the version, instructions and `tools/list` entries in [the manifest](docs/mcp-tools.json). Check the [directory](docs/mcp-tools.md) and [examples](docs/mcp-examples.json) for missing tools and schema changes.
4. Refresh [the field reference](docs/design-reference.json) with `describe_inputs`, `list_standards` and the synthetic trail bike with Boost hubs. Recheck both feed directions, both mill orders and the 425 mm seat tube exercise. Use only synthetic projects and simulated sharing windows for proposal tests. Exclude local paths, component filenames, customer data and actual shop profiles from published examples.

### Code map

- `src/weights.rs` combines the modeled tube cuts, hardware, selected preset references and item weights in grams.
- `src/solve.rs`, `src/form.rs` and `src/math.rs` contain the frame constraints and spatial tube paths. Distances are millimeters. The bottom bracket is the origin with X forward, Y up and Z toward the drive side.
- `src/connections.rs`, `src/hood` and `ui/HardwareFitDialog.tsx` connect physical hardware, stay positions, draft checks and shop sheets. `ui/stepWorker.ts` reads local STEP files in a disposable worker.
- `src/shop.rs`, `src/miter.rs`, `src/miter/surface.rs`, `src/hood.rs` and `src/guide.rs` implement fabrication calculations, including finite receiver surfaces and tracing meshes.
- `src/interchange.rs`, `src/project.rs`, `src/collection.rs` and `src/library.rs` handle projects and local compatibility. `src/catalog.json` and `src/sources.json` contain the built-in choices and references.
- `ui/feedback` captures and marks reports. `src/capture.rs`, `src/inbox` and `src/feedback.rs` handle Windows capture, local notes, receipt checks, private delivery and expiring read-only review.
- `src/desktop.rs` handles native dialogs, opening and saving. `src/storage.rs` and `src/bin/velodraft-mcp.rs` implement the local collaboration boundary.
- `ui/studio.tsx` coordinates editor transactions. `ui/scene` handles 3D inspection. `ui/print` and `ui/output` implement the PDF and vector exporters. `ui/lessons.json` is shared by the in-app finder and the guide.
- `src/linkage` and `ui/linkage` implement suspension solving, force references, editing, plots, optimization, hardware studies and reporting. See [method and evidence](docs/linkage-design.md).
- `ui/BuildDesk.tsx`, `src/build_trial.rs`, `ui/bench.ts`, `ui/cost.ts`, `ui/jobs.ts` and `src/workshop` cover component trials and local build records.
- `tests` uses synthetic cases. `packaging` generates the Windows release from clean examples.

This repository excludes customer drawings, the original program, its installers, configuration files, license data and all private comparison fixtures.
