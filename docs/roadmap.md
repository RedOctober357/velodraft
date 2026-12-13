# Velodraft development plan

[What ships in RC11](README.md#feature-map) · [Coverage](coverage.md) · [Suspension design study](linkage-design.md) · [MCP tools](mcp-tools.md)

**Build order after RC11, December 13, 2026.** These are planned capabilities. RC11 remains the current desktop release. The suspension study is a separate experiment. It cannot update a bike or issue a shop drawing. Release numbers and dates depend on the checks below.

| Order | Builder's task | First useful result |
| --- | --- | --- |
| [1](#1-review-both-stays) | Resolve a rear-end warning | Both stays, both ends and a reversible trial on one screen |
| [2](#2-record-shop-measurements) | Reuse an actual shop measurement | Trace a bend correction or finishing allowance to a dated observation |
| [3](#3-compare-component-builds) | Choose between builds | One table of geometry, clearances and mass changes |
| [4](#4-estimate-build-cost) | Price the work | A private estimate and a separate customer-facing quote |
| [5](#5-track-fabrication) | Pick up a partially completed frame | Per-tube progress tied to the revision and physical setup |
| [6](#6-design-full-suspension) | Lay out a full-suspension frame | Start from an editable Horst four-bar and compare curves at matched travel |

## 1. Review both stays

**Today.** Joint checks can already preview a moved inboard attachment, bend stations and clearance. The comparison sheet concentrates on one B joint. Imported geometry can generate several messages for one unresolved cut.

**Build next**

1. Open **Review pair** from a chainstay or seatstay warning. Show drive and non-drive at the same scale. Use a physical part label alongside each A/B code. Include a bridge only when it belongs to the pair. Distinguish an unmodeled dropout face from an attempted intersection that failed.
2. Show the bend and its tangent, straight length consumed by the notch, straight remaining, receiver edge and requested margin. Mark the first cause and identify downstream holds. Keep imported approximations visible. Group matching messages with separate side details and never infer symmetry from matching messages.
3. Overlay current and proposed geometry. Test a bend move, root position or attachment shift on a copy using the existing joint solver. Show both sides' contour, tire, crank and ring gaps, blank length, affected marks and bridge status. Preserve independent stays. Apply one reviewed patch with one undo step. Keep manual redraw available when no valid patch exists.
4. Add a read-only folder summary once the single-pair view is reliable. Group by failed bend, notch entering the bend, missed receiver and bridge. A folder scan must leave every source file untouched.

**Ready when** a mirrored pair, one-sided fault, asymmetric pair, detached side, tangent cut and conflicting bridge each have a reproducible test. A trial that fixes one side and spoils the other shows that conflict. A held end never produces a new wrap or mill setup. Cancel preserves the original and undo restores all affected features.

## 2. Record shop measurements

**Today.** Die presets and offcut readings adjust the bender setup. RC11 supports individual component weights and a measured frame subtotal.

- Keep a dated log by machine, die, groove, stock diameter, wall, material and orientation. Record loaded and released angles, actual centerline radius, lead and measurement method. Keep the nominal values and observations separate. Show count, range and applicable angle range before offering a correction.
- Record bare metal, finished frame and complete-bike scale readings with a checklist of included hardware. Derive a finish allowance only from comparable weigh-ins. A scale reading for the whole frame continues to replace the calculated subtotal.
- Preview the effect on one drawing before adopting a new shop default. Store the prior calibration with each job. Include records in the local workshop backup and let the builder retire a suspect observation without rewriting old work.

**Ready when** a repeated offcut exercise reproduces the expected correction, incompatible stock never inherits it, old job records stay reproducible and restoring a backup preserves the measurement history. Compare predicted and actual values on a fresh offcut before adopting a profile.

## 3. Compare component builds

Start with the existing fork and wheel trials, part presets, clearance report and weight ledger. Pin the current bike and compare a second complete build. Preserve the drawing while editing the candidate. State whether frame mounting points are fixed or the frame itself is being redesigned.

- Start with fork, tires, wheel sizes, cranks, chainring and dropper. Report at least reach, stack, head angle, trail, BB height, minimum tire and chainring gaps, crank clearance, post insertion, frame mass and complete mass. Identify the limiting part and position.
- Compare at equal fork settings or at each fork's stated sag, with the choice visible. Separate estimates, measured weights, incompatible interfaces and missing checks. Ask what to do with an old part's measured override when replacing it.
- Save a variant, export the difference and apply the whole compatible set in one undoable action. Carry the same part identifiers into costs, fabrication and later shock alternatives.

**Ready when** swapping back restores the starting measurements, a fixed-frame trial holds all weld points in frame coordinates, incomplete builds keep their warning and an impossible combination stays a preview. Test 29/29, mixed wheel and 32-inch cases.

## 4. Estimate build cost

Use the selected parts and the stock plan as a starting bill of materials. Give every line a quantity, unit, currency, source, revision and editable cost. Add joining supplies, finishing, subcontract work, shop time by operation, overhead, freight and a waste allowance. Support frame-only and complete-bike quotes.

- Charge for purchased lengths or allocated stock with an explicit offcut policy. Avoid counting both the bar and its cut pieces. Flag unpriced items separately from deliberate zero-cost items.
- Keep rates and supplier costs in local shop records. Freeze a dated quote with its source revision. Compare estimate with actual use and labor. A separate customer PDF omits internal prices, notes and margins by default.
- Show markup and gross margin separately. For a cost of 800, 25% markup yields 1,000. A 25% target margin yields 1,066.67 after rounding. Use currency minor units and reject undefined margin calculations.

**Ready when** quantity changes, missing rates, a reused offcut and a component swap reconcile between the estimate and private CSV. Inspect the customer export for private fields. Opening a historical quote must not reprice it.

## 5. Track fabrication

Extend the packet checklist, mill pass order, stripe checks and revision history with persistent job state. Assign each physical part an ID and each operation a status. A new job starts from a saved design revision and the actual shop settings used for that packet.

- Follow each blank through identification, marking, forming, end preparation, dry fit, tack, joining and final inspection. For the relevant operations show tube, side, physical end, free-end direction, stripe clock, fixture and angle convention. Support B-first per tube, including relief order.
- Let the builder record a measurement, a hold, a rework reason or completion. Keep left and right independent. Retain the prior record if the drawing, die or fixture changes and flag only dependent operations for review.
- Offer a concise bench view, a printable traveler and a list of changed pages. A software check never records that a person performed a physical operation.

**Ready when** a reopened job resumes correctly, flipping an end is visible on screen and on paper, changing a bend flags the affected downstream work and editing a title leaves unaffected work intact. Walk through a paper rehearsal and a scrap setup before relying on printed orientation.

## 6. Design full suspension

After the five shop features, make **new design → four-bar → Horst** the first editable production workflow. Place the pivot near the dropout on the chainstay and carry the axle on the seatstay. Enter or drag hard points, specify a shock, scrub travel and compare against an independent curve. Design from scratch first. Native project-file imports can wait.

The [linkage plan and experiment](linkage-design.md) cover the actual solver, reference checks, moving clearances, shock hardware, full-bike sag, reporting and other layouts. The early study informs the model without changing the first five milestones.

## What carries across releases

- **Data.** Keep stable identifiers for parts, ends, setups and revisions. Make new data optional for old files. Pin shop settings and costs at job creation. Keep private shop data out of public examples, customer exports and AI responses by default.
- **AI.** Start with read-only reports and previews. Reuse revision checking, explicit acceptance and undo for changes. Do not mark shop work complete from a calculation. Use the [installed tool list](mcp-tools.md) to determine what is available today.
- **Proof.** Add anonymous test cases, compare the desktop, printed packet and machine-readable output, and test open, save, undo and migration. Update help, samples, MCP schemas and the changelog as capabilities ship.
- **Physical checks.** Recheck real die corrections, jig and Stay Slayer references, guide fit and cut templates against known stock and fixtures. These checks need actual measurements. Software tests cannot validate a physical setup.

## Other candidates

Keep a read-only AI packet review, more verified mountain bike hardware, broader import reporting and additional guide-fit checks on the backlog. Integrate them with the relevant milestone when possible. Full-bike 3D export and machine control remain outside this plan.

## Reporting a gap

Use the [issue tracker](https://github.com/RedOctober357/velodraft/issues) with the build number, a practice bike or synthetic reproduction, the exact control or tool, expected and observed results, dimensions and units. For a shop discrepancy include the physical end, side, clock viewpoint, angle reference and relevant fixture settings. Remove customer identifiers, photos, paths and private drawings before posting.
