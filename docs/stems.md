# Compare stems on your bike

[Parts index](standards.md#presets-stem) · [Set up your AI](connect-ai.md) · [Framebuilder’s guide](framebuilders-guide.md#topic-stemfit)

## Compare two positions

Press **Ctrl+K**, search for **Compare stems** and choose **Compare stems**. You can also open **Components → Cockpit → Stem & spacers → Compare stems**.

The comparison starts on the fitted stem when it can identify a match. The drawing and dimensions under **On this bike** give you the baseline. Changing a preview leaves the bike alone until you choose **Apply stem**.

| Stem family | What you can try |
| --- | --- |
| OneUp | Three lengths. Check your bar clamp when switching families. |
| Generic | Seventeen length and angle combinations. |
| ENVE IN-Route | Six Aero Road lengths and six High Rise lengths. |
| My presets | Stems saved in the parts library on this PC. Filter by name. |
| Local components | Stems available in the installed parts library. Confirm the clamp and face width, which stay at the current settings. |

The last two choices appear when parts are available. For example, open a trail bike with a OneUp 42 mm stem, preview 50 mm and check the change at the grips. Then try a generic stem. Check the clamp warning before changing bars. The spacer stack is kept when comparing built-in stems.

1. For an ENVE comparison, select **ENVE IN-Route** and a length. Switching between **Aero Road** and **High Rise** keeps that length.
2. Read the sketch in steerer coordinates. Stem reach runs perpendicular to the steering axis. Stem stack runs up the steerer from the bottom face of the stem to the height of the bar center. Both values are in millimeters.
3. Read the changes below the sketch in bike coordinates. A positive X change moves the bar forward. A negative change brings it closer. A positive Y change raises it. The figures compare the selection with the bike as you opened the tool.
4. Choose **Apply stem** to make one undoable change. To leave the bike alone, choose **Cancel**.

![Comparing the High Rise with an Aero Road on the road starter](images/stemFit.png)

On the Road starter with a 72.5° head angle and 15 mm of spacers, swapping the 100 mm Aero Road for the 100 mm High Rise moves the bar center **13.5 mm back and 35.6 mm up**. Both use the same provisional clamp height, so the indicated steerer length stays the same. The result depends on your head angle and fit constraints. If you use handlebar coordinates, hand position or compartment length to drive the design, review frame reach, stack and head tube length before accepting the change.

### OneUp example

With the trail starter, a 66° head angle and the default reach and stack constraints, changing from 42 to 50 mm moves the bar center about 7.3 mm forward and 3.3 mm up. Both stems use a 35 mm bar clamp and the same steerer clamp height.

![Comparing a 50 mm OneUp to a 42 mm OneUp](images/stemOneUp.png)

## Size reference

The values come from ENVE’s [Aero Road table](https://enve.com/pages/aero-road-in-route-stem-length-stack) and [High Rise table](https://enve.com/pages/riser-in-route-stem-length-stack). The nominal angles are [−7° for Aero Road](https://enve.com/pages/spec-sheet-aero-road-stem-in-route-compatible-xlsx) and [+12° for High Rise](https://enve.com/products/high-rise-in-route-stem). Mass is in grams. Reach and stack are in mm.

| Length | Aero reach | Aero stack | Aero mass | High Rise reach | High Rise stack | High Rise mass |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 80 | 79.8 | 12.5 | 170 | 77.3 | 43.5 | 175 |
| 90 | 89.7 | 10.4 | 176 | 87.3 | 44.9 | 173 |
| 100 | 99.5 | 8.2 | 177 | 97.3 | 46.2 | 179 |
| 110 | 109.3 | 5.8 | 179 | 107.3 | 47.3 | 185 |
| 120 | 119.1 | 3.4 | 190 | 117.3 | 48.2 | 188 |
| 130 | 128.9 | 0.8 | 194 | 127.3 | 49.0 | 197 |

**Check the actual parts before cutting.** The presets use a 31.8 mm handlebar clamp. The [ENVE clamp chart](https://support.enve.com/hc/en-us/articles/7684651293339-ENVE-Stem-stack-and-clamp-width-dimensions) lists 39.5 mm of steerer clamp height and 42 mm of faceplate width for IN-Route. It does not distinguish the High Rise. Measure your clamp height and enter it under **Steerer stack**. Changing this height affects the steerer length while a measured bar center stays in place.

The Aero Road [specification](https://enve.com/pages/spec-sheet-aero-road-stem-in-route-compatible-xlsx) lists a 1⅛ inch upper steerer and 40 mm maximum spacer height. Velodraft checks those two values for the Aero preset. Check the headset cover, compression hardware, fork limits, available hose room and turning range on the build. The stem illustration and 3D envelope show the layout. They do not establish internal routing compatibility.

## Enter another measured stem

Under **Stem & spacers**, enter the nominal length and angle first. Enable **Use stem reach & stack** and enter the manufacturer's two bar-center dimensions together. **Rise offset** adds to that stack. Leave it at zero if the table already includes it. Editing length or angle later restores the ordinary length and angle calculation. Recheck the weight if you change the size or have a measured weight override.

A drawing with these coordinates uses project version 10 and opens in RC22 or newer. Save a separate copy when sharing with someone using an older version. Existing designs retain their original fit until you edit them.

## Through MCP

Ask your AI to run `list_standards` for `category: "stem"`. OneUp presets are `one-35`, `one-42` and `one-50`. Ask it to compare the bar center and steerer length with fixed frame reach, stack and spacers. For ENVE, use `enve-aero-80` through `enve-aero-130` or `enve-high-80` through `enve-high-130` in 10 mm increments. For a private practice bike, pass this to `new_bike`.

```json
{"bike":"road","choices":{"stem":"enve-aero-100"}}
```

To preview a stem on the current bike, start from `read_open_bike`. Pass the following to `preview_changes`.

```json
{"patch":{"choices":{"stem":"enve-high-100"}}}
```

Compare `result.measurements.barX` and `barY` to the starting position. Inspect `stemFitReach` and `stemFitStack` for the resolved steerer-relative coordinates. Check fit constraints and warnings. Ask for an edit proposal only if you want to change the shared bike.

For a builder’s own stem preset, use `component_fields` with `group: "stem"`, then `preview_custom_component`. A measured pair needs nominal `stem` and `stemAngle` plus `stemReach` and `stemStack`. Confirm `collar`, `stemFace`, `stemClamp` and `stemOffset`. Use [component review](ai-start.md#add-a-part-from-a-source) to save a local preset. Adding one to your own library does not change the public catalog.
