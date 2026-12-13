# Design inputs and measurement conventions

[AI workflows](ai-start.md) · [Tool directory](mcp-tools.md) · [Preset IDs](standards.md) · [RC11 fields and values](design-reference.json)

The [JSON reference](design-reference.json) has three main sections. `inputs` is the answer from `describe_inputs`. `standards` lists all built-in IDs. `example` contains the trail starter with Boost hubs, including its `g` inputs, tube profiles, solved measurements, points and weight breakdown. It is a lookup example. It omits the rest of a saved project.

Use millimeters and degrees. Weight results use grams. Coordinates are relative to the bottom bracket. X is forward, Y up, Z toward the drive side. A clock depends on where the observer stands. An input angle, stock rotation, spindle angle and frame pitch can all have different reference directions.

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
| `routes` | Complete fitting list. Use `preview_fittings` for an addition and review the result, including post insertion. |
| `reliefs` | Complete list of stay layout marks. Start with `preview_reliefs`. Clearance and mass use uncut stays. |
| `hoods` | Complete list of dropout flanges. `preview_flange` creates a draft for inspection. Check both sides and the fixed datum on a slider. |
| `style` | Appearance fields. Read the existing keys from `get_design`. |

Use the groups directly inside `patch`. `hardware` is readable separately. There is no patch group called `design` or `hardware`. **Arrays replace every item**, including the list of bends, fitting rows and measured crank profiles. Read the complete array and preserve unrelated items. An empty array clears the list. When a preview tool supplies `patch`, pass its contents as the value of the next call’s `patch` key.

### Tubes and stays

| ID | End A | End B |
| --- | --- | --- |
| `tt` | Seat tube | Head tube |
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
