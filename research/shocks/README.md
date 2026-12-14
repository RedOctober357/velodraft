# Rear shock projections

[fit.json](fit.json) records ten ways to check a shock against a suspension layout. All lengths are in mm. These are fitment projections. No shock, spring or mounting hardware is specified for a rider by choosing one. Visit the linked manufacturer drawing for the exact version in hand. The program works offline and ships no manufacturer's artwork.

## Source readings

The [2026–27 FOX FLOAT X2](https://tech.ridefox.com/bike/spec-sheets/3095/2026-2027-float-x2-user-specifications) and [DHX2](https://tech.ridefox.com/bike/spec-sheets/3096/2026-2027-dhx2-user-specifications) drawings each show three views used here. In both families the eye-to-eye axis is the origin for normal reach. The reservoir-side mounting axis is station zero. The other eye is positive. A negative start means the hardware extends behind the mounting axis.

| Projection | Start | End | Normal reach | Lateral reaches in the drawing |
|---|---:|---:|---:|---:|
| Transverse eyelet | 0.5 | 63.1 | 64.5 | 32.7 and 35.2 |
| Transverse trunnion | −24.5 | 38.1 | 64.5 | 32.7 and 35.2 |
| Parallel eyelet | 0.5 | 95.7 | 65.3 | 24.8 and 27.7 |

The wider side is provisionally used on both sides of the center plane. The drawing does not establish a bicycle drive side. The X2 sleeve is referenced from the eye opposite the reservoir. For the coil the spring spans the two seat faces. In both cases check the rest of the shock, including the other adjusters, with the actual unit.

The [RockShox service drawing](https://www.sram.com/globalassets/publicsites/service-articles/rear-shock-fitment/2d-shock-fitment-drawing.pdf) shows two Super Deluxe Ultimate air projections and two Super Deluxe Coil Ultimate projections. No model year is assigned. The reservoir end below includes the extra 6.1 mm adjuster. The side view gives no lateral reaches.

| Projection | Start | End | Normal reach | Additional readings |
|---|---:|---:|---:|---|
| P air can, standard | −3.5 | 101.95 | 58.5 | Ø52 and 26.05 underside reach. Ø52.1 over the can is a trial. |
| P air can, trunnion | −28.5 | 76.95 | 58.5 | 17.5 overhang, Ø52 used across the simplified sleeve |
| Coil, standard | −11.39 | 94.06 | 63 | First seat 44.05 from head |
| Coil, trunnion | −36.39 | 69.06 | 63 | First seat 19.05 from head, 20.02 head overhang |

The coil uses the published Ø60 envelope including the clearance allowance, as a clearance reference. The opposite seat is 27.95 from the far eye. The Ø52 retainer extends to 21.2 from that eye. The head diameter is a trial based on the 26.83 radial dimension. Only this sheet's size table is used for checking the length, stroke and mount combination. Presence in the table does not establish availability or fit of an individual stock number.

## What a value means

Each record separates `drawing` values from `trial` placeholders. Values taken from a drawing can include simple sums and signed datum conversions described above. The latter group includes all unmeasured choices, including provisional values based on incomplete drawing information. The default spring stack length is a placeholder to replace with the minimum permitted compressed length of the actual spring and hardware. The program derives no spring rate or force curve from a part name.

Use `linkage.hardware.shockFit.reference` to select a record. `measures` contains only the user's overrides or null to reset. Changing to another projection discards its predecessor's overrides. Reverting `shockFit` to null restores the generic dimensions. The head is E by default and F with `bodyAtF`. The positive normal is 90° counterclockwise from the head-to-other-eye vector in the X-forward Y-up side drawing. Enter drive and non-drive reaches as mounted in that initial roll. `flipped` rolls the whole shock 180° about its axis, reversing both the normal and the lateral reaches.

The collision model sweeps the full rectangular reservoir box and flat-ended cylinders for the body, spring, head, collar and shaft. Ring and crank tests use bounding boxes around those cylinders. The side illustration and 3D details are approximate. Axial assembly holds are independent from negative gaps. A negative value means overlapping envelopes. It cannot be used to calculate how much stock to remove. Verify the complete assembly throughout travel, including control access, mounting hardware, supports, tire growth, hose movement, dirt and flex. Mount tabs, local eyelet shapes, thread engagement, strength and fatigue are outside this study.
