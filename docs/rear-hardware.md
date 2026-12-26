# Dropout bodies, inserts and chainstay yokes

[Guide](README.md) · [Rear part dimensions](../src/rear_catalog.json) · [Insert table](../src/slider_inserts.json) · [Measure custom hardware](custom-hardware.md)

Open **Frame**. The three tabs follow the physical assembly. **Tubes** sets the stock. **Dropouts** sets the rear ends of the stays, marked A. **Yokes** sets the BB end of the chainstays, marked B. A moving suspension rear end uses its own links and axle setup in **Suspension**.

## Inspect the junction

Choose a body or yoke and click **Inspect in 3D** under its drawing. The window displays the pending selection. **Done** takes you back to the chooser. The bike changes only when you apply the selection.

1. Drag to orbit, scroll to zoom or hold Shift while dragging to pan. Choose **Side**, **Top** or **Rear** for a straight view. Double-click to reset the view.
2. On a slider, compare **Drive side** with **Brake side**. The tag names the selected insert. Turn **Show insert** off to see the plate and slot. The welded body stays with the stays when you move the axle. The insert and its bolts follow the axle.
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

1. Open **Dropouts** and type the maker or a model such as **DSO-22**. The menu groups the results by manufacturer. Use the arrow keys and Enter or click a row. Fixed dropouts skip the insert picker.
2. For a conventional sliding body, open **Paragon insert pair**. Search a purpose like **single speed flat**, a rotor size or a code such as **DR4137**. The first choice uses the bike settings as a starting point. Check both sides. Under **Choose by part number**, choosing the drive part filters the brake choices.
3. Check the drive interface, axle diameter and pitch, brake mount and native rotor. The options include legacy parts. **Body only** keeps your existing interface settings for measured custom inserts.
4. Review the preview. **Use dropout** changes end A on both stays. **Apply inserts** changes the pair on the current body. Cancel leaves the drawn bike alone. Save or use Undo after applying.
5. Choose **Fit stays to body** and measure the landings, hood or engagement at each side. **Adjust stay landings** opens the coordinate controls. **Axle position** lets you inspect the usable travel. Check both stops, the physical hanger, chain tension, rotor and tire clearance.

![Dropout body and insert choices](images/frameHardware.png)

### Which inserts go together?

The catalog has 29 pairings drawn from seven drive and eleven brake choices. Five conventional Paragon bodies and the [Strato DSO-22](https://stratocycles.com/products/strato-dso-22-dropouts) expose the second menu. The list covers DS0001, DS1001, DS1007, DS0004 and DS1004. Other slider families have their own interfaces.

| Use | Drive / brake | What to check |
| --- | --- | --- |
| 12 mm geared with Post 160 | DR4137 / DR4027 | Axle thread and caliper adapter |
| 12 mm single speed with Flat 160 | DR4139 / DR4041 | No hanger, flat mount and rotor |
| 10 mm geared with IS | DR4006 / DR4009 | Hub spacing, end caps and retention |
| UDH or Full Mount | DR4145 / DR4146 | Matched pair only, hanger clearance, double nut and stops |

**UDH needs a physical check.** The [manufacturer's guidance](https://forum.customframeforum.com/t/conventional-sliding-dropout-inserts-for-sram-t-type/1643) recommends its own conventional bodies. The DSO-22 accepts conventional inserts, but this does not establish UDH clearance for a specific build. Check the [MS1020 double nut](https://firsthand.bike/products/slider-hardware-double-nut-for-sram-udh-insert) and the actual [restricted adjustment](https://binarybicycles.com/product/sram-udh-sliding-dropout-inserts/). Velodraft uses **4 mm** of usable travel for this pair. Its default **9 mm** start from the standard forward stop is an editable layout estimate. Measure the actual start before relying on the drawing.

For example, with a measured start of 9 mm and 4 mm of adjustment, position 0 is 9 mm from the body datum and position 4 is 13 mm. If the current axle lies outside that interval, **Keep welds** moves it to the nearest available stop. **Keep axle** moves the body and requires a fresh check of the stay ends. Generic catalog settings never certify fit or product availability. See [drive](https://firsthand.bike/collections/small-frame-parts/products/slider-insert-drive-side-select-version) and [brake](https://firsthand.bike/collections/small-frame-parts/products/slider-insert-non-drive-side-select-version) options.

## Choose the yoke

Open **Yokes** and select a model from the manufacturer groups. Velodraft includes [Bike Fab Supply](https://www.bikefabsupply.com/yokes-mtbgravel), [Cobra](https://cobraframebuilding.com/product/sidewinder-v19-single-side-chainstay-yoke-offset-1-5-miter-4130-steel/) and Strato choices. Review the BB miter, side, stay size and shoulder. Click **Use yoke**, then **Yoke placement & sides**. Select **Fit yoke to stays** for engagement checks.

![Drive-side yoke with a plug](images/frameYoke.png)

- A **plug** slides into the stay. Confirm the stay ID along the entire engagement.
- A **socket** accepts the stay. Confirm the stay OD, depth, gap and available straight.
- A **hood** needs a miter against the actual flange. Measure the radius, axial width and landing, or [trace the side view](custom-hardware.md#trace-a-round-hood).
- **No yoke** returns the stays to the shell and removes end B yoke fittings. It leaves the dropout selection in place.

## What a preset means

The public list provides **21 dropout choices and 16 yokes**. Some are references with incomplete dimensions. The side and plan sketches are placement aids. The drawing and any custom part measurements govern the cut. A draft or held fitting must be measured and resolved. Check the source link or drawing where provided.

An optional local parts catalog can extend these menus. Some entries provide only approximate bounds. The supplier and model name alone never establish a tube landing, machining profile or usable travel. Placed CAD models and traced features remain available under **Custom hardware**. Check their registration when you change a body.

See [AI instructions](ai-start.md#choose-a-body-and-matched-inserts) for the `framePart` request format.
