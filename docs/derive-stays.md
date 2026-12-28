# Find a stay bend layout

[Guide](README.md) · [Stay joints](rear-hardware.md) · [Moving rear tubes](moving-arms.md) · [Tool arguments](mcp-tools.md#derive_stay_bends)

Open **Stays → Bends → Derive stay bends**, or press **Ctrl+K** and type **derive** on a hardtail. The tool tries bend layouts against the current endpoints, stock and clearance targets. The drawing stays unchanged while you compare.

![Comparing bend plans with the existing stay and the selected tooling](images/derive-stays.png)

## Set up the search

1. Start with the wheel, tire, dropout or yoke and drivetrain you will build around. Apply the actual stay profile. Verify the joint positions before searching.
2. Choose a chainstay or seatstay. A shared profile checks both hands. With independent profiles, check which hand is selected before applying a result.
3. Pick one to five saved dies, or choose **Enter radius** and supply the centerline radius. Choose **Auto** to compare one, two and three bends, or fix the bend count.
4. Enter your minimum gaps, end straights, straight length between bends and turn limit. Use the measured requirements of your tooling. Choose **Find bend plans**.

## Decide whether to apply a plan

Compare the proposed path with the existing stay in the top and side views. Switch between **Drive** and **Non-drive**. Check the named limiting part and the smallest reserve on either side. A match means the evaluated targets passed. Review warnings and cut holds separately. A search can return a closest trial without finding a match.

Open **Bender preview** on a matched plan. Check the feed, roll and turn for each bend against your machine. Use **Back to plans** to compare another result. Review the label on **Apply** to confirm the affected stays. Applying a trial leaves unresolved cuts on hold. Cancel to keep the existing drawing.

![Feed, rotation and bend checks for a proposed stay](images/derive-bender.png)

After applying, review **Installed**, **Clearance** and **Notching**. Recheck butt placement, grip length, actual die radius, springback and tooling access on an offcut. The search samples a limited set of layouts and cannot establish real machine clearance. Full-suspension moving tubes have their own [bend and cut workflow](moving-arms.md).

## With an AI assistant

Call `list_tooling` for registered die IDs. Use [`derive_stay_bends`](mcp-tools.md#derive_stay_bends) with the tube ID, bend count and either a manual `radius` or the selected `dieIds`. Distances are millimeters. Turn angles are degrees.

For each option, compare `matches`, `reasons`, `review`, `gaps`, `reserve` and the per-side `hands`. Use the exact returned option patch with `preview_changes` on the same drawing. Confirm the intended hands, fit, stock and cutting holds. The search is read-only. A later edit or proposal is separate.
