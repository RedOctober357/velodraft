# Dropout bodies, inserts and chainstay yokes

[Guide](README.md) · [Rear part dimensions](../src/rear_catalog.json) · [Insert table](../src/slider_inserts.json) · [Measure custom hardware](custom-hardware.md)

Open **Frame**. The three tabs follow the physical assembly. **Tubes** sets the stock. **Dropouts** sets the rear ends of the stays, marked A. **Yokes** sets the BB end of the chainstays, marked B. A moving suspension rear end uses its own links and axle setup in **Suspension**.

## Inspect the junction

Choose a body or yoke and click **Inspect in 3D** under its drawing. The window displays the pending selection. **Done** takes you back to the chooser. The bike changes only when you apply the selection.

1. Drag to orbit, scroll to zoom or hold Shift while dragging to pan. Choose **Side**, **Top** or **Rear** for a straight view. Double-click to reset the view.
2. On a slider, compare **Drive side** with **Non-drive side**. The tag names the selected insert. Choose **Hub side** to see the insert against the inside face. **Side** looks at the slot and bolt heads from outside. Turn **Show insert** off to see the plate and slot. The welded body stays with the stays when you move the axle. The insert and its bolts follow the axle.
3. Turn on **Show stays**. Blue shows the chainstay and green shows the seatstay. The preview includes the bottom bracket shell when you inspect a yoke. Orange identifies a bend problem. A square end on an unresolved hood means the solver lacks a complete cut.
4. If a bend runs past the joint, apply the part first and open **Preview bend adjustment**. Compare bend positions, final straight and clearance estimates. Cancel to keep the original bends or apply the proposed profile and check both sides again. A shared profile affects both stays.
5. Open **Stays → Installed → Top** for the whole rear end. Switch to **Side** for the drive-side view. Drag the station line to measure the tubes. Those numbers describe the tubes alone.

| Drive-side junction | Chainstay shoulders |
| --- | --- |
| ![DSO-22 flanges, insert, adjuster and stays](images/dsoMounted.png) | ![Paired Strato yoke, shoulders and BB shell](images/yokeMounted.png) |

![Installed chainstays with both dropouts, yoke, tire and shell](images/staysTop.png)

To inspect the mounted parts together, choose **3D** above the bike and set **Assembly** to **Bare frame**. Drag to orbit, scroll to zoom and hold Shift while dragging to center the rear end. Select **Rear end** to put the wheel back in view.

![The mounted slider, brake insert, stays and paired yoke in the bare frame view](images/rearAssembly.png)

This example has a draft landing at each of the four stay ends on the two dropout hoods. The viewer shows the contours and counts all four cuts as unresolved.

**Reading a draft** · The main drawing follows a complete draft hood contour with a dashed edge. Orange dashes in the color view identify a cut on hold. Open **Fit stays to body** to check the landing and verify the flange. A visible curve does not release a wrap, tracing guide or machining sheet.

### Check which face the insert sits on

On both sides, the sliding plate lies between the dropout body and the hub. The bolt heads face outward. Start at **Side** to see the slot. Switch to **Hub side** to see the plate against the dropout. Use **Insert only** to inspect the selected part in isolation. The drive plate carries the gear interface when fitted. The non-drive plate carries the brake mount when fitted. They are two distinct parts.

These views follow the **same DR4027 non-drive insert** on a DS1001. The adjuster changes sides on screen because the camera moves around the part. The brake mount stays on the same plate.

| Outside · Side | Inside · Hub side | Insert only · Orbit |
| --- | --- | --- |
| ![Bolt heads over the DS1001 slot](images/non-drive-outside.png) | ![Brake insert between the body and hub](images/non-drive-hub.png) | ![Non-drive sliding insert with brake mount](images/non-drive.png) |

For a drive-side check, choose **Drive side** and read the new part ID before comparing faces. A drive-side hanger should never appear on the brake plate.

### Review an older dropout

Open **Frame → Dropouts** on a saved bike. The appearance of a revised component can change when the app updates. The saved landing points and hood measurements stay in the drawing.

1. If **Preview updated hoods** appears, compare the four old draft hoods to the new flanges. DS0001, DS1001 and DS1007 can update the surfaces while keeping the axle, insert and stay locations.
2. If all four landing points still match the original preset, **Use new stay landings** is available. Enable it only if you also want those points moved. Inspect both sides and choose **Apply draft hoods** or **Cancel**.
3. **Preview revised preset** is a broader replacement for some other earlier drafts. It resets the end A fittings and landings and can reset the slider position. Read the preview before applying.
4. If the measurements have been edited, a placed model is present or the surfaces have been confirmed, leave the measured work in place and check it in **Fit stays to body**. After a change, verify both stays and reprint any affected setup pages. **Undo** restores the previous drawing.

![Drive side of a DS1001 with the two stay ends resting on the continuous flange](images/dropout-hood.png)

In **Inspect in 3D**, **Reference views** is available when a matching local drawing exists. A reference may cover just one side or projection. Local outlines stay on that computer unless you explicitly include their shapes in a [3D bike GLB](solidcraft.md). They do not add stock dimensions, establish a physical fit or release any cuts. The illustrated model is used when there is no matching view.

### Check the stay landing

Open **Design → Stays**, directly below **Frame**. Choose **Chainstays** or **Seatstays** and open **Installed**. In **Side**, follow the tube edge into the hood. Switch to **Top** to compare both sides. The view follows the solved miter at either end when one is available.

![Stays directly below Frame and the installed chainstay in side view](images/designStays.png)

| 1.1.1 · Point on the slider | 1.1.2 · Preset hood preview |
| --- | --- |
| ![Rounded chainstay end overlapping the slider](images/stayPoint111.png) | ![Dashed chainstay miter following the curved hood](images/stayHood112.png) |

The blue dot marks the stay reference point. Its position stays the same even when the tube is trimmed back to the hood.

- **Measured hood** · The solved edge follows the hood surface. Confirm the dimensions against the actual part.
- **Orange dashes** · A draft or preset curve shows where the tube would meet the hood. An older slider may have a known body but no flange measurements. Previewing it leaves the file unchanged.
- **Red dashes** · The proposed footprint runs off the flange or the cutter misses the tube. A complete curve can extend past an edge. If the solver cannot trace the full intersection, the view leaves the end uncut.

Choose **Check landing** to open **Hardware fit** at the flagged stay and side. If **Point only** is selected, the bike has no measured hood for this end. Choose **Hood** to try a radius cut. Verify the flange diameter, position, width, inset and arc against the actual part. Cancel to leave your setup untouched. Check the other side before cutting. A preview cannot clear a hold on a wrap, tracing guide or machining sheet.

### Print the correct miter

1. Open **Workshop → Notching** and check the tube and side. On a chainstay, **A** faces the dropout and **B** faces the bottom bracket or yoke. On a seatstay, **A** faces the dropout and **B** faces the seat tube.
2. Open **Paper wrap → Wrap PDF**. Choose **A only**, **B only** or **Both ends**. The picker lists excluded ends. If an end has no printable contour, the app will never substitute the opposite end. Check the tube, side, end, mating part and scale on every sheet. Changing oval sections carry an approximation warning.
3. In **3D guide**, use **Guide kit** to match the guide ID to the PDF. A held end has no tracing STL. A point-only joint has no miter. A plug or socket uses the square-end instructions in **Hardware fit**. Check both stripe marks and the actual stock.
4. Use **Mill setup** for the spindle, stripe orientation and hole saw. The clock on a joint inspection page shows coverage. Use the vise orientation on the mill sheet for setup.

**Cobra Stay Slayer** · Open the fixture from **Notching** to carry over the stay pair and selected end. Check **A · Dropouts** or the **B** receiver before setting the fixture. The shaded column shows the saw travel in the operator view. A held setup omits the cutter. The diagram is a setup reference. Use the dimensions for positioning and the full-size wraps or tracing guides for marking.

![The paired chainstay setup on a sample bike, with the dropout end selected and the hole saw travel shaded](images/stay-slayer.png)

**Earlier single-end prints** · Check the printed letter and receiver against the intended cut. If either is wrong or unclear, reprint the affected wrap. A new label can change a packet page code or its orientation even when the underlying curve is unchanged. Refresh the paired fixture sheets to get the revised diagram and exact saw label.

### Which dimensions can I use?

Velodraft places the bodies at the solved axle or shell, with separate stay ends and slider stops. The catalog models illustrate characteristic features such as the [Strato hood](https://stratocycles.com/products/strato-dso-22-dropouts), [paired yoke](https://stratocycles.com/products/strato-mtb-yoke), [single-sided offset yoke](https://cobraframebuilding.com/product/sidewinder-v19-single-side-chainstay-yoke-offset-1-5-miter-4130-steel/) and [flanged slider](https://firsthand.bike/products/dropout-stainless-conventional-slider-flanged-select-version). Blends, pockets, fasteners and unmeasured sections are approximate. An unmeasured plug may appear in the illustration. Its engagement remains unknown.

For the actual outline, register your own model through **Custom hardware → Locate hardware points**. A visible placed model takes precedence on the side it covers. [Check the measured interfaces](custom-hardware.md) separately. Keep the actual part at hand for the flange, stop, fit and final clearance checks. The artwork does not contribute to collision checks, estimated mass, DXF, mill settings or 1:1 templates.

## Pick a sliding dropout

1. Open **Dropouts** and type the maker or a model such as **DSO-22**. The menu groups the results by manufacturer. Use the arrow keys and Enter or click a row. Bodies with no separate parts skip the fitting picker.
2. For a conventional sliding body, open **Paragon insert pair**. Search a purpose like **single speed flat**, a rotor size or a code such as **DR4137**. The first choice uses the bike settings as a starting point. Check both sides. Under **Choose by part number**, choosing the drive part filters the brake choices.
3. Check the drive interface, axle diameter and pitch, brake mount and native rotor. The options include legacy parts. **Body only** keeps your existing interface settings for measured custom inserts.
4. Review the preview. **Use dropout** changes end A on both stays. **Apply inserts** changes the pair on the current body. Cancel leaves the drawn bike alone. Save or use Undo after applying.
5. Choose **Fit stays to body** and measure the landings, hood or engagement at each side. **Adjust stay landings** opens the coordinate controls. **Axle position** lets you inspect the usable travel. Check both stops, the physical hanger, chain tension, rotor and tire clearance.

![Dropout body and insert choices](images/frameHardware.png)

### Which inserts go together?

The conventional menu has 29 pairings drawn from seven drive and eleven brake choices. It covers Paragon DS0001, DS1001, DS1007, DS0004 and DS1004, plus [Strato DSO-22](https://stratocycles.com/products/strato-dso-22-dropouts) and an [Ahrens ADG-400](https://ahrensbicycles.com/Sliding-Dropouts.htm) layout. Availability and clearance on another maker’s body need confirmation. The menu includes legacy and alternate brake inserts.

| Conventional drive | Brake choices |
| --- | --- |
| DR4005 | DR4009, DR4010, DR4013, DR4025 |
| DR4006, DR4045 | DR4009, DR4013, DR4025 |
| DR4137, DR4139, DR4144 | DR4027, DR4041, DR4148, DR4075, DR4074, DR4050 |
| DR4145 | DR4146 only |

For other families, use **Body fitting**. Choose a listed insert or mount, check the axle, brake and hanger, then choose **Use dropout** or **Apply fitting**. Changing only a fitting leaves the stay points alone. A **Verify** label marks an option that needs a check on your part. Where only a name is known, the axle and brake settings stay as drawn. The [rocker menu](https://firsthand.bike/products/rocker-insert-drive-side-select-version) has its own 18 combinations, including DR4147 paired with DR4029 or DR4048. A rocker is shown at one position. Verify its real adjustment arc.

| Use | Drive / brake | What to check |
| --- | --- | --- |
| 12 mm geared with Post 160 | DR4137 / DR4027 | Axle thread and caliper adapter |
| 12 mm single speed with Flat 160 | DR4139 / DR4041 | No hanger, flat mount and rotor |
| 10 mm geared with IS | DR4006 / DR4009 | Hub spacing, end caps and retention |
| UDH or Full Mount | DR4145 / DR4146 | Matched pair only, hanger clearance, double nut and stops |

**UDH needs a physical check.** The [manufacturer's guidance](https://forum.customframeforum.com/t/conventional-sliding-dropout-inserts-for-sram-t-type/1643) recommends its own conventional bodies. Treat the DSO-22 and ADG-400 as unverified with that pair. Check the [MS1020 double nut](https://firsthand.bike/products/slider-hardware-double-nut-for-sram-udh-insert) and the actual [restricted adjustment](https://binarybicycles.com/product/sram-udh-sliding-dropout-inserts/). Velodraft uses **4 mm** of usable travel for this pair. Its default **9 mm** start from the standard forward stop is an editable layout estimate. Measure the actual start before relying on the drawing. The illustrated sliders use the same inboard layout. Confirm the specific plate and double nut orientation for your kit.

For example, with a measured start of 9 mm and 4 mm of adjustment, position 0 is 9 mm from the body datum and position 4 is 13 mm. If the current axle lies outside that interval, **Keep welds** moves it to the nearest available stop. **Keep axle** moves the body and requires a fresh check of the stay ends. Generic catalog settings never certify fit or product availability. See [drive](https://firsthand.bike/collections/small-frame-parts/products/slider-insert-drive-side-select-version) and [brake](https://firsthand.bike/collections/small-frame-parts/products/slider-insert-non-drive-side-select-version) options.

## Choose the yoke

Open **Yokes** and select a model from the manufacturer groups. Velodraft includes [Bike Fab Supply](https://www.bikefabsupply.com/yokes-mtbgravel), [Cobra](https://cobraframebuilding.com/product/sidewinder-v19-single-side-chainstay-yoke-offset-1-5-miter-4130-steel/) and Strato choices. Review the BB miter, side, stay size and shoulder. Click **Use yoke**, then **Yoke placement & sides**. Select **Fit yoke to stays** for engagement checks.

On a **Strato MTB or Gravel**, check [BB offset (F)](custom-hardware.md#set-the-yoke-bb-offset) under the model name. With **Follow BB OD** enabled, a change to the actual shell diameter sets F to half the difference from 38.1 mm. Existing offsets remain in place on open. [Study the arms and bridge](starters-and-workshop.md#inspect-yoke-clearance) before accepting a change. Check the actual shoulder distance before cutting.

On a **Cobra Sidewinder**, use **Inspect in 3D → Top**. Show the BB and hide the stays. A stock arm keeps its shoulder square to the spindle while you adjust the stay. Select **Use two yokes** for separate mirrored arms on reversible models. [Compare the shell cut, plug axis and stay angle](custom-hardware.md#fit-a-sidewinder-to-the-bb).

![V9 pair with separate BB seats](images/sidewinder-v9.png)

- A **plug** slides into the stay. Confirm the stay ID along the entire engagement.
- A **socket** accepts the stay. Confirm the stay OD, depth, gap and available straight.
- A **hood** needs a miter against the actual flange. Measure the radius, axial width and landing, or [trace the side view](custom-hardware.md#trace-a-round-hood).
- **No yoke** returns the stays to the shell and removes end B yoke fittings. It leaves the dropout selection in place.

## What a preset means

The public list provides **26 dropout choices and 16 yokes**. Some are references with incomplete dimensions. The side and plan sketches are placement aids. The drawing and any custom part measurements govern the cut. A draft or held fitting must be measured and resolved. Check the source link or drawing where provided.

An optional local parts catalog can extend these menus. Some entries provide only approximate bounds. The supplier and model name alone never establish a tube landing, machining profile or usable travel. Placed CAD models and traced features remain available under **Custom hardware**. Check their registration when you change a body.

### Catalog by family

The following list covers all 26 dropout choices. A reference entry supplies only the fields listed in the [catalog](../src/rear_catalog.json). When a physical part and a preset differ, use the actual part.

| Body | What to inspect |
| --- | --- |
| [DS0001](https://paragonmachineworks.com/files/public-docs/DS0001R.pdf) | Flanged Ti slider. Check the chainstay and seatstay flanges separately. Their nominal widths are 27.94 and 25.908 mm. |
| [DS1001 and DS1007](https://firsthand.bike/products/dropout-stainless-conventional-slider-flanged-select-version) | Stainless slider widths of 18.796 and 25.146 mm. The two radii meet along a continuous flange. Check both stay footprints. |
| DS0004, DS1004, ADG-400 | Plate sliders. Confirm plate thickness, slot limits, tabs and retention. |
| DSO-22 | Check the 1⅜″ hood, insert plate clearance and usable stops. |
| [DS0030, DS0035, DS0090, DS0091](https://firsthand.bike/collections/dropouts/products/dropout-titanium-rocker-select-version) | Standard or full thickness, with or without eyelets. Check the correct rocker insert and fixing hardware. |
| [VGS ISO](https://www.bikefabsupply.com/rear-dropouts-adjustable/p/vgs-steel-flanged-slider-drop-out-12mm-thru-axle-iso-mount), VGS Post, VGS 7005 | VGS-specific hardware. Four fitting layouts for the flanged bodies. Check the 7005 plate separately. |
| C4043 and LR29A-2 | Modular and cast options. Confirm the actual adapter, mounting points and axle thread. |
| [Tange LR26-A-1](https://www.bikefabsupply.com/rear-dropouts-flatmount-intergrated/p/tange-lr26-a-1-flatmount-dropout-12x-15-thru-axle) | Brake-side chainstay fits over a 14.5 mm plug. Measure its engagement and stop. Check the three hood dimensions directly. Confirm whether a callout is a radius or diameter. |
| OGQ | Confirm both flange radii and the brake-side interface. |
| BKC-1, BKC-2, Fish Head BMX 14 and DJ 16 | Track plates and tabs. Check the axle slot, tab angle, cut and stop. |
| RD-C82 and RD-C101 | UDH interface with or without a hanger. Check the physical flange and brake clearance. |
| X-12 and UDH interface | Confirm the actual bushing or body and its landings. An interface specification alone cannot locate a stay. |

| Yoke | What to inspect |
| --- | --- |
| Strato MTB and Gravel, each in BSA and T47 | Paired shoulders. Check shell fit, chainline, plug and actual depth on both sides. |
| Bike Fab Supply JB38 V6 and JB47 V2 | Check shell size and boss dimensions on the selected model. Do not transfer plug depth across versions. |
| Bike Fab Supply JBYPM3019 and JBYPM3022 | Plate pair and bridge. Verify the final trim, plate angle and plug engagement. |
| Cobra Sidewinder V9, V10, V11, V12, V16, V17, V18 and V19 | Use one arm or a pair. V19 fits the drive side only and has a 6 mm drop. V18 starts uncut. Measure V12 shoulder positions. [Check the reference sizes](custom-hardware.md#sidewinder-starting-dimensions). |

See [AI instructions](ai-start.md#choose-a-body-and-matched-inserts) for the `framePart` request format.
