# Check an assembled rocker

[Eight-page practice packet](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.17/Axle-practice-Letter.pdf) · [Six spacer readings in CSV](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.17/Axle-stacks.csv) · [Plate layout](rockers.md) · [Worked MCP input](../packaging/hardware-practice.json)

Press **Ctrl+K**, search for **spacer**, then open **Hardware practice** under **Practice with a copy**. Choose **Suspension → Rockers → Axles & shims**. This Horst four-bar has two matching side plates with a bearing in each plate at D and C. Read the section as if you were behind the bike. Drive is on your right. Z starts at bike center and increases toward drive. The drawings retain the required positions even when a measured part comes up short.

![A shifted boss needs different spacers at the two sides](images/axleFit.png)

| Station | Connection | Required on drive | Required on non-drive | Grip from head to receiver |
| --- | --- | ---: | ---: | ---: |
| D, rocker pivot | One bolt through a center boss | 4.5 mm | 7.5 mm | 94 mm |
| C, upper joint | Separate bolt through each outboard lug | 8.5 mm | 8.5 mm | 34.5 mm each |
| F, driven shock eye | One bolt through the eye and stand-offs | 23 mm | 23 mm | 94 mm |

The exercise uses invented measurements and review targets. The bearing code at D is a real catalog reference. Nothing here specifies an axle, an installation direction, a thread engagement requirement or a manufacturing fit for a real bicycle.

## Check the two widths

Choose **Plate pair → D → Edit projection**. An [Enduro 6902 LLU MAX-E BO](https://cycling.endurobearings.com/products/6902-llu-max-e-bo) has a 15 mm bore and 28 mm OD. Its catalog lists 7 and 10 mm widths. The example uses a 7 mm outer ring and a 10 mm inner ring with all 3 mm toward the center of the bike. Each plate is 8 mm thick. The pocket is 7 mm deep with a 1 mm floor. Including the extra 3 mm in the pocket depth would change the wrong dimension.

![An example 3 mm projection on the inside of each plate](images/raceFit.png)

1. Measure the body and both projections. For the pair, **Toward bike center** points left on drive and right on non-drive. **Both faces** lets you divide the extension between the faces. Record the diameter of the projecting ring where it must clear the shoulder. A zero in the editor means unmeasured.
2. At D there is a 76 mm gap between plates and a 58 mm boss. Centered, each side starts with (76 − 58) ÷ 2 = 9 mm. Subtract the 3 mm inward projection to leave 6 mm.
3. Shift the boss 1.5 mm toward drive. Now the required spacers are 6 − 1.5 = **4.5 mm** and 6 + 1.5 = **7.5 mm**. These sizes already appear in the example. Select **Away from bike center** for a trial. The required spacers change to **7.5 mm** and **10.5 mm**. The seats keep their original depth. Cancel the trial.
4. The [additional catalog](../research/pivots/races.json) is separate from the [frame study](../research/pivots/README.md). For the [3802-E](https://cycling.endurobearings.com/products/3802-llu-max-e) and [3802-E BO](https://cycling.endurobearings.com/products/3802-llu-max-e-bo), the listed sizes alone leave the projecting ring uncertain. The app keeps a hold. Verify the part before using a measured body and inner extension. The model does not cover an extended outer ring.

## Use the spare shims

1. Go back to **Axles & shims → D**. The drive stack uses a 4.2 mm spacer and two shims of 0.1 and 0.2 mm. The other side uses 7.25 + 0.25 mm. Each matches independently. The 2 mm cap at each outer contact is recorded separately.
2. Remove the 0.2 mm drive shim. Under **Find a combination**, enter `0.1 0.15 0.1`. Two 0.1 mm pieces fill the 0.2 mm shortage. Choose **Use combination** to append them. Undo to go back. Changing parts clears the measured set weight.
3. List each available piece once. In **Match both sides** mode list one thickness per available **pair**. For independent sides reserve the pieces used on the first side before listing the remaining pieces on the second. The list is temporary. Only the installed stack goes into the drawing.
4. The search uses up to 64 available pieces at 0.001 mm resolution and allows up to 16 installed shims per side. It finds the closest total without exceeding the shortage, breaking ties in favor of fewer pieces. Check each shim’s bore and outer contact separately. The model uses one outside diameter for the whole pack.
5. To try shims alone, enter a zero spacer length. Blank means unmeasured and clears the shims for that side. The tolerance compares each reading with the required length. A shortage of 0.10 mm on one side and an excess of 0.10 mm on the other can hide behind the same total grip.

## Read a bolt from under the head

The bolt and receiver are optional. A drawn shaft with no dimensions is illustrative. **Grip** runs between the underside of the head and the near face of an external nut or receiver. The through bolt at D can be reversed. At C each head sits on the free bearing side with an external receiver on the other side of its lug. The two bolts share dimensions. Their grips can differ.

![Usable bolt and receiver thread intervals and the blind floor](images/threadFit.png)

For the practice bolt at D, both free ring faces are at 45 mm from center. Adding a 2 mm cap each side puts the contact faces at +47 and −47 mm. Their separation is 94 mm.

| Reading | D example |
| --- | --- |
| Bolt length | 104 mm from under the head to the tip |
| Usable bolt thread | 89 to 102 mm from under the head |
| Usable receiver thread | Begins 1 mm into the receiver and lasts 8 mm, so 95 to 103 mm from the bolt head |
| Shared usable length | From 95 to 102 mm, or 7 mm |
| Shoulder room | 95 − 89 = 6 mm to the start of the receiver thread |
| Blind floor | 94 + 10.5 = 104.5 mm from under the head, leaving 0.5 mm to the tip |
| Outside of receiver | 94 + 11 = 105 mm, so the tip is 1 mm inside the end |

Try changing the drive spacer from 4.2 to 3.6 mm. Choose **Measured** at **Thread overlap**. If the parts closed together, the grip would be 93.4 mm and the tip would run 0.10 mm past the floor. **Drawing** still shows the original 94 mm grip. Undo. For an open nut, leave the floor blank. A positive exposed tip can also affect clearance.

Check pitch, lead-in, shank steps, actual contact diameters, reliefs, material, retention, preload, access, load and fatigue independently. The model compares lengths and external shapes. A threaded boss, trunnion, taper, collet, captive sleeve or asymmetrical pair of bolt designs needs its own analysis.

## Read both kinds of warning

- **Fit holds** cover dimensional conflicts such as a short pack, crossed contacts or a bolt reaching the floor. Resolve the affected plate before using a full-size paper outline or DXF. A set weight is one measurement for the complete hardware at that letter, both sides together, excluding bearings, plates and the shock. It replaces the allowance for that set.
- **Clearance** examines the nominal positions over sampled travel with measured outer diameters. It includes the exposed projections, spacers, stand-offs, caps, heads, receivers and protruding tips. The sweep excludes unknown outside diameters, buried shafts and local contact fits. The detailed shock uses flat-ended sections and a reservoir box. The simple shock uses rounded ends.
- The practice C heads clear the modeled tire by **12.08 mm**. The F stand-offs are only **4.40 mm** from the simplified shaft on both sides. This is below the example 6 mm goal. Open either warning to inspect the pose in 3D. Verify the actual shock, mounts, fasteners and travel with a physical assembly. A paper mock-up can check center distances only.

## Print and share

Use **Plate PDF** or add the rocker pages in the suspension packet. The example has a review, a dimension sheet, a section, one page each for D, C and F, and two full-size face templates. Only the marked templates are full size. Verify both printed gauges at actual size. Keep the printed sheet codes for reprints.

**Axle CSV** gives two rows per pivot, drive first. A through bolt appears once. A pair of lug bolts has one grip per row. The set weight appears only on the first row. For tools, see [AI trials](ai-start.md#check-a-measured-pivot-stack) and [input fields](design-inputs.md#extended-rings-and-axle-trials). A file retaining a bearing extension or axle trial uses version 6 and needs RC17 or newer. Keep an earlier copy to reopen in older builds.
