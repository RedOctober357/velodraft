# Dropout bodies, inserts and chainstay yokes

[Guide](README.md) · [Rear part dimensions](../src/rear_catalog.json) · [Insert table](../src/slider_inserts.json) · [Measure custom hardware](custom-hardware.md)

Open **Frame**. The three tabs follow the physical assembly. **Tubes** sets the stock. **Dropouts** sets the rear ends of the stays, marked A. **Yokes** sets the BB end of the chainstays, marked B. A moving suspension rear end uses its own links and axle setup in **Suspension**.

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
