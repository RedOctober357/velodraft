# Mid tubes, connectors and free ends

[Guide](README.md) · [Stock profiles](stock-profiles.md) · [Boss placement](cargo.md) · [SolidCraft](solidcraft.md)

**Frame → Add extra tube** opens the layout editor. You can also press **Ctrl+K** and search **mid tube**. Each member gets a number from X1 to X8. The earlier single cross brace remains a separate option.

![Adjusting a mid tube between the seat and down tubes](images/extra-tubes.png)

Open **Klunker practice** with Ctrl+K for a finished example. Change X1 and watch X2 follow its receiver. Download the two-page cut list and joint map in either paper size. [Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.4.2/Klunker-practice-Letter.pdf) · [A4](https://github.com/RedOctober357/velodraft/releases/download/v1.4.2/Klunker-practice-A4.pdf)

## Try a Klunker-style frame

1. Save a copy of **Pine Ridge 29**. Choose **Mid tube**. The blue end A lands on the seat tube. The orange end B lands on the down tube.
2. Drag either joint along its receiver. For the illustrated example use **260 mm** along the seat tube and **416 mm** along the down tube, both from the bottom bracket. Change the end reference if you prefer to measure back from the other end.
3. Choose the round stock diameter and wall. **Apply & edit profile** opens the tube profile including bends and butts. Use **Apply tubes** to keep the layout as drawn.
4. Try **Connector** to run another tube from X1 to the top tube. Check the outside diameter at the first cut. A larger branch can leave an unresolved miter on a smaller receiver.
5. Include the **Cut list** in the print packet. Check the extra tube joint sheet before transferring the layout to the jig.

### What the dimensions mean

| Reading | Reference |
| --- | --- |
| A or B distance | Measured along the host tube centerline, including bends. Receiver letters belong to the host. |
| X and Y | Coordinates in the frame plane from the bottom bracket center. Positive X points forward. Positive Y points up. |
| Straight chord | Direct distance between the member’s two endpoints. |
| Centerline length | Developed distance along the member before the end contours remove material. |
| Tip to tip | Span between the longest remaining edges. Compare it with the miter span and stock allowances in the tube lengths table. |

![Cut list attachment supplement showing three independent station diagrams](images/extra-joints.png)

## Other starting layouts

- **Head gusset** joins the top and down tubes near the front. Check space for the head joint, welds and any bottle or bag.
- **Connector** joins an earlier member to a receiver. Numbering persists through edits. Move the connected ends, fittings or mounts before removing their host.
- **Free end** attaches A to the frame and leaves B square. Enter the straight chord and the angle from forward. Positive angles turn counterclockwise in the drive-side view. Drag B to change both. The free end has no saw pass.

The receivers can be the seat, down, top or head tube, an enabled cross brace or an earlier extra tube. Both endpoints stay in the center plane. Extra members do not add another rider, drive or bottom bracket. See the [tandem layout study](tandems.md).

## Before making a cut

Read **Notching** for the assigned A and B ends. Turn the drive-side drawing until A is at the left and B at the right. Use a single stripe on the upper face in that orientation and a double stripe on the drive face. Use the same stripes on the paper wrap and mill setup. A square free end needs no receiver. A held end needs a geometry or stock change before you can rely on the cut.

Recheck the actual weld area, stock wall, tire, steering and cable clearances. A layout does not establish the strength of a joint. Moving a receiver can move every dependent member. Review affected stock, gauges, guides and packet changes.

## AI example

Read `get_design` for `extraTubes` and `tubes` first. Array edits replace the complete list. On an empty practice drawing, preview these arguments with `preview_changes`.

```json
{"patch":{"extraTubes":[{"id":"x1","a":{"tube":"st","at":260},"b":{"tube":"dt","at":416}}]},"workshop":true}
```

The engine supplies an initial profile when a new ID has no tube profile. A free end uses `{"tube":"free","at":80,"angle":14.5}` at B. Check `measurements` for receiver IDs, lengths and cuts. Review the actual profile and stock settings before preparing the workshop packet. Save a copy when experimenting with a drawing from an earlier version.
