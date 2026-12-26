# One frame, several riding setups

[Guide](README.md) · [Choose rear hardware](rear-hardware.md) · [Shop floor](shop-floor.md)

Use **Lock frame** above the drawing when you know the welded shape and want to see what a component change will do to the bike. The wheel contacts settle onto level ground. Changing a fork or a tire can rotate the frame, so the displayed reach, stack, BB height and angles can change even though the frame tubes keep the same lengths.

## Try a mixed-wheel setup

1. Open **Pine Ridge 29** and save a copy. In the drawing toolbar choose **New setup**. Enter a name such as **Park MX**.
2. Choose the rear wheel and fork. Read the preview before clicking **Create setup**. The previous configuration stays in the file under its existing name, initially **Original**.
3. Open **Sag** above the drawing. Set the fork sag and, on a supported suspension design, the rear shock sag. The fork input is a percentage of travel. Check the fork model, travel and unsagged axle-to-crown length in **Components → Fork**.
4. Choose **Overlay** in side view. The current bike stays solid. Compare the dashed outline and the dimension changes against the named setup. The overlay uses the ground and rear contact as references.
5. Open the active setup name to switch. Use **Manage setups** to rename the active setup or remove a stored alternative. Press **Ctrl+S**.

![Fork, wheel and sag comparison](images/rideSettings.png)

## What is shared

Up to 12 setups, including the active one, can travel in one drawing. Each remembers supported removable equipment, wheel dimensions, fork and sag, cockpit, drivetrain, saddle and seatpost settings. Frame tubes, custom fork construction, rear attachment points, hardware placements, pivots, paint and the workshop log belong to the shared design or the local workshop. Use **Save as** to branch a different frame or compare two fabricated forks.

Creating or switching a setup locks the frame. The lock also applies to proposed changes and edits through the local AI server. Unlock in the editor to change the welded layout. A change to that layout affects every setup. Recheck travel, axle and tire fit, brake clearances and the drawing before making parts.

Use **Geometry → Front triangle** to choose reach and stack, front-center and head tube, wheelbase or a rider contact constraint. The geometry link in **Components → Cockpit** takes you there. Choosing a constraint and locking an entire frame are different operations. A bar-based constraint can move the front of an unlocked frame when a stem changes.

## Files and AI

A drawing that stores riding setups uses file version 11. Keep an earlier copy if another builder is still using 1.0.x. The lock and named setups persist on save. The comparison overlay is temporary.

Use `get_design` with `{"group":"setups"}` to see the active name, saved alternatives and lock state. `riding_setup` accepts `lock`, `unlock`, `duplicate`, `switch`, `rename` and `remove`. The last four take a name. The AI works on its own copy. Review proposed changes in the editor.

For a complete example, see [AI practice tasks](ai-start.md#compare-two-riding-setups).
