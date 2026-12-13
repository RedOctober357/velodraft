# Velodraft

An independent Windows application for bicycle design, fit and framebuilding. One Rust model drives the interactive drawing, bending records, setup sheets, tracing guides and the local Codex tools. The desktop UI uses TypeScript, React and the WebView2 runtime. Work stays on the machine unless a user chooses to share or export it.

## Open the Windows app

Download the **Windows x64** zip from [Releases](../../releases), extract the whole folder, then run **Velodraft.exe**. The separate `velodraft-mcp.exe` process is started by an MCP client. There is no installer. Release builds here are unsigned and intended for private evaluation.

Press **Ctrl+K** to find a tool by task. Search for *bend start*, *upside down*, *OneUp*, *die radius* or *printer*. Choose **Pine Ridge 29** to practice with the example used throughout the included **Quick start.pdf**. **Slider practice** uses a fictional housing and four test pads. **Cable practice** includes hose guides and a dropper port. **Full wrap practice** matches the tiled template with seven center marks and a shifted seam. Keep all exercises separate from real designs.

| Task | In the app |
| --- | --- |
| Set wheel sizes, spacing and driving dimensions | New bike, then Geometry |
| Import an individual BikeCAD drawing | Ctrl+O or drop a .bcad on the window |
| Search designs or reuse a tube layout | Ctrl+B or drop a folder |
| Review a whole folder, then jump to a specific warning | Ctrl+B → Workshop review → Open & check |
| Review the frame at the bench | Stays, then Installed, Joints or Rehearse bends |
| Switch between 90° square and 0° off square | Notching, then Angle reference |
| Check orientation at a vertical mill | Notching, then Check orientation |
| Get a template or tracing sleeve | Paper wrap or 3D guide |
| Enter die corrections and fixture zeros | Manage dies or My fixtures |
| Check the paper scale or save a packet | Ctrl+P |
| Save a new file or revision | Ctrl+Shift+S |

### Before using the drawings

Match revision, side, tube, A/B labels, single and double stripes, the selected feed end and the clock viewpoint. Check the tilt direction independently of its magnitude. Use Actual size for 1:1 sheets, then measure both axes. Verify stock, dies, clearances, orientation and setup with real components and scrap. A finished bend angle differs from the compensated reading for a particular machine. A tracing sleeve is for marking only.

This application calculates design geometry. It does not assess material integrity, fatigue, weld strength or the safety of an assembly. It does not control a machine. Review every hold and approximation, particularly when a bend crosses a joint, a receiver is shaped or a dropout is modeled from a provisional measurement.

### Compatibility

The .bcad importer reads supported BikeCAD property values into a new model. It leaves the original file untouched. Keep originals and compare important dimensions and profiles. A .velo file saves the editable design as JSON. There is no .bcad writer, dependency on a running BikeCAD installation, or full-bike 3D export. Locally available supported component files can be browsed without copying the source library into this repository. See [coverage and limitations](docs/coverage.md).

**One continuous tube wrap** is in Notching → Paper wrap → Full-length wrap. It combines both end contours on straight round or oval tubes of constant section. The seat tube can have a square top. An automatic seam shift keeps reference marks clear where possible. Look into A with the single stripe up, then look back from B without rolling the stock. The double stripe changes sides. Select a mark to see the clock from each end. The 1:1 tiled PDF includes a placement key when marks are present. In CAD → Full-length tube wrap, the layer names CUT_A and CUT_B identify the end contours. Reference crosses locate centers only. Confirm reinforcement and actual fitting geometry before making an opening.

**Imported drivetrains** use the saved arm position to locate the outer chainring center. On multi-ring cranks the displayed chainline is the middle of the set. Clearance → Chainring allows the saved tooth profile estimate or a generic outside diameter of pitch diameter plus 8 mm. Measure the actual OD and thickness for your hardware. A previous importer treated belts as chains and placed the outer ring half its thickness too far inward. Existing .velo values stay as saved. Compare a fresh import before using earlier shop drawings.

**Workshop review** reads the saved files under the selected folder. Filter the reports by operation, filename or warning text. PDF gives a grouped list and CSV has one row per finding. A hold applies to the affected modeled check or shop output. Correct the tube shape first and refresh after saving changes. Partial clearance readings exclude stays that fail the bend check. Inspect both sides and verify the actual fittings. An empty warning list only describes the checks the program knows how to perform.

The application stores settings, recovery drafts, older versions, optional AI projects and temporary sharing state in `%LOCALAPPDATA%\Velodraft`. Back up project folders separately from the shop backup. A project can contain user notes and a reference photo.

## Optional AI connection

Use the bundled stdio MCP executable with a compatible local client, then explicitly share one design from the editor. Codex edits a separate copy and can send a proposal for review. See [MCP guide](docs/mcp.md) for connection steps, example prompts and the file boundary.

## Development

For a local Windows x64 build use a current Rust toolchain supporting edition 2024 and the MSVC target, Visual Studio C++ Build Tools, the Windows SDK, Node 22+ and npm. The runtime uses Microsoft Edge WebView2. Packaging also uses Python 3.11+ and an installed Chromium browser. The executable uses the compiled assets in `dist`.

```powershell
npm ci
npm run build
cargo build --locked --bin velodraft --bin velodraft-mcp --bin engine
cargo run --locked --bin velodraft
```

`npm test` builds the shared solver, runs Rust integration tests, checks TypeScript, bundles the interface, checks geometric invariants and exercises the UI with the Rust engine. The Playwright harness uses a disposable headless browser. Set `BROWSER_PATH` if Chrome and Edge are installed outside their usual folders. The optional server smoke test needs the Python `mcp` package in a development environment.

```powershell
npm test
cargo build --no-default-features --bin velodraft-mcp
python tests/mcp_smoke.py target/debug/velodraft-mcp.exe
python packaging/windows.py --out dist/Velodraft-Windows-x64.zip
```

The packager uses locked release dependencies, remaps local compiler paths, produces synthetic designs, composes the guide from captured UI states and generates drawings through the shipping exporters. It creates third-party notices, tests a clean extraction in an isolated data directory, and emits a SHA-256 checksum. Pass `--mcp-python` with a Python interpreter containing the SDK to also test the extracted MCP server. The package builder expects a new output file.

### Code map

- `src/solve.rs`, `src/form.rs` and `src/math.rs` contain the frame constraints and spatial tube paths. Distances are millimeters. The bottom bracket is the origin with X forward, Y up and Z toward the drive side.
- `src/shop.rs`, `src/miter.rs`, `src/miter/surface.rs`, `src/hood.rs` and `src/guide.rs` implement fabrication calculations, including finite receiver surfaces and tracing meshes.
- `src/bcad.rs`, `src/project.rs`, `src/collection.rs` and `src/library.rs` handle projects and local compatibility. `src/catalog.json` and `src/sources.json` contain the built-in choices and references.
- `src/desktop.rs` handles native dialogs, opening and saving. `src/storage.rs` and `src/bin/velodraft-mcp.rs` implement the local collaboration boundary.
- `ui/studio.tsx` coordinates editor transactions. `ui/scene` handles 3D inspection. `ui/print` and `ui/output` implement the PDF and vector exporters. `ui/lessons.json` is shared by the in-app finder and the guide.
- `tests` uses synthetic cases. `packaging` generates the Windows release from clean examples.

This private repository excludes customer drawings, the original program, its installers, configuration files, license data and all private comparison fixtures.
