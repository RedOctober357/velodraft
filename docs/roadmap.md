# Roadmap after RC11

[What works today](README.md#feature-map) · [Release history](../CHANGELOG.md) · [Model limits](coverage.md) · [Current MCP tools](mcp-tools.md)

**Status as of RC11** — The following priorities are proposals for discussion. No release date or implementation is committed. AI clients should use the installed tool list for available operations. This page describes future work.

## First priority — verify the shop workflow

| Area | Available today | Proposed next check | Evidence to collect |
| --- | --- | --- | --- |
| TOOB Bender | Saved dies, test-bend corrections, blank marks, feed reversal and rehearsal | Compare the same compound stay formed from each end using measured die profiles and representative tubing | Actual centerline radius, lead, stock turn, springback, finished stations and deviation from the drawing |
| Stay Slayer and jig | Dummy axle or rod reference, pinned pivot, paired stays and custom frame jig readings | Check a known build on a measured fixture, including the pointer shift at several tilt angles | Measured zero, pivot distances, sign of the shift and residual error by side |
| Tube orientation and saws | Two angle references, two stripe clocks, pass order, taper trial and Check my marks | Repeat the paper exercise and scrap fit with a second builder using only the printed sheets | Misread clocks, reversed free end, chosen cutter and cleanup at each contact edge |
| Tracing guides and templates | Fit rings, split guides, end IDs, full wraps and scale checks | Compare the same joint against the paper contour and several printed materials and section shapes | Bore fit, shrinkage, line placement, taper and seam drift |
| Existing drawings | Supported .bcad import and joint holds | Recreate problematic stay shapes as anonymous test cases. Prioritize independent left stays, unusual bend stations, wishbones and yokes | Solved dimensions versus the original drawing, with a visible warning for every unresolved surface |

These checks require real equipment or independent measurements. The example fixture numbers and software tests alone cannot establish physical accuracy.

## Candidate improvements

| Candidate | What it would add beyond RC11 | How to judge it |
| --- | --- | --- |
| Per-tube starting end in a batch | Preserve a B-first selection for individual tubes in a saved packet. RC11 allows B-first on the individual sheet. | Batch and individual pass sheets agree, including relief order and holds. |
| AI packet review | A read-only summary of the intended packet, omitted sections, held ends and pages to replace before the user prints. | The preview agrees with the desktop cover and checklist for identical settings. |
| Additional mountain bike parts | More verified model years, measured clearances, wireless component envelopes and mounting combinations. | Each entry identifies its source, revision and any estimated dimensions. The comparable fit case can be repeated. |
| Setup records for a completed build | Preserve the measured shop inputs used for an earlier job. Current design comparison recomputes with today’s shop settings. | A saved job can explain why an older print differs after a die or fixture adjustment. |
| Broader import reporting | Highlight which measurements came through, which were approximated and which need reconstruction. | A builder can decide what to check before using a converted project. |

## Scope

No full-bike 3D export, machine control or structural certification is planned here. Local 3D inspection and printable tracing guides are available. Keep review and acceptance of shared edits in the desktop app.

## Reporting a gap

Use the [issue tracker](https://github.com/RedOctober357/velodraft/issues) with the build number, a practice bike or synthetic reproduction, the exact control or tool, expected and observed results, dimensions and units. For a shop discrepancy include the physical end, side, clock viewpoint, angle reference and relevant fixture settings. Remove customer identifiers, photos, paths and private drawings before posting.
