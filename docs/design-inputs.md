# Design inputs and measurement conventions

[AI workflows](ai-start.md) · [Tool directory](mcp-tools.md) · [Preset IDs](standards.md) · [1.6.0 fields and values](design-reference.json)

The [JSON reference](design-reference.json) has four data sections. `inputs` is the answer from `describe_inputs`. `standards` lists all built-in IDs. `example` contains the trail starter with Boost hubs, including its `g` inputs, tube profiles, solved measurements, points and weight breakdown. `horst` contains the creation arguments, suspension inputs and example report. These lookup examples omit the rest of a saved project.

Use millimeters and degrees. Weight results use grams. Coordinates are relative to the bottom bracket. X is forward, Y up, Z toward the drive side. A clock depends on where the observer stands. An input angle, stock rotation, spindle angle and frame pitch can all have different reference directions.

## Workshop data in 1.6

Private working copies and saves through the server preserve supported drawing metadata. Check the minimum reader before sharing. A 1.6.0 editor is required for drawing format 16. It covers a nonempty `drawing.dimensions3d`, `drawing.suspensionYoke`, and the added tandem fields under `drawing.tandem` for fabrication, brace feet or lateral stations. Use the editor to set these values. The design patch schema does not expose all drawing metadata. Alignment history is local and X3 readings travel in their own check kit. See [the upgrade notes](updates.md#updating-to-160).

For the **Ash** practice drawing in [exercise 2](workshop-practice.md#2-keep-the-finished-miter), use these `bend_schedule` arguments. The first mark is 0.70 mm late. The existing end B must still fit the shell.

```json
{"tube":"cs","protected":"B","reverse":true,"lead":0,"fromTips":true,"extra":30,"grip":10,"dieClock":0,"blank":454.11,"actual":[{"mark":76.672418,"stockTurn":-90,"turn":16,"radius":115}],"refine":true}
```

Expect `recovery.protected.end` to be `B`, with zero reindex. The next start is about 339.94 mm from the existing tip. Read the trial steps and all reviews before considering any cut. The top-level rows are the original plan. For end A, change the reference and feed and **measure the marks again**. Never reverse the array of readings to infer opposite-end measurements.

## Fork arches and kids’ starters in 1.5

- Use `new_bike` with `{"bike":"balance12"}` or `{"bike":"charger16"}`. The 12-inch frame has `g.bbPresent = false`. Its footrest starts at the origin and extends down. Set `g.footrestWidth`, `g.footrestLength` and `g.footrestDepth` in mm. A width of zero hides the platform. The ground pose places the ankles directly below the hips. `saddleAboveGround` is the vertical reading. The input `saddleHeight` is the radial dimension from the frame datum.
- `g.forkArch` accepts `auto`, `front` and `rear`. In Auto, `rstF1rst16`, `mezzerExpert`, `fox32tc` and `fox32sc` have a reverse arch. Rigid and inverted forks omit it. The field affects the drawing and mesh. Use actual fork measurements and tire limits for fit. [Preset examples](starters-and-workshop.md#choose-the-fork-arch).

## Packing, cable depth and paint in 1.4

The fields below are supported by `new_bike`, `preview_changes` and `patch_design` in 1.4. Use preview first. List-valued fields replace the list. Read the full current values and retain every unrelated row.

| Field | Meaning |
| --- | --- |
| `loadout` | `bike` for the bike without detachable cargo, `empty` for installed empty gear, `packed` for gear and contents. Fitted hardware stays installed. Read the `loadout` breakdown in the weight estimate. |
| `mounts[].contentsGrams`, `bags[].contentsGrams` | Additional contents, in grams. Set `grams` to the empty weight so the contents are counted once. |
| `bags[].attachmentGap`, `bags[].attachments[].mirrored` | Minimum gap along a support in mm and a paired handlebar wrap. Check clearances at both ends of the bar. |
| `cables.frontBrake.pins[].z`, `lower` | Signed center-plane depth before steering. Omitting Z lets the display infer it. Zero is an explicit location. `lower` follows a sliding fork leg. |
| `serviceLoop`, `available` on a cable | Additional service allowance and available length in mm. Check physical slack separately. |
| `style.paintMasks` | Up to 32 bands, splits and fades. Each has a tube, reference end, position, width and hex color. Optional `toward` fixes color direction for a split or fade. Read [Finish](finish-planner.md). |

For example, run this preview on a **new Trail bike** with no masks or accessories. It replaces mount, bag, front brake and paint layer data.

```json
{"patch":{
  "loadout":"empty",
  "mounts":[{"tube":"dt","offset":224,"base":15,"grams":87,"contentsGrams":420}],
  "bags":[{"kind":"bar","grams":169,"contentsGrams":488,"attachmentGap":8,"attachments":[{"kind":"wrap","tube":"bar","at":-110,"count":2,"pitch":220,"width":16,"offset":9,"color":"#314867","mirrored":true}]}],
  "cables":{"frontBrake":{"manual":true,"pins":[{"target":"fork","at":0.65,"z":-72,"lower":true}],"serviceLoop":35,"available":930}},
  "style":{"paintMasks":[{"tube":"dt","kind":"fade","from":"B","toward":"B","at":32,"width":40,"color":"#2458aa"}]}
}}
```

The preview returns one color layer and two proposed bosses. It leaves the active drawing unchanged. A committed edit using the new routing or packing fields can require drawing format 15. The [SDK test](../tests/mcp_smoke.py) exercises this example, invalid input, undo and a separate saved copy.

## Members, accessories and bags in 1.3

The 1.6.0 server exposes 64 tools. Its [live input schemas](mcp-tools.json) list the available tube IDs, component families and read-only previews. Read the relevant `get_design` groups before replacing a collection. Keep the full arrays and remove only rows you intend to delete. Extra members, stock bags, mock-ups and extended mount data can require project version 12. Extended bag features can require version 13. The display preference never changes a patch. Convert inch input to millimeters using exactly 25.4 mm per inch.

| Group | Inputs and checks |
| --- | --- |
| [extraTubes](extra-tubes.md#ai-example) | Ordered members `x1` to `x8` with `id`, `a`, `b`. An attachment uses a host `tube`, centerline station `at` and optional `fromB`. A free B uses chord `at` and angle from forward. Read stock separately in `tubes`. |
| [mounts](cargo.md#ai-workflow) | Up to 24 rows. Set `mockup` and `cargo` true for previews. `below` selects the face, `fromB` selects the measuring end and `reverse` points the load toward A. `rail` is 0, 2, 3 or 4. `slide` is positive toward B. |
| [bags](bag-designer.md) | Up to 12 layouts. Start with `partial`, `full`, `top`, `bar` (roll) or `saddle`, or draw `custom`, `handlebar` and `fork` panels. Inspect the returned `fit` and warnings. `grams` is the empty weight per bag. |
| [saddle](standards.md#presets-saddle) | Select a preset through `choices.saddle`. Confirm length, width, depth, clamp position and the rail limits. |
| [stays](derive-stays.md) | Pass `cs`, `ss`, `csL` or `ssL` to `derive_stay_bends`. Inspect each hand before using the returned patch. |

## Bag panels and attachments

Read `get_design` with `{"group":"bags"}` and the separate `mounts` group. Keep the original array order and disabled rows. The solved `fit` describes the current pose, path, area, zippers and attachment stations. Send editable inputs back in the patch. Keep local artwork references intact. Never invent an asset ID or request image bytes.

- **Outline.** Set `points` to 3–64 ordered objects with `x`, `y` and optional corner radius `r`, in mm. Do not duplicate the closing point. A `curve` of four numbers gives the outgoing control point relative to this corner and the incoming control point relative to the next. Leave rounding off both ends of that freeform edge. Set `width` for the thickness perpendicular to the panel.
- **Placement.** For `custom`, X goes forward and Y up from the BB. For `handlebar`, look toward the rider with the origin at the clamp. Positive X is viewer right and Y is up. For `fork`, use axle zero, X forward and Y up along the fork. Set `side` to `left`, `right` or `both`, `angle` in degrees and `gap` in mm. Use separate layouts for asymmetric designs.
- **Side profile.** On a drawn `handlebar` bag, `width` is the nominal front-to-back dimension. Omit `sideProfile` for constant depth. Otherwise use 2–12 records with `level`, `back`, `front`, each normalized to 0–1. Start at 0 at the bottom and end at 1 at the top. Consecutive levels must differ by at least 0.01. At each height the rear inset is `back × width` and the depth is `(front − back) × width`. Leave at least 0.05 between back and front. Both edges interpolate linearly. Height follows the finished front outline.
- **Piping.** Optional `finish.piping` accepts `{"diameter":4,"color":"#D99635"}` on non-roll bags. Keep the rest of `finish`, including fabric and artwork. This visual trim is excluded from fabric weight. Either piping or a side profile requires project format 14.
- **Zippers.** Omit `zippers` to use an automatic opening where possible. An empty array removes all runs. For each of up to 16 straight runs set `face` to `outer` or `inner`, `a` (pull end) and `b` to panel coordinate pairs, `width` to 1–50 mm, and `color` to a six-digit hex color with #. For explicit preset runs, preserve the current `zipperBasis` (X, Y, angle) so placement changes carry the endpoints with the bag.
- **Attachments.** Omit `attachments` for suggestions or pass an empty array for none. Use `webbing`, `wrap`, `lace`, `bolts` or `cage`. Preserve tube, side, position, width, count and pitch. The limit is 32 groups per bag and 256 active positions across the bike. A pair counts both sides.
- **Spacing.** Read the [attachment layout](bag-designer.md#add-straps-lacing-or-bosses) and check warnings on every enabled bag using the same tube. Explicit positions are preserved, including overlapping positions from old designs. Use the full strap width, the complete lacing run or the rail length when comparing positions. A wrap occupies both faces. Check both blades on paired bags. Resolve conflicting groups before calling `preview_bag_bosses`. Moving an attachment leaves installed mounts at their existing stations.
- **Fabric.** `finish` includes face, edge and reinforcement fabric with name, color and g/m². A positive empty weight takes priority over the fabric estimate. Inspect the schema for each required field. The local bag library is separate from the MCP design.

### Verify a tapered bag

On an empty disposable bike, preview the following patch. On an existing design, first read the full bag list and preserve all other bags. Positions are in mm. Front-view panel X increases toward the rider’s **left**. Handlebar attachment station `at` increases toward the rider’s **right**.

```json
{
  "patch": {
    "bags": [{
      "kind": "handlebar",
      "width": 100,
      "points": [{"x":-150,"y":-150},{"x":150,"y":-150},{"x":150,"y":50},{"x":-150,"y":50}],
      "sideProfile": [{"level":0,"back":0,"front":0.5},{"level":1,"back":0,"front":1}]
    }]
  }
}
```

After the test edit, `get_design` with group `bags` should report `fit[0].liters` of 4.5. Read all warnings. The front view gives projected zipper lengths. The sewn run can be longer on a sloped face. Undo the disposable edit.

### Try a bag without drilling

On a **new disposable trail bike** use `preview_changes` first. The following `patch_design` arguments replace the entire bag list. They exercise the schema and are not a recommended fit.

```json
{
  "patch": {
    "bags": [{
      "kind": "custom",
      "width": 55,
      "points": [
        {"x": 65, "y": 260, "r": 9}, {"x": 145, "y": 260, "r": 9},
        {"x": 155, "y": 355, "r": 9}, {"x": 55, "y": 355, "r": 9}
      ],
      "attachments": [
        {"kind": "bolts", "tube": "dt", "at": 275, "count": 2, "pitch": 64, "width": 26, "color": "#223344"}
      ]
    }]
  }
}
```

Inspect `get_design` for `bags`. Expect two ties and a rounded profile. Call [preview_bag_bosses](mcp-tools.md#preview_bag_bosses) with `{"bag":1,"attachment":1}`. On a clean drawing it proposes two bosses. Read `mounts` and confirm that the preview left it unchanged. Only apply the returned patch after checking the actual centers and receiving the builder’s approval. On repeating the preview, an identical row should be reused.

## Riding setups and frame hardware in 1.1

A design with a named setup or lock uses project version 11. The active equipment lives in the current design. Stored alternatives hold supported part fields. Inspect `get_design` with `group` set to `setups` and edit through `riding_setup`. Each design shares its structural frame. The server rejects structural edits while locked. See [one frame and several setups](frame-setups.md).

**Sidewinder arms.** A reversible `framePart` yoke accepts `"bothSides":true`. Use `g.yokeDs` on an installed reversible pair to switch to one arm while retaining its contacts. `design.yokeModel` comes from the project selection. A yoke plug at B may include a measured `bbMiterOd` in millimeters. Omit it for stock. A V18 stays uncut until measured. Preserve other fields and joints when replacing the list. See [the paired trial](ai-start.md#choose-a-body-and-matched-inserts) and [reference sizes](custom-hardware.md#sidewinder-starting-dimensions).

Use a single `framePart` operation in `patch_design` for a dropout, insert or yoke. Query `list_standards` first. A slider position measures usable travel from its insert stop. Add `g.sliderOffset` to measure from the body reference. Do not silently replace the manufacturer's travel, the measured stop or stay landings. [Examples](ai-start.md#choose-a-body-and-matched-inserts) cover the two sides of a conventional slider.

## Stem coordinates and project version 10

The ordinary calculation uses `g.stem` and `g.stemAngle`. For tabulated or measured centers, supply `g.stemReach` and `g.stemStack` together. Reach is positive and perpendicular to the steerer. Stack runs along the steerer from the lower face of the stem. `g.stemOffset` adds to stack. `g.collar` is the separate steerer clamp height. A nonzero measured reach requires project version 10 and 1.0.0 or newer.

`stemFitReach` and `stemFitStack` report the resolved coordinates. `barX` and `barY` use the bike axes. Changing nominal length or angle alone clears a measured pair. Set both coordinates to zero to restore length and angle explicitly. See [the ENVE example](stems.md#through-mcp) before proposing a component.

## Read before patching

1. Read `get_design` with `{"group":"g"}`, then the relevant group or tube. Check `hardware` for part history and the current inputs for actual dimensions.
2. Ask `measurements` for solved dimensions. An inactive input can retain a prior value. A measured result does not automatically become a driving input.
3. Supply `preview_changes` with a `patch` object. Review `result.issues`, import notes and the solved changes. Add `workshop:true` to compare both blanks and mill setups.
4. Apply only the reviewed patch on the same base. `patch_design` accepts `patch` alone. Check `compare_design` against the starting drawing. Up to 40 private edits have undo history in one working copy.

### Driving fields

On a mode change the engine captures the previous solution at solver precision. Fields included in the same patch override the captured values. To preserve the current frame when switching references, preview the mode alone first.

| `g.frontMode` | Inputs | Interpretation |
| --- | --- | --- |
| `stack` | `reach`, `stack` | Reach and stack |
| `front` | `frontCenter`, `headLength` | Front-center and head tube length |
| `horizontal` | `frontX`, `headLength` | Horizontal front-center and head tube length |
| `wheelbase` | `frontCenter`, `headLength` | The input named `frontCenter` holds wheelbase in this mode. Read the solved `wheelbase`. |
| `top` | `topLength`, `topAngle` | Effective length and slope |
| `actual` | `topLength`, `topAngle` | Actual length and slope. Read `actualTop`. |
| `bar` | `barX`, `barY` | Bar coordinates |
| `hands` | `handDistance`, `handAngle` | Hand position by distance and angle |
| `triangle` | `compartment`, `barDistance` | Compartment and bar distance |

| Selector | Mode and controlling fields |
| --- | --- |
| `g.rearMode` | `length` uses `chainstay`, `gap` uses `wheelGap`, `horizontal` uses `chainX`. Each uses `seatOffset`. `axle` uses `chainstay` and `axleToSeat`. |
| `g.bbMode` | `drop` uses `drop`, `height` uses `bbHeight`, `pedal` uses `pedalHeight`. |
| `g.seatMode` | `cc` interprets `seatLength` center to center. `ct` uses center to top. Read `seatCC` and `seatCT`. |
| `g.extMode` | `center` or `edge` for `seatExt`, `upperExt` and `lowerExt`. |
| `g.saddleMode` | `xy` uses `saddleX` and `saddleY`. `polar` uses `saddleHeight` and `seatAngle`. |
| `g.forkMode` | `direct` or `axial` changes the interpretation of `forkLength`. Read `forkAC` and `forkAxial`. |

**preview_changes**

```json
{"patch":{"g":{"frontMode":"front"}}}
```

**preview_changes**

```json
{"patch":{"g":{"frontMode":"front","frontCenter":755,"headLength":140}},"workshop":true}
```

These are independent previews. A change to a fork, headset or tire can move dependent points in a constrained design. For a bike already welded, start with `frame_swap` or `travel_curve`.

### Patch groups

| Group | Use |
| --- | --- |
| `name`, `revision`, `notes` | Top-level strings. A revision label does not save the document. |
| `choices` | Map of built-in preset IDs. Presets expand first, then explicit `g` and `tubes` overrides take effect. |
| `g` | Geometry, component dimensions, constraints, controls, routing and fit settings. Use actual field names from the working copy. |
| `tubes` | Map of tube IDs to profile changes. Inspect the profile with `get_design`. |
| `weights` | Partial map of item keys to grams. Zero excludes an item. Use null to remove a saved entry. |
| `mounts` | Complete list of bottle or cargo rows. Use `boss_layout` with a one-based row number. |
| `forkBuild` | Partial [fork assembly](custom-forks.md). Start with `{"kind":"unicrown"}`, `{"kind":"segmented"}` or `{"kind":"socket"}`. Set to `null` to return to a simple rigid fork. |
| `cables` | Partial map of [routing sketches](cable-routing.md). Set one service to `null` to clear its sketch. Its pins are independent of physical fittings. |
| `routes` | Complete fitting list. Use `preview_fittings` for an addition and review the result, including post insertion. |
| `reliefs` | Complete list of stay layout marks. Start with `preview_reliefs`. Clearance and mass use uncut stays. |
| `stayJoints` | Complete plug and socket list. IDs are `cs`, `csL`, `ss` or `ssL`. A is at the dropout. B requires a yoke on that chainstay. Read [joint conventions](custom-hardware.md#ai-workflow) and use `hardware_fit` first. New shapes start as drafts. |
| `hoods` | Complete list of dropout flanges. `od` is cylinder diameter. `reserve` is a minimum edge margin in mm. `hardware_fit` previews a new landing on an existing hood. `preview_flange` creates a draft for inspection. Check both sides and the fixed datum on a slider. |
| `style` | Appearance fields from `get_design` group `style`. For an [SVG preview](drawing-studio.md#try-a-logo-through-mcp), pass SVG text to `decalSvg`. Use `decalHeight` in mm, `decalOffset` from BB in percent, `decalAngle` in degrees and `decalMode` of `original`, `ink` or `text`. Null `decalSvg` removes the art. For a separate head badge use `badgeSvg`, `badgeFace`, `badgeHeight`, `badgeAt` as percent from top, `badgeAngle` and `badgeMode`. [Front placement](drawing-studio.md#apply-a-head-badge). |

Use the groups directly inside `patch`. `hardware` is readable separately. There is no patch group called `design` or `hardware`. **Arrays replace every item**, including the list of bends, fitting rows and measured crank profiles. Read the complete array and preserve unrelated items. An empty array clears the list. When a preview tool supplies `patch`, pass its contents as the value of the next call’s `patch` key.

### Tubes and stays

| ID | End A | End B |
| --- | --- | --- |
| `tt` | Seat tube | Head tube |
| `fs` | Lower steerer end | Top of steerer |
| `fb` and `fbL` | Right and left fork ends | Steerer miter, blade cap or inserted tip |
| `fc` and `fcL` | Steerer | Right and left blades on a segmented fork |
| `dt` | Bottom bracket | Head tube |
| `st` | Bottom bracket | Seat tube top |
| `ht` | Lower | Upper |
| `bb` | Non-drive | Drive |
| `cs`, `csL` | Dropout | Bottom bracket |
| `ss`, `ssL` | Dropout | Seat joint |
| `cbr`, `sbr` | Drive stay | Non-drive stay |

`cs` and `ss` are the drive profiles. A linked design mirrors them. Enable `g.asymmetric` to expose independent `csL` and `ssL` profiles before editing the left side. Check both ends of the pair. Optional members such as `brace` depend on the design. Look up available IDs first.

- For a round section set `h` and `w` at A, `h2` and `w2` at B. Use all four together to change a constant OD. `wall` is the middle gauge, `wa` and `wb` the ends, `la` and `lb` the end zones and `ta` and `tb` the transitions. Check the modeled taper and actual stock.
- With `rawButts` enabled, gauge lengths reference the usable stock ends. `crop` runs from usable A to its longest finished tip. Changing the feed end leaves that reference in place.
- For up to three bends, `mode` equal to `feed` uses `straight`, `angle`, `radius` and `roll`. The straight is tangent to tangent from A. Positive first bends point outward for stays. Input roll is absolute about the transported tangent. `mode` equal to `points` uses `at` as percent of chord with `rise`, `side` and `radius`.
- For an operator use `bend_schedule`. Positive stock turns are clockwise looking along the feed. For a miter read the clock into the cut end. For a route use clockwise from the single stripe looking into A, even when its offset starts from B. A flange arc midpoint is counterclockwise from forward. Keep these conventions separate.

**preview_changes**

```json
{"patch":{"tubes":{"tt":{"h":35,"w":35,"h2":35,"w2":35}}},"workshop":true,"tube":"tt"}
```

This changes the **top tube stock**. The saw at the joint follows the **receiving** surface. A straight round 35 mm seat tube calls for a nominal 35 mm cut where the top tube meets it. For a taper read the contact range, trial saw and expected hand finishing in `miter_setups`.

### Formed stock and rigid forks

A profile’s `sections` give developed stock stations in mm. Use `at`, `shape`, `h`, `w` and the outside `radius` for a box. The first station is zero. The last is `stock - loss`. Rows run from usable A to B and `crop` ends at the first finished tip. An outside taper and a change of wall thickness are separate inputs. [Review the stock drawing](stock-profiles.md) before changing the crop, transitions or which end faces the receiver.

Use `forkBuild.kind` and dimensions from `get_design` with `group: "forkBuild"`. The front wheel uses `g.frontAxle` and `g.frontHub`. Catalog constraints `g.forkAxle` and `g.forkHub` clear on conversion. `g.forkMode` is `axial` for length parallel to the steering axis or `direct` for the diagonal. `g.rake` is perpendicular offset. In a [fork jig](custom-forks.md#match-a-cobra-or-custom-fixture) these two length conventions have independent meanings. Do not add fork sag twice.

Patch `tubes.fb` to change both blades and `tubes.fc` to change both segmented crown tubes. Inspect `fbL` and `fcL` separately on the way to the mill. Changing `g.asymmetric` affects the rear stays only. Use `forkBuild` for shoulder and rake bends, including the die IDs. The upper steerer diameter comes from `g.steerer`. Use `fork_setup` for the assembled coordinates, steerer cut, stock, clearances and fixture. Full examples appear in [the AI guide](ai-start.md#check-a-unicrown-fork).

### Weights and collars

Use `get_design` with `{"group":"weights"}`. The response includes `weights` for saved overrides and `estimate.items` for installed rows. Each item has a `key`, `group`, `label`, automatic grams in `auto`, active `grams`, an `entered` flag, `basis` and `note`. Match a non-null `source` to [the source index](../src/sources.json). Review `held` and `inactive`. A later change to a preset retains the override for that item. Removed components contribute zero.

| Field | Meaning |
| --- | --- |
| `frameMass` | Existing mass of the modeled tube profiles before notching, in g |
| `bareFrameMass` | Finished frame estimate including dropouts, fittings, joining and coating, or an entered whole frame reading |
| `componentMass` | Installed parts and entered extras, including pedals by default |
| `completeBikeMass` | Bare frame plus components |
| `g.bikeMass` | Separate input in kg for static load calculations in Fit |

Preview `{"patch":{"weights":{"tube.tt":295,"finish":82,"pedals":0}}}`. Item values must be numbers from 0 to 100,000 g. The special `frame` value must be positive. When `estimate.weighedFrame` is true, use `estimate.frame` instead of adding frame rows. `estimate.calculatedFrame` retains their subtotal. Clear a whole frame override with `{"patch":{"weights":{"frame":null}}}`.

The seat collar uses `g.seatCollarDia` for band OD, `g.seatClamp` for depth below the rim and `g.seatCollarLip` above the rim. Zero OD estimates the band as 5 mm wider than the largest modeled seating section or post. Set depth and lip to zero to omit the clamp. The legacy `g.collarDia` is the stem collar OD.

### MTB parts and fit

- A new bike can infer a hanger from a selected drivetrain. On an existing bike verify `choices.hanger` explicitly along with chainline, freehub, chainring OD and dropout interface. Full Mount uses `full`. Wireless controls can still need wiring. Review each shift fitting individually and keep brake and dropper routes.
- Check `g.shiftControl` for `mechanical`, `wireless`, `wired`, `unknown` or `none`. The model name and interface should agree. Review the gearing option’s fields before a switch.
- For measured cranks, `armRight` and `armLeft` take 2–32 increasing [radius, inside offset] pairs per side. Offsets are positive from center. Set `armMode` to `measured`. Account for boots once. An 8-bolt ring interface alone does not determine chainline.
- Check `compare_posts` against real bore, collar, clamp height, obstruction and actuator clearance. `saddle_trial` checks rail travel. Use the [component assumptions](coverage.md#component-assumptions) when reporting a result.

**preview_changes**

```json
{"patch":{"choices":{"gearing":"x0-axs","hanger":"full","bar":"v2-800-35"}}}
```

Check the solved result and outstanding warnings. See the [standards index](standards.md) for the exact IDs and [source data](../src/catalog.json) for the values set by each choice.

## Suspension assembly

Read `horst.create`, `horst.linkage`, `horst.rear` and `horst.report` in the [machine-readable example](design-reference.json). The interactive [walkthrough](suspension.md) describes the seven layouts and the difference between the two Horst examples.

- Set `layout` at creation to `horst`, `direct`, `driven`, `twin`, `high`, `floating` or `six`. Omit it for a hardtail. A preview patch of `{"linkage":{"layout":"horst"}}` starts from the current frame. Changing layouts resets the mechanism. `{"linkage":null}` restores rigid stays.
- A linkage patch is a partial assembly. Send `points` as a map of IDs to [X,Y] in mm relative to the extended BB. R belongs to the main geometry. Use `preview_pivot` for a snapped move. `locks` is the full point lock list. `lengths` is a **replacement map** of center distances. Preserve existing locks unless the user explicitly changes them. EF is the shock eye length.
- `stroke` is mm and `sag` is percent of **shock** stroke. Fork `g.sag` is in mm. For force references `fork` is `extended`, `static` at sag, or `paired`. `reference` is `level` for the tire-contact frame or `fixed` for original XY axes. `center` is `constant` or `frame`. `cgHeight` is mm above the original ground and `cgX` is the longitudinal coordinate used by the frame model.
- `cog` is the rear tooth count in the analysis. The ring and pitch come from the main drivetrain. `chain` may be `direct`, `fixed`, `arm`, `rocker` or `none` for compatible layouts. Idler I appears only when needed. `brake` is `carrier`, `arm` with M/N, or `none`. `hub` uses `fixed` for the locked reference, `rolling` or `coasting`.
- `spring` is `coil` or `table`. Coil `rate` uses N/mm and `preload` uses mm. A force table replaces `curve` with pairs of shock compression in mm and force in N. Cover the entire stroke. `hardware` holds the shock, mounting, bearing, lateral offsets, bridge, hose and link stock fields. Confirm widths and offsets for both sides.
- Read `report.bike` for the paired whole-bike positions. Read `sag` for the entered shock percentage, `travelSag` for the same percentage of vertical wheel travel and `readings` for requested probes. A force row is computed at its chosen front reference. Missing values are unavailable. Check the reported assumptions before comparing designs.

For bulk coordinates preview this patch on the unmodified Horst starter.

```json
{"patch":{"linkage":{"points":{"B":[-420,-9],"C":[-207,303]},"stroke":55}}}
```

If R must also move, the same patch can include `"g":{"rearMode":"horizontal","chainX":455,"bbMode":"drop","drop":12}` for an axle at [−455,12]. Any dimension changes must satisfy the frame’s active constraints and locks. Keep the patch returned by the solver for pivot and chip previews. A full report and hardware checks are still required after a trial.

A rear assembly needs at least version 2. Custom forks or measured sections need at least version 3. A retained plate specification, a per-pivot bearing selection or a shock drawing raises this to version 4 (RC14 or newer). A saved through opening, even on a disabled pair, needs version 5 (RC15 or newer). An extended bearing or axle trial requires version 6 (RC17 or newer), even if the plate pair is disabled. Custom moving tubes or non-drive arm cable pins require version 7 (RC18 or newer). A nonempty moving tube `spec` requires version 8 (RC19 or newer). Older projects keep the lowest applicable version. Hardtail-only tools such as the Stay Slayer, joint-tail adjustment and stay reliefs cannot operate on a moving link. Review all held steps in the desktop editor. [Tool examples](mcp-tools.md#design-rear-suspension)

### Through openings in paired plates

On a **Rocker practice** copy, pass this to `preview_changes`. For a read-only hardware trial use the contents of `hardware` in [`rocker_study`](mcp-tools.md#rocker_study). Inspect each corner and hold before proposing anything. A saved opening requires project version 5.

```json
{"patch":{"linkage":{"hardware":{"plates":{"window":{"rim":14,"seatWeb":7,"radius":7}}}}}}
```

Dimensions in mm specify the outside rim, clearance from the seat or through hole, and corner radius. Set `window` to `null` to go back to solid. A six-bar can set `secondWindow` independently. See the [opening exercise](rockers.md#add-a-through-opening). These values do not prescribe strength or fit.

### Matched plates and shock projections

Start from the Horst practice layout. This `preview_changes` example activates the [rocker pair](rockers.md) and the [transverse shock study](../research/shocks/README.md). Merge only the requested fields. Read `get_design` for the existing linkage first. Only use `new_bike` if you intend to replace the active server copy.

```json
{"patch":{"linkage":{"hardware":{"rocker":8,"plates":{"enabled":true,"gap":76,"seats":{"D":{"supportWidth":58,"shift":2}}},"banks":{"C":{"bearing":"3802"},"D":{"bearing":"6902"}},"shockFit":{"reference":"fox-x2-cross","flipped":false},"bodyAtF":false}}}}
```

- `linkage.hardware.rocker` is one plate thickness in mm. `plates.gap` and `secondGap` are clear inside spacings for the primary and secondary pairs. `edge` sets the stock outside the largest seat radius. `minimumWeb` checks stock between openings. `density` is g/cm³. Use `enabled:false` to retain a dormant pair or `plates:null` to remove it.
- `plates.seats` is keyed by D/G frame supports and C/H/J arm ends. Use `face` of `inside`, `outside` or `through`, radial `land`, axial `recess`, `supportWidth` and `shift` toward drive. An arm end can `join` inboard or outboard. `offsets` are distances from center in [drive, non-drive] order. Confirm lug faces on each side. F uses its own shock mount and width.
- `banks` is keyed by the layout’s A/B/C/D/G/H/J pivot letters. Specify a `bearing` by supported code or an object such as `{"id":15,"od":28,"width":7}`. `count` is the joint total. A bearing seat in each plate needs two. `gramsEach` is one measured unit. Changing the part clears a stale reading. Use `null` on a field to restore its default. [Surveyed codes and exclusions](../research/pivots/README.md)
- `shockFit.reference` selects the drawing. `bodyAtF` chooses the mount end and `shockFit.flipped` rolls it 180°. `shockFit.measures` accepts measured dimensions keyed by the drawing. For example `{"drive":32.7,"other":35.2}` gives the reaches from center in the initial roll. Change one to `null` to clear it. A different drawing clears previous measurements. `shockFit:null` restores the generic shock. Keep the original force law, eye spacing and stroke unless explicitly changing them.
- [Check suspension hardware](mcp-tools.md#check-suspension-hardware) gives dedicated previews. Check both the local trial and full `suspension_report`. Inspect the desktop drawing before using its paper outputs.

### Custom moving tubes

[arm_study](mcp-tools.md#arm_study) takes `members` directly. For edits use `patch.linkage.hardware.members`. Current codes come from `arm_study.available`. Ask the solver for the list after any layout change. Use the two letters as actual joints. Keep the order.

- Start a pair with `{"AB":{"drive":{"bends":[]}}}`. The drive specification is shared unless `left` is present. When splitting sides, first supply a **complete** non-drive specification. Later calls merge properties. A `bends` array replaces all bends for that hand. Set `left` to `null` to share again or `AB` to `null` to restore the simple lower arm.
- `od`, `wall` and `density` override hardware defaults. Use mm and g/cm³. `material` is a label. `lead` and `tail` extend past the pivot axes. `dieClock` is clockwise from top as viewed from the start looking toward the finish.
- `spec` is a supplier or stock number for one hand. Clear with the empty string. For the rack, use a short product number, the exact material name and the matching measured section. Check for a separate `left` input before assuming both hands share the lot.
- `measurements` without a key filter returns `movingTubes` by arm and hand. `blankWithAllowances` includes lead and tail. `roughCut` rounds up to 0.01 mm and is unavailable until both contacts resolve. Read `feedFrom` and `finishAt` for the raw datums. [See the example](arm-work.md).
- Give up to six tangent intersections in increasing `at` percent of the projected pivot line. `rise` is perpendicular in the side plane and `outward` is the added distance away from the bike center plane relative to the interpolated end centers. `radius` is the centerline bend radius. `die` stores the workshop ID. A drawing alone has no correction for springback.
- `start` and `finish` take `shift` and `target`. Positive shift is outward on either hand and affects that tube only. A target needs measured `diameter` and `width`. `center` is absolute distance outward from frame center. Null center follows the tube end. Set `target` to `null` to clear the joint.
- `stockTurn` is incremental with clockwise positive. `mark` and `endMark` always reference the raw start. `cuts[].tilt` measures off square. Use `localStraight` for direction. The local straight and the far end can point different ways.

Use [the example patch](../packaging/arm-practice.json) as a reference for separate hands. [Moving tubes](moving-arms.md) describes holds, actual stock and tracing.

### Extended rings and axle trials

Use `rocker_study` with a `hardware` argument on a compatible suspension bike. A trial is read-only. For the complete worked input, use `patch.linkage` in [hardware-practice.json](../packaging/hardware-practice.json). See the [step-by-step comparison](axle-trials.md). The following subset exercises only D on a fresh trail Horst.

```json
{
  "hardware": {
    "banks": {
      "D": {
        "bearing": "6902-E-BO",
        "count": 2,
        "extension": {"inside": 3, "outside": 0, "diameter": 18}
      }
    },
    "plates": {
      "enabled": true,
      "gap": 76,
      "seats": {"D": {"supportWidth": 58, "shift": 1.5}},
      "axles": {
        "D": {
          "drive": {"spacer": 4.2, "spacerOd": 17.5, "shims": [0.1, 0.2], "cap": 2, "capOd": 17.5},
          "left": {"spacer": 7.25, "spacerOd": 17.5, "shims": [0.25], "cap": 2, "capOd": 17.5},
          "bolt": {"diameter": 15, "headOd": 22, "headHeight": 5, "length": 104,
                   "start": 89, "end": 102, "nutOd": 21, "nutHeight": 11,
                   "inset": 1, "depth": 8, "bottom": 10.5, "target": 6}
        }
      }
    }
  }
}
```

All lengths use mm. The hardware is illustrative.

| Field | Meaning |
| --- | --- |
| `banks.<pivot>.extension` | `inside` points toward center and `outside` away from center on **each** side. The sum equals `span - width` for a [listed variant](../research/pivots/races.json). Use a measured bearing object for custom geometry. `diameter` is the projecting inner ring OD, strictly between bore and bearing OD. Omit when unknown. One bearing per side. Measure ambiguous rings before release. |
| `plates.axles.<pivot>` | `{}` starts a trial. `null` removes one. D, G and F use a through bolt. C, J and H use two lug bolts. Supply only letters present in the plate pair. F trunnions need a separate interface. |
| `drive` and `left` | Supply a complete pack on first use. Initial omission or explicit `left:null` mirrors drive. Omission during partial edits preserves the existing pack. `left` means non-drive. Positive head and receiver Z values are on drive. |
| `spacer`, `shims` and `spacerOd` | Base, ordered list of up to 16 installed thicknesses and shared pack OD. Use an explicit zero base for shims alone. To clear the measurement send `{"spacer":null,"shims":[]}`. F uses the stand-off outside the mount. |
| `cap` and `capOd` | Total thickness and diameter between the free race and the bolt or receiver. F uses the outer plate face. |
| `bolt` | Give shank OD, head OD and height, under-head length to tip, usable thread `start` and `end` from under the head. Give the external receiver OD, height, thread `inset` and usable `depth` from the start of its usable thread. `bottom` measures from the contact face to the blind floor. Omit initially or clear to `null` for an open nut. `target` is a user-specified overlap. Clear `bolt` to `null` for a spacer-only study. |
| `headOnDrive`, `tolerance`, `grams` | The through bolt defaults to head on drive. Lug bolts have fixed head sides. Tolerance is applied independently per side. A scale measurement is for the entire set excluding bearings, plates and shock. Reweigh after changing parts. |

A positive `ends[].residual` is a shortage. A path’s `fit.overlap` is the intersection length of usable threads. Negative `bottomRoom` means the tip would pass the floor. `measuredFit` stays empty until the base on each side of that bolt is known. A mass or a target never certifies fit or strength.


## Stay hardware in project version 9

The nonzero hood reserve, split or fixed yoke, separate front reference F, and plug or socket interfaces use version 9. Effective length is `yokeLength`. X is `yokeLength - yokeOffset` and F is `yokeOffset`. Use `yokeWidth` for positive distance from the center plane. A fixed yoke pivots around the BB by `yokePitch`, positive toward a raised rear. `yokeRise` offsets its axis. A drive-only yoke leaves the other stay at the shell. Split settings use the left-prefixed fields.

For an installed yoke, send `preview_changes` just the desired absolute offset in mm. Check the resulting distance in `get_design` group `g` after applying an approved change.

```json
{"patch":{"g":{"yokeOffset":6.35}}}
```

In 1.5.0, Strato uses `g.yokeReferenceOd = 38.1` mm. With `g.yokeFollowBb = true`, a shell OD change sets F to `(tubes.bb.h − 38.1) / 2`. To preview the T47 73 preset, supply `{"patch":{"choices":{"shell":"t4773"}}}` alone. A manual offset or effective length sent in the same patch takes precedence for its arm. A width-only change leaves F unchanged. See [the worked cases](starters-and-workshop.md#follow-the-bb-shell).

In 1.5.0, changing only F preserves X and recomputes the effective length once. For an independent left arm use `leftYokeOffset`. If the patch includes `yokeLength` (or `leftYokeLength`), that number is already the effective distance X + F. Repeating the same F does not add it again. A nonpositive distance on an active yoke is invalid. Check [the Strato example](custom-hardware.md#set-the-yoke-bb-offset) before changing a measured bike. Selecting a new yoke can replace other fit settings.

The hardware dialog measures Z outward from each hub face. In geometry fields `csInset` and `ssInset` are positive inward. On sliders body coordinates differ from axle coordinates. Use the current `hardware_fit` result and the returned trial patch. Keep model geometry in the desktop workflow. Stored triangles are optional drawing data and do not define a cutting surface.
