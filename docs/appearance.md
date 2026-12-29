# Appearance

Open **Settings** from the gear at the foot of the left sidebar or press **Ctrl+,**. Find **Appearance** just below the drawing precision controls.

- **Light** uses the original light workspace. This is the default.
- **Dark** uses dark panels and menus with light text.
- **Windows** follows the Windows app color setting, including changes while Velodraft is running.

The change applies immediately. Select **Done** to return to your work. Velodraft remembers the choice on this PC across projects and restarts.

## Working with drawings

The bike drawing, bag pattern, fixture diagram, tube-length sketch, and print previews retain a light background so you can check artwork and fabrication marks. The surrounding controls follow the selected theme. Color choices for finishes, decals, components, and bags stay with the bike.

Changing the appearance leaves the design and its measurements alone. Your workshop packet and exported drawings keep their original page and artwork colors. Screenshots taken with **Feedback** show the workspace as you see it.

## Checking a build

After building the app and the test engine, run `node tests/appearance.mjs` to check all three choices in a disposable editor. The test covers a live Windows theme change, reopening the app, a saved design, drawing and print backgrounds, the hardware picker, chart contrast, and a narrow window.
