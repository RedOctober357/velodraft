# Velodraft changelog

Dates use UTC. Each version links to the Windows download and its release notes. The source comparison shows every file changed since the preceding version.

> [!WARNING]
> RC1 through RC4 could leave a blank too short when a miter tip projected beyond a joint. Replace old cut lists, bender records and marking strips, including those in setup packets, with RC5 or later. Check both tips and add workholding and finishing stock.

## v1.6.0 · Tube recovery, alignment, tandems and suspension checks

2026-12-29 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.6.0) · [Source changes from v1.5.0](https://github.com/RedOctober357/velodraft/compare/v1.5.0...v1.6.0)

- Recover a bent tube with one finished miter. Choose A or B in Recover bends to keep that end fixed and check remaining stock, grip and bends.
- Record frame twist, axle skew, centering and dropout spacing in As built → Alignment table. Compare dated readings and print a report.
- Open Geometry → Tandem layout → Fabrication for two-shell jig settings, stock lengths, miter sheets, full-size wraps and DXF station drawings.
- Attach a yoke to the frame or a moving suspension link in Yoke clearance. Follow it through travel in the drawing, 3D view and exports.
- Name and save 3D measurements. Changed surfaces flag the picks for review. Export the list as a CSV.
- Use Suspension → Check data → X3 worksheet to export a calibrated side picture, record readings and compare them at the same positions.

**At the bench**

Keep a copy before sharing a drawing with someone on an older release. Saved 3D dimensions, attached yokes and new tandem fabrication options require 1.6.0. Verify the actual hardware, jig and cuts on a test piece.

## v1.5.0 · Kids’ bikes, yoke clearance and cut list changes

2026-12-29 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.5.0) · [Source changes from v1.4.2](https://github.com/RedOctober357/velodraft/compare/v1.4.2...v1.5.0)

- Start a 12-inch balance bike with feet-on-ground fit or a 16-inch hardtail with an RST F1RST fork. Choose a front or rear arch in Components → Fork. Try the Manitou Mezzer Expert 29 presets.
- Strato yokes follow the BB shell outside diameter from a fixed 1½-inch (38.1 mm) reference. A 50.8 mm shell gives +6.35 mm. Turn off Follow BB OD to keep a manual offset.
- Open Yoke clearance to inspect tire, chainring and crank gaps on the arms and bridge. Check slider travel or try a suspension placement, then save a PDF or CSV.
- Compare → Cut list shows changed lengths, bends, ends and jig readings. Check the last edit or a snapshot, then print the changes or export all members.

**At the bench**

Confirm the BB diameter, yoke position, plug and clearance on the actual parts. Reprint affected setups. Kids’ bikes are layout examples. Check the fork and brake mounts before choosing parts.

## v1.4.2 · Adjust the yoke position at the BB

2026-12-29 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.4.2) · [Source changes from v1.4.1](https://github.com/RedOctober357/velodraft/compare/v1.4.1...v1.4.2)

- Set BB offset (F) in Frame → Yokes or Stays → Joints. Positive moves the yoke toward the rear axle. Negative moves it toward the BB. The yoke length X stays fixed.
- New Strato MTB and Gravel T47 yokes start at +6.35 mm (¼ inch). BSA starts at zero. The offset stays editable and saved bikes keep their original dimensions.
- Check the BB-to-shoulder distance in Hardware fit and on the setup sheet. Frame, fixture, stay plan and 1:1 checks now show the Strato profile.
- Imported Strato yokes with an unknown shell are labeled as imported. Changing the offset through AI also updates the stay lengths.

**At the bench**

Check the actual BB outside diameter, miter, shoulder and plug before cutting. Reprint stay sheets if you change the offset. Stored drawings keep their original placement.

## v1.4.1 · Seat Sidewinder yokes against the BB shell

2026-12-29 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.4.1) · [Source changes from v1.4.0](https://github.com/RedOctober357/velodraft/compare/v1.4.0...v1.4.1)

- Frame → Yokes now keeps each Cobra Sidewinder plug square to the BB spindle. The miter follows the stock diameter and the V19 holds its 6 mm drop through the shoulder.
- Choose Use two yokes for separate arms on reversible models. In Inspect in 3D, switch Show BB and Show stays independently to see the cut and the approach.
- Hardware fit shows the plug and stay directions, their actual angle and the positions from above and from the side. Enter a measured BB miter for a finished blank or re-cut arm.
- Recognized drawing imports retain their shoulder coordinates and one- or two-arm layout. Frame, jig and stay drawings now show the Sidewinder profile.

**At the bench**

Recheck any existing Sidewinder build before cutting. Verify the BB diameter, both shoulder positions, plug engagement and stay direction. The illustrations are for layout only. Keep an original copy and update both editors before sharing a measured miter.

## v1.4.0 · Check the frame on the jig and compare the fit

2026-12-29 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.4.0) · [Source changes from v1.3.2](https://github.com/RedOctober357/velodraft/compare/v1.3.2...v1.4.0)

- Open Workshop → As built to compare measured tubes, fixture readings and post-weld angles against your drawing. Save readings on this PC, compare rear axle changes or inspect a finished bike. Save a separate copy.
- Under Bender, use Recover bends on a blank with both ends uncut. Compare the remaining starts, turns, stock and regenerated miters.
- Pick, isolate, section and measure parts in 3D. In Cable routing → 3D travel, move guides and check hose length through steering and suspension.
- Open Geometry → Frame family for a size run, or Tandem layout for a two-rider study. Use Finish → Paint & masking for bands, fades and graphic transfers.
- Mirror straps, set a minimum gap, preview bottle removal and compare bike-only, empty and packed weights.
- Customize shortcuts and appearance in Settings, star frequently used parts and find recent choices. Dropout and yoke lists separate brands from models. Feedback accepts screen details from both lists.

**At the bench**

Check fixture datums on the jig and test recovered bends on offcuts. Tandem sheets are layout studies. Verify hose motion on the bike and check print scale on paper. Keep a copy before saving new routing and loadout data for version 15 drawings.

## v1.3.2 · Space bag attachments along the tube

2026-12-28 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.3.2) · [Source changes from v1.3.1](https://github.com/RedOctober357/velodraft/compare/v1.3.1...v1.3.2)

- Choose a support in Frame Bags → Attachments → Add to. Each click on Add finds open space without moving the straps already placed.
- Wraps and webbing use their actual width. Lacing reserves the entire run, and plates and cages reserve the length of their mounting rails. Both fork legs are checked for a paired bag.
- Drag one strap or a group to clear space. The editor keeps the previous numbers if a typed change would stack attachments.
- Open an older bag and check any overlapping groups. Select a conflicting strap or lace run and choose Move to open space when a gap is available.

**At the bench**

The positions are measured along each support. Check buckle, tab and cable clearances on the bike. Review the attachment sheet after moving a group. Existing drill marks stay in place.

## v1.3.1 · Frame Bags, shaped handlebar bags and right-click editing

2026-12-28 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.3.1) · [Source changes from v1.3.0](https://github.com/RedOctober357/velodraft/compare/v1.3.0...v1.3.1)

- Open Frame Bags directly below Fork builder. Keep the drawing, navigation and Feedback button in view. Ctrl+Shift+K also works inside the library, zipper editor and sheet preview.
- Draw a handlebar bag from the front, then choose a uniform depth, taper, sloped lid or custom side profile. Drag the front and back at up to 12 heights. Inspect its volume, fabric estimate and moving clearances.
- Send the maker a dimensioned side view and depth table. Export front or side projections, or include both in the ZIP. STEP, STL and GLB follow the shaped bag.
- Snap corners horizontally or vertically, copy either half of a panel across its center, and add colored piping around the edges.
- Drag a strap on its supporting tube. Move one strap or a whole group. New handlebar attachments use both sides and check room for the stem, controls, other straps and continuous lacing.
- Right-click a part on the 2D drawing to edit it or view a locked frame. Hide one part temporarily where available, use layer controls, or restore hidden items from empty space. Shift+F10 opens the menu from the keyboard.

**At the bench**

A shaped bag uses two projections. Check both views and the depth table. Allow separately for seams and hardware. Check steering and travel with a physical mock-up. Save a separate copy before adding a side profile or piping if you need an older editor.

## v1.3.0 · Custom bags, maker drawings and inch measurements

2026-12-28 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.3.0) · [Source changes from v1.2.0](https://github.com/RedOctober357/velodraft/compare/v1.2.0...v1.3.0)

- Draw frame bags point by point with straight sides, rounded corners or freeform curves. Shape handlebar bags from the front. Fit fork bags to one or both legs. Inspect depth, volume and clearances in 3D.
- Add up to 16 zippers per bag. Choose the panel, click both ends, drag the opening or reverse its pull. Review warnings for edges and overlaps.
- Choose fabrics for panels, gussets and patches. Add a local image or pattern, estimate fabric weight or enter a finished weight. Save reusable copies in My bags.
- Try hook-and-loop, webbing, lacing, bolts and cages. Reuse suitable mounts or choose Insert Bottle Bosses to add a row on a frame member or custom rigid fork blade.
- Send the maker a dimensioned PDF, full-size fit template, DXF, SVG, STEP, STL or GLB. Pick the contents of a ZIP and decide whether to include artwork, notes and bike context. Add bag sheets to a workshop packet.
- Switch mm and inches in the inspector or measuring tools. Set 0–4 decimal places in Settings or Drawing. Lengths accept fractions and explicit units. Maker PDFs can use separate units and precision.
- Open Bag designer practice with Ctrl+K. Connected AI assistants can edit panel shapes, zippers, materials and attachments, then preview boss placement. Live sharing excludes embedded fabric prints.

**At the bench**

Check the 100 mm bar on the full-size paper template. Outlines describe finished panels without seam allowances. Verify the real bike, attachments and moving clearances. Save a separate copy before using new features if you need an older editor.

## v1.2.0 · Frame layouts, bikepacking gear and SolidCraft export

2026-12-28 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.2.0) · [Source changes from v1.1.2](https://github.com/RedOctober357/velodraft/compare/v1.1.2...v1.2.0)

- Add up to eight extra frame tubes. Drag the joints, edit tube profiles and print attachment distances from either end with the cut list.
- Compare stay bend plans using your dies. Check tire, chainring and crank clearance on both sides and review the bender settings before applying.
- Try bottles, pumps and B-RAD mounts in Components → Cargo. Insert Bottle Bosses adds one mock-up or all active previews and reuses matching empty rows.
- Fit partial or full frame bags, top tube bags, handlebar rolls and saddle packs. Check travel, bottle access and the packed weight you enter.
- Choose from 26 mountain, road and tri saddles. Review the deck shape and rail position on the bike.
- Sliding inserts sit inside the dropout. Inspect the hanger on the drive side and the brake mount on the non-drive side. More body and fitting combinations are available.
- Export a 3D bike to SolidCraft as GLB. Choose individual parts or leave out a group such as the drivetrain. Use STEP for separate frame tube solids.
- The status bar shows the installed version. Feedback can include an optional name. New reports start with AI review checked. Clear it for human review only.
- Connected AI tools can compare stay bends, lay out extra tubes and bags, and preview a bottle boss pattern before changing the working copy.

**At the bench**

Recheck stay landings, end letters, seatpost room and boss locations. Replace affected sheets. Held boss rows have no pitch strip or drilling marks in DXF and wraps. CAD exports are layout references.

## v1.1.2 · Startup updates, Stays and hood miters

2026-12-26 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.1.2) · [Source changes from v1.1.1](https://github.com/RedOctober357/velodraft/compare/v1.1.1...v1.1.2)

- A pop-up shows what’s new when a newer release is available at startup. Choose Later to dismiss it for this session or Download & verify to start the download. Restart when ready.
- Find Stays directly below Frame in Design. Search and the collapsed sidebar take you to the same tools.
- Open Stays → Installed and choose Side or Top. The tube outlines follow solved miters at both ends. Older sliding dropouts can show a dashed preset hood without changing your bike.
- Choose Check landing to open Hardware fit on the flagged stay and side. Red dashes warn when a footprint runs off the flange or the cutter misses part of the tube.
- Paper wraps respect A only and B only. A missing notch can no longer print the opposite end. Group selections list excluded ends, and each single-end wrap names the end to use.
- Cobra Stay Slayer follows the end chosen in Notching. Its setup pages show the solved stay outlines, shaded saw travel and the same cutter size as the mill sheet.

**At the bench**

Check older single-end wraps against the printed tube and joint. Reprint if wrong or unclear. Refresh Stay Slayer sheets for the updated diagrams and saw labels. Preset and draft curves do not release cuts. Verify both flanges on the actual parts.

## v1.1.1 · Inspect rear hardware in 2D and 3D

2026-12-26 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.1.1) · [Source changes from v1.1.0](https://github.com/RedOctober357/velodraft/compare/v1.1.0...v1.1.1)

- Open Frame → Dropouts or Yokes, choose a preset, then select Inspect in 3D. Orbit the part or look from the side, top or rear. Show stays checks the junction before you apply a change.
- Switch between drive and brake sides. Hide the insert to see the body, or compare the hanger, quick-release slot, axle or brake hardware on the selected pair.
- See the yoke arms, bridge, turned ends, dropout hoods and slider hardware on the drawing and assembled bike. Under Stays → Installed, check both sides from above.
- If a bend runs past the joint, open Preview bend adjustment from Frame. Compare the proposed bend positions and gaps before applying. Complete draft hood contours now appear as dashed curves in the drawing.

**At the bench**

The preset bodies illustrate the assembly. Confirm hood dimensions, shoulder position, engagement and clearances on your own parts. Draft cuts stay on hold. The display update alone requires no reprint. Recheck sheets after any design change.

## v1.1.0 · Frame setups, sliding dropouts and shop floor

2026-12-26 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.1.0) · [Source changes from v1.0.1](https://github.com/RedOctober357/velodraft/compare/v1.0.1...v1.1.0)

- Lock the frame on the drawing. Save named wheel, fork and sag setups in one bike, then overlay two rides and compare dimensions.
- Press Ctrl+K and type dropout, a model number or a component. Matching pages come first. Click once or press Enter to open the selection. Choose Guides & examples for instructions.
- Open Frame for Tubes, Dropouts and Yokes. Search by manufacturer, model or interface. Preview the stay landings and review the fit before committing.
- Choose a Paragon conventional body or Strato DSO-22 and pick a drive and brake insert pair. Compare the usable axle range and decide whether to hold the welds or the axle.
- At Shop floor, step through bender settings, square ends and mill setups. Rehearse supported straight-tube moves in 3D, including the seat tube relief on a down tube.
- Save tube cards or add them to Print packet. Scan a QR code to view one setup on a phone. Record measurements on the PC and check older card codes after edits.
- Find parts under Components. The tube and component selectors stay in view as you scroll. Connected AI can list rear hardware and manage riding setups on a private copy.

**At the bench**

Recheck both landing points, the insert stops and brake clearances against your hardware. Drafts require measurement. Match card codes in Shop floor before using a printout or phone copy. Reprint affected sheets after any change.

## v1.0.1 · Restart reliably after an update

2026-12-25 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.1) · [Source changes from v1.0.0](https://github.com/RedOctober357/velodraft/compare/v1.0.0...v1.0.1)

- Fix the restart timeout that could roll an update back to RC22, RC23 or 1.0.0. Check for updates again to get this fix.
- Keep the editor responsive during installation. Velodraft waits for the new editor to open the saved bike before handing over.
- Keep print packet history and the preference to remember packets in your usual Windows profile.

**At the bench**

Your frame geometry, drawings and print scales are unchanged. There is no need to reprint setup sheets for this update.

## v1.0.0 · First stable Windows release

2026-12-25 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0) · [Source changes from v1.0.0-rc.23](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.23...v1.0.0)

- See what changed before you update. Velodraft checks for new stable versions at startup and shows the release highlights. Choose Later or Download & verify. Adjust this in Settings → App updates.
- Compare OneUp, ENVE and generic stems in Parts → Cockpit → Stem & spacers. Try 32 built-in options or your own saved and local stems. Check bar position, clamp size and steerer length before applying one.
- Reports sent privately now open or update a private GitHub issue automatically. Only tracking details go to GitHub. Notes and screenshots stay in the feedback inbox. Local notes stay on your PC.
- Ctrl+S now saves the new drawing immediately after a setup dialog closes, including after applying measured yoke points.
- Use the updated workshop guide, task shortcuts and AI instructions. Existing projects and local component libraries still open.

**At the bench**

This version keeps the same geometry and print calculations as RC23. Check the clamp, steerer and rider fit after changing stems. Reprint setup pages if your dimensions change.

## v1.0.0-rc.23 · Mark a screenshot and follow a fix

2026-12-25 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.23) · [Source changes from v1.0.0-rc.22](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.22...v1.0.0-rc.23)

- Press Ctrl+Shift+K or click Feedback. Crop the visible app, add a box or arrow and cover private details. Paste a snip or leave a text note. Your design stays open.
- Save a note on this PC, export a report or review it before sending privately. No sign-in is needed. Flag anything that could affect a cut, setup or printed dimension.
- Open My feedback to check a receipt, find the release with a fix or reopen an issue. You can remove hosted content separately from the copy on this PC.
- Share selected notes and marked images with AI for up to 30 minutes. The new read-only feedback tools work with bike sharing off. Human-only submissions stay outside AI review.

**At the bench**

No geometry or print dimensions changed. If a report calls a setup into question, check the part and the measured drawing before cutting.

## v1.0.0-rc.22 · Compare ENVE stems, connect your AI and update in place

2026-12-24 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.22) · [Source changes from v1.0.0-rc.21](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.21...v1.0.0-rc.22)

- Compare the ENVE IN-Route Aero Road and High Rise stems from 80 to 130 mm in Parts → Cockpit → Stem & spacers. See the bar center, how far the bars move on your bike and the effect on steerer length before applying a size.
- Open AI access → Connect your AI to copy the path or configuration for this PC. Test the server before sharing a design. Copy setup link gives another builder the public instructions. The 58 MCP tools now see all 335 component presets and can preview measured stem reach and stack together.
- Use Settings → App updates to check GitHub when you choose. A new Windows package must pass signature, file and startup checks before installation. Save a changed drawing first, then choose Install & restart. Find the previous app under App backups.
- RC21 and earlier need one full ZIP extraction into a separate folder. Keep Velodraft.update.json beside the program. Projects with a measured stem reach and stack use version 10. Existing projects keep their earlier format until a feature requires a newer one.

**At the bench**

Check bar clamp diameter, cover, steerer clamp height and routing on your parts before cutting. The High Rise clamp height is an estimate. Reprint affected fit, build and steerer sheets after a stem change.

## v1.0.0-rc.21 · Measure custom hardware and move stays in two views

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.21) · [Source changes from v1.0.0-rc.20](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.20...v1.0.0-rc.21)

- Open Stays → Joints → Locate hardware points. Trace the outside of a hood on a scaled drawing or choose a curve in a flat DXF. Check a known diameter, preserve existing stay coordinates or move the landings directly on the drawing.
- Measure a plug from shoulder to tip or a socket from mouth to bottom. Enter the sideways change from a top view. Velodraft calculates the true length, axis, engagement and actual cut center. Try the practice drawings before using a real part.
- In Hardware fit → Top, drag C or S toward or away from the wheel. Two plug or socket ends on one dropout get a local 3D tube check. A red X marks a proven intersection and holds both stays.
- Print 1:1 check for both hands on Letter or A4. Compare the hub face, BB, projected ends and hood landings with the actual parts. New AI tools trace_hood and trace_joint preview measurements without editing the bike. Project format stays at version 9.

**At the bench**

Print the hardware checks at 100% and measure both scales. Treat the DSO-22 and Strato starters as drafts until verified on the actual parts. The local pair check covers straight sections near the dropout. Check the rest of the assembly and reprint affected stay sheets.

## v1.0.0-rc.20 · Place stays on hoods, plugs and sockets

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.20) · [Source changes from v1.0.0-rc.19](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.19...v1.0.0-rc.20)

- Open Hood practice or Socket practice. In Stays → Joints → Hardware fit, choose each stay and side. Position it on a curved hood, slide it over a plug or insert it in a socket. Review the new path length, tip span, fit and straight available before the bend.
- Use imported references keeps the original points for recognized DSO-22 dropouts, Strato yokes and active socket inputs. Starting surfaces are drafts. Measure the part before confirming each contact.
- Click the hood in 3D, move the landing on the unrolled surface or set its coordinates. Compare the two footprints, edge margins and hole saw. Match yoke axis aligns a chainstay to a fixed plug or socket while keeping the bends.
- Import STEP parts locally. Pick cylinders for the axle, BB, hood, plug shoulder or socket mouth. Keep 3D model can embed triangles from STEP, STL or OBJ in the bike and in a local preset. The AI sharing switch omits these reference triangles.
- Check both sides in the 3D model, inspect square joints in section or pull them apart. A sampled model check can flag holes and misplaced parts. Save the hardware sheets on their own or add them to the shop packet.
- The PDF now separates the whole number and fraction in hole saw sizes. A one and three eighths inch saw reads 1 3/8″.

**At the bench**

Use RC20 for project version 9. Keep occt-wasm.wasm beside the app for STEP import. Save a new copy and reprint the affected stay sheets. Check all measured surfaces, engagement, clearances and bends on the real part. The examples and sampled model checks are for layout only.

## v1.0.0-rc.19 · Inspect fitted joints and plan each moving tube

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.19) · [Source changes from v1.0.0-rc.18](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.18...v1.0.0-rc.19)

- Open Tubes → Inspect cuts in 3D. Turn either end, then show its receiver. The side view, illustration, frame drawings and DXF now use the solved contours at fitted joints.
- Import a down tube SVG under Finish → Decals. Scale in millimeters, place it from the BB, choose its colors and inspect it on the drive side in 3D. Try Samples / Ridge.svg. Add a separate head badge from Crest.svg or a PNG, JPEG or WebP and check it from the front.
- In Stays → Joints → Locate hardware points, open a side drawing or project an STL or OBJ. Mark dropout or yoke connections, enter depth and preview tube lengths. Only dimensions transfer. Verify the real flange or socket separately.
- Press Ctrl+K and choose Task shortcuts for direct routes to geometry, stay bends, wrap templates, fixture readings and prints.
- In Moving arm practice rehearse the turn at each bend and check both stripes. Tube lengths, Stock planner, Estimate and the measurements tool now include each moving tube.
- Start a fabrication job by hand and choose the first end independently of the raw measuring edge. Print the current arm job, stock layout, travelers, templates and guide cards together. Rework warnings repeat on the affected sheets.

**At the bench**

Use RC19 for embedded artwork, arm work records and moving-tube supplier numbers. A supplier number needs project version 8. Save a new copy. Reprint stock and job pages for your current setup. A held joint stays square in the preview. Verify the printed scale and physical mock-up before cutting.

## v1.0.0-rc.18 · Design and check both sides of a moving rear end

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.18) · [Source changes from v1.0.0-rc.17](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.17...v1.0.0-rc.18)

- Open Moving arm practice from Ctrl+K. In Suspension → Arms shape round tubes at each pivot. Compare both sides, drag bends in two views and check different paths through travel.
- Read bend starts, stock turns and lengths from one raw edge. Check each hole saw against its target and swap ends in 3D. The arrow follows the straight in the vise.
- Print layouts, marking strips and wraps in Arm PDF or the suspension packet. Export DXF, CSV and a tracing kit with marked STL halves and placement cards. Four new lessons use the same example.
- The arm_study and export_arm_guide MCP tools read tube dimensions, check proposed shapes and produce labeled tracing guides. Cable anchors follow each arm independently.

**At the bench**

Save a new copy. Custom moving tubes and non-drive arm cable anchors need RC18 or later. The supplied examples are for mock-ups. Verify the printed scale, bends, joints and physical assembly independently.

## v1.0.0-rc.17 · Check extended bearings, pivot spacers and axle hardware

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.17) · [Source changes from v1.0.0-rc.16](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.16...v1.0.0-rc.17)

- Open Hardware practice under Ctrl+K. Inspect a pair of matching Horst rocker plates, a shifted center boss, two separate lug bolts and a shock eye.
- Suspension → Rockers separates the pocket depth from the inner ring span. Try either direction or a measured split. Compare 13 Enduro catalog entries separately from the bike survey.
- Axles & shims compares each side, finds a combination from spare pieces and checks a through bolt or two lug bolts against an external receiver. Inspect the tip, usable thread overlap and blind floor on the drawing and with measured stacks.
- Check measured external hardware through travel. Print the axle sheets in the rocker PDF or packet. Export the readings as CSV. Added three illustrated lessons and updated the MCP bearing and rocker tools.

**At the bench**

Save projects with extended rings or axle trials as new copies. These features need RC17 or later. The example measurements and targets are invented. Verify the actual assembly, fits, threads, preload and strength independently.

## v1.0.0-rc.16 · Compare real shop costs, bending batches and finish weights

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.16) · [Source changes from v1.0.0-rc.15](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.15...v1.0.0-rc.16)

- Build tools → Estimate → Rates keeps dated supplier prices and operation times. Preview selected changes by part specification, unit and currency. Keep paid rates and earlier quotes intact.
- Fabrication → Job costs tracks quantities and labor against one saved bill. Enter hours and minutes, correct totals with history, save paid rates and compare two setups. Private CSVs separate time, price and stock differences.
- Test bends → Repeatability compares release, springback, centerline radius and pointer offset on matching offcuts. Corrections now use one stock lot and measurement method. A separate check reading is still required.
- Scale log → Compare finishes counts one result per serial. Check matched bare and finished readings, scale IDs and hardware. Review the median gain against the drawing’s allowance.
- Five new lessons cover these workflows in Ctrl+K and Quick start.pdf. The drawing format and 53 MCP tools are unchanged.

**At the bench**

Keep private shop backups and internal CSVs separate from customer quotes. Back up your shop settings before upgrading. Use RC16 or later for backups containing the new records. Readings and costs do not certify a physical setup.

## v1.0.0-rc.15 · Print moving linkages and check a suspension curve against independent data

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.15) · [Source changes from v1.0.0-rc.14](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.14...v1.0.0-rc.15)

- Open Horst practice and choose Suspension → Pivot board. Step through travel, inspect each paper link and print the full-size fixed board, moving cards and shock gauge. Add the board to a custom print packet or print just one group.
- Use Check a pin to compare measured X and Y with the solved pose at a shock length, compression or wheel position. Paste up to 64 rows and keep a private CSV of the differences.
- Add a rounded through opening to a matched rocker pair. Read the rim and web by seat, compare both faces, inspect the cut in 3D and export full-size paper patterns, corner coordinates and arcs in DXF. The weight estimate includes both plates.
- In Check data, open or paste a table or calibrate a PNG, JPEG or BMP graph. Inspect signed differences, pixel sensitivity and missing values. The optional NormCalc force reference reproduced two independent Horst tables with 201 positions. It leaves the bike’s own curves alone.
- Use the two new read-only MCP tools pivot_board and check_graph. All 53 tools are covered by the packaged test. Four new lessons cover plates, cards, measurements and graphs.

**At the bench**

Saved rocker openings need project version 5 and RC15 or newer. Keep a separate copy for older versions. Print at actual size and verify both axes and the assembled distances. Plate profiles and the board are mock-ups. Review strength, bearing fit and clearance separately. Direct X3 and physical checks remain open.

## v1.0.0-rc.14 · Lay out paired rockers and compare real shock projections

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.14) · [Source changes from v1.0.0-rc.13](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.13...v1.0.0-rc.14)

- Open Rocker practice from Ctrl+K. In Suspension → Rockers, draw two matching plates with one bearing in each plate at the rocker pivots. Review both faces, the assembled pair and the exploded stack. Set inside gap, support width, shoulder, bearing face, recess, thickness and edge allowance.
- Search 29 frame configurations from eight brands. The bearing study separates repeated service kits, exact dimensions and supplier evidence. Set a different bearing and mass at each pivot and check both spacers.
- Hardware → Compare shocks previews ten FOX and RockShox projections in four positions. Enter trial dimensions, inspect the moving reservoir box and check the gap at its closest sampled pose. Corrected the animation at the driven end and shaft length through travel.
- Plate PDF prints dimension sheets, a scale gauge and full-size face templates. The Suspension bench packet includes the frame, jig, motion, hardware and plate sheets. Export nominal contours, pockets, through holes and a separate coordinate table. Resolve holds before printing templates or exporting plate DXF.
- Select Packet check to compare the included ranges, missing sheets and printer setup. You can share the anonymous checklist with AI separately from the bike. Changing the preview ends this temporary share.
- The 51 MCP tools include pivot_bearings, rocker_study, shock_fit and packet_review. The five new guide lessons use Rocker practice.

**At the bench**

Individual pivot banks, matched plates and drawing-based shock envelopes use project version 4. Keep an older copy for earlier releases. Treat plate sheets and DXF as nominal mock-ups. Check scale, hardware, fit and full travel independently. Structural checks, physical validation and comparisons with Linkage X3 remain open.

## v1.0.0-rc.13 · Build rigid forks, lay out cable runs and check both ends at the mill

2026-12-14 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.13) · [Source changes from v1.0.0-rc.12](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.12...v1.0.0-rc.13)

- Press 9 for Fork builder. Design a unicrown, segmented or socket-crown fork, reuse it on another bike, and check the tire and steerer cut. The fork packet includes jig targets, blade records, marking keys, mill setups, wraps and 1:1 bend planes. Export both projections as DXF.
- Cable routing has its own workspace. Add and drag attachment points, follow moving members, and print a guide map. Cable paths start hidden on the main drawing. Turn them on in Layers. The suspension drawing now shows rocker plates and the paired pivot hardware.
- Tube lengths puts tip to tip, root to root, developed length, chord and rough stock together. Measured sections describe round, oval and rectangular tubing with corner radii, transitions and stock placement.
- Mill diagrams use the selected saw diameter, offset and tilt. Hide the cutter to review the cut. Follow Top, You, Table and Away, with optional clock readings.
- Choose a head-vertical Creator or an independent, level fixture with the BB at zero. Use separate rear axle and head tube references and save your measured corrections.
- The MCP server has 47 tools. Review proposed components and tube profiles with their sources, request a fixture or fork setup and check changes before applying them.
- Try Unicrown practice and Section practice. The illustrated guide includes 12 new lessons, including the shared front constraint in Cockpit, Geometry and Fit.

**At the bench**

Custom forks and measured tube sections use project version 3. Save a copy before upgrading and use RC13 or newer for those files. Check jig zeros and the printed scale, measure the actual components, and review all holds. Layouts and clearance estimates do not validate structural strength.

## v1.0.0-rc.12 · Design rear suspension and track a build from trial to fabrication

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.12) · [Source changes from v1.0.0-rc.11](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.11...v1.0.0-rc.12)

- Open Suspension or choose Rear suspension in New bike. Start with a Horst four-bar or six other layouts. Drag a pivot, paste a complete coordinate table, lock a point or length and pin a design for comparison.
- Play the stroke and review axle motion, leverage, progression, gears, anti-squat, anti-rise, kickback and spring response. Check hardware stacks and swept gaps, try a flip chip or search a bounded area for a pivot. Compare independent readings by shock or wheel travel.
- Review pair in Stays checks both sides, both ends and the bridge. Inspect a trial before applying it. Browse a folder to triage issues without editing the source drawings.
- Build tools adds offcut calibration, independent checks and a scale log. Compare complete builds, review component weight overrides and save a variant or apply it with one undo.
- Price a frame or complete bike, freeze a customer quote and compare actual costs. Track each physical part, its mill order and changed steps. Use Shop backups for local measurements, prices and work history. Protect these files as private records.
- Two Horst examples and 12 new illustrated lessons accompany the release. The MCP server now has 41 tools including build comparisons, motion reports, pivot and flip-chip previews and target searches.

**At the bench**

For suspension frames, the bike and jig sheets use full extension. Use the suspension study, component sweep and mock-up record. Moving members have no machining templates. Check against a physical mock-up and independent engineering review. Hardtails keep the existing format. Save suspension drawings as new version 2 files and open them with RC12 or later.

## v1.0.0-rc.11 · Estimate frame and bike weights, show seat collars and clean up line drawings

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.11) · [Source changes from v1.0.0-rc.10](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.10...v1.0.0-rc.11)

- Open Overview → Estimated weight or Parts → Weight. Review the frame, components and complete bike in kg and lb. Tube estimates use profile and notch geometry. Preset, reference and estimated component weights are labeled separately.
- Enter individual weights in grams, or replace the frame subtotal with a scale reading. Export PDF or CSV and include the weight sheet in a packet. Codex can inspect and preview weights with the existing MCP tools.
- Line drawing uses outlines for the fork, steerer, dropout, bridges, yoke, bosses and guides. Export → Image → Line drawing keeps the same outlines in SVG and PNG.
- The seat clamp now wraps the seat tube in the side view, exported artwork, assembled PDF views and 3D. The rear bolt is visible. The dropper seal stays separate from the frame clamp.
- Use Tubes → Seat tube → Profile or Parts → Seatpost to set the clamp depth and collar outside diameter. Zero OD estimates a band from the upper seat tube. The seat collar control is now independent of the stem.

**At the bench**

The design drawing and build specification now show weight estimates. Review the collar on assembled drawings. Cutting geometry is unchanged. If you used the old Seat tube → Collar OD setting, check Stem collar OD. The old control edited the stem.

## v1.0.0-rc.10 · Follow each notch from one end to the other

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.10) · [Source changes from v1.0.0-rc.9](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.9...v1.0.0-rc.10)

- Open Notching → Pass order. Keep each relief with its first cut and choose A first or B first. Separate drawings show the spindle, both stripes and the direction of tilt at every step.
- Check my marks compares the end, two clock readings and tilt direction you enter. It flags an upside-down tube, inconsistent marks and a reversed tilt separately. The check clears when you change steps. Profile-only cuts omit spindle settings on the mill screen, PDF and in the CSV.
- Save a Pass order PDF for one tube or add Pass order to a workshop packet. The optional miter_setups AI tool accepts firstEnd and returns the sequence, stripe clocks, roll and tilt changes.

**At the bench**

The new sheet is an orientation reference. Existing mill sheets still hold the setup details. Packets start at A where available. To print B first, use Pass order PDF in Notching. Confirm offsets, cutter, both stripes and fit on scrap.

## v1.0.0-rc.9 · Compare frame revisions and catch a reversed notch

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.9) · [Source changes from v1.0.0-rc.8](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.8...v1.0.0-rc.9)

- Open Compare → Previous saves for a read-only preview of the last saved design and local backups. Check the bike on older copies that only match by filename. Restore a snapshot in the editor and Undo to go back.
- Compare parts, clearances, blanks, bend starts, turns, jig readings and both ends of each miter. If the free end changes direction, the drawing shows both spindle views with the included and off-square angles.
- Save a filtered Revision PDF or Changes CSV. Sheets estimates how the packet changes. Reprint changes uses a matching local packet when available. AI clients can request workshop changes with preview_changes and compare_design.

**At the bench**

The new report is for comparison. Use your actual earlier packet in Reprint changes. Check both stripes and the free end against the current mill sheet, especially when the angle looks almost unchanged.

## v1.0.0-rc.8 · Inspect held joints and compare stay positions

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.8) · [Source changes from v1.0.0-rc.7](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.7...v1.0.0-rc.8)

- Read a held notch from the cut end with the single stripe up. Dashed arcs identify missing contact, a cut past the receiver face or a cut into the bend. The mill sheet hides settings for a held end.
- Compare a new stay position with the current one. Check both sides, straight remaining after the notch, tire, ring and crank gaps. Save a comparison PDF without changing the bike. Add joint checks to a workshop packet.
- Open What’s new in Help or Settings and choose your previous build. The optional MCP server can preview stay joints on its working copy.

**At the bench**

Regenerate any held mill sheets for the new diagrams. After applying an edit, check the new drawing and reprint affected sheets. A closed contour checks the modeled surfaces only. Verify fit on the actual frame.

## v1.0.0-rc.7 · Stock planner and printer profiles

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.7) · [Source changes from v1.0.0-rc.6](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.6...v1.0.0-rc.7)

- Check stock length, crop position and retained butt at both ends. Balance butts maximizes the smaller reserve while keeping linked stays on a common layout.
- Lay out straight-gauge cuts on available bars with a measured saw kerf. Butted and tapered tubes each require a separate blank. Export the plan as a PDF or CSV, or include it in a workshop packet.
- Save printer checks by paper and orientation, compare axis drift and back up the profiles with the shop settings. The drawings stay at 1:1.

**At the bench**

Use a fresh stock plan when you change the bar, saw kerf or allowance. Check both test axes on the actual printer and paper before printing full-size patterns.

## v1.0.0-rc.6 · Print only the changed sheets

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.6) · [Source changes from v1.0.0-rc.5](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.5...v1.0.0-rc.6)

- Full workshop PDFs carry a packet reference and individual sheet codes. Compare a previous PDF or choose one of the last 24 saved references on this PC.
- Restore the old paper and section choices while keeping the current frame and shop settings. A replacement PDF lists which pages to keep, replace, insert or remove.

**At the bench**

Make one complete coded packet if the old cover has no reference. Keep pages only when their codes match. Check handwritten notes separately.

## v1.0.0-rc.5 · Corrected blank lengths and paired tracing kits

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.5) · [Source changes from v1.0.0-rc.4](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.4...v1.0.0-rc.5)

- Corrected the joint-datum schedule. Each end now includes any miter tip extending beyond its allowance. The first mark moves if that extra material is at the feed end.
- Cut lists separate finished length from the blank to mark. Stock CSV and AI results carry the corrected blank measurements.
- Bundle setup sheets and matching STL sleeves in one ZIP. Guides can follow tapers, split for removal, stop before bends and carry a raised end ID. Marking strips locate the flat backs.

**At the bench**

Replace blank lists, bend records and marking strips from RC1–RC4, including copies inside old packets. Check workholding and finishing stock separately. Use printed sleeves only to trace.

## v1.0.0-rc.4 · Workshop presets and modern mountain bike components

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.4) · [Source changes from v1.0.0-rc.3](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.3...v1.0.0-rc.4)

- Group a workshop packet by tube or operation. Filter by tube, follow the bench checklist, select full-size tiles and save named presets.
- Compare 63 FOX fork configurations, Factory finishes, cranksets and mechanical, wired or wireless derailleurs. Check both crank arms and protective boots.
- Repeat or mirror bottle bosses, ports and cable guides across tubes. Omit shift guides for wireless setups while retaining brake and dropper lines.

**At the bench**

Recheck fitting positions, tire and crank clearance after component changes. Replace this build’s blank and bend paperwork with RC5 or later.

## v1.0.0-rc.3 · Paired stay notching and combined workshop PDF

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.3) · [Source changes from v1.0.0-rc.2](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.2...v1.0.0-rc.3)

- Use the Cobra Stay Slayer with actual dropouts on a dummy axle or a measured end reference. Review pointer and vise corrections, spacer position and orientation.
- See the receiving diameter, compare a midpoint cutter on a taper and check the remaining hand work. Review stay reliefs on the flat blank.
- Use Ctrl+Shift+P to collect geometry, jig, cut list, bend, mill and template sheets in one indexed PDF.

**At the bench**

Confirm fixture dimensions and saw fit on the actual parts. Replace this build’s blank and bend paperwork with RC5 or later.

## v1.0.0-rc.2 · Full-length wraps and design folder review

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.2) · [Source changes from v1.0.0-rc.1](https://github.com/RedOctober357/velodraft/compare/v1.0.0-rc.1...v1.0.0-rc.2)

- Print both miters, common stripes and fitting centers on one continuous wrap for a straight, constant-section tube. Export the same surface to CAD.
- Review a folder of designs, filter by finding and open a specific setup. Plan fittings, inspect seatpost and saddle limits, and compare wheel or fork changes.
- Expanded import coverage for belt drives, crank planes and tooth profiles.

**At the bench**

Compare a fresh import if an older copy has drivetrain assumptions. Verify chainline and regenerate affected layouts. Replace this build’s blank and bend paperwork with RC5 or later.

## v1.0.0-rc.1 · First Windows preview

2026-12-13 · [Windows release](https://github.com/RedOctober357/velodraft/releases/tag/v1.0.0-rc.1)

- Create a frame from standards or open a supported drawing as a working copy. Edit geometry, compare parts and use custom tooling profiles.
- Rehearse bend starts and rotations, print tiled stays and inspect A/B notch clocks. Export paper wraps and tracing sleeves.
- Find a workflow or practice design with Ctrl+K. The optional local MCP server can propose changes for review.

**At the bench**

Check imported seatpost type and travel manually. Replace this build’s blank and bend paperwork with RC5 or later.
