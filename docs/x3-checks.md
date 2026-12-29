# Check a suspension layout against Linkage X3

Open **Suspension → Check data → X3 worksheet** or search for **X3 worksheet** with Ctrl+K on a suspension bike.

## Check your own design

1. Open **Horst practice** for a first try, or use your own layout. Choose **Save check kit** and extract the ZIP. It contains a side picture, settings, point coordinates and a blank table. The kit leaves bike files and reference screenshots out.
2. In X3, [start a project from a picture](https://www.bikechecker.com/linkagedoc/new.htm) using `pins.jpg`. Choose the corresponding layout. Check which part holds the rear axle and each eye. A floating shock needs two moving mounts. If your edition cannot represent the same links, leave that case unverified.
3. Zoom in at each crosshair. Read the calibration prompt carefully. **Horizontal wheelbase** and **straight axle to axle** can differ with mixed wheels. With the BB as origin, check the full-extension coordinates against `top-out.csv`. X points forward and Y up. Verify the millimeters shown in the points editor even if the image looks right.
4. Start with the fork extended. Match the drive sprockets, idler, hub, mass height, mass motion, rear brake mount and ground reference. Use [vertical wheel movement](https://www.bikechecker.com/linkagedoc/diagrams.htm) relative to the original frame. The [X3 FAQ](https://www.bikechecker.com/linkagedoc/faq.htm) explains its ground and chain conventions.
5. Enter the source and version if known. Choose **Shock · mm** or **Vertical travel · mm**. The first column suggests positions. Replace each with the exact position observed. The other cells start empty. Enter a zero only when measured. Leave unknowns blank. Use Enter to move down a column and Shift+Enter to move up. **Add position** supports up to 64 rows per table.
6. Use **Compare X3 readings**. Positive differences mean Velodraft predicts a larger value. Filter by channel or choose **Review only**. Use **Trace a graph** instead when the only evidence is an image. It allows for pixel uncertainty at the ticks and marks.
7. **Save check kit** again before leaving. The selected axis is saved, with `readings.csv` and `differences.csv` when there are readings. Save both tables separately if you used both. To reopen a comparison, load the same bike, choose **Paste a table**, match the axis and open the readings CSV. Larger CSV tables support 512 rows.

The worksheet records observations manually. It cannot launch X3, confirm what its operator entered or import a native X3 project. Do not treat a self-check, a mechanical calculation or agreement between programs as approval to fabricate.

### Practice controls

On the supplied **Horst practice**, A, D and E stay on the main frame. A–B is the lower arm, B–C–R carries the axle and D–C–F is the rocker. R is at (−455, 12) mm, with two 372 mm wheel radii. The shock is 210 × 55 mm. The seven suggested compression positions are 0, 5.5, 13.75, 16.5, 27.5, 41.25 and 55 mm. **Match points, links and force settings** lists the current values including edits. The starter uses 32 × 21, a direct chain, carrier brake, fixed hub, level ground and constant 1,100 mm mass height. For the X3 [kickback graph](https://www.bikechecker.com/linkagedoc/diagrams.htm), check the gear and use zero front travel. The [coordinate notes](https://www.bikechecker.com/linkagedoc/other.htm) describe the positive reading as a backward crank angle relative to the main frame. Switch the Velodraft hub setting deliberately and record it. A fixed hub and a rolling wheel predict different values. No session-specific X3 readout is included for this starter. [Track the independent run and remaining measurements](https://github.com/RedOctober357/velodraft/issues/40).

## Published checks

The [reproducible test](../tests/x3-evidence.mjs) compares the actual solver with two original academic layouts drawn in X3. The sources provide screenshots, printed dimensions and some numerical readouts. These results do not establish agreement with the current installed X3 edition. The trial geometry is for checking calculations only. The general-purpose host frame, material and hardware are incidental.

| Published channel | Observations | Within numerical limit | Limited by pixels | Needs review | Largest absolute difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| UPC shock compression | 10 | 7 | 3 | 0 | 0.1613 mm |
| KTU leverage | 12 | 11 | 1 | 0 | 0.01667 × |
| KTU kickback, rolling assumption | 12 | 3 | 1 | 8 | 1.083° |
| KTU driven anti-squat, assumed mass height | 12 | 1 | 1 | 10 | 23.28 percentage points |

Both axes are linear. The test uses the centers of the plotted lines and a two-pixel allowance at each point and calibration tick. It calls the same **Trace a graph** engine as the app. A pixel-limited result lies outside the center threshold while its sampled interval reaches that threshold. It remains uncertain. Center thresholds are 0.1 mm, 0.01 ×, 0.1° and 0.5 percentage points respectively. Pixel allowances do not cover transcription errors, different solver conventions or incorrect dimensions.

### A frame-mounted eye and a Horst pivot

David Rey Escamilla, [Study and development of a downhill bicycle frame](https://upcommons.upc.edu/entities/publication/7bcc64c1-d8b7-4dbd-a64f-ba2806979ca3), UPC, 2022. Use the [published figures](https://upcommons.upc.edu/server/api/core/bitstreams/989bd49c-ca00-4f2b-8974-cc5eae1337a1/content#page=44) on pages 44–47 for the initial design. Figure 31 shows the shock graph and gearing. Figures 33 and 36 give the coordinates. Figure 35 gives the numerical checks. Use the initial design throughout this comparison.

| Reading | Published | Velodraft |
| --- | ---: | ---: |
| Vertical travel at 75 mm stroke | 221 mm | 220.958 mm |
| Initial instant center X from BB | 44.8 mm | 44.780 mm |
| Initial instant center Y from BB | 200.6 mm | 200.584 mm |
| Leverage progression | 9.6% | 9.482% |
| Axle path length | unavailable | 225.207 mm |

The wheel centers are (−435, 5) and (799.3, 24) mm. Their radii are 353 and 372 mm. The initial shock graph is sampled in the 1882 × 978 image with X pixels 29–327 representing 0–221 mm of vertical travel and Y pixels 867–274 representing 0–75 mm compression.

**Force comparison uses a different iteration.** Use only the middle point table and immediately following values on page 48. The test carries through the 34 × 16 drive, 75 mm shock, 203 mm fork and frame-mounted mass at (−3, 600) mm from the BB, which is 948 mm above the original ground. It assumes a carrier brake, rolling hub, level reference and the upper run passing over an 11-tooth guide at (−62.1, 100) mm. The roller size, brake convention and simultaneous fork travel are not confirmed for these readings. The test retains two cases to show their effect.

| End of stroke | Published | Velodraft with fork extended | Velodraft with paired fork |
| --- | ---: | ---: | ---: |
| Top-out anti-squat | 76.6% | 75.98% | 75.98% |
| Top-out anti-rise | 99.6% | 99.78% | 99.78% |
| Bottom-out anti-squat | 35.4% | 58.82% | 37.08% |
| Bottom-out anti-rise | 62.6% | 83.60% | 62.11% |

A paired fork reduces the discrepancy here. That does not identify the author's actual front compression. Do not infer brake or drivetrain agreement from these four numbers.

### A Horst carrier and floating shock

Vaidas Labunskas, [Nuokalnės dviračio pakabos projektavimas](https://epubl.ktu.edu/object/elaba%3A8805700/8805700.pdf#page=30), KTU, 2015. Use figures 18–20 for the curves and figures 22–23 for the final pin layout. The program screenshot in figure 17 shows a different bike.

The rear axle sits on B–C–R, E moves with A–B and F with D–C. Match the 440 mm horizontal rear center, 15 mm BB drop, 1,200 mm wheelbase and 704 mm wheels. Use the 36 × 18 drive printed in the image embedded in figure 19. Some PDF readers crop the title above the plotted area. A 65 mm numerical stroke covers the published 200 mm of vertical movement, reached at 64.244 mm compression. The shock rating is unconfirmed. This check reads B as 7 mm above the BB. The small dimension is hard to read. If it means 7 mm below the rear axle, B is at 8 mm and the endpoint leverage difference exceeds 0.08 ×. Keep the alternative in the test.

The plotted leverage uses 0–200 mm over X pixels 62–636 and 3.50–2.25 × over Y pixels 43–642. At 200 mm the graph gives about 2.267 × and the instantaneous derivative gives 2.250 ×. As a separate diagnostic, taking the travel over the preceding millimeter divided by the corresponding shock movement gives a peak difference of 0.00344 × across the 11 nonzero marks. The software continues to use instantaneous leverage. This exercise does not establish how the source calculates gradients.

The test uses a direct chain, extended fork, rolling hub, carrier brake, level ground and a constant 1,000 mm mass height for the KTU force channels. The source does not establish that mass height or the same freehub convention. At 200 mm, the plotted kickback is about 5.99° and the rolling prediction is 4.91°. The test preserves that disagreement. No anti-rise reading is assigned to this case.

### Which assumptions matter?

These two diagnostics use the same KTU layout. They do not change the default solver, the graph measurements or the evidence counts.

**Mass motion.** The source gives no matching mass setting. Use only the first anti-squat point to infer the initial height over the BB under the selected drivetrain assumptions. This gives 944.53 mm. Exclude that point from scoring. Keep the same starting position for both trials. For the eleven remaining readings, compare absolute differences in percentage points.

| Motion after top-out | Mean difference | Largest difference |
| --- | ---: | ---: |
| Hold the inferred height above level ground | 6.46 | 16.37 |
| Carry the inferred mass point on the main frame | 0.76 | 4.54 |

With the point on the frame, the first ten of those eleven differences are below 0.7 percentage points. The last point is still off by 4.54. This is a sensitivity test with an inferred input. It cannot identify the rider’s actual center of mass. Before interpreting a difference, record both the height and what the mass moves with.

**Wheel rotation.** Gergely Kovács’s [three-component calculation](https://www.bikechecker.com/linkagedoc/PedalKickbackCalculation.pdf) describes chain tangent growth, projected motion and the change in chain direction. As a separate calculation, take horizontal chainstay length in the original frame coordinates and use 12.7 mm pitch circles. At 200 mm travel the terms are +22.98°, −1.85° and −12.80°, totaling about 8.33°. The graph reads 5.99°. Velodraft’s rolling calculation includes wheelbase change and frame rotation, giving 4.91°. This interpretation of the earlier note increases the error. It cannot establish the convention used by the version that made the graph.

## Repeat the check

With the repository dependencies installed, run `cargo build --locked --no-default-features --bin engine`, then `node tests/x3-evidence.mjs`. The script includes each dimension, calibration and selected pixel position. It needs no X3 installation, internet access or private files. Review the per-point intervals in `.test-output/x3-published/observations.json`. The local trial projects and CSVs let you check the central values at the same positions. Select **Vertical travel · mm** for those tables. The table has no pixel allowance, so expect more rows marked for review than in the graph test.

For the application workflow, run `npm run build` and `node tests/x3-sheet.mjs`. This exercises all seven layouts, exact pin scale, observed zeros, missing measurements, both position tables, per-position fork travel and ZIP re-entry. The UI test uses synthetic inputs only.
