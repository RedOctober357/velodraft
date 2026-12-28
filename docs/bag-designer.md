# Design a bag and send it to a maker

Press **Ctrl+K**, open **Bag designer practice**, then choose **Frame Bags** below **Fork builder** in the left sidebar. Select **Juniper** for a curved frame bag with four zippers, **Divide** for a head-on bar layout, or **Headwater** for matching fork bags. Save a working copy before changing the example.

For an existing bike, choose **Frame Bags** and pick a drawing tool or a preset. Work in [inches or millimeters](units.md). **Apply bags** commits the layout to this drawing. Save the bike with **Ctrl+S**. **My bags** is a separate reusable library.

[Printable Juniper example in inches · Letter](https://github.com/RedOctober357/velodraft/releases/download/v1.3.2/Juniper-Letter.pdf) · [Millimeters · A4](https://github.com/RedOctober357/velodraft/releases/download/v1.3.2/Juniper-A4.pdf) · [Bag-only maker files](https://github.com/RedOctober357/velodraft/releases/download/v1.3.2/Juniper-maker-kit.zip)

Right-click an existing bag on the 2D bike and choose **Edit bag** to go straight to its layout. To leave a changed layout, choose **Apply & continue**, **Keep editing** or **Discard changes**. **Ctrl+S** offers **Apply & save**. **Undo** inside the page works on the bag draft. After applying, one drawing undo restores the previous layout.

**Unapplied bag edits** means your draft is still separate from the bike. **Applied bike checks** counts warnings on the existing bike. For draft fit, use **Nearest clearance** and **Review** directly below the bag drawing.

The status bar stays available for **Feedback**. Use **Ctrl+Shift+K** in the bag library, fit checks, zipper editor or PDF preview. Canceling the report returns to the editor.

## Draw the finished shape

1. Choose **Frame**, **Handlebar** or **Fork**. Click around the perimeter in order or choose **Use a starter outline**. Give it 3 to 64 distinct points. Click the first point, press **Enter** or use **Close shape**. Avoid crossing the perimeter.
2. In **Shape → Edit**, drag a point or enter its exact X and Y. **Insert point on edge** adds a corner on the way to the next numbered point. The trash icon beside a point deletes that corner. The one beside the bag menu deletes the entire layout.
3. For a rounded corner, set **Corner radius**. For a curved side, select its starting point, choose **Freeform**, and drag the two handles. That edge replaces rounding at its ends. Use **Straight** to return to a line. Check any warning about insufficient room for a radius.
4. Use **Move** to translate the outline. **Shift + drag** pans the view. **Dimensions** sets the depth and lets you scale a panel. Read the actual outside dimensions and individual edge lengths after rounding. The distance between two original corners may differ from the finished edge length.
5. Check **Top** and **3D**. Move the bike through the available steering and fork travel controls. Check the nearest obstruction and any warnings for every active bag. Use **Whole bike** to see the rest of the setup.

![Juniper with six points, a freeform top edge, rounded corners, two visible zippers and an inset for a bottle](images/bag-outline.png)

You can start with **Partial**, **Full triangle**, **Top tube**, **Bar roll** or **Saddle**. Use **Convert to editable** when you want to take over an outline. A converted roll starts a rounded front panel. A drawn outline keeps its coordinates when the bike changes, so recheck the fit. You can have up to twelve layouts. **Use this bag** includes it in calculations. Hiding the drawing alone leaves an enabled bag in the job.

For a balanced panel, use **Shape → Make symmetrical**, choose the center axis and preview the half you want to keep. Check the highlighted result before copying. Check zipper endpoints and attachment positions afterward. On a handlebar bag **Mirror across stem** also links the sides. Turn **Keep symmetry** off before moving a linked corner across the stem.

## Choose a view

| Location | How to place the pattern | Check on the bike |
| --- | --- | --- |
| Frame | The bottom bracket is zero. X points forward, Y up. **Snap to tubes** uses the tube surface plus the **Snap gap**. Hold **Alt** to place a point freely. | Leave room for seams, knees, bottles and their removal path. Look at cables, shock and linkage throughout travel. |
| Handlebar | Look toward the rider. The center of the bar clamp is zero. X increases to your right, toward the rider’s left. Y points up. Use **Mirror across stem** and **Keep symmetry** for paired edits. Disable symmetry for a one-sided shape. | Set front-to-back depth and forward gap. Check hands, controls, hoses, turning and tire clearance at full compression. |
| Fork | Draw in **Panel** with the axle as zero. X points forward and Y follows the fork. In **Dimensions** choose **Left**, **Right** or **Both**, then set thickness, blade gap and angle. The left bag mirrors the right. | A positive angle turns the outside face forward. Compare brake and drive sides in 3D. Use two one-sided layouts for different shapes. |

![Define the Divide handlebar panel against the bar and controls in a front view](images/bag-front.png)

![The Headwater pair on a custom rigid fork with the steering control below the 3D view](images/bag-rigid.png)

## Shape a handlebar bag

For a cylinder use **Presets → Bar roll**. For a box, wedge or curved front, start in **Draw → Handlebar**. A second drawing is optional. **Uniform** carries the front panel straight back.

1. In **Shape**, draw the front outline or choose **Use a starter outline**. Close it. **Snap to axes** aligns points horizontally, vertically or with the stem. Hold **Alt** for free placement.
2. Open **Side profile**. Try **Taper** or **Sloped lid**. Use **Custom** to add a middle level. Drag the dots on either edge or enter the dimensions. **Esc** cancels a drag. **Add level** and **Remove level** change the number of stations, from two to twelve. Top and bottom follow the front panel.
3. **Nominal depth** scales the whole profile. The displayed depth range is the actual span between edges. Select a level and set **Height from bottom**, **Rear inset** and **Depth at level**. The dashed rear line starts at **Forward gap** from the bar. Rear inset adds to that gap. The front edge lies one local depth farther forward.
4. Switch to **3D** to check the result. Try **Whole bike** and check the controls and front tire through steering and compression. Check cables, access and loaded sag on the actual bike.

![Divide with a sloped lid, three profile levels and a 110 mm nominal depth](images/bag-side-profile.png)

**Example.** A 300 × 200 mm rectangular front with a uniform 100 mm depth encloses 6 L. Keep the rear edge vertical and set the bottom depth to 50 mm and top to 100 mm. The resulting wedge encloses 4.5 L before construction allowances. Between levels the sides are straight. The depth at each height is shared across the panel, so separate left and right bulges need a different model.

## Add straps, lacing or bosses

1. Open **Frame Bags**, choose your bag and select **Attachments**. On a frame bag, choose **Top tube** in **Add to**. This sets the support for the next group. **Support** in the editor changes the selected group.
2. Choose **Hook-and-loop wrap**. Check **Next position** and click **Add**. Repeat to fill the widest available gaps beside the panel. The straps already there keep their positions. When the next wrap will not fit, choose another support or move, narrow or remove a group.
3. Check **First position** against the reference printed under it. Set the tube face, width and count. For several straps, set the center spacing to at least the strap width. If a change would stack attachments, the previous values stay in the editor.

![Five separate top tube wraps and the next position for a sixth](images/attachment-spacing.png)

The spacing check uses the strap width along the support. It reserves the full run between the first and last lace loops, and the length of a rail or plate including its overhang. A wrap goes around the tube, so a bag on the opposite face can use the same tube only at a clear position. A paired fork bag needs room on both blades. Each bag can have 32 groups. The bike can have 256 active positions, counting both sides of a pair.

In the panel view, drag a dot along its supporting tube. **One strap** splits the moved strap out of a repeated group. The others stay at their stations. Hold **Ctrl** or choose **Whole group** to preserve all spacing. Click the dashed support line to place the selected strap or group. **Esc** cancels. Bolt and cage positions stay tied to the specified mounting stations.

On bars the station is measured from the stem, positive toward the rider’s right. That appears on the left in the front view. New attachments alternate sides when there is room. For lacing, set the number of loops and spacing before adding a run. Its whole length moves together. If it will not fit, reduce the loop count or spacing, or reposition another group. Check existing controls and straps on the bike.

A bolt or cage mock-up leaves the frame unchanged. Check for existing bosses first. **Insert Bottle Bosses** stages the physical locations for the selected group. On a paired fork this can add rows to both blades. Review them, then choose **Apply bags**. Moving or removing a bag leaves the installed bosses in place. Edit physical rows in **Cargo**. A locked frame needs to be unlocked for this change.

Blade bosses are available for a custom rigid fork. On commercial forks use the manufacturer's provisions and load limits. The model cannot establish whether a structure can accept holes, hardware or a particular load.

### Set the minimum attachment gap

**Minimum gap** is the desired edge-to-edge space between straps or groups along the same support. It starts at zero for older drawings. A 16 mm wrap with a 12 mm minimum gap needs at least 28 mm to the center of the next 16 mm wrap. For a shared support, the larger of the two bags’ gaps applies. Repeated straps must also fit the gap within their group. A lace run or mounting plate is treated as one continuous group. The gap applies to the outside of that run, leaving the individual loop or bolt pitch under your control.

Changing this setting preserves manually entered stations. Review flagged groups, then move a group or choose **Move to open space**. Suggested attachments can move when the drawing is solved again. Check the actual outer edges of buckles, fittings and hardware separately.

### Mirror handlebar straps

1. Choose a handlebar panel or **Bar roll** and open **Attachments**. Choose **Hook-and-loop wrap** or **Webbing strap**, then **Mirrored pair**. Check the next suggested distance from the stem and choose **Add**.
2. Drag either dot in the front view, or enter a positive distance in **Each side of stem**. Both straps move by equal amounts in opposite directions. A positive tab or buckle offset shifts each end outward. Both positions must fit the panel, between the stem clamp and controls, with space around existing groups.
3. To start from one existing strap, choose **Mirror this strap**. If a matching strap is already opposite, use **Link matching straps**. **Unlink pair** keeps both positions as separate groups. A linked pair counts as one group and two positions.
4. Check the maker sheet. The stations have opposite signs. For example, 90 mm each side gives stations of −90 and +90 mm and a pitch of 180 mm. Confirm positions on the actual bar before sewing.

With AI editing, set `attachmentGap` on the bag in mm, from 0 to 200. A mirrored group on a bar uses `mirrored: true`, `count: 2`, a negative first station `at` and `pitch` equal to twice its absolute distance. Other supports keep their own datums. For matching bags on both fork blades, use **Dimensions → Both**.

### Fix an overlap in a saved bag

The editor keeps positions you entered and flags the conflicting groups. Under **Attachment group**, select the strap or lacing run you want to move. Choose **Move to open space** to use the displayed position. If there is no gap, reduce the count or width, adjust the spacing or pick another support. **Undo bag edit** restores the earlier layout.

![Selecting the second of two stacked straps shows Move to open space and the proposed position](images/attachment-repair.png)

Review plates and cages against their measured bolt centers. Changing a group leaves existing drill marks in place. Choose **Apply bags**, save the bike and reprint the attachment sheet after moving a group. Check buckle, cable and tab clearance on the bike, especially where straps leave the tube.

## Set the fabric and graphics

In **Appearance**, select the main panels, gusset and reinforcement in turn. Choose a material and edit the weight in g/m² and color to match the actual fabric. Enter the patch area and choose the binding and default zipper colors.

The values are starting estimates. For example, compare [X-Pac VX21](https://www.x-pac.com/product/vx21/), [VX42](https://www.x-pac.com/product/vx42/), [ECOPAK EPX200](https://ripstopbytheroll.com/collections/best-sellers/products/challenge-ecopak-epx200) and [Ultra 200X](https://ripstopbytheroll.com/collections/all/products/challenge-ultra-200) with your roll. Coatings and laminates vary. Use your supplier’s data for ripstop, waterproof laminates, coated cloth and any custom material.

Choose **Appearance → Sewn piping** for a colored seam on a panel bag. Use a diameter of 1–12 mm. On a very narrow edge the preview may reduce the visible diameter and show a warning. Piping is a visual detail. Allow for trim weight and construction separately. Cylindrical rolls have no panel piping.

An entered positive empty weight overrides the fabric estimate. With zero entered, the app uses the estimate when available. Hardware, sewing allowances and contents can change the result. Liters describe external volume. For a pair, check whether the label refers to one bag or both.

Enter **Packed contents** separately in **Dimensions**. For a paired fork layout use **Contents per bag**. Compare the complete bike with and without that weight in [Bike loadout](cargo.md#compare-bike-weight-with-gear). The maker estimate still describes the empty bag.

Under **Graphic or pattern**, choose a PNG, JPEG, WebP or static SVG up to 12 MB. Choose a single image or a tiled pattern. Select the face, scale, offset and rotation. Inspect the back, edges and mirrored locations. Imported prints are embedded in the saved design. AI sharing excludes the image data. Treat a project or a library backup that contains artwork as private.

## Place more than one zipper

1. Choose **Appearance → Edit zippers**. Choose the panel. On a frame bag these are **Drive side** and **Non-drive**.
2. Choose **Draw zipper** and click the two ends of the opening. **A is the pull end.** Drag a handle or the whole run. Enter the four coordinates for a precise position, then set the tape width and color.
3. Use **Reverse pull** to put the slider at the other end. Move a run to the other face when needed. Repeat for up to 16 straight openings across both panels. Check the count for the selected side and the whole bag.
4. Choose **Set zippers** and review the edge and overlap checks. **Remove all** leaves the bag without an opening. **Use automatic** returns to the suggested layout where one fits.

![A frame bag with four zippers, two on each side, with the first one selected in inches](images/bag-inches.png)

For a shaped handlebar bag the zipper coordinates and lengths are projected onto the front view. Measure the actual run across slopes and folds with the maker before ordering a zipper.

## Keep a bag for later

Select your bag, open **My bags**, enter a name and choose **Save bag**. On another bike open **My bags**, search for the name and choose **Add**. It places an independent copy. Recheck tube locations, attachments, clearances and prints. A library entry never drills the next bike.

**Update saved bag** asks before replacing the library entry. **Archive** removes it from the active list. Neither changes copies already in projects. A library save is separate from applying or canceling the current bike edit. The default local folder is `%LOCALAPPDATA%\Velodraft\Bag library`. Back up that folder along with your project files.

## Send only what the maker needs

Choose the bag, then **Export** or press **Ctrl+P** in Frame Bags. **Ctrl+Shift+P** opens the workshop packet. For matching fork bags select **Left**, **Right** or **Pair**. Choose **Single file** for a quick check or **Maker ZIP** to select several files. The initial ZIP includes the maker PDF, a full-size template, DXF and STEP. Turn on the name and notes, fabric artwork, installed view or bike context only if you want to share them. Check **Preview PDF** before sending.

![Choose which files and optional details to include](images/bag-files.png)

| File | What the maker gets |
| --- | --- |
| Maker PDF | Dimensions, depth, curved lengths, point coordinates, material schedule, zipper endpoints and attachment stations. Choose mm or in and 0–4 decimal places independently of the screen. The footer states the rounding increment. |
| 1:1 template | Finished shape on one roll or overlapping Letter, A4, Tabloid or A3 sheets. Print at actual size, align the crosses, and measure the 100 mm check line. |
| DXF or SVG | Finished outline in mm. DXF preserves arcs and cubic splines. Optional zipper references are separate from the cutting perimeter. |
| STEP | Checked AP242 solid representing the bag envelope in mm. |
| STL | Closed triangulated envelope for a physical size mock-up. Import as mm. |
| GLB | Appearance model in meters. Select fasteners, artwork and bike context separately. |

For shaped handlebar bags, compare the front and side views in the maker PDF. **Single file** lets you choose **Front outline** or **Side profile** for DXF and SVG. A maker ZIP includes the profile table in **Side profile.csv** and a matching side projection for each selected outline format. The two elevations are projections of the finished bag. They do not unfold curved fabric or add seam allowances. STEP, STL and GLB follow the shaped envelope.

A coarse setting can make small dimensions look identical. The perimeter in the DXF and SVG keeps the original geometry. Use those files for precise measurements.

For a larger job, open the main export screen and choose **Bag drawings & templates** or add the bag sheets to a **Workshop packet**. A packet limited to a fork blade includes the corresponding side. Check boss rows separately from the soft-goods specification.

**The outline represents the finished shape.** Ask the maker to specify seam allowances, internal dividers, tolerances, zipper construction and reinforcement before cutting fabric. Fit a paper mock-up to the actual bike. A sampled clearance or volume cannot certify steering, loaded movement, attachment strength or waterproofing.

[AI design fields](design-inputs.md#bag-panels-and-attachments) · [Bottles and carriers](cargo.md) · [Version compatibility](updates.md) · [Release checks](reviews/1.3.2.md)
