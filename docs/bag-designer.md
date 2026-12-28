# Design a bag and send it to a maker

Press **Ctrl+K**, open **Bag designer practice**, then choose **Components → Bags → Edit bags**. Select **Juniper** for a curved frame bag with four zippers, **Divide** for a head-on bar layout, or **Headwater** for matching fork bags. Save a working copy before changing the example.

For an existing bike, choose **Components → Bags → Add a bag**. Work in [inches or millimeters](units.md). **Apply bags** commits the layout to this drawing. Save the bike with **Ctrl+S**. **My bags** is a separate reusable library.

[Printable Juniper example in inches · Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.3.0/Juniper-Letter.pdf) · [Millimeters · A4](https://github.com/RedOctober357/velodraft/releases/download/v1.3.0/Juniper-A4.pdf) · [Bag-only maker files](https://github.com/RedOctober357/velodraft/releases/download/v1.3.0/Juniper-maker-kit.zip)

## Draw the finished shape

1. Choose **Frame**, **Handlebar** or **Fork**. Click around the perimeter in order or choose **Use a starter outline**. Give it 3 to 64 distinct points. Click the first point, press **Enter** or use **Close shape**. Avoid crossing the perimeter.
2. In **Shape → Edit**, drag a point or enter its exact X and Y. **Insert point on edge** adds a corner on the way to the next numbered point. The trash icon beside a point deletes that corner. The one beside the bag menu deletes the entire layout.
3. For a rounded corner, set **Corner radius**. For a curved side, select its starting point, choose **Freeform**, and drag the two handles. That edge replaces rounding at its ends. Use **Straight** to return to a line. Check any warning about insufficient room for a radius.
4. Use **Move** to translate the outline. **Shift + drag** pans the view. **Dimensions** sets the depth and lets you scale a panel. Read the actual outside dimensions and individual edge lengths after rounding. The distance between two original corners may differ from the finished edge length.
5. Check **Top** and **3D**. Move the bike through the available steering and fork travel controls. Check the nearest obstruction and any warnings for every active bag. Use **Whole bike** to see the rest of the setup.

![Juniper with six points, a freeform top edge, rounded corners, two visible zippers and an inset for a bottle](images/bag-outline.png)

You can start with **Partial**, **Full triangle**, **Top tube**, **Bar roll** or **Saddle**. Use **Convert to editable** when you want to take over an outline. A converted roll starts a rounded front panel. A drawn outline keeps its coordinates when the bike changes, so recheck the fit. You can have up to twelve layouts. **Use this bag** includes it in calculations. Hiding the drawing alone leaves an enabled bag in the job.

## Choose a view

| Location | How to place the pattern | Check on the bike |
| --- | --- | --- |
| Frame | The bottom bracket is zero. X points forward, Y up. **Snap to tubes** uses the tube surface plus the **Snap gap**. Hold **Alt** to place a point freely. | Leave room for seams, knees, bottles and their removal path. Look at cables, shock and linkage throughout travel. |
| Handlebar | Look toward the rider. The center of the bar clamp is zero. X increases to your right, toward the rider’s left. Y points up. Use **Mirror across stem** and **Keep symmetry** for paired edits. Disable symmetry for a one-sided shape. | Set front-to-back depth and forward gap. Check hands, controls, hoses, turning and tire clearance at full compression. |
| Fork | Draw in **Panel** with the axle as zero. X points forward and Y follows the fork. In **Dimensions** choose **Left**, **Right** or **Both**, then set thickness, blade gap and angle. The left bag mirrors the right. | A positive angle turns the outside face forward. Compare brake and drive sides in 3D. Use two one-sided layouts for different shapes. |

![Define the Divide handlebar panel against the bar and controls in a front view](images/bag-front.png)

![The Headwater pair on a custom rigid fork with the steering control below the 3D view](images/bag-rigid.png)

## Add straps, lacing or bosses

Use **Attachments**. Set the surface, first position, count, spacing and width as applicable. Mix webbing straps, hook-and-loop wraps, paracord lacing, direct bolts and cages. Check the measured centers. Add up to 32 groups per bag and 256 active attachment positions across the bike. A pair uses positions on both legs.

A bolt or cage mock-up leaves the frame unchanged. Check for existing bosses first. **Insert Bottle Bosses** stages the physical locations for the selected group. On a paired fork this can add rows to both blades. Review them, then choose **Apply bags**. Moving or removing a bag leaves the installed bosses in place. Edit physical rows in **Cargo**. A locked frame needs to be unlocked for this change.

Blade bosses are available for a custom rigid fork. On commercial forks use the manufacturer's provisions and load limits. The model cannot establish whether a structure can accept holes, hardware or a particular load.

![A top tube strap group and seat tube wrap on the Juniper example](images/bag-connections.png)

## Set the fabric and graphics

In **Appearance**, select the main panels, gusset and reinforcement in turn. Choose a material and edit the weight in g/m² and color to match the actual fabric. Enter the patch area and choose the binding and default zipper colors.

The values are starting estimates. For example, compare [X-Pac VX21](https://www.x-pac.com/product/vx21/), [VX42](https://www.x-pac.com/product/vx42/), [ECOPAK EPX200](https://ripstopbytheroll.com/collections/best-sellers/products/challenge-ecopak-epx200) and [Ultra 200X](https://ripstopbytheroll.com/collections/all/products/challenge-ultra-200) with your roll. Coatings and laminates vary. Use your supplier’s data for ripstop, waterproof laminates, coated cloth and any custom material.

An entered positive empty weight overrides the fabric estimate. With zero entered, the app uses the estimate when available. Hardware, sewing allowances and contents can change the result. Liters describe external volume. For a pair, check whether the label refers to one bag or both.

Under **Graphic or pattern**, choose a PNG, JPEG, WebP or static SVG up to 12 MB. Choose a single image or a tiled pattern. Select the face, scale, offset and rotation. Inspect the back, edges and mirrored locations. Imported prints are embedded in the saved design. AI sharing excludes the image data. Treat a project or a library backup that contains artwork as private.

## Place more than one zipper

1. Choose **Appearance → Edit zippers**. Choose the panel. On a frame bag these are **Drive side** and **Non-drive**.
2. Choose **Draw zipper** and click the two ends of the opening. **A is the pull end.** Drag a handle or the whole run. Enter the four coordinates for a precise position, then set the tape width and color.
3. Use **Reverse pull** to put the slider at the other end. Move a run to the other face when needed. Repeat for up to 16 straight openings across both panels. Check the count for the selected side and the whole bag.
4. Choose **Set zippers** and review the edge and overlap checks. **Remove all** leaves the bag without an opening. **Use automatic** returns to the suggested layout where one fits.

![A frame bag with four zippers, two on each side, with the first one selected in inches](images/bag-inches.png)

## Keep a bag for later

Select your bag, open **My bags**, enter a name and choose **Save bag**. On another bike open **My bags**, search for the name and choose **Add**. It places an independent copy. Recheck tube locations, attachments, clearances and prints. A library entry never drills the next bike.

**Update saved bag** asks before replacing the library entry. **Archive** removes it from the active list. Neither changes copies already in projects. A library save is separate from applying or canceling the current bike edit. The default local folder is `%LOCALAPPDATA%\Velodraft\Bag library`. Back up that folder along with your project files.

## Send only what the maker needs

Choose the bag, then **Export**. For matching fork bags select **Left**, **Right** or **Pair**. Choose **Single file** for a quick check or **Maker ZIP** to select several files. The initial ZIP includes the maker PDF, a full-size template, DXF and STEP. Turn on the name and notes, fabric artwork, installed view or bike context only if you want to share them. Check **Preview PDF** before sending.

![Choose which files and optional details to include](images/bag-files.png)

| File | What the maker gets |
| --- | --- |
| Maker PDF | Dimensions, depth, curved lengths, point coordinates, material schedule, zipper endpoints and attachment stations. Choose mm or in and 0–4 decimal places independently of the screen. The footer states the rounding increment. |
| 1:1 template | Finished shape on one roll or overlapping Letter, A4, Tabloid or A3 sheets. Print at actual size, align the crosses, and measure the 100 mm check line. |
| DXF or SVG | Finished outline in mm. DXF preserves arcs and cubic splines. Optional zipper references are separate from the cutting perimeter. |
| STEP | Checked AP242 solid representing the bag envelope in mm. |
| STL | Closed triangulated envelope for a physical size mock-up. Import as mm. |
| GLB | Appearance model in meters. Select fasteners, artwork and bike context separately. |

A coarse setting can make small dimensions look identical. The perimeter in the DXF and SVG keeps the original geometry. Use those files for precise measurements.

For a larger job, open the main export screen and choose **Bag drawings & templates** or add the bag sheets to a **Workshop packet**. A packet limited to a fork blade includes the corresponding side. Check boss rows separately from the soft-goods specification.

**The outline represents the finished shape.** Ask the maker to specify seam allowances, internal dividers, tolerances, zipper construction and reinforcement before cutting fabric. Fit a paper mock-up to the actual bike. A sampled clearance or volume cannot certify steering, loaded movement, attachment strength or waterproofing.

[AI design fields](design-inputs.md#bag-panels-and-attachments) · [Bottles and carriers](cargo.md) · [Version compatibility](updates.md) · [Release checks](reviews/1.3.0.md)
