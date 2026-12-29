# Tandem layout study

[Roadmap](roadmap.md) · [Extra frame members available today](extra-tubes.md) · [Workshop guide](framebuilders-guide.md)

**Layout study in 1.5.0** · Open **Geometry → Tandem layout** on a rigid or hardtail master. The front wheel, front triangle, fork, head tube, seat axis, rear wheel diameter and final gearing come from the current bike. The original bike stays intact. The study records adjustments alongside the drawing when you save the project. It uses a second shell and a straight stoker seat tube. It has separate study outputs.

## Lay out a two-rider bike

1. In **Rear bay** set the horizontal BB spacing and stoker BB rise. A positive rise raises the stoker relative to the captain. The rear center is the direct distance from the stoker shell to the rear axle. The wheel heights are kept at the master riding reference. For different wheel sizes, start with the correct wheels on the master.
2. Choose **Double diamond**, **Continuous lateral** or **Low step**. Set the rear top and seatstay landings below the top of the stoker tube. A cross brace shows a possible extra connection. Its crossings have no physical weld detail.
3. Enter saddle and cockpit positions for each rider. The stoker stem is measured back from a clamp on the captain post. Enter horizontal reach and vertical rise independently. Check the post, rail and actual clamp room. A dropper requires particular attention.
4. Toggle **Riders** and play the cranks or drag the angle slider. Both riders begin with measurements from the master. Expand either **measurements** panel to change that person or copy the numbers from a saved Fit profile. The profile name stays out of the study. A dashed red line marks a joint that cannot reach the given position. These are two-dimensional projections with a simplified stoker grip at the bar center. Check fit and lateral separation separately.
5. Set each crank, the relative phase, two matching timing rings, the timing side and available adjustment in X. Compare the five nearby even link counts. The horizontal change assumes the measured rise stays fixed. Stoker final drive follows the master ring and largest rear sprocket for a derailleur. The displayed direct pitch path omits the derailleur cage, tensioners and chain slack.
6. Choose **Fixture**, then switch between **Captain BB** and **Stoker BB**. Check the highlighted shell in the diagram. Head and axle readings include the current jig offsets. The second shell is given as an uncorrected X/Y point on those jig axes. Measure any second-shell tooling offsets separately. Set the horizontal travel or arm reach limits in the inspector. Verify both origins and all clamps against the physical jig.
7. Use **Study files** or **Ctrl+P**. The layout PDF includes the drawing, fixture and reference checks. The CSV includes level and jig positions in mm, calibrated settings, checks and member spans. Errors block the study export. Read the warnings before using any drawing. The frame, parts, 3D view, ordinary exports, workshop packet and AI geometry tools outside this study still operate on the one-rider master. Reset clears the tandem adjustments. Undo restores them.

### Checking the calculations

For horizontal spacing X and stoker rise Y the shell-center distance is sqrt(X² + Y²). With matching T-tooth rings and pitch P = 12.7 mm, the continuous pitch path equals 2 × center distance + T × P. A chain with N links has nominal center distance (N − T) × P / 2. The displayed adjustment is the corresponding horizontal spacing minus X. It is a geometric comparison. An eccentric whose motion also changes Y needs a new reading at the intended position.

The minimum same-side shoe gap subtracts the captain heel length, stoker toe length and maximum relative pedal excursion in X from the shell spacing. This deliberately ignores vertical and lateral separation. The rear tire check measures the nearest distance to the straight stoker seat segment and subtracts both radii. Rear stays, shoe shape, steering, frame flex and brake interference require physical checks.

The automated checks in [tests/tandem.mjs](../tests/tandem.mjs) compare two origins on every fixture, timing lengths, shoe sweep, rider geometry, export holds, unit changes, save/reopen and page bounds. No production tandem frame or structural analysis has been validated.

## Roadmap to a production tandem model

The current study handles a subset of the following design goals. Extension to production tubing, other drive configurations, full 3D, exchange and AI editing is still planned. The reference spans in this study are projected centerline distances. They exclude bending, cut angles, wall profiles and trim.

| Phase | What the builder can do | Acceptance check |
| --- | --- | --- |
| 1. Datums and frame | Choose wheel sizes, BB spacing, independent BB heights and seat angles. Switch the drawing origin between the two shells. | Transform twice and recover all joint positions. Lock either station and detect conflicting dimensions. Existing one-rider drawings round-trip unchanged. |
| 2. Rider positions | Set each saddle, rails, post and bars separately. Attach a stoker stem to the captain post. | Move either contact point and report only the affected fit and clamp limits. Check the hand, knee and saddle envelopes. |
| 3. Timing and final drives | Choose same-side or crossover timing, ring sizes, crank lengths, phase, eccentric or slider take-up and final drive origin. | Compare chain lengths, tension range and chainline against hand calculations. Sweep all cranks, both chains, feet and stays through one cycle. |
| 4. Frame construction | Place lateral, keel, diagonal and bridge tubes on named receivers. Reuse bend, wall and miter tools. | Resolve compound joints in a declared order. Verify tip lengths, independent tube IDs, weld space and clocking across both bays. |
| 5. Fixture and print | Choose a reference shell, set the second shell, then locate the head tube and rear axle. Show reach limits and optional re-clamping datums. | Compare a known fixture setup at both origins. Print a two-bay station map, full miter packet and work order without duplicate marks. |
| 6. Exchange and review | Add both stations to GLB, STEP tube exports, the AI schema and versioned saves. | Reopen exported solids, verify shell axes and units, and reproduce the build from the drawing. Check older files and reject partial one-rider exports. |

## Before calling it ready

Use measured tandem drawings with permission. Test short and long riders in both orders, mixed wheels, offset shells, independent crank lengths and a timing-chain adjustment at both limits. Get a separate builder review of the drawing, fixture datums and cut packet. Treat stiffness, fatigue, braking loads and structural qualification as separate engineering work.

The first milestone excludes a suspension tandem, a third station and motor drive. They can build on the two-station model after the timing drive and fabrication checks are demonstrated.
