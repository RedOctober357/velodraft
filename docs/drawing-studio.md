# From an imported drawing to a fitted frame

[Open or import a bike](README.md#first-five-minutes) · [3D controls](framebuilders-guide.md#topic-three) · [Practice SVG](../packaging/Ridge.svg) · [AI preview](#try-a-logo-through-mcp)

## Right-click the drawing

Right-click a part on the 2D bike. Check the part name at the top of the menu and choose **Edit**. For example, right-click a bag to open that exact layout in **Frame Bags**. A locked frame offers **View** for locked geometry. The menu respects the frame lock.

![Right-clicking a partial frame bag offers Edit bag, Hide only this part and layer controls](images/drawing-menu.png)

- **Choose a part** lists visible items so you can select a tube behind the bag or a nearby fitting. You can also right-click empty space. Use **Fit drawing** there to recenter.
- **Hide only this part** is available for individually drawn items. It temporarily clears that item from the view. It stays in the design and in calculations. Changing the document, page or model clears temporary hides.
- To undo a temporary hide, right-click empty space and choose **Show hidden parts** or **Restore all parts**. If its entire layer is hidden too, use **Show hidden layers**.
- A layer action affects the whole named layer. Check its description before hiding it. Restoring it can bring back a required parent layer or switch to the complete bike.
- Focus the drawing and press **Shift+F10** or the menu key. Use arrow keys and **Enter** to choose. Press **Esc** to back out. **Ctrl+Shift+K** captures an open menu for feedback.

## Find the familiar tools

Click **Find a page or tool** or press **Ctrl+K**. Type *dropout* and press **Enter** to open **Frame → Dropouts** on the current bike. The path on the right shows where each result lives in the editor. A single click opens it. Use **↑** and **↓** to choose a different result or **Esc** to go back.

![Search for dropout with Frame and Stays above the individual tools](images/search.png)

| Search for | Opens |
| --- | --- |
| DSO-22, Paragon, UDH or DR4139 | Frame → Dropouts on a hardtail |
| Sidewinder or JB38 | Frame → Yokes |
| Down tube | Frame → Tubes with Down tube selected |
| Drivetrain or dropper | Components with the matching group selected |
| Fork sag | Sag controls above the drawing on a suspension bike |
| Custom dropout | The drawing importer for locating hardware points |
| Paper wrap | Notching → Paper wrap |

Search opens the editor without choosing a new part or changing your measurements. On a moving rear end, the second *dropout* result goes to **Suspension → Arms**. On a hardtail it goes to **Stays → Joints**.

Use **Guides & examples** to read the related instructions. **Pages & tools** switches back with your search intact. You can also search an example by name, such as *Pine Ridge 29*, to open a practice copy.

Press **Ctrl+K**, then choose **Task shortcuts**. The ten shortcuts on the right work on the design you already have open. Use **Open file** only when you want to switch drawings. When you import a drawing, read the conversion warnings and use **Ctrl+Shift+S** to save a separate .velo copy. Check the dimensions, stock and parts on that copy.

![The ten workshop shortcuts in the tool finder](images/familiar.png)

| If you want to… | Go here |
| --- | --- |
| Choose reach and stack, or front-center and head tube | Geometry → Front constraint |
| Compare the blank, tips and roots | Frame → Tubes → Tube lengths |
| Read the turn between two bends | Stays → Bends, or Suspension → Arms → Bender for a moving member |
| Check the opposite end in the vise | Notching → Mill setup |
| Print a cutout or a full set of drawings | Notching → Paper wrap, or Print packet |
| Place a logo or route the rear brake | Finish → Decals, or Cable routing |

## Measure in the 3D model

Choose **3D → Inspect**. Click a visible surface or select a named part from the menu. Use **Edit part** to open the matching editor. **Isolate** hides the rest of the assembly and fits the selected part to the view. Choose **Show all** to return.

**Measure** takes two surface picks. Drag to orbit between picks. The result is the straight 3D distance with signed X, Y and Z changes from A to B. The measurement follows the visible triangles, including illustrated components. It cannot establish a machining dimension or a minimum clearance. Changing the mesh or section resets the current pair of unsaved picks.

Enter a label and choose **Save dimension**. Drag its label on the bike, then save the drawing. **Saved** opens the list of up to 64 dimensions with axis changes and controls to show, hide, rename, remeasure and remove each one. CSV includes saved coordinates in millimeters and the status of each pair in this view.

A saved point refers to one triangle on one part. A removed or hidden part appears as **Part unavailable**. A moved or rebuilt surface shows **Recheck surface** and hides the label. Try the original riding position first. If the part changed, select **Remeasure** and **Replace picks** to accept a new pair. Clipping and isolation can hide measurements temporarily. The model never moves an old point to a different triangle automatically.

Choose **Section**, then X, Y or Z. Drag the orange handle or the slider, enter a coordinate, or flip which half is visible. The coordinate is measured from the BB center. When the section normal points at the camera, use the slider or orbit first. Sections are open visual cuts. Selection, blue highlighting, clipping and dimension labels stay out of the 3D exports.

## Look at the joint from both sides

![Seat cluster, head tube and bottom bracket with the visible edge of each fitted tube](images/joints-detail.png)

1. Open **Strato 29** and choose **Frame → Tubes → Down tube → Inspect cuts in 3D**. Select **A · BB shell**. Drag to orbit and look at the small relief where this tube also meets the seat tube.
2. Choose **Show receiver**. The gray pieces show what each part of that edge meets. Turn the view to check the back of the joint. Use **Hide receiver** to see the bare end again.
3. Choose **B · Head tube** and inspect that end. Return to **Whole tube** to compare the two ends without losing track of A and B. Open **Notching** for the selected end to read the saw and setup.
4. Return to **Assembly** or **2D drawing**. The drawing projects the solved edges. A tube in front can hide part of a joint. A side view alone cannot show the entire cut.

| Down tube, end A | With its receiving parts |
| --- | --- |
| ![Down tube alone, including the seat tube relief](images/tube-end.png) | ![The same cut against the BB shell and seat tube](images/tube-fit.png) |

The fitted edge represents the **finished** profile. A saw pass can leave extra material, especially on a taper. Use the setup, wrap and measured mating parts for the actual check. An unresolved end stays square. Review the hold before using a template. For a suspension linkage tube use [Arms → Ends & wraps](moving-arms.md).

## Add your own down tube decal

1. Use **Finish → Decals → Down tube → Import SVG decal**. For a first try, choose **Samples → Ridge.svg** in the extracted folder.
2. Type **244 mm** for **Logo width**. With the sample artwork the height follows to about **31.66 mm**. **From BB** is the center of the design as a percentage of the tube path, starting at the bottom bracket. **Rotate** adjusts the artwork relative to the tube at that point.
3. Choose **SVG colors** for the original palette or **One color** for the bike’s **Lettering** color. If the edges disappear, reduce the height or shift the center. Trim unwanted margins in the source artboard before importing.
4. Use **3D → Bare frame**, turn to the drive side and check the curved surface. Choose **Export → Image** for a color SVG or PNG. The SVG keeps vector shapes. **Line drawing** omits the decoration.
5. Save the .velo file. The artwork is embedded, so the original file can stay on your computer. **Text** restores the wordmark and keeps the SVG available. **Remove SVG** clears the artwork. Check what you are sharing before sending a drawing to someone else.

![Down tube logo with the original SVG colors and linked size controls](images/decal.png)

![The same artwork on the drive side in the 3D preview](images/decal-3d.png)

### Keep the size in your file

If the SVG specifies physical width and height, for example **240 mm × 20 mm**, and the artboard has the same proportions, the preview starts at that size. **Auto size** scales it for the down tube. Click **File size** to restore the original. File size is available for heights from 0.1 to 200 mm when the proportions agree within 0.1%. For a pixel-only canvas, set a measured width or height directly.

### If the logo will not import

Export a plain, static SVG up to **512 KiB**. Include a positive-size `viewBox` or fixed dimensions in px, mm, cm, in, pt or pc. Convert text to paths, expand symbols and linked copies, and remove embedded images, links, scripts and live effects. Simple paths, geometric shapes, groups, fills, strokes, basic gradients and clip paths work. A gradient can reuse a single local definition with color stops. Reduce complex files to at most 2,048 elements and 20 levels of nesting. If you see a different result from your graphics editor, expand the appearance into simple colored paths. An unsuccessful replacement leaves the existing logo in the drawing.

For scale checks, the importer uses the [CSS absolute length conversions](https://www.w3.org/TR/css-values-4/#absolute-lengths), including 96 px per inch for a file without a viewBox. It checks path segments with [svgtypes](https://docs.rs/svgtypes/0.16.2/svgtypes/struct.PathParser.html) and expands one level of [local gradient references](https://www.w3.org/TR/SVG2/pservers.html#PaintServerTemplates) before saving.

The visible area is clipped by the tube. The 3D preview shows the drive side. Check the physical wrap and its seam on the real tube before ordering transfers. This feature creates an illustration, without a production transfer pattern.

## Apply a head badge

Try **Ctrl+K → headbadge** or **Finish → Decals → Head badge**. Choose **Import head badge** and open [Samples / Crest.svg](../packaging/Crest.svg). The supplied example measures 34 × 44 mm and can be used with the Ridge down tube logo.

![Flat artwork and the front of the curved head tube](images/badge.png)

1. Choose **Front**, **Drive** or **Left** for the outward face. **Front** puts the badge on the forward edge of the tube. The drive-side drawing shows only the visible half. **Left** hides it from that side view.
2. Set **Badge width** or **Badge height** in mm. Set **Center from top** along the head tube and **Badge rotation** in degrees. The center keeps its relative position if you change the head tube length. **Center and straighten** restores halfway and zero rotation.
3. Use **Inspect badge in 3D** for an unobstructed view of that face. Drag to see the curved edges. **Show whole frame** brings the rest of the bike back. Check the fit with the bearings, welds and cables in place.
4. Try **Hide** to keep a copy without showing it. Remove or replace a badge independently of the down tube logo. A color illustration includes the visible artwork. Line drawings omit both.

Use an outlined SVG for sharp edges and the **One color** option. The editor also accepts a local PNG, JPEG or WebP up to 12 MiB. Use a transparent PNG for an irregular silhouette. The app saves a scaled PNG in the project, at most 1,200 pixels on the long side. Keep the original separately. This is a surface graphic. Raised metal, mounting holes and fasteners need separate drawings.

## Try a logo through MCP

With a 1.5.0 private copy open, send `preview_changes` the following arguments. The client supplies the SVG **text**. The server does not follow a file path or download artwork. Use only art that the builder has agreed to share with the client.

```json
{
  "patch": {
    "style": {
      "decalSvg": "<svg viewBox='0 0 80 8'><path fill='#ffefcb' d='M0 8L6 0H80L74 8Z'/></svg>",
      "decalMode": "original",
      "decalHeight": 23,
      "decalOffset": 52,
      "decalAngle": 0
    }
  }
}
```

Read `downTubeDecal` in the result. This example has a 230 × 23 mm artboard centered 52% from the BB. If available, `fileHeightMm` is the original physical height. An explicit `decalHeight` overrides it. Check `tubeInstalled` and the placement message. Use `patch_design` with the reviewed patch to change the private copy, then use the [normal delivery workflow](ai-start.md#instructions-for-the-mcp-client). Inspect the rendering in the desktop app.

- `decalMode` takes `original`, `ink` or `text`. Importing new art defaults to `original`. Use `ink` with the lettering color to recolor.
- Send `{"patch":{"style":{"decalMode":"text"}}}` to keep the art while displaying text.
- Send `{"patch":{"style":{"decalSvg":null}}}` to remove the art. A failed preview makes no change.
- The stored `decalArt` is structured data. Send `decalSvg` for an import. Avoid copying the full artwork into chat or a public log.

For a head badge, use `preview_changes` with the separate `badgeSvg` field. This example sets the front face and derives the size from the physical SVG dimensions.

```json
{
  "patch": {
    "style": {
      "badgeSvg": "<svg viewBox='0 0 17 22' width='34mm' height='44mm'><path fill='#fff2b0' d='M0 0H17V14L8.5 22L0 14Z'/></svg>",
      "badgeFace": "front",
      "badgeAt": 50,
      "badgeAngle": 0
    }
  }
}
```

Read `headBadge`. The `badgeAt` value is percent from the top. The desktop shows the corresponding distance in mm. `badgeFace` takes `front`, `drive` or `left`. `badgeHeight` in mm overrides the file size. Use `badgeMode` of `original`, `ink` or `off`. Null `badgeSvg` clears only the badge. Use the desktop for photo imports.
