# Four moving tubes from the rack to the vise

[Letter job PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.22/Moving-arm-job-Letter.pdf) · [A4 job PDF](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.22/Moving-arm-job-A4.pdf) · [Stock CSV](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.22/Moving-arm-stock.csv) · [Design the arms](moving-arms.md) · [Guide pages 98–101](framebuilders-guide.md#topic-armrehearse)

Open **Ctrl+K → Moving arm practice**, save a working copy and open **Suspension → Arms**. The example uses two AB tubes and two BC tubes. **D** means drive side and **N** means non-drive side. Each physical piece has its own job tag. Keep both joint letters and the side on the stock. All example dimensions below are in mm.

**B is the measuring zero for BC, even if you mill C first.** The bend schedule starts at the first letter of the arm name. The job can change the order at the saw without moving the bend marks. Try the non-drive BC tube through the following steps.

## Choose a length

Open **Tubes → Tube lengths → BC · Non-drive**. Compare the front triangle and all four moving tubes. **Edit arm** takes you back to that exact tube.

![The combined length table with the non-drive BC reference](images/armLengths.png)

| Reading | Use it for |
| --- | --- |
| Pivot line | The flat spacing on a side drawing |
| 3D chord | A straight line between the actual joint centers, allowing for the two lateral positions |
| Developed | The path between axes along the centerline, including every arc |
| Tip to tip | The developed span between the longest points remaining |
| Miter to miter | The developed span between the two deepest roots |
| Center trim | The distance between the two centerline contacts |
| Blank | The developed length plus the lead and tail beyond the axes |
| **Rough cut** | The full blank rounded **up** to 0.01 mm, with the surplus at the tail |

For example, the AB drive blank displays 429.04 mm to the nearest hundredth. The bar needs **429.05 mm**. BC non-drive needs **419.78 mm**. Read the rough cut directly to avoid rounding a borderline result down. Do not add the allowances a second time. If a receiver is missing or a joint is on hold, check its actual diameter, face width and position before cutting stock.

## Rehearse the turns

**Suspension → Arms → Bender → Rehearse** shows one operation at a time. Try the second bend on AB drive. Look along the feed from raw A toward B with the die fixed at the example’s 3 o’clock position.

1. **Before turn** shows the previous result. Use the feed from the last arc end. The absolute mark still measures from raw A.
2. **Indexed** shows the stock after this turn. Check both stripes against the drawing. The turn is relative to the last position.
3. **Bent** shows the ideal result. Orbit to inspect the earlier leg, then select the other hand and read its own directions. Check the actual die, springback, grip and clearance on scrap.

![Second bend on the drive tube with fixed die and both registration stripes](images/armRehearse.png)

## Put four blanks on two bars

Use **Tube lengths → Stock planner → Blanks**. For one AB hand choose **Add to rack**. Enter a 1,000 mm bar with **10 mm total unusable**. Do the same for one BC hand. Enter **2.125 mm** kerf to reproduce the sample. Select **Bar layout**. The layout rounds this kerf up to **2.13 mm** per cut.

![Shared rack with two different diameters and room for a second hand on each bar](images/armStock.png)

| Bar | Piece | Start from usable edge | End | Rough cut | Remnant after both pieces |
| --- | --- | ---: | ---: | ---: | ---: |
| Ø19 | AB-D | 0.00 | 429.05 | 429.05 | |
| Ø19 | AB-N | 431.18 | 860.16 | 428.98 | 127.71 |
| Ø16 | BC-D | 0.00 | 419.78 | 419.78 | |
| Ø16 | BC-N | 421.91 | 841.69 | 419.78 | 146.18 |

Both rows on a bar use **one** origin at the usable edge. The second piece starts after the first saw cut. On BC, 990 usable minus 841.69 at the end of the second piece minus 2.13 for the cut leaves 146.18. Read marks on the separated BC blank from raw B.

- Check material, OD, wall, density and supplier number. A compatible constant round section can share a bar. A custom material needs a supplier or stock number. Set this in **Round stock** for that hand. Use a separate copy before entering a stock number, which requires project version 8 and RC19 or later.
- A **Trial layout** found an arrangement within the search limit. A better yield may exist. Check remaining quantities, kerf and actual bar condition. A missing assignment stays visible even when the other hands fit.
- The sample purposely has no lot for the three front triangle tubes. An estimate counts a shared bar once. Check unplanned hardware, bridge, other pairs and any brake arm separately. The rack and costs belong to your local shop records.

## Choose a first joint and print

Go to **Build tools → Fabrication**. Save the drawing, enter a job number and choose the physical part. The attached sample uses **SHOP-19**, **Arm guide cards & STL**, and separate first joints. For the example guide choose a split sleeve, 30 mm grip after the root and 0.25 mm radial clearance. Check a test ring before using a tracing guide.

![Fabrication traveler with BC non-drive and C selected as the first joint](images/armJob.png)

| Part | Mill order | Raw zero | Pages in both example PDFs |
| --- | --- | --- | --- |
| AB-D | B → A | A | 7–12 |
| AB-N | A → B | A | 13–18 |
| BC-D | B → C | B | 19–24 |
| BC-N | C → B | B | 25–30 |

Start the job and review **Identify stock**, the blank, each bend, the two mill operations and the dry fit. On BC-N, select **Mill C** and check the at-saw letter, the free straight and both stripes. Mark the result or flag rework on this hand.

- **Traveler + templates PDF** takes one hand to the bench.
- **Print → All arms PDF** includes all active hands. The sample’s cover jumps to the cut list, rack, scales and four travelers. Page 4 is the two-bar layout. The rack uses the entire job, so another hand cannot silently claim the same remnant. Check the current rack when you reprint.
- Print **Actual size**. Verify both axes of each gauge before using the 1:1 sheets. Match the part, setup and packet stamp on loose pages. A **STOP** notice follows the affected hand onto the loose sheets. Resolve the cause in the current job, retire obsolete sheets and reprint.
- The job PDF can include private readings and notes. For a general drawing use [Arm PDF or Print packet](moving-arms.md) without the work log. These examples are nominal mock-ups. Check the supports and fit on actual parts. They do not assess joint strength, fatigue or ride suitability.

## Read the same lengths through MCP

On a private copy, call `measurements` and inspect `movingTubes`. The keys include `AB-D`, `AB-N`, `BC-D` and `BC-N` on this design. Read `feedFrom`, `finishAt`, `blankWithAllowances` and `roughCut`. Check `missing`, `holds` and `issues` before using a figure. A missing value is unresolved.

Try the following [read-only arm study](ai-start.md#check-a-moving-tube) on **Moving arm practice**.

```json
{"arm":"BC","side":"non-drive","joint":"C","detail":true}
```

Use `members` in `arm_study` for trials. A stock number is the optional `spec` field under the drive or independent left stock. Preserve all independent inputs if separating the second hand. The desktop app handles rack allocations, job order, status, costs and the private PDFs.
