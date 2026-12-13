# Coverage and workshop checks

Velodraft is a working design tool. It does not implement every BikeCAD feature. Test with a duplicate of a familiar design before adopting a layout.

## Design

- The parametric model supports independent wheel and tire sizing, mixed wheels, 32-inch examples, front and rear spacing, fork length and sag, headset stack, crank and chainline choices, a bottom bracket, dropouts and conventional double-triangle frames.
- Multiple pairs can drive the front triangle. Converting the current drawing to a new pair captures the solved numbers before the next edit. Check the effect of later component changes.
- The component library combines built-in standards, user presets and selected local BikeCAD component properties. Check the source in **Help → References**, your item revision and the measured part. “8-bolt” refers to the direct-mount chainring interface when selected on a crank. It does not by itself specify chainline, axle or frame clearance.
- The 3D inspection view uses modeled tube paths with schematic components. These are fit and assembly aids. Rear suspension linkages, arbitrary freeform solid modeling and full-bike 3D interchange are outside this implementation.
- Wheel spoke, gearing and rider estimates require verified inputs. The tire envelope smooths over individual knobs. Chainring and crank checks use simplified swept envelopes. Verify runout, steering, flex and dynamic travel separately.

## Stay reliefs

Single circular reliefs on chainstays and seatstays can be positioned from either end of the inside or outside profile. The modern chainstay cutout inputs in .bcad drawings use A for the inside and B for the outside. The leveled plan uses the dropout end face and the front joint plane. The dimension follows the edge, so a flat chord does not determine the edge span on a bend. Projected runs and the estimated developed centerline station are shown separately. Opposite sides have independent entries. A hold suppresses the corresponding full-size relief drawing and DXF profile. Standard bend records, material, clearance, joint computations and the assembly view still represent the original tube. These outlines do not describe a crushed section, weld or reinforcement.

## Tube orientation

A and B identify physical ends. Changing the feed direction leaves those labels in place. For both stays, A is the rear dropout. For a conventional top tube A meets the seat tube and B meets the head tube. For a down tube A meets the BB region.

The indexed single and double stripes are physical marks. Their clocks are read looking into the cut end toward the stock. The operator view places the cutter on the left and stock on the right. At 90° included the stock is square, and the off-square reading is 0°. Follow the stated free-end direction independently of either angle. A second receiver at one end can require a new setup before turning the stock end for end.

The centerline bend record is authoritative for the modeled bends. It reports the feed since the previous bend, absolute start and finish stations, stock turn, arc radius and angle. Check all these against an offcut. A die preset must be selected to apply its corrections. A nominal radius is not a measured recovery curve.

## Printed and exported results

The printer check, tiled frame, stay drawings, wraps and marking strips require actual size wherever marked 1:1. Match both axes, sheet IDs and overlap marks. A table or diagram without a 1:1 mark is for reference. DXF coordinates are in millimeters. STL tracing guides are dimensioned in millimeters. Verify scale on import. Use the tracer only to mark the tube, never as a cutting, welding or clamping fixture.

A missing closed intersection, a rim on a bend, inadequate straight length or an invalid surface can prevent a template. A shaped receiver can require the developed contour even when a reference angle exists. Treat finite dropout pad estimates as drafts until measured. A slider trial holds the welds fixed. The fixed-loop length suggestion assumes zero slack and does not set belt tension.

## Reading legacy drawings

The importer handles supported XML properties across several generations. It reads common front and rear geometry, wheel and component inputs, tube profiles, supported bend data, bosses, selected dropout families and finish colors. It does not recreate all artwork, fonts, annotation positions, hidden items, proprietary component geometry or construction history. It saves native .velo projects only.

Pay attention to warnings for wishbones, yokes, unusual seat offsets, bends in two separate projections, overlapping tangents, reverse or out-of-range bend stations, unsupported bridge shapes and incomplete receivers. Check both sides, especially when an older drawing has an independent left stay. Use **Preview bend adjustment** to evaluate an alternative without automatically replacing the original geometry. Meeting a requested tail length does not imply that the tire, weld, stock or forming limits are met.

## References

Inspect the model-specific sources in [the reference list](../src/sources.json), including [OneUp V3](https://www.oneupcomponents.com/products/dropper-post-v3), [Cobra TOOB Bender](https://cobraframebuilding.com/product/toob-bender/), [Creator fixture resources](https://cobraframebuilding.com/creator/resources/) and [SRAM UDH](https://www.universalderailleurhanger.com/). The [BikeCAD user guide](https://www.bikecad.ca/user_guide) describes the original program. Product names identify compatibility. The project does not redistribute the other application, customer files or its component libraries.