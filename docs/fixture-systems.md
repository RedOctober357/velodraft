# Setting up a frame fixture

Open **Fixture** and choose **Fixture system** before reading any scale. The selection lives in the local workshop. It changes the axes of the setup drawing, fixture PDF, print packet, fixture CSV and suspension pivot sheet. It leaves the bike dimensions alone.

| System | Head support | Rear support | Angles |
| --- | --- | --- | --- |
| Cobra Creator | Head axis vertical | Axle in the rotated coordinates | Seat relative to head |
| Independent X/Y, Arctos style, Benchmark style, Sputnik style | Level coordinates from BB | Rear X back, Y up | Head and seat from horizontal |
| Anvil Journeyman 3 | Bottom center by default | Effective chainstay length and BB drop | Head and seat from horizontal |
| Anvil Journeyman 2 | Bottom center by default | Direct arm length and angle | Head and seat from horizontal |
| Pithy PB Jig V2.3 | Level coordinates from BB | Independent X and Y | Absolute angles, standard upper clamp |
| Engin Process 2.0 | Level coordinates from BB | Independent X and Y | Absolute angles. Use the maker’s sheet for caliper settings. |

These are dimension conventions. Each named setup starts with zero calibration. Verify the particular jig generation, scales, available travel, inserts, contact faces and angle method. Arctos and Sputnik are configurable X/Y starting points. No encoded scale positions, caliper readings or calibration certificates are implied.

## Reading the drawing

- Place the BB center at zero. Choose the viewing side. Mirroring the image keeps back, forward, up and down attached to the bike.
- On a level jig, H1 and H2 locate the bottom face center of the head tube unless you select its midpoint, top or a tool offset. H3 and S1 are the head and seat angles from horizontal. S2 is the perpendicular seat axis offset. A bent or offset tube may need a separate support.
- On an X/Y rear tower, R1 is horizontal distance **back** from the BB. R2 is vertical distance **up** for a BB below the axle. Read the printed direction on a frame with BB rise. A 450 mm rear center and 58 mm drop give 446.25 mm back and 58.00 mm up. With the same frame on a Type 2 arm, R1 and R2 read 450.00 mm and 7.41° up. The [Anvil setup instructions](https://forum.customframeforum.com/uploads/short-url/8Spo7qED9snu0lyxWLWWXukunmh.pdf) distinguish these references.
- Holding the rear geometry fixed, changing head angle leaves both level rear dimensions unchanged. Changing the actual BB drop can move the head relative to the BB as the front and rear wheels must still meet the ground. With full suspension, use the extended rear axle datum.
- The blue drawing shows design references. The table includes scale corrections. Cross-check the uncorrected rear-axle-to-head diagonal against the actual datums.

## Calibrating the tooling

1. Select the correct face. Under **Calibrate → Head support**, positive **Along steerer** extends toward the fork. Positive **Across steerer** is perpendicular, toward the front. A cap attached to the tilted head assembly moves with it. Fixed errors on the fixture rulers go under **Scale zero**. Count each offset once. See [head support offsets](https://bikecad.ca/head_tube_bottom_extension).
2. Set the BB and axle tooling in **Tooling**. Check shell width, spacers, axle opening and inserts.
3. Use **My fixtures** with a known frame. A scale correction equals observed reading minus signed reference. Enter the actual minimum and maximum if known. Save a separate named profile for each physical setup. Switching systems remembers the last settings for each one. Include workshop settings when backing up the PC.
4. Print **Setup PDF** or include **Fixture** in a print packet. Verify the profile, side, face, axis convention and zero before transferring any numbers.

The [Pithy V2.3 specifications](https://pithybikes.com/products/pb-jigv2-3-full-kit) supply initial head and seat angle limits, rear height range and a cone spacing check. The [Engin Process 2.0 description](https://engincycles.com/process-frame-fixture) supplies the lower head angle reference. A missing warning cannot establish fit. Check the [Sputnik tooling](https://www.sputniktool.com/frame-fixture/) and [Benchmark dimension conventions](https://www.bikecad.ca/benchmark_tooling) against your hardware.

## AI access

Use `fixture_setup({})` after `read_open_bike` with workshop sharing enabled for the active fixture. Check `source`. A `system` argument explicitly requests a fresh reference with zero tooling and corrections, even when the system matches the one in the shop. For example, `fixture_setup({"system":"anvil","face":"bottom","extension":12})`. The response contains the coordinate system, signed BB-relative points, a diagonal, scale readings and warnings. Point X is positive forward. R1 is a positive distance back or along the Type 2 arm. No other saved jig profiles are shared.
