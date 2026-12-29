# Frame family and tandem study review

[Frame family](../size-run.md) · [Tandem layout](../tandems.md)

An independent check of the combined work in #22 and #24 used synthetic trail, road and gravel bikes. The tests ran against a local 1.3.2 debug engine with the packing changes from `7b1a14f` and the merged study screens.

## Findings and fixes

- **Frame family** showed hidden construction references as physical tubes. A step-through trial listed a 601.7 mm top-tube blank with the top tube switched off. The overlay now follows active members, including formed centerlines. The chart leaves absent top-tube lengths and standover empty. Held sizes and unresolved cuts supply no blank length.
- **Tandem** used saddle depth as a distance along the post. On the trail master a clamp 247 mm above the seat tube appeared to clear the rails by 1 mm, although only 246.49 mm of post was available. The study now uses the solved post and advances the saddle and post together, including tilted rails and setback. The two shoe guides follow their rider profiles.
- **Station CSV** separates the actual shell distance from the timing chain target. With level shells 720 mm apart, 36-tooth rings and 150 links at 12.7 mm pitch, the nominal spacing is 723.9 mm. The adjustment is +3.9 mm.
- **Access** improved on smaller screens. At 1024 × 700 the plot clipped 119 px of the control area. The crank slider and switches now fit inside the card. Ctrl+P focuses the tandem files, and a blocked export links to the reason. Search for “bottom bracket” or “jig” still opens the main bike tool. “Second bottom bracket” and “timing chain” open the study.

## Repeat the checks

After building the editor and debug engine, run [size-run.mjs](../../tests/size-run.mjs), [tandem.mjs](../../tests/tandem.mjs) and [page-search.mjs](../../tests/page-search.mjs) with Node. These cover both studies on one drawing, alternate constraints, mixed wheels, inch edits, invalid names, ZIP round trips, keyboard navigation, compact views, native saddle comparisons, both shell origins, nine fixtures and the PDF and CSV outputs.

These checks use a headless renderer and synthetic dimensions. Test a measured tandem on its actual fixture before relying on the study. The tandem spans are side-view references. Production bends, miters, load capacity and three-dimensional clearances remain outside this study.
