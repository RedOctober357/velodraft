# Route hoses, wires and housing

**Cable routing** has its own workspace. Press **8** or use **Ctrl+K** to find it. Cable runs start hidden in the normal bike view. Use **Show cables on bike** here, or **Layers → Cables** on the drawing. Hiding the drawing layer leaves the route and physical fittings in place.

![A numbered route with editable attachment positions](images/routeSketch.png)

## Plan a rear brake hose

1. Open **Cable practice** and save a working copy. Select the rear brake. Check the two endpoints. Select an endpoint in the list to find it on the bike.
2. Drag a suggested point to begin a custom path, or select **Start from scratch**. Existing guides and ports are separate parts. They remain in the list.
3. Choose a point tool. Click a visible tube or moving member to attach a point, or use **Alt+click** to place a free point in the side view. You can change the attachment in the inspector, move along the selected member or edit a free point’s coordinates relative to the BB. A point on a member follows its geometry. With [custom arms](moving-arms.md), check the drive or non-drive selection. A pin follows distance along the chosen tube as the linkage moves. Non-drive arm pins require RC18 or newer.
4. Use the arrows to order the numbered stops from control to destination. Inspect the suggested path for loops or double-backs. Adjust the bow and review the warning if two consecutive stops approach from the wrong direction.
5. A **sketch point** shapes the line. A **guide** or **port** creates a physical fitting on a supported frame tube. Verify the distance, reference end, clock, size and marks on the fitting sheet. A point on a fork blade or moving link is a routing reference only.
6. Check **Inside** to see dashed internal spans. Use **All runs** to catch overlapping paths, then isolate each run to inspect it. The eye on a run controls whether it appears in the assembled drawing and routing sheets.
7. Use **Print routing sheets** for an overview and stop list. Use **Print fitting schedule** for the actual fitting marks. You can also include cable pages in a print packet.

The front brake follows the fork. The rear brake and shift endpoints follow the rear assembly. A mechanical dropper can add another cable even with a wireless derailleur. Check the installed brake and transmission settings if a service is unavailable.

## Check motion and dimensions

A side projection omits lateral routing, the bend around the head tube, steering lock, slack, suspension travel allowances and the lengths needed at connectors. **Projected path is not a cut length.** Review top-out, sag and bottom-out. Check full steering and suspension movement on the physical bike, including tire, rotor and linkage clearance. The independent travel check for a suspension hose measures its defined endpoint span.

## Check steering and travel in 3D

Select a line in **Cable routing → 3D travel**. Click a blue point or pick it in the list. **Set 3D depth** gives a sketch point an explicit Z in millimeters from the bike center plane before steering. Positive Z goes toward the drive side. With this option off the preview estimates depth from the tube, moving member, lever or caliper. A physical guide follows its clock and position. For a fork guide attached to the sliding assembly, select **Follow lower leg**. Its distance from the axle remains fixed under compression.

Orange is the outer housing. Blue indicates internal routing. **X-ray** draws hidden internal segments through the frame. **Route only** hides the bike. Set a steering limit, inspect the fork at any compression and choose an available rear suspension pose. **Longest sample** jumps to the pose with the longest modeled 3D path. The CSV records the sampled lengths and angles in millimeters and degrees.

A **Service loop** adds the entered developed length to the first exterior span. The preview bows the path between its two fixed anchors. **Available length** is the physical stock on hand. Zero leaves the comparison off. The estimate samples zero, half and full lock in each direction, distinct fork positions at extension, design sag, half and full travel, and available rear poses. It does not test every intermediate position, simulate flexible hose forces, size connectors or detect chafing. Confirm each run on the bike before cutting. The ordinary routing sheet still shows side projections.

## With an assistant

Read `get_design` with `{"group":"cables"}` and inspect the existing fittings before editing. Cable keys are `frontBrake`, `brake`, `shift`, `dropper` and `power`. Use `preview_changes` on an example drawing with the following arguments.

```json
{"patch":{"cables":{"brake":{"manual":true,"pins":[{"target":"dt","at":0.86,"offset":12,"order":1},{"target":"dt","at":0.19,"offset":8,"order":2}]}}}}
```

Optional pin fields are `z` for signed depth and `lower` for a fork guide fixed to the lower leg. The optional line fields `serviceLoop` and `available` use millimeters. Using these fields requires the updated reader for v15 drawings.

A tube point uses a fractional `at` position along the tube and a normal offset in mm. A free point uses `x` and `y`. Use `null` for an individual run to clear its sketch. Replacing a pin list replaces all its points. To add a physical fitting, use [preview_fittings](mcp-tools.md#preview_fittings). Check the proposed complete `routes` list before applying. Reordering changes the path while preserving the design coordinates of each fitting.
