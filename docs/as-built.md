# As mitered and as built

[Roadmap](roadmap.md) · [Frame setups](frame-setups.md) · [Shop floor](shop-floor.md)

## Check frame alignment

Choose **Workshop → As built → Alignment table** for a rigid rear triangle. This is a separate measurement record. The side-view fit cannot infer twist, dish or lateral offsets. These readings leave the drawing unchanged.

1. Set **Gauge reference**. For signed offsets the BB center plane is zero and the drive side is positive. On a table, select which side faces up and measure the BB midpoint height. Use the same table for every center and hub face. Correct outside-surface readings to axis centers using the local radii, or measure a centered arbor.
2. Enter the lower and upper centers and projected gauge span for each tube. Measure between the actual probe stations in the frame plane, along the projected axis. Entering only tube length or vertical height can skew the result. The lean is the arctangent of the lateral change divided by this span. Positive lean puts the top toward drive. **Head minus seat lean** compares these two measured axes.
3. Enter the inner hub faces with the intended inserts in place. The midpoint gives rear center offset. Drive minus non-drive gives projected spacing. Check it against an independent caliper spacing at the same points. Reversed readings or disagreement beyond the set distance limit flag the rear checks and hold yaw and roll.
4. Measure both axle ends at the same hub-face planes. Enter **Drive end forward** and **Drive end higher** as drive minus non-drive along the bike's level fore/aft and vertical axes. Level references stay the same even when flipping the frame on the table. Yaw and roll are the separate projected angles against measured spacing. With only spacing and these steps, both angles are available but the rear midpoint is unknown.
5. Set **Review limits** to suit the measuring setup. The starting values of 0.25 mm and 0.10° flag readings to review. They carry no structural or safety rating. Check actual joints and wheel dish separately.

For example, signed rear faces of −73 and +75 mm yield 148 mm spacing and a 1 mm drive-side offset. A 1.2 mm forward step gives +0.46° yaw. On a table with non-drive up and BB midpoint at 120 mm the equivalent face heights are 193 and 45 mm.

Save the drawing, name the measurement and select **Save inspection** for a dated record on this PC. Choose a matching earlier inspection to compare columns or recall it. A changed revision or frame prevents recall. **Report PDF** uses the display units and **CSV** carries millimeters and degrees. Empty readings remain unknown. Switching reference clears heights after confirmation and keeps the independent spans and steps. Use **Side view** to return to fitting.

## Shop problem

A top tube can lose material at the file. A welded triangle can also pull in or change angle. Re-entering the nominal reach and stack hides both effects, especially on a head-vertical fixture. Keep the drawing as the baseline. Record what exists, mark which dimensions must stay fixed, then compare the consequences of moving the remaining points. No prediction of shrinkage is needed.

## Use the study

Open **Workshop → As built** or choose **As built** on the Fixture page. Verify the selected fixture first. The sign on each entered reading follows its scale, including stored offsets. Choose **Actual value** or **Change ±** to enter a difference from the drawing. Units follow the workshop preference. Use the check mark to confirm a known design value. Leaving a field blank makes it an unknown.

Select one of the four fits. Check the two rear settings, geometry changes and fit errors. The change columns compare against design. Fit error compares against the measurement in its original orientation. The closest fit balances reach, stack, BB drop, both angles and rear center using 10 mm per degree. This is a design preference. The measurement tolerances initially flag mismatches greater than 0.15 mm or 0.03°. They also weight competing measurements. Edit them in **Fit options** to suit the measuring process. An inspection uses the measurements alone, with no preference for the design angles.

Use **Report PDF** or **CSV** for a shop record. **Save as new bike** writes a separate file with the active build and the entries in its notes. It leaves the original, including any frame lock and other riding setups, alone. Reopen the new bike to print updated sheets. **Save readings** keeps even an incomplete set in the local preferences for this saved bike. Reopen the file, expand **Saved sets**, select the date and choose **Recall set**. The solver runs again with the saved tolerances, inputs and comparison choice. A different path, revision, frame geometry or jig calibration keeps the old values from being applied. Returning to the original settings lets you recall them. Changing units only converts the display. Removing a set leaves the on-screen measurements intact. Changing drawings or closing the app can clear unsaved readings. Measurements on a moving rear end are outside this study.

## Try a welded front triangle

[Download the worked example](https://github.com/RedOctober357/velodraft/releases/download/v1.5.0/Cobra-worked-example-1.5.0.zip) to open the original bike and all four alternatives, with their shop PDFs and CSVs. Extract this practice ZIP to its own folder. The sample files contain synthetic data. Keep your shop’s calibration unchanged.

Use a new **Trail** bike with a 66° head angle, 75.5° seat angle, 445 mm reach, 58 mm BB drop and 450 mm rear center. Use the **Cobra Creator** bottom-face reference with default offsets. This is a synthetic comparison. Do not transfer the numbers to a different fixture.

1. Open **As built → Front welded**. Choose **Actual value** and millimeters. Set **H1** to 663.28507, **H2** to 260.982 and **S1** to 9.8°. Leave rear center at design and both rear readings blank. Extra input precision makes the example repeatable. Display precision is independent.
2. Select **Keep head angle**. Expect 66° head, 75.8° seat, 442 mm reach and 60 mm BB drop. **R1** is about 383.02 mm, 1.06 mm forward of design. **R2** is about 236.21 mm, 1.72 mm up. These two changes are measured in fixture coordinates.
3. Select **Keep BB drop**. Expect 58 mm drop, about 66.15° head and 443.71 mm reach. The welded front has the same shape in either trial. The rear position changes the angle of the whole assembly on its wheels.
4. Choose **As built** and enter the two rear readings from step 2. The comparison choices disappear. This stage uses the fixed rear position to inspect the frame.

The four trials use the same front readings. The fixture columns show absolute scale settings for this example.

| Trial | Head angle | Seat angle | Reach (mm) | BB drop (mm) | R1 back (mm) | R2 up (mm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Design | 66.00° | 75.50° | 445.00 | 58.00 | 384.08 | 234.49 |
| Keep head angle | 66.00° | 75.80° | 442.00 | 60.00 | 383.02 | 236.21 |
| Keep BB drop | 66.15° | 75.95° | 443.71 | 58.00 | 384.70 | 233.46 |
| Keep reach | 66.27° | 76.07° | 445.00 | 56.48 | 385.97 | 231.36 |
| Closest fit | 66.08° | 75.88° | 442.90 | 58.94 | 383.91 | 234.76 |

For example, increasing the BB drop by 2 mm in the first trial raises R2 by about 1.72 mm and moves the axle forward by about 1.06 mm. Read both scales on the head-vertical fixture. An independent X/Y fixture has its own readings.

![Front welded example with the head angle held](images/jigReadings.png)

If the head and seat angles are known from a level measurement of the entire frame, record them under **Bike measurements**. A vertical fixture measures the difference between those axes. Entering a riding angle into S1 would describe a very different bike. A bright result with a large fit error is a reason to check the datum, units and measurement again.

## Three passes through the shop

| Stage | What the builder enters | What can still move |
| --- | --- | --- |
| As mitered | Measured lengths, joint datums and any angles already fixed at tack-up. Select tip span, root span or center distance separately. | The solver proposes a fit for unrecorded dimensions. Recheck clocking and actual contact on the parts. A length alone cannot prove a notch fits. |
| Front welded | The actual head and seat readings relative to the shell. Record finished head length and seat center-to-top if changed. | The front assembly is rigid. Compare keeping the design head angle, keeping BB drop, keeping reach and sharing the error. The rear axle can move until it is fixed. |
| As built | Add the rear readings, or enough independent level measurements to resolve the frame. | Inspection only. Show the actual geometry, remaining unknowns and inconsistent measurements. Never propose moving a welded joint. |

**Start with a known reference.** Record the wheel diameters, actual fork length, sag basis, headset stack, head reference face, cone offsets and jig zero corrections used on the bike. Use the installed upper seatpost axis for the seat angle. A bent seat tube can put this line forward of the shell. A measurement of the lower stub is a different datum. A post-weld angle measured from level is different from the angle between the two axes.

## How the Cobra scales work

The [Creator fixture reference](https://cobraframebuilding.com/creator/resources/) defines the BB center as the origin and the head tube as vertical. The axes rotate with the head tube. Keep the head scale readings fixed while moving the axle and both level angles change together. A change in the included seat-to-head angle after welding is captured separately by S1.

Use signed readings in the same direction as Fixture. Subtract the saved zero corrections. Remove the lateral cone offset from H1 and the selected face height minus the extension from H2. Call these bottom-center readings U and V. Let h be head angle from level, L the head tube length, A the effective axial fork length plus lower stack, r the rake and d the front wheel radius minus rear wheel radius.

- Reach = U sin(h) − (V + L) cos(h).
- BB drop = (U + r) cos(h) + (V − A) sin(h) − d.
- Seat angle = h + corrected S1.
- With rear center C, rear X back = √(C² − drop²). Convert this point into the same rotated fixture before adding the axle zero corrections.

A level X/Y fixture reads independent head and rear coordinates. An arm fixture uses the true BB-to-axle distance and arm angle. Changing fixture type must never reinterpret a set of readings recorded against another scale.

### Adjustable head fixtures

On a level X/Y or arm-style fixture, record H3 at the time of measurement. The default for a welded frame keeps the head, seat and shell together, even if the head tower is at a different angle from the final bike on its wheels. The solver tests each candidate by rotating the set of points back to the original clamping angle, about the BB. That also rotates the rear vector or subtracts the change in angle from the arm reading. The result columns give the fixture settings in the new riding position.

If you measured the whole fixture at the bike’s riding angle, enable **Fixture measured from level**. H3 then measures the head angle from level with its scale correction. The front-welded pass always needs H3 on an adjustable fixture. An inspection using these fixture coordinates needs either H3 or the explicit level setting. Pure bike measurements can resolve a finished frame without H3. A separate **Head angle** or **Seat angle** entry always refers to the bike on its wheels.

On an independent X/Y fixture, entering R1 supplies rear X. On a rear arm, R1 gives the actual BB-to-axle radius, and R2 gives its angle. Either R1 releases the design rear-center distance. On the Creator, enter both R1 and R2 or enable **Vary rear center** to release that distance. Entering a measured rear center or rear X in bike coordinates also releases it.

An entered reading outside its calibrated scale range puts that trial on hold. A diagonal rear length and its horizontal projection can fit either BB rise or BB drop. If that sign remains ambiguous, add the signed drop or BB height. The app withholds the inferred coordinates until the inspection is determined.

### Worked example

A 66° hardtail with 445 mm reach, 58 mm drop, 450 mm rear center and 75.5° seat angle has H1 665.21, H2 257.94 and S1 9.50° on the uncorrected bottom face Creator preset. Suppose the actual readings are 663.28507, 260.982 and 9.80°. A shorter front end changes the rear readings even with a fixed axle distance.

| Choice | Head | Seat | Reach | Drop | R1 back | R2 up |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Design | 66.00° | 75.50° | 445.00 | 58.00 | 384.08 | 234.49 |
| Keep head angle | 66.00° | 75.80° | 442.00 | 60.00 | 383.02 | 236.21 |
| Keep BB drop | 66.15° | 75.95° | 443.71 | 58.00 | 384.70 | 233.46 |
| Keep reach | 66.27° | 76.07° | 445.00 | 56.48 | 385.97 | 231.36 |

These are synthetic example readings in millimeters. Use the scales, offsets and reference face on the actual jig.

## Decisions and holds

- Show design, measured, calculated and signed change side by side. Only call a field measured when the builder supplied it. Explicit holds outrank closeness to the drawing. Mark every assumed dimension.
- Compare a fixed head angle against fixed drop or reach with the same readings. If a case cannot satisfy the inputs, show the residual and which rows to remeasure. Do not quietly relax a measurement or invent rear travel.
- Recompute each candidate through the normal bike solver and the saved jig settings. Keep the original file, frame lock, setups and documents intact. Save accepted geometry separately and regenerate affected shop sheets. Treat changes to either end of a miter as a reason to recheck the wrap and hole saw.
- Keep lateral alignment, twist, dish and spacing out of the side-view fit. Measure those separately. A 2D fit cannot assess weld quality, strength, alignment out of the plane or a safe cold-setting operation.

## Verification cases

1. Start with a known bike. Keep its head angle, shorten reach by 3 mm, increase drop by 2 mm, and change seat angle by 0.3°. Derive the head and seat scales independently. Recover the changes from the readings and show both rear settings.
2. Enter independent head and seat errors on a finished frame. Use both rear scales to recover the actual riding angles. Repeat for a mixed-wheel bike, different fork modes, top and middle cone references, nonzero scale corrections and a level or arm jig.
3. Request contradictory fixed angles, deliberately omit a datum, exceed a scale limit, switch fixtures and feed an unavailable miter. Hold or flag those cases. Check complete frames never receive setup changes.
4. Check measured tube ends against the same length conventions used in the cut list, and repeat with the frame locked. Save, reopen and compare the proposed copy against the unchanged drawing.

## Recover an uncut blank

Open **Stays → Bender → Recover bends**. Use the same feed direction, lead reference, die orientation and original blank edge as the schedule. Enter the actual blank length, how many bends you made, the start mark for each, relaxed angle, relative stock turn and centerline radius. The first stock turn indexes the stripe. Continue to measure from the same physical edge.

The first comparison projects the remaining design bends from the measured tangent. The second can revise remaining starts by up to 12 mm, angles by up to 4° and relative rotations by up to 10°. A late bend can move the start of the next unbent segment within that window. Material estimates during the search use the original far tip. The final check uses both regenerated miter tips. This is a local search. The reported miss is the distance from the target joint to the line of the last straight, before reorienting the tube. An overshoot is checked separately. The fitted trial uses the remaining straight to match the span, then rotates the entire blank into the joint chord. It regenerates the actual bend schedule and checks the recorded marks, rotations, cuts and available stock.

Save the CSV with the trial. It records the feed direction, die clock, allowances, radii, stock turns and available trial die settings. Use the new tip allowances for this blank. Recheck the first stripe, both end contacts and tooling against the physical part. The preview does not know the machine's clamping envelope unless a compatible linked die provides those limits. Verify a trial on offcuts.

Both ends must still be uncut for this free alignment. This study supports the two rigid stays on each side and the top and down tubes. Saving a stay creates an independent side in the new bike. The paired side on the source is unchanged.

## Recover a blank with one finished miter

Keep the finished end seated on its original receiver. The miter must already match the drawing and index stripe. Use this study only when your completed bends run in sequence from that end. A bare dropout datum, two finished ends, a lost stripe or a cut that has already been modified cannot be reconstructed from these measurements.

1. Open **Recover bends** from the bender sequence. Under **Finished miter**, choose the end by letter and receiver. For a standard chainstay with a BB cut, choose **B · BB shell**. The study loads the feed direction for this end and uses zero lead. Switching reference replaces existing readings after confirmation.
2. Lay out **zero at the longest finished tip**. Use developed length along the material to the other raw edge. Enter all start marks from that same zero. If your marks were measured from a former square end, subtract the actual distance removed to the projecting tip. Do not mix an old lead allowance with this zero.
3. Enter the relaxed bends, centerline radii and measured stock turns. The first turn references the original single stripe. Looking along the feed, clockwise is positive. For each remaining bend, **Required grip** checks the minimum straight you specify before and after the arc. Check any additional machine limits. Use a linked die for its individual checks.
4. Compare the predicted miss with **Adjust remaining bends** on and off. The solver holds the original miter frame fixed, keeps each completed bend and seeks a closing tangent inside the adjustment limits above. It samples the original and trial contours at half-degree steps, checks that the existing cut clears the first arc, and recalculates the open end. If the B end is finished, the trial can shift the A crop on raw stock to retain the original B station. No solution inside the search window means this study cannot offer a trial.
5. Confirm the real miter and stripe before saving. Keep the **PDF** or **Trial CSV** with the blank. The saved trial bike is an independent copy of the current setup. Its ordinary bender and miter pages describe the full design. Only make the remaining bends and open-end cut. Check any hardware datum directly on the fitted part.

**MCP** can run the same read-only comparison. Use `bend_schedule` with `protected` set to `"A"` or `"B"`, `reverse` true only for B, `fromTips` true, `lead` zero, and `refine` true. Supply `grip`, `blank`, `dieClock` and `actual` in feed order. The original plan stays at the top level. Read the revised steps, protected contour, clear lengths, open-end stock, holds and reviews inside `recovery`.
