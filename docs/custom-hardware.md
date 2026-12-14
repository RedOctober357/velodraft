# Place the stay ends on custom hardware

[Workshop lesson](framebuilders-guide.md#topic-hardwarepoints) · [Stay checks](coverage.md) · [Project inputs](design-inputs.md) · [AI tools](mcp-tools.md)

In a hardtail drawing, open **Stays → Joints → Locate hardware points**. You can also press **Ctrl+K** and type **custom dropout**. Pick the centers from a reference, enter the missing depth and check the resulting stay lengths. Applying the measurements changes the bike in one undo step.

![A practice dropout with the axle and both stay centers marked](images/hardwarePoints.png)

## Try the dropout example

1. Open **Pine Ridge 29** and save a working copy. Choose **Try a practice dropout**. Leave **Front →** and **Use SVG page size** on for this drawing.
2. Pick the axle center at left, then the chainstay at lower right and seatstay at upper right. Each target has a crosshair. The labels **0**, **C** and **S** identify the picked centers. SVG circles and ellipses snap at their centers within ten screen pixels. Hold **Alt** for a free pick. Use the zoom controls and scroll at higher magnifications.
3. In millimeters the chainstay should be **27 forward, 3 down**. The seatstay should be **13 forward, 23 up**. Edit the **Forward** and **Up** numbers in the table to use exact dimensions. Pick a label to move a point or use its trash icon to leave that stay unchanged.
4. Try **−3.25 mm** for the chainstay inset and **1.25 mm** for the seatstay inset. Inset measures from the hub face toward the bike center. A negative value goes outward. On a 148 mm hub these examples put the centers 77.25 and 72.75 mm from the center plane. Enter measured offsets for actual parts.
5. Compare centerline lengths before and after. This is the length along the tube path. Find the finished tips and stock allowance under **Tube lengths**. Check the scope in the lower left. Mirrored stays change together. For a different left dropout, first enable **Independent left stays** in **Joints**, select **Left · non-drive** and repeat with the appropriate drawing.
6. Confirm the scale, side and depth. Choose **Apply points**. If the solver reports a conflict, **Apply as layout** lets you adjust other design inputs next. Clear every outstanding issue and inspect both joints before making shop sheets. **Ctrl+Z** restores both previous points.

A flange on a changed dropout end goes back to draft for a fresh contact check. Use **A · Dropout → Dropout flange** to enter the measured round seating surface, width, thickness and usable arc. Marking a stay center does not establish where its edge contacts the flange. On a sliding dropout the stay point is relative to the current axle. The flange uses the fixed body datum. Match the axle position in both drawings.

## Use a chainstay yoke

Select **Chainstay yoke**. Pick the center of the BB, then the center of the chainstay socket at its joint. Enter **From center plane** as the positive lateral distance. With the practice drawing expect **108 mm behind the BB and 10 mm up**. The fitted length and rise use the stay axis and include the existing **Rise at BB** setting. Check them again if you change the axle or dropout.

The yoke settings apply to both chainstays unless **Drive side only** is on. With independent stays, the selected side sets the length and rise. The other side uses those values on its own axis. A drive-only yoke always uses the drive side. Review the gap to the tire, chain, chainring and crank. The yoke socket still requires a separate fit check. RC19 cannot calculate a miter against an arbitrary machined surface.

## Bring a reference from CAD

| Source | Preparation |
| --- | --- |
| STL or OBJ | Use a single part or a registered assembly. Choose the horizontal and vertical axes that show the hardware as installed. **Invert up** changes the model's vertical direction. **Front →** or **← Front** identifies the bike's forward direction. Recheck scale after changing axes. |
| Outlined SVG | Keep visible geometry as simple vector paths, circles and ellipses. Convert labels to outlines or remove them. Verify any physical page size shown in the app. |
| PNG, JPEG or WebP | Export a flat side view without perspective. Include two identifiable points a known distance apart. Avoid oblique camera photos. |
| STEP, DXF or a PDF | In RC19, export a supported side view or a mesh first. Keep the axle or BB origin visible. |

- Choose **1 model unit = 1 mm** only after checking units and the displayed overall size. Otherwise type **Known distance** in millimeters and pick both ends of that span. A long reference reduces sensitivity to click position. Check a second dimension independently.
- STL accepts binary or ordinary ASCII facets. OBJ uses vertex positions and triangle or quad faces, including relative indices. Materials and external files are ignored. Export triangles for complex faces. The import limits are 16 MB and 200,000 triangles, 512 KiB for static SVG and 12 MB for an image. Simplify dense meshes before importing.
- In RC19 these files are temporary orthographic references. The design keeps the joint dimensions. It does not retain the mesh, source path or artwork, test collisions against its triangles or generate CNC instructions. The 3D hardware is schematic. For moving rear members use **Suspension → Arms** and measure the actual cylindrical receivers.

## Reuse the dimensions

Open **Library → My presets**. Set **Save current** to **Dropout pair** for mounting coordinates and axle details or **Stay set** for the stay profiles, bends, connections and yoke. Give the preset a name including the part revision and choose **Save preset**. On another bike, recheck the hub spacing, independent left setting, axle position and flange contacts. A preset has different consequences from importing one point.

## Work with an AI assistant

Use `read_open_bike` for an explicitly shared design or `load_project` for a saved copy. The following `preview_changes` request reproduces the practice coordinates for a mirrored pair on a hardtail with no saved flanges. Check dimensions with the builder. Do not send private part drawings to an external service without permission.

```json
{
  "patch": {
    "g": {
      "csEndX": 27, "csEndY": -3, "csInset": -3.25,
      "ssEndX": 13, "ssEndY": 23, "ssInset": 1.25
    }
  },
  "tube": "cs",
  "workshop": true
}
```

For independent left points use `leftCsX`, `leftCsY`, `leftCsInset` and their `leftSs` counterparts. For a yoke read `csShift` first, then review `yoke`, `yokeDs`, `yokeLength`, `yokeRise` and `yokeWidth`. Only use lengths and offsets in the correct basis. An image-space X coordinate is not a yoke length.

Review existing `hoods` before changing ends. If present, preserve the entire array and mark affected entries `draft: true` in the preview. Arrays replace all rows. Use `preview_flange` with measured data to review the available arc. Recheck bends and clearances on both sides, then apply the approved changes to the private copy using `patch_design`. See [the review process](ai-start.md) before offering changes back to the desktop.
