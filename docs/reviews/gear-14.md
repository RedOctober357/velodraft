# Gear and finish review for 1.4

Reviewed the combined editor on synthetic trail builds. The headless renderer used the local 1.4 development engine. No customer files were used.

## Findings and fixes

| Workflow | Resolution |
| --- | --- |
| Visibility and loadout | Bosses and guides, bottles and cargo, bags, and cables have independent switches. Bike only suppresses detachable gear without overwriting the prior layer choices. Overview thumbnails use each project's own loadout. |
| Export and comparison | Entering Image from Line drawing or changing the SolidCraft starting assembly preserves hidden equipment. One-off export controls do not edit the bike. Detachable standoffs export with their carrier. Fixed-frame variants retain the selected loadout, placements and paint stations. |
| Paint and artwork | Clicking the current datum no longer mirrors a mask. Both seat stripes follow the developed tube length. The proof, PDF and CSV show graphic centers from both ends. The CSV uses the head badge's upper datum for its editable measurement. |
| Small windows | Inspection settings use two columns where space permits and scroll within the viewport. The compact check covers 1024 × 660. |

## Verification

Run `node build.mjs`, then the scripts in `tests/` with Node. The desktop test harness accepts a copied engine via `VELODRAFT_TEST_ENGINE`.

- `packing.mjs` covers the three loadouts, variant weights with the selected component presets, removal contact, stationary marks, mirrored attachments, SVG and Overview.
- `bike-assembly.mjs` reads saved GLB geometry, checks the retained boss mesh, tests hidden groups and reopens the live view after export.
- `finish-plan.mjs` checks repeated datum clicks, end distances on a head badge placed a quarter of the way from the top, seat stripes, wraps, artwork and paint colors.
- Regression coverage includes `drawing-menu.mjs`, `saddles-cargo.mjs`, `bags.mjs`, `bag-exports.mjs`, `inspection.mjs` and `cable-motion.mjs`.

Visibility is independent of mass. Layout tools retain planned equipment for clearance checks. The removal preview uses a straight sweep. Graphics on changing sections and bends still need a physical fit check. These tests exercise exported files and previews without a physical printer, mill or external CAD package.
