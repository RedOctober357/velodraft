# Velodraft development plan

[Current feature map](README.md#feature-map) · [Coverage](coverage.md) · [Using suspension](suspension.md) · [Changelog](../CHANGELOG.md) · [MCP tools](mcp-tools.md)

## 1.6.0 Workshop and suspension

[Six workshop exercises](workshop-practice.md) cover the [release milestone](https://github.com/RedOctober357/velodraft/milestone/1). The [review](reviews/1.6.0.md) records verification and limits.

| Available in 1.6 | Next independent check |
| --- | --- |
| [Recover a tube with a finished end](as-built.md#recover-a-blank-with-one-finished-miter) | Compare the revised feed against an offcut with known stripe, grip and miter. |
| [Measure alignment on a table](as-built.md#check-frame-alignment) | Measure one frame in both orientations and compare against a different gauge. |
| [Fabricate a tandem](tandems.md#fabricate-the-two-bays) | Fit a full two-shell fixture, tubes and receivers. Extend the dedicated tubing model to assembled parts and separate CAD exports. |
| [Check X3 readings](x3-checks.md) | [Record a fresh Horst practice run in X3](https://github.com/RedOctober357/velodraft/issues/40). Resolve the kickback, center-of-mass and fork conventions before claiming force agreement. |
| [Attach a moving yoke](suspension.md#attach-a-yoke-to-the-assembly) | Inspect a measured assembly through full travel, including pivot hardware and flex. |
| [Save 3D dimensions](drawing-studio.md#measure-in-the-3d-model) | Compare picks on measured parts with a bench inspection and review dimension placement on dense assemblies. |

## 1.5.0 Kids’ bikes, yoke clearance and cut changes

[Two kids’ layouts](starters-and-workshop.md#start-a-kids-bike) bring the starter list to 14. Strato yokes use a fixed 38.1 mm reference. [Yoke clearance](starters-and-workshop.md#inspect-yoke-clearance) covers the arms and bridge. [Cut list changes](starters-and-workshop.md#compare-cut-lists) compares both stays, miter ends and jig readings. See [the release review](reviews/1.5.0.md).

Further checks would benefit from measured small-bike fork and hub drawings, physical tire and crank comparisons through travel, and test pieces for the two ends of a revised tube.

## 1.4.2 Yoke placement

[BB offset](custom-hardware.md#set-the-yoke-bb-offset) now sits next to the model selector. In 1.4.2 new Strato T47 selections started at +6.35 mm. In 1.5.0 that value applies at 50.8 mm OD. The [review](reviews/1.4.2.md) covers saved dimensions, edits, prints and the local server. A future measurement study could compare actual shoulder positions on multiple MTB and Gravel parts across shell sizes. Keep the offset editable for builder-specific miters.

## 1.4.1 Sidewinder fit

[Frame → Yokes](custom-hardware.md#fit-a-sidewinder-to-the-bb) separates the stock arm from the approaching stay. The BB seat, measured cut, independent pair layout and plug direction feed drawings, placement checks and the assembly preview. See the [review](reviews/1.4.1.md) for test coverage and open work. Next steps include a verified V12 drawing, a measured pair on a physical fixture and a check of web clearance against the chainring and tire.

## 1.4.0 workshop studies

The [1.4 release](https://github.com/RedOctober357/velodraft/pull/17) combines the selected design work with the smaller changes originally planned for 1.3.3. The [integration review](reviews/1.4.0.md) lists checks and limitations.

| Priority | In the editor | Follow-up work |
| --- | --- | --- |
| 4 + 7 | [As mitered and as built](as-built.md) from actual jig and tube readings, separate fit and inspection stages | Reconstruct a known post-weld change, then test bend recovery on offcuts |
| 1 | [Pick, isolate, measure and section a component](drawing-studio.md#measure-in-the-3d-model) | Check real model distances and visibility after leaving inspection |
| 5 | [Check cables and hoses through travel](cable-routing.md#check-steering-and-travel-in-3d) | Verify moving endpoints and compare service length to a physical build |
| 8 | [Generate independent sizes](size-run.md) with editable growth and holds | Compare a graded range against built frames |
| 9 | [Place paint, fades and transfers](finish-planner.md) with wrap or placement sheets | Check developed lengths, scale and artwork on the finished tubes |
| 10 | [Tandem layout](tandems.md) with two rider stations, timing drive and fixture datums | Verify both origins on a physical fixture with the 1.6 fabrication packet |
| 1.3.3 | Paired straps, adjustable attachment gap, loadouts, bottle extraction, shortcuts, favorites, recents and dark appearance | Check older projects and keyboard, print and theme behavior |

## Shipped

**1.4.0, December 29, 2026.** See [workshop lessons 128–137](framebuilders-guide.md#chapter-14), [As built](as-built.md), [appearance](appearance.md), [shortcuts and favorites](workspace-tools.md) and [drawing compatibility](reviews/compatibility-14.md). Dropout and yoke pickers separate manufacturers and models. Feedback accepts both screens.

**1.3.2, December 28, 2026.** [Bag attachments](bag-designer.md#add-straps-lacing-or-bosses) now find open space on the selected support, including shared tubes and both legs of a fork pair. Review older overlapping groups and move one at a time. The [release review](reviews/1.3.2.md) explains the spacing checks and physical limits.

**1.3.1, December 28, 2026.** [Right-click the drawing](drawing-studio.md#right-click-the-drawing) for part editing, temporary hides and layer recovery. [Frame Bags](bag-designer.md) is now a full workspace. Shape a handlebar bag from the front and side, position individual straps, add piping and send a depth schedule. The [release review](reviews/1.3.1.md) records the checks and remaining limitations.

**1.3.0, December 28, 2026.** [Bag Designer](bag-designer.md) adds custom outlines, editable front and fork views, multi-zipper panels, attachments, the local library and maker files. The editor and workshop share [units and decimal places](units.md). See the [independent review and follow-up ideas](reviews/1.3.0.md).

**1.2.0, December 28, 2026.** [Extra members and printed joint maps](extra-tubes.md), [stay bend comparisons](derive-stays.md), [bottles, carriers and luggage](cargo.md), [26 saddle presets](standards.md#presets-saddle), [handed rear hardware](rear-hardware.md) and [selective GLB and STEP export](solidcraft.md). The status bar shows the version. Private reports accept a name. The [release review](reviews/1.2.0.md) records fixes and remaining risks.

**Next candidates** include a side-entry bottle path, loaded-bag deformation, developed zipper paths and weld footprints on the station maps. Test against a measured article before adding production claims. These are proposals. The [name shortlist](name-ideas.md) is maintained separately.

**1.1.2, December 26, 2026.** The [startup pop-up](updates.md#see-what-changed-at-startup) shows the changes in a newer release and lets you defer it until the next launch. **Stays** now sits directly below **Frame** in Design. The [installed stay view](rear-hardware.md#check-the-stay-landing) shows solved miters at both ends and opens Hardware fit for a flagged dropout landing. [Single-end wraps](rear-hardware.md#print-the-correct-miter) honor the requested end. The Stay Slayer setup carries over the end selected in Notching.

**1.1.1, December 26, 2026.** [Rear hardware inspection](rear-hardware.md#inspect-the-junction) adds 2D and 3D preset bodies, a rotating close-up with stays and inserts, installed projections and direct access to bend adjustment.

**1.1.0, December 26, 2026.** This update adds [direct page search](drawing-studio.md#find-the-familiar-tools), [riding setups](frame-setups.md), [grouped bodies, inserts and yokes](rear-hardware.md) and [Shop floor](shop-floor.md). The six work areas below are included in the stable Windows release. The steps under “Next” are proposed work. No release date is assigned. Separate [engineering notes](linkage-design.md) track the six stages of the suspension project itself.

| Phase | Where to try it | What has been checked |
| --- | --- | --- |
| [1](#1-review-both-stays) | Stays → Joints → Review pair | Reversible pair trials, independent sides and held outputs |
| [2](#2-record-shop-measurements) | Build tools → Test bends or Scale log | Matched offcuts, lot variation, withheld check, retirement, finish gains and backup |
| [3](#3-compare-component-builds) | Build tools → Compare builds | Fixed mounts, sag, a mixed wheel trial, incompatible 32-inch swap and undo |
| [4](#4-estimate-build-cost) | Build tools → Estimate | Supplier history, labor time, waste, missing rates, frozen totals and customer export |
| [5](#5-track-fabrication) | Build tools → Fabrication | Actual costs and hours, correction history, mill order, independent parts, setup changes and reprints |
| [6](#6-design-full-suspension) | Suspension | Seven mechanisms, analytic and public references, hardware, sweeps, PDF, CSV, DXF and AI |

## First stable release

[App updates](updates.md) checks at startup, shows release highlights and lets builders defer the download. [Compare stems](stems.md) now includes OneUp, ENVE, generic sizes, saved presets and installed local stems.

## 1.0.0 feedback

[Feedback](feedback.md) includes marked captures, private delivery, local receipts and a maintainer inbox with automatic private GitHub tracking. The sender chooses whether the maintainer may use the read-only AI review. Reproduce reports on practice data, link repeats, verify a fix and record the first published Windows version. Builders can check a receipt, opt into checks on launch or reopen a problem.

## RC22 cockpit, updates and AI setup

- [Compare the ENVE IN-Route families](stems.md) through a trial on the current bike. A measured pair uses format 10. An independent High Rise steerer clamp measurement is still needed.
- [Connect a local AI client](connect-ai.md) with a copyable path, configuration and test prompt. The MCP server can also preview measured stem coordinates.
- [Update from the running app](updates.md) with a backup and signature checks. An older installation needs one manual extraction first. Windows publisher signing remains separate.

## RC21 measured joints

Trace a hood from a drawing or a flat DXF, check the centers and length of a plug or socket, adjust a stay in plan and print [true-size hardware checks](custom-hardware.md#print-a-full-size-hardware-check). New read-only AI previews accept measured points. The paired tube wall check is local to two square ends at one dropout.

## RC20 stay hardware

[Place and inspect custom hardware](custom-hardware.md) on a hardtail. Register an uploaded part, choose a measured joint, place a stay on the surface, compare the contacts and print the shop sheets. The two practice bikes and three STEP files use original synthetic geometry. Physical DSO-22 clocking and Strato shoulder dimensions still need measurements from a real part.

Possible follow-up work includes separate models on moving links, comparison against more than one joining surface, and direct inspection of tapered or noncircular sockets. The current tool checks round cylinders and straight engagement. Check interruptions, welds and loads independently.

## RC19 drawings and jobs

[Drawing tools](drawing-studio.md) add a workshop task finder, fitted tube edges in the drawing, an isolated cut view with optional receivers and separate artwork for a down tube logo and a head badge. [Moving arm jobs](arm-work.md) add bend rehearsal, stock numbers, length summaries, shared bars, costs and per-hand work records. The 30-page sample checks four physical parts against two bars and the 12 full-size sheets in both paper sizes.


Remaining validation includes physical arm fit, measured tooling, transfer placement and independent Linkage X3 readings. The examples are mock-ups. The app does not certify strength or fatigue life.

## RC18 moving tubes

[Moving arm practice](moving-arms.md) adds separate bend paths, material stripes, actual transverse targets, wraps and printed tracing guides. The example uses six bends, eight joints, four sets of placement instructions and independent checks on Letter, A4, DXF and the finished STL files. The same geometry drives the moving shape, cable anchors and sweep.

## RC17 pivot hardware

Try [Hardware practice](axle-trials.md). Check the 7 mm seat against the 10 mm inner ring, the shift of the center boss and a separate bolt on each moving lug. Compare both sides, the grip, the tip and the shock shaft clearance. Use the printed packet to see an axle comparison at each of the three stations. The 13 additional supplier variants remain separate from the frame survey.

## RC16 workshop comparisons

[The workshop guide](shop-data.md) covers named lots and repeatability, scale and finish comparisons, supplier price history, operation times and actual costs by saved setup. Use separate job numbers and matching units. Private records are included only when the builder selects that group in the workshop backup.

## RC15 suspension comparisons

Try the [moving paper board](suspension.md#build-a-pivot-board), [paired rocker openings](rockers.md#add-a-through-opening) and [graph comparison](suspension.md#read-an-exported-graph). The [NormCalc exercises](linkage-design.md#normcalc-cross-check) compare two synthetic designs in both directions under matched force assumptions. The two new read-only tools use coordinates and numerical results. See the [published X3 comparisons](x3-checks.md#published-checks) and their limitations. Physical fit, strength and a fresh X3 run remain open.

## RC14 suspension and print additions

[Rocker practice](rockers.md) covers a pair of side plates with bearings in the plates, the stack on each side, full-size mock-up sheets, nominal CAD outlines and a sweep with the shock. Compare the [frame bearing study](../research/pivots/README.md) and [shock drawing evidence](../research/shocks/README.md). [Packet check](packet-review.md) lists omissions, holds and scale checks and can share the selected preview with an assistant.

## RC13 workshop additions

The [fork builder](custom-forks.md), [cable editor](cable-routing.md), [independent frame fixtures](fixture-systems.md), [formed tube profiles and length summary](stock-profiles.md) and [sourced component review](ai-start.md#add-a-part-from-a-source) are available. The same release adds an operator view that projects the actual selected cutter across the stock. The six priorities below describe the earlier build and suspension work.

**Next** — Compare the fork sheet against a measured assembly and fixture. Exercise additional real supplier drawings. Check cable slack on a moving mock-up and compare the independent fixture readings to the physical tooling. The input dimensions, fixture zeros and physical shop results must be established separately.

## 1. Review both stays

Open [Joint practice](framebuilders-guide.md#topic-pairs) to see each side, the physical ends, the cause of a hold and any bridge. Try the proposed positions, straight lengths and gaps on a copy. Folder review reads supported projects without editing them. An unresolved end stays off cutting outputs.

**Next** — Check measured dropout geometry, asymmetric and hand-formed stays against known parts. Add more synthetic cases for non-round stock and difficult legacy imports. Preserve the individual holds when several warnings have the same root cause.

## 2. Record shop measurements

The [offcut log](framebuilders-guide.md#topic-offcuts) keeps observations with the machine, die and stock details. A separate check bend and a builder confirmation precede using a fitted setting. The [scale log](framebuilders-guide.md#topic-scalelog) compares bare and finished readings with matching hardware. Workshop backups can include these private records.

**Next** — Validate the new batch and finish comparisons against measured offcuts and independently weighed frames. Keep raw observations intact.

## 3. Compare component builds

[Compare builds](framebuilders-guide.md#topic-assemblies) supports a fixed frame or redesign, equal or stated fork sag, changes across multiple parts, explicit old weight choices and a saved variant. `compare_build` offers the same calculation to MCP clients. The output distinguishes missing checks and blocking combinations.

**Next** — Add verified part envelopes for more forks, cranksets, shocks and reservoirs. Expand physical fit comparisons to specific frame hardware and alternate spring packages.

## 4. Estimate build cost

[Estimate](framebuilders-guide.md#topic-costs) distinguishes entire purchased lengths and allocated stock. Enter rates, purchased parts, time, offcuts, outside work and allowances. Zero is deliberate. A blank price needs attention. For 800.00 in costs, 25% markup gives 1,000.00 and a 25% target margin gives 1,066.67. Freeze a customer quote for that revision. The internal export and backup contain private information.

**Next** — Check the job comparison against real receipts and logged hours. Evaluate material receipts with multiple purchased units, returned stock and additional expenses after the estimate was pinned.

## 5. Track fabrication

A [job](framebuilders-guide.md#topic-traveler) starts from a saved drawing. Print a part traveler with the physical end order and setup. Record observations, holds, rework and actual completion. Revisions identify affected steps and replacement pages while preserving earlier entries.

**Next** — Walk through both mill orders, both sides and a setup change on scrap with an actual shop fixture. Check a revised mock-up against its printed packet. An AI client should never mark physical work done from the drawing.

## 6. Design full suspension

Start with the [Horst four-bar](suspension.md). Edit the pivots, analyze the stroke and compare the result with independent readings. The example in **Horst reference** uses a permitted public dataset. [Two published X3 layouts](x3-checks.md#published-checks) give partial motion checks. Physical validation remains outstanding. The [arm templates](moving-arms.md) and [rocker pair](rockers.md) are mock-up aids.

**Next** — Validate a scratch design in X3 under matched assumptions. Compare measured wheel paths, leverages, spring response and clearance on a physical prototype. Check the pivot board on a physical printer and compare its pin centers with the actual bench layout. Compare both arm blanks with actual bent samples. Carry individual hands into job records and distinguish planned stock from measured cuts. Check pocket depth, spacer width and holder access on physical samples. Native X3 project import is deferred.

## What carries across releases

- **Data.** Keep stable identifiers for parts, ends, setups and revisions. Make new data optional for old files. Keep the saved setup with each job and each price snapshot with its quote. Keep private shop data out of public examples, customer exports and AI responses by default.
- **AI.** Start with read-only reports and previews. Reuse revision checking, explicit acceptance and undo for changes. Do not mark shop work complete from a calculation. Use the [installed tool list](mcp-tools.md) to determine what is available today.
- **Proof.** Add anonymous test cases, compare the desktop, printed packet and machine-readable output, and test open, save, undo and migration. Update help, samples, MCP schemas and the changelog as capabilities ship.
- **Physical checks.** Recheck real die corrections, jig and Stay Slayer references, guide fit and cut templates against known stock and fixtures. These checks need actual measurements. Software tests cannot validate a physical setup.

## Other candidates

[Read-only packet review](packet-review.md) is available with a separate sharing ticket. More verified mountain bike hardware, broader import reporting and additional guide-fit checks remain on the backlog. Integrate them with the relevant milestone when possible. The full-bike GLB is a visual reference. Machine control remains outside this plan.

## Reporting a gap

Press **Ctrl+Shift+K** for a [private report](feedback.md) with a marked crop and a receipt. For intentionally public, sanitized examples, use the [issue tracker](https://github.com/RedOctober357/velodraft/issues) with the build number, a practice bike or synthetic reproduction, the exact control or tool, expected and observed results, dimensions and units. For a shop discrepancy include the physical end, side, clock viewpoint, angle reference and relevant fixture settings. Remove customer identifiers, photos, paths and private drawings before posting.
