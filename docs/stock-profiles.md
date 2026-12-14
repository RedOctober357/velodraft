# From a stock drawing to a cut list

[Practice sheets](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Section-practice-Letter.pdf) · [Section editor](framebuilders-guide.md#topic-tubesections) · [AI review](mcp-tools.md#preview_tube_profile) · [Fork blades](custom-forks.md)

## Read all of a tube’s lengths together

Open **Tube lengths** from Tubes, Stays or Notching. You can also press **Ctrl+K** and search for it. Select a row to see the physical end labels, deepest and longest points, and checks along the same stripe.

![One table of tube lengths with the selected tube and both end contours](images/tubeTable.png)

| Measurement | What the two ends mean |
| --- | --- |
| Chord | Straight distance between the design datums, ignoring bends |
| Developed | Centerline length between the datums, including the straight portions and the arcs |
| Tip to tip | Envelope of the finished blank between its two longest projections |
| Miter to miter | Distance between the deepest points of the two cuts, also called root to root |
| Single or double stripe | Local length at the named reference on both ends. Compare the same mark at each end |
| Rough cut | Stock required by the feed settings, projecting tips and allowances |
| Usable stock | Purchased length less the total unusable amount |

The longest projections may be on different sides. The two roots may also be on different sides. A measurement along one face can therefore differ from either envelope. On a bent tube, use the developed layout for blank planning. A one-miter value uses the opposite end or datum, as indicated by the asterisk. Resolve held contours before cutting. A dash means that a value is unavailable or does not apply.

## Enter a formed tube by hand

Open **Section practice** or a copy of your project. In **Tubes**, select the member and open **Section editor**.

![Side, plan and selected section of a stock profile](images/tubeSections.png)

1. Identify A and B on the actual stock. On a stay or blade, A is at the dropout. On the top tube A is at the seat tube. On the down and seat tubes A is at the BB. The brace starts at the seat tube.
2. Enter **Raw length** and **Total unusable**. Station zero is the usable A edge. The last station must equal the usable length. Distances follow the stock before forming.
3. Enter two to 32 stations in strictly increasing order. Repeat a size at both ends of a constant portion. A change between stations creates a taper. Enter the outside height **H** in the side view and the width **W** across the bike. Check the drawing’s orientation before swapping these.
4. Set **Round** for a circular section, **Oval** for an ellipse or **Box** for a square or rectangle. For a box, supply the outside corner radius, including zero for a measured sharp corner. A square cross section describes the stock. A square end cut describes the plane of a cut. They are independent.
5. Enter the wall schedule separately. Butt lengths and their transition lengths control the inside wall. Outside stations describe the skin. The outside sizes and flat extents vary linearly between stations. Add stations for a measured curved transition. Rotation of the section between stations and arbitrary asymmetric swages need separate measurement.
6. Enter **A to finished tip**, measured from the usable A edge to the longest finished A tip. This is the crop. Changing it can place a different section under a bend or saw, which changes the contour. Verify remaining material at B and both retained butts. **Flip stock end for end** reverses the section and wall order. The frame’s bend locations and the A-based crop convention stay in place.
7. Inspect the resulting stock sheet and both miters. A changing shape under a notch can prevent a valid wrap or guide. Check any approximation or hold before transferring dimensions. Recheck the section, orientation and wall under the die against the actual tube.

A measured profile or fabricated fork saves as project version 3. Keep a separate source project if another workstation still uses RC12.

## Use a drawing linked from a product page

A browser or PDF-capable assistant can read a supplied drawing or follow a link from a supplier. Velodraft’s local MCP server accepts the dimension table. It does not download PDFs or extract dimensions from pixels. Keep the original drawing available for review.

> Find the manufacturer’s drawing for this exact tube and size. Report the URL, SKU, drawing date and page. Tell me which end is zero. Read the dimensions and wall callouts in millimeters. Flag every missing or ambiguous callout. Show me the preview and wait for me to review it before sending it to my window.

1. Click **AI access** on the intended drawing and use `read_open_bike`. Identify the receiving tube and preserve its bends.
2. Call `preview_tube_profile`. Supply `units: "mm"`, the physical source end, material, usable stock length, normalized section callouts and wall type. A source measured from B lists increasing distances from B. The server reverses both the wall ends and the stations for the editor. Crop is always from A.
3. Include any unknowns in `missing`. A blocked review returns `ready: false` and no proposal token. If a dimension is an assumption, use `basis: "estimate"` and document it. Keep unreadable measurements unresolved.
4. Review `stockFit`, the station order, the resulting sizes and whether both ends are usable. A complete transcription can still be too short for the project. A preview ID means the data can be reviewed. It does not mean the tube fits.
5. With permission, send the current `previewId` to `propose_tube_profile`. In the editor choose **Save to library**, **Apply once**, **Save & apply** or dismiss the proposal. Changing the shared bike invalidates the earlier review.

![Source and station review for the example chainstay](images/tubeReview.png)

### A useful incomplete drawing

The [Columbus catalog, chainstays on p. 9](https://www.framebuilding.com/acrobat%20files/COLUMBUS%20TUBES%202015.pdf#page=9) shows the round Zona ZONI14TO410 at 410 mm long with a 300 mm taper from 22.2 to 12.5 mm. A transcription from the large end places stations at 0, 110 and 410 mm. The catalog’s wall callout is for the tube before tapering. The [example arguments](mcp-examples.json) therefore label a constant 0.7 mm finished wall as an estimate. This part is short on the practice trail design.

The oval variant has a different SKU. Knowing a section measures 17 × 26 mm still leaves its location, orientation and transitions to verify. Report those missing details. Never silently reuse the round tube’s stations for the oval part.
