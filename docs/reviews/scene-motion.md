# Independent review of 3D inspection and cable motion

The review used synthetic trail frames, the local Rust solver and a disposable headless browser. No customer drawing or installed application was used.

## Findings and corrections

| Area | Finding | Change |
| --- | --- | --- |
| Moving stays | The suggested Horst brake path crossed to the drive side at about +45 and +60 mm before returning to the non-drive caliper. All five suspension layouts were affected. | Both hands are available before a sketch is saved. Brake and shifter points follow opposite arms at their developed stations. |
| Fork | Guides interpolated between crown and axle as the leg compressed. The distance from an automatic guide to the caliper could change by more than 30 mm. | Lower guides translate with the axle. Upper guides stay on the crown. Dragging a lower guide uses the same reference as drawing it. |
| Connections | A swept grip shifted the apparent cable origin. The modeled shift loop and rim brake connections could leave a visible gap. | The controls and cable ends share attachment coordinates. The mechanical shift barrel terminates the actual run and schematic rim calipers receive both brake lines. |
| Travel and stock | A custom intermediate steering angle needed about 2.3 mm more housing than any regular sample. Missing exits could still produce a balance. | Include the live pose in the longest sample, balance and CSV. Suppress stock results for unresolved routing or an impossible service loop. Re-solve cable-only changes and hold stale exports until ready. |
| Section and selection | Software rendering could hide a reverse-wound surface that a pick still hit. A planar part away from the origin could get a section range centered at zero. | Both face orientations render. Section limits follow the mesh. Editing an inspected cable opens its own run. |
| Pose | A hardtail could stay at sag in 3D after changing the drawing position. An independent fork override could survive a pose change. | Initialize the model, assembly preview and cable travel from the drawing pose. A pose change resets the preview fork override. |
| Compact windows | At 970 × 640 the section toolbar could consume the entire 3D viewport. The cable sliders were below the visible preview. | Compact the controls, reserve model space and hide the adjacent summary trays while inspecting in a short window. Keep travel controls visible alongside the stock result. |

## Checks

- `npm run build` checks the TypeScript types and creates the local bundle.
- `cargo test --locked --no-default-features --test cables` checks stored pins, versioning and validation.
- `node tests/inspection.mjs` covers angled surface intersections, opposite section directions, a reverse-wound face in the software renderer, part isolation and editing. Picking matching points on opposite faces of a 73 mm BB shell returned 73 mm, or 2.87 in at two places. Switching rear pose cleared the measurement. Rotating the camera kept it.
- `node tests/cable-motion.mjs` compares automatic guides with the 3D segments of their actual arms in extended, sagged and bottom-out poses. It checks both brake endpoints, fork motion, a blocked path, a delayed solve, loop placement, CSV and an off-grid pose. It also checks the motion controls in a 970 × 640 window.
- `node tests/build.mjs "Cable routing"` covers the existing sketch, fitting, undo, print and layer workflow. `node tests/bike-assembly.mjs` checks assembly dimensions, hardtail pose changes, component visibility, cable geometry and export.

## Numerical cross-check

For each cubic span, reconstruct the curve from its display positions at fractions 0, ¼, ¾ and 1. Compare the length with a separate 512-chord integration. The motion estimate now uses 16- and 32-chord lengths to correct the leading discretization error.

A local sweep covered 1,792 paths across the hardtail and three rear poses each for Horst, direct, driven, high and twin layouts. The four runs used both brakes, mechanical shifting and a dropper. Fork compression was 0, 33, 65 and 130 mm. Steering ranged from −90° to +90° in 30° steps. The largest difference against that reference was below 0.005 mm. Adding a 45 mm service loop changed the estimate by 45 mm within 0.000002 mm.

These numbers quantify agreement on the same modeled curves. Component details, tube-side offsets and loop shape are illustrative. The sample set can miss intermediate extremes. Verify slack, bend radius, fitting allowance and clearance on the actual bike. Section cuts open the mesh and do not add a solid cap. No physical fit, cutting trial or native Windows GPU driver matrix was tested.
