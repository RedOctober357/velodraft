# Six workshop exercises

[Download the practice ZIP for 1.6.0](https://github.com/RedOctober357/velodraft/releases/download/v1.6.0/Velodraft-workshop-1.6.0.zip) · [Windows update](updates.md#updating-to-160) · [What was verified](reviews/1.6.0.md)

Use **Extract All**. Each folder contains a practice drawing and files to compare with your own results. Open a `.velo` file with **Ctrl+O**. Save a working copy with **Ctrl+Shift+S** before experimenting. Use millimeters and two decimal places for the examples. Your jig calibration, print profile and die library can change individual results.

All five bikes are synthetic. One has deliberate tire overlap. Use these drawings to learn the controls. Check the actual stock, joints, fixture and hardware on a real build.

## 1. Check the rear center

Open **Ash** in **1 - Alignment and bends**. Choose **As built → Alignment table**. Set **Gauge reference** to **Signed from BB plane**. Copy the eleven inputs from `Readings.txt`. Positive center readings point toward the drive side.

| Check | How to verify it |
| --- | --- |
| Spacing | The two hub faces are at −73 and +75 mm. Their difference is 148 mm. |
| Centering | Their midpoint is +1 mm. The axle is offset toward drive even though the spacing is correct. |
| Twist | The head leans +0.29° and the seat leans −0.14°. Their difference is +0.43°. |
| Axle skew | A drive end 1.2 mm forward on that spacing gives +0.46° yaw. |

Compare the PDF and CSV. Try a different caliper reading and watch what happens to the rear checks. Leave unknowns empty. **Save inspection** keeps a dated set on this PC for the saved bike. The drawing stays unchanged. [Gauge references and sign conventions](as-built.md#check-frame-alignment)

[![Ash on the alignment table with a centered spacing check and off-center axle](images/workshop-alignment.png)](images/workshop-alignment.png)

## 2. Keep the finished miter

Reopen **Ash**. This is a separate exercise. Open **Stays → Bender** and choose **Recover bends** on the drive chainstay. Set **Finished miter** to **B · BB shell**. Zero is the longest point of the existing cut.

1. Use one completed bend. Enter **10 mm** required grip and **454.11 mm** blank length.
2. Set **Start 1** to **76.672418 mm**, 0.70 mm later than planned. Keep the original 16° finished bend, 115 mm centerline radius and −90° stock turn. The interface rounds the display.
3. Compare the original miss of about **0.19 mm** with the revised plan. Check the end and stripe. For this exercise the two match. In the shop, confirm both on the tube before accepting a trial.
4. Compare `Protected end B.pdf`. The second bend starts at **339.94 mm** from the tip, with **231.15 mm** of feed from the previous tangent. The trial angle is about **2.93°**. The A end is still a joint datum. Check the real dropout before cutting.

Keep the trial sheet with the tube. A newly saved trial bike has a full schedule. Skip the work already done. [Limits and grip checks](as-built.md#recover-a-blank-with-one-finished-miter) · [Same example using MCP](design-inputs.md#workshop-data-in-16)

[![Recovery trial comparing the marked bend with the remaining operation](images/workshop-recovery.png)](images/workshop-recovery.png)

## 3. Set up a tandem

Open **Two Pines** in **2 - Tandem**. Choose **Geometry → Tandem layout → Fabrication**. Switch to **Stoker BB** and click **Stations**. The captain shell CB is 720 mm forward and 24 mm below the stoker shell SB. Switch origins. The signs reverse and the keel length remains **720.40 mm** between centers.

Select **RD · Rear diagonal** in **Cut list**. Compare **714.49 mm developed**, **680.06 mm tip to tip** and **614.31 mm root to root**. End A fits the stoker shell and keel. End B fits the captain seat and rear top tube. Click **3D** and **Isolate**. Select X1 and X2 to see where the crossing brace splits.

[![Two Pines tubing with the rear diagonal selected in blue](images/tandem-fabrication.png)](images/tandem-fabrication.png)

Choose **Shop files**. The included packet uses the stoker origin, the default fixture and square rear ends at the master offsets. Check the real dropout before using that option. Compare the two DXFs. One uses level axes and the other uses the fixture angle. They share the same origin. For a test wrap, print one member at actual size and check the 100 mm scale. [Tandem joints, holds and paper choices](tandems.md#fabricate-the-two-bays)

## 4. Find a moving yoke clash

Open **Alder** in **3 - Moving yoke**. Search **Yoke clearance** with **Ctrl+K**. Choose **Link** and **3D**. The bridge follows the lower link A–B at pivot A. Select the rear tire row for the bridge. Compare top-out and sag.

**The bridge overlaps the tire at top-out by about 0.13 mm.** At sag the modeled gap is about 1.43 mm. Both are below the 6 mm study target. The arms alone would miss this problem. Follow the same pair in `Gap sweep.csv`. The overlap is intentional. Do not build this example. [Yoke attachment and assumptions](suspension.md#attach-a-yoke-to-the-assembly)

[![Alder at sag with the bridge-to-tire gap and tightest position highlighted](images/workshop-yoke.png)](images/workshop-yoke.png)

## 5. Recheck a saved dimension

Open **White Birch** in **4 - Inspection**. In **3D → Inspect → Saved**, find **Shell width**. The two faces are **73 mm** apart. Open `Shell width.csv`. X and Y are unchanged between picks. Z decreases by 73 mm.

In a copy, change **Geometry → Bottom bracket → Shell width** to **83 mm**. Return to the saved list. **Recheck surface** hides the old callout until you replace the picks. Use **Remeasure**, isolate the shell and pick the faces from opposite sides. Orbit between picks. Save the replacement. [Named dimensions and sections](drawing-studio.md#measure-in-the-3d-model)

[![Saved dimension on opposite faces of the White Birch shell](images/workshop-dimension.png)](images/workshop-dimension.png)

## 6. Set up an independent suspension check

Open **Horst practice** in **5 - X3 worksheet**. Choose **Suspension → Check data → X3 worksheet**. Open **Match points, links and force settings**. Check the fixed eye, rocker eye and rear axle carrier against the supplied `pins.jpg` and `top-out.csv`. The shock is **210 × 55 mm**. The example has equal wheel radii and **1,225.99 mm** horizontal wheelbase.

`Read me.txt` describes the mechanism. The external observations in `blank.csv` are deliberately empty. Record measured values only. Use **Compare X3 readings** and save a fresh kit before leaving. [Full instructions and the two published comparisons](x3-checks.md)

[![X3 worksheet with the practice linkage at full extension](images/workshop-x3.png)](images/workshop-x3.png)
