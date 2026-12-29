# Paint, masks and graphic transfers

Open **Design → Finish → Paint & masking**. The search terms **Paint & masking** and **Print masks & decals** go directly to these controls. Use Complete bike for the color illustration. Line drawing omits paint and graphics.

## Place a color

1. Choose a base finish and accent. **Add paint layer** starts a band on the down tube when one is present. Pick a frame tube, either stay or an extra member in **Mask tube**.
2. Choose the layer type. **Band** covers the specified width. **Split** makes a sharp color break. **Fade** blends from the colors underneath into the new color over the specified length.
3. Drag the marker on the strip to position the layer. Both end names appear above it. For exact placement, type the center of a band or fade, or the edge of a split. The units setting applies to the entry. You can also enter a suffix such as `12 1/4 in` or `252 mm`.
4. **Measure from** chooses which joint datum anchors the distance as the frame changes. Switching ends preserves the current station when it is on the tube. **Color toward** chooses the painted end of a split or fade independently. For example, a 120 mm fade centered 190 mm from the head end of the down tube toward the BB starts 130 mm from the head datum and reaches full color at 250 mm.
5. Choose a layer color. Use the arrows to paint a layer earlier or later, copy a layer, copy to the opposite stay or delete the selected layer. Later layers cover earlier ones. Existing seat stripes and graphics go on last. Inspect the non-drive stay in 3D if the drive stay covers it in side view.

A and B follow the notching sheets. Stations run along the developed tube centerline from a joint datum or end face. Miter tips, trimmed stock ends, the outside of a bend and a horizontal side-view projection can give different numbers.

Measurements stay fixed in millimeters relative to the chosen end. After a geometry change, review layers marked **Outside tube** or **Tube off**. Change their placement or member before relying on the layout. A disabled member can retain a layer. Removing an extra tube also deletes its assigned masks. Save the drawing for the full layout, or use **Save scheme** to reuse it with another bike. Check every station on the new frame.

## Print and share

**Print masks & decals** shows the active layers and graphics. The two stock seat stripes have IDs S1 and S2. **Edit** takes you back to the chosen layer or stripe controls.

- **Save PDF** creates a station schedule, eligible 1:1 wraps and flat graphic proofs. The paper and margin follow the workshop printer settings. Large guides use matching tile marks. Print at 100%, turn off automatic fitting and check the 100 mm gauge.
- **Save finish kit** adds `Stations.csv` and one transparent, actual-size SVG for each exportable graphic. The CSV uses mm and degrees. The SVG artboards include rotation. Lettering uses outlined Inter glyphs. Outlined imports keep the original vector shapes or the selected ink. A photo remains a bitmap in the head badge SVG.
- The black proof option affects lettering and one-color artwork on paper. The SVGs retain the drawing colors. Original white graphics can disappear on white paper. The PDF contains raster graphic proofs rendered at up to 300 dpi. Send the SVG to a shop for vector work.
- Check the face, center and orientation before cutting or printing. The proof and station schedule show each graphic center from both ends. In **Stations.csv**, the head badge uses B at the top, matching **Center from top**. Down tube art uses A at the BB shell and top tube art uses A at the seat tube. Tagged graphics remain flat artwork, including when a bend or taper needs a trial fit. Unsupported characters or oversized graphics may need an outlined SVG or a smaller size.

### Using a wrap

Cut the solid outline. The dashed seam marks one full perimeter. The extra 6 mm is a lap. Match the left edge to that seam with the printing outside and the labeled A and B edges facing their matching ends. A band or fade uses a blue centerline. The split guide is a 10 mm registration strip on the unpainted side with a blue line at the paint break.

A rectangular wrap requires a straight, constant section clear of the miter. The calculation adds the tangent flats to the curve length of the rounded corners. For a round tube the perimeter is the OD times π. An oval uses both axes. At bends, changing sections or unresolved joints, use the station dimensions and check against the physical tube. The tool does not compensate for masking thickness, welds, installed fittings or changes in a formed tube after bending.

Screen and GLB colors are illustrations. The 3D model samples fades in bands, and the side drawing projects the color transition locally. A color code cannot predict a physical paint match. Test colors and artwork on a sample before committing a frame.

## MCP reference

Read `get_design` with group `style`. Use `preview_changes` with a patch to replace the whole `style.paintMasks` list. Carry forward any existing layers that should stay. The preview reports the old count and the proposed layers when the list changes. Review them before applying the change. Use an empty array to clear the list. The drawing reader supplies an empty list for older files.

```json
{
  "style": {
    "paintMasks": [
      {"tube":"dt","kind":"fade","from":"B","toward":"A","at":190,"width":120,"color":"#112244"},
      {"tube":"dt","kind":"band","from":"A","at":325,"width":15,"color":"#ffcb54"}
    ]
  }
}
```

| Field | Allowed values |
| --- | --- |
| `tube` | `dt`, `tt`, `st`, `ht`, `brace`, `cs`, `csL`, `ss`, `ssL`, or `x1` through `x8` |
| `kind` | `band`, `split`, `fade` |
| `from` | A or B, uppercase |
| `toward` | Optional A or B. Defaults to the other end. Ignored for bands. |
| `at` | Developed distance from the selected end in mm, 0 to 20000 |
| `width` | 0.1 to 600 mm. Required for all layers and ignored for a split. |
| `color` | Six-digit hexadecimal RGB with the leading # |

The limit is 32 custom layers per bike. The desktop editor checks fit and generates the deliverables. MCP edits the finish data. Existing decal and badge fields remain available through the [MCP tools](mcp-tools.md).
