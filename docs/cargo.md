# Bottles, pumps and bags

[Guide](README.md) · [Extra tubes](extra-tubes.md) · [Export the assembly](solidcraft.md) · [AI workflow](#ai-workflow)

Use **Components → Cargo** for anything attached to a row of bosses. Use **Frame Bags** for straps. You can try both together on the same bike.

**Try the included example.** Press Ctrl+K and open **Bikepacking practice**. A pump on a B-RAD 2 sits below the down tube. A bottle above it is a mock-up. Inspect the bottle and both bags, then compare the number of boss placement sheets before and after insertion. Save your own copy with Ctrl+Shift+S.

The example boss sheet shows just the installed pump row. [Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.3.2/Bikepacking-practice-Letter.pdf) · [A4](https://github.com/RedOctober357/velodraft/releases/download/v1.3.2/Bikepacking-practice-A4.pdf)

## Mock up a bottle

1. Choose **Add water bottle**. Set the tube, the face and the bottle size. Drag the bottle in the side view, or enter an exact **First center** on the Placement tab. Changing the measuring end keeps the same physical holes.
2. Choose **Above tube** or **Below tube**. On the seat tube use **Forward** or **Rearward**. For added tubes the label follows the direction of the member. Check the illustration, particularly if A is closer to the front wheel.
3. Set **Bottom to boss**, cage lift and **Slide out**. The last value reserves a straight path beyond the cap. Choose **Check removal** to preview the pull. Check the available ranges. A suggested position leaves the other rows where they are.
4. Choose **Add bottle** or **Copy to opposite face** for another preview. Up to 24 rows can be stored. Switch a row off to exclude it from fit and weight checks. The display switch only hides the artwork.
5. Choose **Apply layout** to save your previews for later. Reopen **Edit layout** to continue.

![Bottle layout with three independent positions on two tubes](images/bottle-layout.png)

## Check bottle removal

1. In **Components → Cargo → Edit layout**, select an active bottle or tool keg. Choose **Check removal** below the drawing. A locked frame can run this check.
2. Set **Test distance** to the straight pull needed for your cage. The initial value uses **Slide out** if you already set it. Otherwise it starts at the illustrated cage length. The bottle moves toward the cap. Use **Cap direction** on the Bottle tab to reverse the pull.
3. Choose **Play removal**, drag the slider, or choose **Go to limit**. The cage and bosses stay fixed. The green range allows for **Trial gap**. Amber marks a shortfall and red marks contact. The first contact stops playback. Drag farther to see the interference.
4. **Reseat bottle** returns the animation to the starting point. **Use as slide out** copies the test distance into this draft. Choose **Apply layout** to keep that reservation. A test alone leaves the row unchanged.

The calculation sweeps the full rectangular envelope over the straight path. Other bottles stay seated. Enabled mock-ups are included in this preview so you can test a crowded arrangement before inserting any bosses. The closest point in the installed layout can differ from the one during a pull. The ordinary layout also checks whether another bottle can come out with this one seated.

The check includes the frame, wheel paths, other loads, nearby bosses, bags and available steering and suspension samples. Clearance under 0.01 mm counts as contact. The outline can flag a tube near a narrow bottle cap. Test the real cage, including its release angle, side access, hoses, hand room and movement on the bike.

## Compare bike weight with gear

Use **Components → Cargo** or **Components → Weight** to switch **Bike loadout**. The three estimates share the same drawing. Save the project to remember your choice. Undo restores the preceding choice.

| Mode | Included in the bike total |
| --- | --- |
| Bike only | The bike with its boss fittings. Detachable bags, carriers and loads are hidden and excluded from the estimate. |
| Empty | Adds the empty bags, installed loads and carrier hardware. |
| Packed | Adds **Packed contents**. This is the default for older designs. |

For example, enter **120 g** as **Load weight** for an empty bottle and cage. Enter **700 g** as **Packed contents**. The two together add 820 g in Packed. If the existing weight includes water, subtract that amount before entering it again as contents. Use **Frame Bags → Dimensions** for each bag. A paired fork bag counts the contents once per side.

In **Layers**, switch **Extras & fittings**, **Bottles & cargo**, **Bags** and **Cables** separately. In **3D → Inspection settings**, use **Mounts & fittings** for boss rows and cable guides. **Bike only** keeps bag and bottle switches off until you choose **Empty** or **Packed**. The previous choices then return.

**Image** and **SolidCraft** exports start from these settings. To include hidden items in a single export, use the switches in Image or the **Include hidden** buttons in SolidCraft. A removable cage and its standoffs follow the bottle. The bosses stay on the Mounts layer. Line drawing omits bottles and cable runs. Editing the layout and checking removal still show the planned equipment.

The estimates keep physical boss rows, routing and bag placements intact. Layout checks and maker sheets still use the saved equipment. Visibility switches alone leave the weight unchanged. Shop estimates and job inventories retain the selected hardware in every mode. Packed contents do not create a billable part. All three modes exclude disabled items and uninstalled cargo mock-ups. A measured **Mounted cargo** or **Bags** override replaces the corresponding empty subtotal. Entered contents remain separate. Racks, fenders and items entered under Other components stay in all three totals. Review the estimate on a scale. The **Use complete weight in Fit** button remains a one-time copy.

## Insert Bottle Bosses

Select the mock-up you want to keep. **Insert Bottle Bosses** is a single undoable edit. Select **All previews** if every active mock-up is ready. An installed or disabled row cannot promote a different preview without that choice.

| Before inserting | Result |
| --- | --- |
| No matching holes | A new physical row at the proposed centers |
| Matching empty bosses on the same face | Reuses that row, including its original measuring end, boss diameter, height and clear-bore setting |
| Partial match, overlap, unresolved cut or occupied row | Review the row. Edit an existing load in place, or move the proposal. |
| Preview only | Visible in the design. No physical drilling locations, seatpost stop, installed cargo mass or placement sheet. |

**Place bosses** starts a measured physical row. Use it when you already know the mounting points. Turn off the load envelope for an empty pattern. **Boss OD** describes the fitting footprint. Confirm the drill diameter with the actual hardware.

Open **Boss placement sheet**. The centerline table gives the distances from each tube end, the XY location at the skin and local wall. A 1:1 pitch strip appears only for an eligible pattern that fits on the page. Print at actual size and measure the scale. A held pattern can retain diagnostic positions in the table. Its pitch strip, drilling crosses in DXF and wrap marks are withheld. Resolve the hold first.

On the seat tube the nearest projecting fitting can limit the post. Use **Clear bore** only after checking the boss and installed bolt together. On a bent or butted tube verify the actual cut, weld and transition areas. The side view is a first fit check. Test cage access, removal, steering, pedals and moving parts on the build.

## Fit accessories to a row

Choose **Add accessory** or change **Load type** on an existing row. Enter the size and weight of your own item. The top direction controls which end faces the cap. A positive shift moves the carrier toward B. A negative shift moves it toward A. The holes remain fixed.

![B-RAD carrier placed on the down tube](images/cargo-mount.png)

| Option | Starting values and limits |
| --- | --- |
| Bottle, tool keg or stuff sack | Adjust the diameter and length to the loaded shape. The stuff sack here is strapped to a carrier. |
| [Wolf Tooth B-RAD medium strap and mount](https://www.wolftoothcomponents.com/collections/bags/products/b-rad-accessory-strap-and-mount) | Model a load 50–80 mm across. The strap and mounting plate contribute 42 g. Enter only the payload. |
| [B-RAD 2, 3 or 4](https://www.wolftoothcomponents.com/collections/accessories/products/b-rad-bottle-relocation-and-accessory-device) | The bases add 6 mm and 27, 41 or 75 g. The modeled travel limits are 54, 118 and 201 mm, with at least 10 mm of shift for the 2. Check the actual slot reach, direction, mounting bolts and strap support. |
| Frame pump | Set length, diameter, clip position and space for the handle. |
| [Lezyne Pocket Drive HV](https://ride.lezyne.com/products/pocket-drive-hv-compact-high-volume-bike-hand-pump) | 145 × 30 mm with a 93 g estimate at the stock size. Enter a measured weight to replace it. Changing size clears the stock weight assumption. |

The B-RAD presets check a 64 mm mounting pitch. Changing the shift changes the load envelope and clearance. The estimate counts entered loads and modeled hardware after installation. Include the weight of bottles, cages and other unmodeled hardware yourself. The boss CSV records the row weight once on its first line.

## Strap-mounted bags

See the [bag designer](bag-designer.md) for custom panels, shaped handlebar bags, individual fork sides, direct bolts, cages, artwork, zippers, saved designs and maker files.

Choose **Frame Bags** below **Fork builder**, then choose a drawing tool or preset. Combine up to twelve bag layouts. Select **Side**, **Top** or **3D** and focus the selected bag for a closer look. Use **Apply bags** to save.

![A frame bag, top tube bag, handlebar roll and saddle pack with a tire contact when the seatpost lowers](images/bag-layout.png)

Here the saddle pack touches the rear tire with the post lowered. The draft warning appears under the drawing. **Applied bike checks** on the bottom bar still refers to the bike before **Apply bags**.

| Bag | Start here |
| --- | --- |
| Partial frame bag | Set the length along the top tube, depth and distance back from the head tube. Check the bottle exit path below. |
| Full triangle bag | The frame sets the envelope. Adjust the tube gap and width across the bike. Review extra tubes, shocks and any remaining bottles. |
| Top tube bag | Check the space around the stem and saddle, then look down from above. |
| Handlebar roll | Set diameter, width across the bars and position relative to bar center. Allow room for controls, cables and front tire travel. |
| Saddle pack | Set the distances behind the clamp and below the rails. Check the lowered post and rear wheel travel together. |

**Use this bag** controls fit and weight. **Show bags** controls visibility. The weight field is for the empty bag in grams. With zero entered, a bag with fabric data uses its estimated fabric weight. Without fabric data it stays unweighed. The liters describe an external envelope. Seams, curved corners and packed contents change the usable space. Clearances use simplified outlines and sampled suspension positions. Check the real straps, compressed shapes, steering and range of movement.

## AI workflow

For a custom panel, follow the [bag and zipper schema](design-inputs.md#bag-panels-and-attachments). Draft physical bag mounts with `preview_bag_bosses`. Use `preview_bottle_bosses` for cargo rows.

Use a disposable **trail** bike first. On a real design read `get_design` with `group` set to `mounts` and `bags` separately. Preserve every existing row you want to keep. Array patches replace the entire list.

A complete example for a new drawing with no existing rows uses these arguments to `patch_design`.

```json
{"patch":{"mounts":[{"tube":"dt","offset":208,"count":2,"pitch":64,"cargo":true,"mockup":true,"load":"brad","rail":2,"slide":24,"width":65,"length":158,"base":47,"grams":114}],"bags":[{"kind":"bar","grams":163}]}}
```

1. Check `measurements` for `proposed`, `marks`, `holds`, `gap`, `nearest`, post margin and bag warnings. Use `boss_layout` with `{"row":1,"target":5}` to find possible positions.
2. Call [`preview_bottle_bosses`](mcp-tools.md#preview_bottle_bosses) with `{"row":1}`. This leaves the drawing unchanged. Confirm the proposed stations, added hole count, existing rows being reused and affected post room. Omitting the row proposes all active mock-ups.
3. Use `preview_changes` with the returned patch. If the design is still current and the builder wants those bosses, apply the patch to the working copy. Recheck the installed marks and weight. Use the normal copy or proposal workflow to deliver edits.

A patch such as `{"loadout":"empty"}` changes the active mode. The other choices are `"packed"` and `"bike"`. Read `get_design` with `group` set to `weights` for the three totals and contents in `estimate.loadout`, all in grams. Use `grams` for the empty weight and `contentsGrams` for additional contents per bag or installed carrier.

For a removal check, call `boss_layout` with `{"row":1,"target":5,"removal":150}`. The `removal` result reports seated and minimum gaps in mm and the first margin shortfall and contact. A null limit means that threshold was never crossed in the tested distance. `incomplete` signals an unavailable rear travel study. The test does not change `extract`.

For a first test, ask **“On a practice trail bike, put a pump under the down tube and a bottle above it. Compare clearances. Show me the proposed boss centers and wait before adding holes.”**
