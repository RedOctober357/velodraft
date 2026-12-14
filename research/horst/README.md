# Horst four-bar study

[Build order](../../docs/roadmap.md) · [Calculation notes, assumptions and X3 checks](../../docs/linkage-design.md) · [Self-contained HTML](../../docs/downloads/Velodraft-Horst-study.html)

**Original offline research study.** For editable bike projects and MCP use the [RC13 desktop workflow](../../docs/suspension.md). On GitHub, open the HTML link, use **Download raw file** and open the saved HTML in a current browser. It works offline. The included design is a fictional test fixture. RC11 project files, the installed MCP server and X3 are not used.

![The study showing a chain-driven anti-squat curve and an editable Horst four-bar](../../docs/images/horst-study.png)

## New desktop comparison worksheets

For **Horst practice.velo** in the Windows release, use the [separate RC13 worksheets](../../docs/suspension.md#record-an-x3-comparison-for-horst-practice). The calculations on those sheets use the full bike in the desktop example. The interactive sheet has independent shock and wheel tables and sends only entered rows to the clipboard or a CSV file. The PDFs provide a printable form with 35 fields for each paper size. The worksheets are separate release assets.

To rebuild from the repository root, extract the [RC13 ZIP](https://github.com/RedOctober357/velodraft/releases/download/v1.0.0-rc.13/Velodraft-1.0.0-rc.13-Windows-x64.zip) into `.test-output/RC13` and run the following with the normal development dependencies.

```powershell
npm run build
cargo build --locked --no-default-features --bin engine
node research/horst/checksheet.mjs .test-output/RC13/Velodraft/Samples/Horst-curves.csv .test-output/worksheets
node research/horst/checksheet.test.mjs .test-output/worksheets
```

The [builder](checksheet.mjs) checks the source CSV digest before filling the [template](desktop-check.html). This prevents pairing the preset instructions with another frame. The [tests](checksheet.test.mjs) reopen both forms, exercise offline use, save and copy sample data, and replay it through the desktop. They also insert a deliberate discrepancy. These checks exercise the transfer without claiming any X3 values.

## Try the original browser study in five minutes

1. Open **Design**. The numbers initially correspond to 30% of the shock stroke. Select **of wheel travel** to put the cursor at the same percentage of vertical rear travel. Check how the values change.
2. Choose **Anti-squat**, then **Pin current**. Change the sprocket from 21 to 52 teeth and press Enter. The dashed line keeps the previous setup. Check **Anti-rise** and **Leverage ratio**. Changing gears alone leaves those two curves unchanged here.
3. Choose **Edit at top-out**. Drag B, the pivot near the dropout, or enter its X and Y coordinates. Use **Undo** to reverse the edit. Change E or F to reposition the shock. **Set eye length** moves E along the line through the two eyes.
4. Select **Force lines** and press Play or move the slider. The two projections use the stated CG height. Open **Calculation notes** below the drawing for what each number means.
5. Use **Check readings** to print a blank comparison worksheet. Enter a reading at a known compression or wheel travel. The table shows calculated minus recorded, in the channel's units. Entered readings remain associated with the input set on which they were taken. Return to **Design** to see markers on the corresponding graphs.

**Save study** saves input geometry, settings and a set of readings as JSON. **Open** restores that file. A pinned comparison, cursor position and undo history are temporary. Save before closing. **Export curve CSV** writes 401 computed rows with dimensions, setup and reference columns. The CSV contains predictions. Use the JSON to retain manual readings.

## Reproduce the experiment

With the repository's Node dependencies installed, run from the root using Node 22.12+ or 24. Use a local Chrome or Edge for the last test. If needed, set `BROWSER_PATH` to your installed Chromium executable.

```sh
node --test research/horst/motion.test.mjs
node research/horst/build.mjs
node research/horst/study.test.mjs
```

The builder emits `dist/Velodraft-Horst-study.html`. An explicit destination can be passed as the first argument. To refresh the checked-in standalone copy and run its UI tests, use the following commands.

```sh
node research/horst/build.mjs docs/downloads/Velodraft-Horst-study.html
node research/horst/study.test.mjs docs/downloads/Velodraft-Horst-study.html
```

| File | Purpose |
| --- | --- |
| [motion.mjs](motion.mjs) | Shock-driven circle intersections, rigid axle pose, analytic velocity, instant center and travel inversion |
| [analysis.mjs](analysis.mjs) | Tire and chain tangents, force projections and selected coordinate convention |
| [bench.mjs](bench.mjs) | Example mapping, reading comparisons, validation and serialization |
| [draw.mjs](draw.mjs) | SVG linkage, construction and curve views |
| [motion.test.mjs](motion.test.mjs) | Published table, length invariants, finite differences, locked brake carrier, degenerate layouts and round trips |
| [study.test.mjs](study.test.mjs) | Offline browser checks including drag, undo, saved trials, printing and different window sizes |
| [reference/NOTICE.txt](reference/NOTICE.txt) | Origin and MIT license for the example and comparison data |

The public geometry and table come from [Oscar García Alonso's project](https://github.com/Ogaralo/bike-suspension-kinematics/tree/967dca58abbb998df09705401ba2f22a8100e2b4). The downloaded study includes its notice and the bundled Inter font's license. No third-party solver runs at startup.

Numerical agreement with the public fixture is a regression check. It does not establish agreement with X3, the accuracy of a physical frame or suitability for fabrication.
