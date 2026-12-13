# Velodraft

A local bicycle design and workshop application for Windows. It uses a parametric frame model and shares the same geometry engine across the desktop, print and AI workflows.

## Engine

The frame lives in millimetres around a fixed bottom bracket. X points toward the front wheel, Y points up and Z points toward the drive side. A tube runs from A to B. Both stays start at the dropout. The fabrication outputs preserve these directions.

- Change which measurements drive the frame without rebuilding the drawing.
- Model tapered and oval tubes, compound bends, bias, butting, trim and mass.
- Estimate clearances, fit, handling, gearing and fixture coordinates.
- Compute paired end profiles with an indexed orientation around the tube.
- Generate one-piece or split STL tracing sleeves from the same contour.
- Read user-supplied BikeCAD XML properties. Source files are read-only.

Run the engine suite with `cargo test --no-default-features`. The diagnostic binary accepts one JSON request per line. Run it with `cargo run --no-default-features --bin engine` and try `{"cmd":"default","args":{}}`.

The repository excludes customer files, third-party program binaries, local configuration, and generated outputs. Test fixtures use synthetic data.

This is design and layout software. Confirm materials, dimensions, clearances, print scale, fixture calibration and trial fit against real parts before committing stock. It does not calculate structural strength or certify an assembly.

