# Coverage and workshop checks

[1.6.0 feature map](README.md#feature-map) · [Workshop guide](framebuilders-guide.md) · [What changed](../CHANGELOG.md) · [Release checks and roadmap](roadmap.md)

**In 1.1** · The [frame lock](frame-setups.md) preserves the welded frame under supported equipment edits. [Rear hardware](rear-hardware.md#inspect-the-junction) offers 26 dropout and 16 yoke presets with illustrated views, measured interfaces and 29 matched insert pairs on seven conventional bodies plus family-specific fittings. The model inspector shows the stays, both dropout sides and the insert separately. Reference envelopes, catalog silhouettes and estimated offsets need physical checks. The [Shop floor](shop-floor.md) animation is for resolved rigid stock moves between supported straight-tube passes. The phone viewer shows one fixed setup. It cannot detect future edits on another PC.

Import coverage depends on the drawing and the features it uses. Test with a duplicate of a familiar design before adopting a layout.

## Workshop changes in 1.6.0

[Run six exercises](workshop-practice.md) or read the [release checks](reviews/1.6.0.md). A saved bike with an attached suspension yoke, named 3D measurement or new tandem fabrication settings requires a 1.6.0 reader. [Check compatibility](updates.md#updating-to-160) before sending it to a colleague.

- [Protect one miter](as-built.md#recover-a-blank-with-one-finished-miter) and [check alignment](as-built.md#check-frame-alignment). A tube trial assumes that the existing cut still matches the drawing. Alignment readings belong to the shop on this PC.
- [Tandem fabrication](tandems.md#fabricate-the-two-bays) has its own two-shell packet, tubing view and DXFs. Generic single-rider exports continue to describe the master.
- A [saved suspension yoke](suspension.md#attach-a-yoke-to-the-assembly) follows the chosen body. [Saved dimensions](drawing-studio.md#measure-in-the-3d-model) flag missing or changed surfaces. Neither verifies a manufactured part.
- [Compare X3 readings](x3-checks.md). The two published comparisons leave some motion readings limited by picture resolution and several force and kickback differences unresolved.

## Starter frames and workshop changes in 1.5.0

[Kids’ frames and workshop guide](starters-and-workshop.md) covers two editable starting layouts, feet-on-ground fit, front and reverse fork arches, the Strato shell reference, the yoke surface study and per-member cut comparisons. [Release checks](reviews/1.5.0.md) identify approximations, hold conditions and unverified physical fits.

## BB offset in 1.4.2

[Set F for a yoke](custom-hardware.md#set-the-yoke-bb-offset) and compare the resulting shoulder positions on the bike, in Hardware fit and on the drawings. The [release review](reviews/1.4.2.md) covers old files, signed offsets, independent arms and the physical measurements still needed.

## Sidewinder checks in 1.4.1

[Check a yoke profile](custom-hardware.md#fit-a-sidewinder-to-the-bb) in plan, side view and 3D. Compare the BB cut and plug with the actual parts. [Verification and remaining limits](reviews/1.4.1.md) include measured overrides, the uncut blank and imported drawings.

## Workshop studies in 1.4.0

- [As built](as-built.md) reconstructs rigid side geometry. Use the separate [alignment table](as-built.md#check-frame-alignment) for lateral readings. Check weld quality and part contact in person. Blank recovery accepts two uncut ends or [one finished feed-end miter](as-built.md#recover-a-blank-with-one-finished-miter).
- [Inspection](drawing-studio.md#measure-in-the-3d-model) measures visible triangles. An illustrated shape may differ from the component. A section clips the view only.
- [Frame families](size-run.md) use the active master setup. Held sizes are excluded from the bike files. [Tandem](tandems.md) includes two rider stations, timing centers, a separate tubing view, split members, a cut list, mill sheets, wraps, station tables and two fixture origins. The general bike packet still describes the master.
- [Paint wraps](finish-planner.md) need a supported constant round section and verified print scale. [Loadouts](cargo.md) compare estimated masses. Straight bottle removal and strap spacing need a physical check.
- [Release checks and open work](reviews/1.4.0.md) separate software verification from pending physical trials.

## Feedback in 1.0.0

[Feedback](feedback.md) captures the visible Velodraft content or a supplied image. External Windows dialogs require a pasted snip. Local notes work offline. Sending, looking up a receipt and opening the maintainer inbox need a connection. The hosted note and image are available for up to 90 days. Private submissions automatically open or update a private GitHub issue with tracking fields. The inbox can accept a report while GitHub is unavailable. The maintainer can retry a queued update.

The Windows startup test checks capture, local storage and export on a synthetic profile. Renderer tests cover 100%, 125%, 150% and 200% display scaling, a moving linkage, a 3D view, a print preview and a partially typed dimension. The MCP checks cover consent, explicit image retrieval, expiry and revocation. Simulated scaling does not exercise every physical monitor, graphics driver or printer.

## Cockpit and app updates

- [Compare stems](stems.md) includes OneUp, Generic, ENVE, saved presets and installed local stems. The 12 ENVE choices use tabulated bar centers, nominal dimensions and size-specific masses. The test set covers both families at three head angles, fixed bar coordinates, custom fit pairs, grip and steerer positions, weight, manual edits, save and reopen. Verify clamp height, faceplate and internal routing on the actual build.
- [Connect your AI](connect-ai.md) supplies a local executable path and setup instructions. Sharing is a separate choice. The client needs support for a local Windows process.
- [App updates](updates.md) use a signed inventory and signed archive. Tests cover modified or missing package files, collisions during the swap, incompatible releases, interruption, failed restart, user data preservation and switching running Windows images. Startup retrieves release details and prompts only for newer versions. Download and restart are separate choices. A power loss may require opening the previous copy manually.

## Custom stays in RC21

Hardtails support [measured contacts](custom-hardware.md) from numeric input, a calibrated side image, text DXF or selected STEP features. One view cannot establish sideways depth. Confirm the actual part. Local checks cover hood footprints on a shared cylinder or straight tube ends at two plug or socket connections. Review the remaining geometry separately. The full-size sheet compares placement and omits the hardware body.

## Design

- The parametric model supports independent wheel and tire sizing, mixed wheels, 32-inch examples, front and rear spacing, fork length and sag, headset stack, crank and chainline choices, a bottom bracket, dropouts and conventional double-triangle frames.
- Multiple pairs can drive the front triangle. Converting the current drawing to a new pair captures the solved numbers before the next edit. Check the effect of later component changes.
- The component library combines built-in standards, user presets and supported local component properties. Check the source in **Help → References**, your item revision and the measured part. “8-bolt” refers to the direct-mount chainring interface when selected on a crank. It does not by itself specify chainline, axle or frame clearance.
- The 3D inspection view uses modeled tube paths with schematic components. These are fit and assembly aids. [Moving rear assemblies](suspension.md) use planar mechanisms with lateral hardware envelopes. [STEP export](solidcraft.md) includes fixed tubing and custom fork members, with optional bores and joint trims. STEP excludes purchased components, moving arms, hardware, reliefs and parametric history. [GLB](solidcraft.md#choose-a-format) saves selected mesh parts at one pose.
- [Extra tubes](extra-tubes.md) attach in the center plane to eligible frame members. The legacy importer recognizes straight seat-to-down tube links with known station and diameter fields. Recreate unsupported connections and bends manually.
- [Bottle and cargo placement](cargo.md) uses projected load and removal envelopes. It cannot verify three-dimensional hand access, cage flexibility, rail slot reach or weld strength. Held rows retain diagnostic values. Their pitch strips, DXF drill crosses and wrap marks are omitted.
- [Custom bags](bag-designer.md) use finished panel outlines, depth and approximate attachment paths. Zippers are references. The app does not calculate seam allowances, fabric stretch or attachment strength. Sampled travel checks cannot certify the loaded shape or steering clearance. Explicitly entered bag and load weights contribute to estimates.
- [Derive stay bends](derive-stays.md) searches a limited set of bend layouts for a hardtail. Check misses, end cuts, real die geometry and stock before adopting a trial.
- Wheel spoke, gearing and rider estimates require verified inputs. The tire envelope smooths over individual knobs. Chainring and crank checks use simplified swept envelopes. Verify runout, steering, flex and dynamic travel separately.

### Dropouts and yokes

[Locate hardware points](custom-hardware.md) transfers centers from a scaled side drawing or STL or OBJ projection. The depth is a separate measurement. Applying the points returns affected dropout flanges to draft. Verify flange coverage, fixed datums on sliders and any yoke joint against the real part. The source shape is a temporary reference.

### Fitted edges and artwork

The side and 3D views follow sampled miter edges for supported tube ends. A held end stays square. A foreground part can hide the joint in an assembly. Use [Inspect cuts in 3D](drawing-studio.md#look-at-the-joint-from-both-sides) to reveal the reliefs. The views show the nominal finished edge. Check the wrap, cutter and any remaining handwork separately.

[SVG decals](drawing-studio.md#add-your-own-down-tube-decal) accept a static subset up to 512 KiB on the down tube. A separate [head badge](drawing-studio.md#apply-a-head-badge) accepts an outlined SVG, PNG, JPEG or WebP. It represents printed artwork on the surface. The side view clips to the visible tube and the 3D preview wraps on the drive side. Use outlined text and expanded shapes. This is an appearance check. It does not calculate a transfer pattern or a paint mask.

## Rear suspension

For [moving arm jobs](arm-work.md), the raw zero is the first letter of the member even when the other end is milled first. Each hand needs both mating barrels for a rough cut and a matching lot for a bar assignment. The rack rounds cuts and kerf up to 0.01 mm and flags a trial if it reaches its search limit. Recheck actual availability, setup and holds when reprinting.

Start with **Horst practice** or choose a layout in **New bike**. The seven [linkage studies](suspension.md) cover pivot entry, travel, gearing, brake response, spring rate, sampled clearances, hardware and coordinate exports. The solver flags limits such as a toggle or short stroke. Read the completion status before comparing two travel curves. A separate Horst reference checks the solver against independent data. Its parts and frame can conflict.

The [pivot board](suspension.md#build-a-pivot-board) uses flat cards, fixed centers and an eye-length gauge. Pin measurements compare a mock-up with a prediction. The [graph tool](suspension.md#read-an-exported-graph) samples a straight-axis image. Use a numerical export where possible. Two [independent force tables](linkage-design.md#normcalc-cross-check) include anti-rise under matched assumptions. The [X3 worksheet and published comparisons](x3-checks.md) cover 22 motion readings and document unresolved force and kickback differences. Live starter and physical measurements are outstanding.

**Rocker practice** can include a rounded [through opening](rockers.md#add-a-through-opening). The mass and patterns include the opening. The motion screen conservatively checks the uncut outer envelope.

**Rocker practice** adds [bearing seats, spacers and shock positions](rockers.md). Check the actual parts against the [bearing study](../research/pivots/README.md) and [shock drawings](../research/shocks/README.md). The pair outline, face-specific hole centers and plate section describe nominal mock-up geometry. The sweep treats each plate as solid. A hole in a plate does not give clearance credit to another component. Standoffs and bearing retainers require a separate physical review.

A moving rear assembly changes the applicable drawings. Fixed-stay cut lengths and miters cannot describe these links. Use the study sheets for mockup and verify joint paths, shock clearance, both crank sides, brake hose travel, bearing and fastener access with real hardware. [Arms](moving-arms.md) produces mock-up sheets for custom constant round tubes with measured cylindrical targets. A held or unmeasured setup has no pair of cut wraps. Bridge and lug design, nonround moving profiles, strength and fatigue remain separate checks.

[Hardware practice](axle-trials.md) includes the two contact faces of each extended bearing, an independent spacer stack per side, an external receiver and overlap checks. The sampled sweep includes exposed hardware with known diameters. It excludes buried shafts, unmeasured parts and intended local contacts. No analysis of thread strength, engagement requirements, installation preload, deflection or fatigue is included. A check against a user-entered target applies only to that measurement.

## Custom rigid forks and cable sketches

The [fork builder](custom-forks.md) models two mirrored blades, a steerer and either unicrown miters, segmented crown tubes or measured socket seats. A rake bend can be combined with a unicrown shoulder bend. Crown tubes share stock. Blade stock is also shared even if the rear stays are independent. Local upper and lower tangents determine the angle of each miter. Orthographic projections can shorten oblique features. Use the bend-plane views and developed schedule to locate a bend.

Measured fork stock, component masses, jig zeros, caliper and brake mounts, actual sockets, hood shapes, rim and spoke envelopes and material suitability remain workshop checks. The tire model uses a round cross section. Verify the real opening through the crown and with the wheel turned. The fixture page gives targets until a calibration is checked in this shop. The [frame fixture](fixture-systems.md) has independent references.

The [cable editor](cable-routing.md) pairs a side sketch with a sampled 3D model for steering, fork and rear travel. Physical bend radius, strain relief, routing slack and unsampled poses need a separate check. Sketch points are independent of hardware. The routing sheet is unsuitable for ordering or cutting hose to a final length.

## Component assumptions

The comparison tools use the drawing dimensions and [model-specific references](../src/sources.json). Fork length, travel and offset drive the geometry. The chassis artwork and finish help identify the family. The illustrations do not reproduce a fork’s complete clearance envelope. The same caveat applies to rear shifting hardware, batteries, cable curves and guard shapes.

The drivetrain illustration follows the selected tooth counts and a guide and tension pulley model. It keeps an illustrative loop length across the included multi-speed cassettes. The cage pivot, spring response, pulley positions and transverse stack are estimates. Use the specific component instructions for chain sizing, B-gap and setup. Select the actual freehub, dropout interface and shift connection. A wireless control can still require a battery lead at the rear derailleur. Unused fittings remain on the drawing until you disable or remove them.

The crank study uses a swept inner profile from explicit measurements, a supported SRAM reference or a flat estimate. Distances are from the frame center plane on each side. The drive-side W5 estimate applies only near the outer portion. Interpolation of the left-side offsets and optional boot coverage are approximations. Check the inner arm root, spider, guards, actual chainring shape and any yoke separately. Only add boot material once. Verify any imported crankset hidden in the source.

A fitting row places individual center marks along a developed tube. Mirroring maps the clock to the opposite stay. The row preview checks the resulting positions. The drawing cannot establish whether a new hole or boss is structurally suitable. Full-scale bands are restricted to eligible straight round sections. Use a schedule for held marks and other sections.

## Weight estimates

Open [Estimated weight](framebuilders-guide.md#topic-weights) for grams per item, frame and component subtotals, and the complete build in kg and lb. [See an example](images/weights.png).

| Item | What the calculation includes |
| --- | --- |
| Tube stock | Developed length through bends, section dimensions, butt lengths, wall transitions and material density. Custom density is in g/cm³. The cut list keeps the pre-notch estimate. |
| Tubing in the frame | The model samples notch depth around each valid end and integrates the wall removed or extended past the joint. An invalid contour keeps the uncut tube estimate and marks it provisional. Unmodeled ends stay square. The estimate ignores holes and stay reliefs. |
| Frame hardware | Dropouts, sliding inserts when fitted, yoke, fittings, brake tab, joining material and coating. Generic joining and coating allowances start at 35 g and 100 g. Adjust these for your process. |
| Components | Fork with front axle, steering, wheels including rear axle, tires, tubes or sealant, drivetrain, pedals, brakes, seating, fitted racks and fenders. Counts known pumps, B-RAD hardware, entered weights for installed loads and enabled bags. Add unweighed cages, tools and contents manually. Rider weight stays separate. |

**Published** uses the matched preset. The [OneUp V3](https://www.oneupcomponents.com/products/dropper-post-v3) uses rated travel and diameter. A travel shim keeps the original post weight. The dropper remote and housing are separate. Bars use [V2 Carbon](https://int.oneupcomponents.com/products/v2-carbon-handlebar), [Aluminum](https://uk.oneupcomponents.com/products/aluminum-handlebar) or [Carbon E-Bar](https://int.oneupcomponents.com/products/e-carbon-handlebar) figures. Trimmed bars use a proportional estimate. [OneUp stems](https://www.oneupcomponents.com/products/stem) include the clamp bolts.

**Reference** uses a similar component. Fork weights can vary with model year, damper, wheel size, steerer length and axle. The [Strato DSO-22 listing](https://stratocycles.com/products/strato-dso-22-dropouts) gives about 190 g. Velodraft assumes that covers both bodies without inserts. Verify those parts separately. Click a source label for the manufacturer page.

**Estimate** uses a planning allowance or a formula, including rim width and diameter, spoke count, tire size, drivetrain type or rotor diameter where applicable. Wheel and tire construction can make a large difference. Enter real weights before comparing small changes. If a weighed assembly already includes another listed part, set the overlapping item to zero. Check the saved entries after replacing parts. An inactive item stays in the project and contributes nothing until refitted.

## Stock planning

The A crop runs from the usable end to the finished longest tip. The rough blank includes the material outside both tips from the active bend schedule. For measured butts, each reserve is the distance along the tube past the deepest part of the notch to the end of the full wall. The fit interval enforces the requested reserves, the end allowances and the physical length together. A linked pair uses the intersection of both intervals. The balance point is a proposal until you apply it. Verify supplier transition locations, taper, oval orientation, tooling grip and heat-affected areas independently.

A nonzero stock length on the drawing reserves a dedicated length for planning. An identical measured rack entry is counted first. Each shaped or butted tube uses one piece. Matching uses the material, density setting, stock ID, both end sections and nominal gauges. Confirm the actual lot and each measurement. A taper warning requires an independent check against the real tube. An incompatible or unavailable stock length cannot supply a shared cut.

Shared cuts require a positive kerf and constant section. The planner compares possible subsets per physical bar and maximizes the number of blanks, then covered length. Ties favor fewer bars and less stock. For shared cuts it rounds lengths and kerf up to hundredths of a millimeter and usable length down. The final separating cut is included before counting the remnant. Read the physical A and B positions from one end. Review the feed letter separately. This is one job at a time. A filtered packet can reuse stock shown in another packet. No amounts are reserved across jobs or automatically deducted. The head tube and bottom bracket shell have separate stock reports.

The [section editor](stock-profiles.md) uses 2–32 developed stations from the usable A edge. The outer profile changes continuously between the given dimensions. Shape changes can place the cut across a transition. Inspect the local section and the resulting hold or approximation. The wall schedule is separate. Enter the outside radius for square and rectangular stock. Verify unmeasured forming, twist and corner thinning on the physical part.

The tube length table uses the longest and deepest rim points independently of which side they fall on. Stripe distances give local checks. Use the rough blank and allowances for stock planning.

## Comparing saved designs

Previous saves reads local backups from the Previous folder. New backups include a tag for the original full path. Older copies have only a filename and are marked for verification. A project that was moved or renamed may need Open reference. A date is the time the backup was made. A project revision is a label chosen by the builder. Save As starts a different file history.

The workshop comparison recomputes both drawings with today's application, shop, die library, stock rack, allowances, jig and paper settings. Dimensions are compared at the displayed precision. Component rows use installed layout dimensions and preset names. Fittings use their row numbers. Inserting or reordering fittings can change several rows. The report covers the listed measurements and setups. Other input edits may appear only under Inputs. Issues persist on the design even when they are identical and absent from the list of changes.

A change in free-end direction or a single stripe rotation of at least a quarter turn between matching passes brings up both mill views. Smaller changes still appear in the table. Held ends have no new cutting settings. Drawing changes can affect other tubes or the remaining setup even if a given change is hidden by a filter. Always check the full current drawing.

The optional sheet estimate compares two simulated packets with the current selection. The original paper might use a different revision, printer, tooling, selection or release. Reprint changes selects a saved reference from this comparison only if its full identifier matches. Otherwise choose a previous packet or open the original PDF. Revision reports carry no workshop proof and cannot serve as a previous packet.

## Print packets

The bench checklist records work by physical tube. A dash in an operation column means the model does not supply that operation. A check box never overrides a hold. Confirm the fixed labels A and B before switching end, side or feed direction. Paired fixtures retain both sides even in a single-tube packet. Whole-bike reports and general warnings still apply. Scoped cut lists report only the selected stock. Save the design revision before printing.

The **Mill and wraps** preset attempts a continuous wrap on straight, constant-section stock. The contents list any substitution when only an end wrap is available. If a joint is on hold, a partial wrap can contain just the verified end. Missing sheets and skipped tiles are separate conditions. Check the index, registration labels and review pages. The PDF requests unscaled printing, but printer drivers and viewers can resize pages. Check both 100 mm scales with a rule.

Named packet presets and the remembered selection travel in shop backups together with the die library, fixture and print settings. A nonempty tube rack and named printer profiles travel with the backup. Older transfers without those groups keep the local records. A backup that predates packet support leaves local presets in place. A newer backup replaces them after review. It excludes bike files and the project library.

**Include private shop records** adds bend trials, scale readings, offcut calibrations, estimates, quotes, supplier history, recorded operation times, job costs and work history. [Compare shop results](shop-data.md) describes the grouping and rounding rules. New record fields need RC16 or newer. Leave it off for a settings-only transfer. Restoring a backup with these records replaces the local set after review and saves the previous set locally. A backup without this group leaves the local records in place. Keep shop backups private even when this option is off because settings can include notes. Share the reviewed customer PDF for a quote.

Each printer profile records prior measurements by orientation, paper, margin and tile overlap. A page setting change needs fresh readings. Optional diagonal checks compare the 100 mm square to 141.42 mm. Estimated drift assumes a uniform scale along each axis. The app does not change the PDF geometry, select a Windows device or validate its physical output. Use a new test when changing device, driver, viewer, tray or stock. Verify the gauge on the actual sheets, especially custom roll pages.

## Stay reliefs

Single circular reliefs on chainstays and seatstays can be positioned from either end of the inside or outside profile. The modern chainstay cutout inputs in imported drawings use A for the inside and B for the outside. The leveled plan uses the dropout end face and the front joint plane. The dimension follows the edge, so a flat chord does not determine the edge span on a bend. Projected runs and the estimated developed centerline station are shown separately. Opposite sides have independent entries. A hold suppresses the corresponding full-size relief drawing and DXF profile. Standard bend records, material, clearance, joint computations and the assembly view still represent the original tube. These outlines do not describe a crushed section, weld or reinforcement.

## Joint checks

For a held cut the inspection view fixes the single stripe at 12 and reads into the selected end. The double stripe appears at 3 on A and 9 on B. A mill setup can require a different orientation. Each marked sector spans a set of unsuccessful samples, including half a sample at each boundary. The model uses 720 evenly spaced parameter samples and measures along the actual round or elliptical section at the joint datum. Reported distances follow the rim. They are not axial cut depth, weld contact area or a gap in millimeters. Unresolved bends, draft parts and absent receivers can prevent a map.

[Custom hardware](custom-hardware.md) covers hardtail stay ends. Register a drawing or model at the axle or BB. Round hoods accept a movable landing and a sampled cylindrical miter. Plugs and sockets use a physical square cut with insertion and section checks. Only contacts on one shared cylinder are compared for footprint overlap. Reference triangles can flag a sampled miss, but cannot certify material between points, load capacity, welding allowance or collision-free travel. The desktop supports STEP face selection. Arbitrary freeform cutting surfaces and positioning separate models on moving suspension arms remain open.

The stay search compares attachment positions with the original dropout coordinates, die radii and section dimensions. It can move the roots inward or shift the seatstay along its receiver. It does not substitute a modeled yoke, edit dropout hardware, change the actual stock or size unknown tabs. A shared root can move independent stays together. In feed mode a straight feed can change. Point mode preserves corner offsets but can change bend angles. The solver evaluates both sides again, including end contours and estimates for tire, chainring and cranks. A conservative center plane check screens the uncut stay at the sampled stations. The search has finite range and may miss possibilities requiring other edits.

A negative gap blocks the edit. A small positive gap below the design target requires explicit acknowledgment in the editor. Review all remaining warnings and check both sides in the actual fixture. Measure the die grip and workholding before setting minimum straight. Recompute the setup sheets after any change.

## Tube orientation

A and B identify physical ends. Changing the feed direction leaves those labels in place. For both stays, A is the rear dropout. For a conventional top tube A meets the seat tube and B meets the head tube. For a down tube A meets the BB region.

The operator setup projects the selected cylindrical saw against the local stock contour with its actual tilt and offset. A tapered receiver can still require filing. The preview cannot predict tool runout, workholding or the shape of a hand-finished joint. Select the illustration to withdraw the saw. At the end view, **Top**, **You**, **Table** and **Away** refer to the mill. The blue single and orange pair must agree with the indicated cut end. On fork blades, mark both ends installed and follow the separate transfer instruction.

The indexed single and double stripes are physical marks. Their clocks are read looking into the cut end toward the stock. The operator view places the cutter on the left and stock on the right. At 90° included the stock is square, and the off-square reading is 0°. Follow the stated free-end direction independently of either angle. A second receiver at one end can require a new setup before turning the stock end for end.

**Pass order** starts at the chosen end and keeps each relief after its primary operation. The view changes when the level tube swings about a vertical axis. The clock of each stripe then mirrors from one end to the other. A new roll is the remaining change from that mirrored clock. Look into the new end for the direction of rotation. When the cutter stays at one end, compare both marks directly. A change of tilt is independent of those steps. The symbol for a longest tip refers to the finished contour across all passes at that end.

For a bent tube, mark the straight at each end in the installed position. Compare the local straight just beyond the cut to the spindle drawing. The other end of the formed tube can point elsewhere. No roll is inferred across the bends or through a manual contour. A profile-only step keeps the contact dimensions and omits cutter settings. Review the paper outline or shaped guide. A held end blocks the sequence for that tube. Use the separate joint review to diagnose it.

**Check my marks** compares the entered end, the two clocks rounded to the displayed minute, and tilt direction. Each minute is half a degree of roll. A match is a consistency check only. It cannot verify the physical part, setup angle, orientation of the marks on the installed tube, workholding or tool. Use the numeric stripe angles on the mill sheet and check on scrap. The readings clear on a new pass.

The centerline bend record is authoritative for the modeled bends. It reports the feed since the previous bend, absolute start and finish stations, stock turn, arc radius and angle. Check all these against an offcut. A die preset must be selected to apply its corrections. A nominal radius is not a measured recovery curve.

A joint is a layout datum. The leading and trailing blank allowances are minimums measured from that datum, extended independently to include the two longest miter tips. The extension rounds outward to 0.01 mm. In tip mode the specified allowances are added outside the tips. Reversing the feed swaps lead and tail roles. Swap the allowance inputs too when keeping the same physical blank. The head tube and bottom bracket shell retain their finished lengths. Review retained butt material and workholding separately. Regenerate blank records from RC1 through RC4.

## Printed and exported results

The printer check, tiled frame, stay drawings, wraps and marking strips require actual size wherever marked 1:1. Match both axes, sheet IDs and overlap marks. A table or diagram without a 1:1 mark is for reference. DXF coordinates are in millimeters. STL tracing guides are dimensioned in millimeters. Verify scale on import. Use the tracer only to mark the tube, never as a cutting, welding or clamping fixture.

A missing closed intersection, a rim on a bend, inadequate straight length or an invalid surface can prevent a template. A shaped receiver can require the developed contour even when a reference angle exists. Treat finite dropout pad estimates as drafts until measured. A slider trial holds the welds fixed. The fixed-loop length suggestion assumes zero slack and does not set belt tension.

Tracing guides use the modeled local height and width slopes. Grip stops at the first bend, profile transition or other limit. The batch exporter shortens grips within the 5–180 mm range and splits any narrowing bore. A shorter available land is held. The flat pattern for a changing oval remains approximate. The local shaped guide uses the sampled surface. Check actual taper and clocking. Raised letters are included at grip lengths of 20 mm or more on the normal tracing meshes. Short grips and test rings have no letters. One and two base bands distinguish A and B.

The optional ZIP contains the same PDF and selected guide files. Strip marks G-A and G-B locate guide backs on the developed blank from the same starting edge as the bend marks. Read the guide card for the end-specific distance. If a reliable opposite edge is unavailable, do not infer an absolute blank position from a valid local guide.

Packet comparison uses a SHA-256 digest for each page, including the nested vector artwork, layout, internal destinations and guide contour data. The paper code is an eight-character shorthand. The cover identifies the packet. Pages are compared by binder position. A page number change or revised title block can require replacement even with the same geometry. A revision-only header can stay on a matching retained sheet. Whole 1:1 template sets travel together. Match the older code to the original paper before reusing pages.

Saved references contain design name, revision, paper settings, selected sections, sheet codes and time. They are local to this computer and excluded from the shop backup. A full or replacement PDF carries its own record. The comparison reads the original embedded record. It cannot detect handwritten changes or edits from another PDF program, or verify that an earlier print was made or assembled. Use the original file and a complete packet when in doubt.

## Reading legacy drawings

The importer handles supported XML properties across several generations. It reads common front and rear geometry, wheel and component inputs, tube profiles, supported bend data, bosses, selected dropout families and finish colors. It does not recreate all artwork, fonts, annotation positions, hidden items, proprietary component geometry or construction history. It saves native .velo projects only.

Pay attention to warnings for wishbones, yokes, unusual seat offsets, bends in two separate projections, overlapping tangents, reverse or out-of-range bend stations, unsupported bridge shapes and incomplete receivers. Check both sides, especially when an older drawing has an independent left stay. Use **Preview bend adjustment** to evaluate an alternative without automatically replacing the original geometry. Meeting a requested tail length does not imply that the tire, weld, stock or forming limits are met.

## References

Inspect the model-specific sources in [the reference list](../src/sources.json), including [OneUp V3](https://www.oneupcomponents.com/products/dropper-post-v3), [Cobra TOOB Bender](https://cobraframebuilding.com/product/toob-bender/), [Creator fixture resources](https://cobraframebuilding.com/creator/resources/) and [SRAM UDH](https://www.universalderailleurhanger.com/). Product names identify compatibility. Customer files and local component libraries stay on your PC.
