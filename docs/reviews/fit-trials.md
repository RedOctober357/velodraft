# Shop fit trial review

[Shop guide](../as-built.md) · [Fixture conventions](../fixture-systems.md) · [MCP measurements](../mcp-tools.md#fixture_setup)

This review covered the as-mitered, front-welded and finished-frame screens and the separate recovery study for an uncut bent blank. All examples used generated bikes in an isolated workspace.

## Findings and changes

| Observation | Correction |
| --- | --- |
| An inspection with no H3 could accept an unlevel adjustable fixture as level and report different geometry with no fit error. | Require the clamping angle or an explicit level reference for readings that depend on jig rotation. A rear arm’s length and S2 are independent of orientation. |
| A measured head angle of 66.5° could fit as 66.38° at tolerances of 0.01 mm and 0.5°. | Keep design preferences out of inspections, condition the measurement weights and evaluate geometric independence separately. |
| Diagonal and horizontal rear lengths could resolve to a nominal positive drop despite an equally good negative solution. | Check the opposite sign. Withhold ambiguous or underdetermined coordinates and ask for a signed drop or BB height. |
| A valid riding position could hide an out-of-range measurement at the original clamp angle. An independent rear X or arm length could conflict with a locked design rear center. | Check the entered scale too. Release rear center when its independent scale is measured. Include bike warnings along with fixture warnings in reports. |
| A correctly bent down tube with exactly enough material to reach both tips could shift its next start by 4.06 mm in the search. | Evaluate stock against the far tip. Verify both regenerated contours after each chosen trial. Exact bends keep their original remaining schedule. |
| A late completed arc could overlap a future start by more than one search step. | Try moving the remaining starts within the existing 12 mm adjustment range. Leave every measured bend unchanged. Verify clamping lengths independently on the tool. |
| An old copy request could finish after a different trial was selected. Invalid numeric edits could revert while the previous copy action stayed live. | Discard late replies and hold actions until the restored field is confirmed or corrected. Keep the selected trial on return to the same drawing and fixture. |
| A long fixture name could push comparison cards out of the smallest window. | Wrap the fixture name and keep the comparison within the workspace. Show both frame angles on each card, plus the bend radius in each recovery row. |

## Verification

- `cargo test --locked --no-default-features --test as_built --test bend_recovery` passed nine frame tests and five blank tests. Cases include signed zero corrections, cone extensions, mixed wheels, angle changes, conflicting readings, a locked master, both feed directions, both hands, exact tip stock, a late arc and unavailable tooling.
- An independent smoke check generated 108 assemblies, twelve per fixture preset. It constructed the head cone and rear axle in the complex plane, rotated both around the BB, applied nonzero fixture zeros and reconstructed seven geometry fields. Face reference, tilt, fork mode, nominal wheel sizes, seat and head lengths, and tolerance ratios varied. Maximum absolute disagreement was below 0.000001 mm or degrees in these synthetic cases.
- `npm run build`, `node tests/as-built.mjs`, `node tests/bend-recovery.mjs`, `node tests/units.mjs` and `node tests/units-workshop.mjs` exercise the renderer, delayed replies, invalid fields, variants, reports, unit changes and screen sizes. The tests wait for recorded saves instead of assuming a fixed export time.

## Remaining checks

The comparison reconstructs side geometry on a rigid rear frame. It cannot verify out-of-plane alignment, weld quality, the wall after forming, or physical tool reach. The optimizer is a bounded local search and can miss other possible fits. Keep separate checks for alignment, notch contact, stock transitions, grips, alignment marks and springback. Verify on offcuts and compare the readings to a known physical jig before production use.
