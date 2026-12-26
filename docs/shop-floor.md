# Shop floor

[Guide](README.md) · [Tube and rear hardware setup](rear-hardware.md) · [Workshop backups](shop-data.md) · [Moving arm jobs](arm-work.md)

**Shop floor** is in the Workshop menu. Save your bike first. The file location links exported card codes and recorded measurements to the job on this PC.

## Prepare one part

1. Choose a **Tube**. Confirm the hand and mark A and B on the stock. Use **Open full drawing** to check the overall blank, allowance, joint shape and setup.
2. For a formed tube, choose the bender feed end. This preference applies to the shop's bend schedules. Note the datum and lead, then read the bend start and the pointer mark separately. The highlighted interval runs from the start to the end of the bend.
3. Check the stripe and die positions looking from the feed end toward the other end. The first turn starts with the single stripe on top. Later turns are relative to the preceding setting. A nominal angle has no measured springback correction. Use the right die and verify on test stock.
4. Choose **A first** or **B first** where both ends are modeled. The sequence keeps relief passes together. For a down tube you might have A1 at the BB shell, A2 for seat tube relief, then B at the head tube.
5. Before using the mill, match the hole saw, end label, direction of tilt, two stripe positions, cutter offset and distance to the longest tip. Check the full miter drawing. A tapered joint may need hand filing. For a plug or socket the card shows a square cut and engagement checks instead.

![Large mill instructions and setup drawing](images/floor.png)

**Included** measures the smaller angle between the tube and the cutter. A square notch reads 90°. **Off square** measures departure from level. A square notch reads 0°. The arrow shows the direction the free end points, or the direction of the local straight on bent stock.

From the cut end, sight toward the other end with the spindle on your left in the side view. The clock reads 12 at the top, 3 toward you at the controls, 6 toward the table and 9 away. When the tube comes around end for end, the clock reading can change without an extra roll. Mark both stripes before rotating the tube.

**Move from** plays the change between supported straight-tube passes. Drag the time slider or select a stage. The tube is clear of the machine in the animation. Install it only after matching the end label and both marks to the new setup. The app does not infer a rigid roll across a bent stay. For paired work use the separate Stay Slayer drawing. For moving rear suspension links use **Suspension → Arms**.

## Print or open on a phone

- **Tube cards PDF** saves the steps for this tube. **Print packet → Shop cards & QR codes** adds cards for the selected tubes. Check the order in the exported packet. Cards are reference pages. Use the actual-size drawings for templates.
- **Phone card** opens a QR and a copyable link. Scan with a phone camera. Each step has an eight-character code. Match the card to the code in the editor. Held steps omit settings and the QR code.
- **Older cards** compares the most recent tracked PDF for each step against current inputs. Opening an old PDF or phone link does not refresh it. Reprint when the model, insert, schedule, die or cut order changes. The code is for comparing snapshots, and cannot verify physical accuracy or authenticity.
- The phone needs internet to open the [viewer](https://redoctober357.github.io/velodraft/). A link contains one operation and its machine settings in the part after the # symbol. Anyone with the link can read it. The reader works in the browser with no sign-in, project file upload or measurement sync. A printed page can also contain the job title and revision, so consider what you share.

![Phone card with setup code](images/phoneCards.png)

## Check work

Open **Measurements**. Choose a target and enter the actual measurement. Difference means actual minus the displayed target, in mm or degrees. Entering 63.48° against 63.38° reads +0.10°. The app applies no automatic tolerance.

**Record measurement** keeps the date, original target, reading, code and optional note in the local workshop log. **All steps** and **Export all readings CSV** include previous setups for that file. The phone comparison lasts only on the phone screen. A reading never edits the design, changes a calibration or signs off the job.

Use **Workshop backup** to preserve the local records. Renaming a file, moving it, using Save As or changing PCs can break the file association. A new setup or changed design may leave earlier measurements marked **Previous setup**. Check the current drawing even when no older cards are listed.

## Maintaining the viewer

`npm run phone` builds `.test-output/phone/index.html` and `.nojekyll`. Only these generated files belong at the root of the repository's `gh-pages` branch. Keep existing readers for old printed formats. Verify a code from the actual PDF against the live viewer after publishing. The integration test uses the local viewer. Set `VELODRAFT_CHECK_QR=yes` with Poppler on PATH to decode the printed PDF as well.
