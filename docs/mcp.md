# Velodraft with a local AI assistant

[1.4.2 documentation](README.md) · [Practice prompts and workflows](ai-start.md) · [64-tool directory](mcp-tools.md) · [Design fields](design-inputs.md) · [AI reading list](../llms.txt)

The optional server uses standard input and output. It uses the same geometry engine as the editor. The MCP server has no HTTP listener. Only the desktop app contacts the private feedback service. The Windows application and the server need to run as the same Windows account for sharing.

## Read only selected feedback

A builder can open **Feedback → My feedback** and explicitly share up to 12 reports. A maintainer can also select incoming reports approved for AI. This uses a separate 30-minute selection. Bike sharing can stay off. The tools have no access to the private service, GitHub, unrelated drafts or receipt keys. See [feedback permissions](feedback.md#ask-an-ai-to-review-feedback) and [arguments](mcp-tools.md#list_feedback).

## Connect

For step-by-step Windows instructions, see [Connect your AI](connect-ai.md).

In a Codex installation with the MCP CLI, check `codex mcp list` first. If an entry named `velodraft` already points to the correct file you are ready. If it is absent, open PowerShell in the extracted Velodraft folder and run the following once.

```powershell
$exe = (Get-Item -LiteralPath '.\velodraft-mcp.exe').FullName
codex mcp add velodraft -- $exe
codex mcp get velodraft
```

Use a fresh Codex session after registration. Keep the executable at the registered location. If the entry is already in use by another server, inspect it before changing the configuration. [Codex MCP reference](https://developers.openai.com/codex/mcp/)

For another local MCP client, select **stdio** and use the full path to the extracted `velodraft-mcp.exe` as the command. No arguments or environment variables are required. A fresh 1.4.2 connection should identify version `1.4.2` and return 64 tools including `derive_stay_bends`, `preview_bottle_bosses`, `preview_bag_bosses`, `riding_setup`, `list_feedback`, `read_feedback`, `trace_hood`, `trace_joint`, `hardware_fit`, `pivot_board`, `check_graph`, `pivot_bearings`, `rocker_study`, `shock_fit`, `arm_study`, `export_arm_guide` and `packet_review`. A client pointing to an older folder can continue to show older tools. After updating the path, restart the client and check again.

For a first read-only test, ask the client to call `list_standards` with `{"category":"hub"}` and confirm Boost is listed. Then ask for `list_open_bikes`. An empty window list is expected until sharing is on. The [AI guide](ai-start.md) includes a complete example without a desktop window.

## Work on the current drawing

1. Open the desired bike in Velodraft. Choose the robot icon and turn on **Share this design**.
2. In Codex, ask it to read the shared design. Identify the window explicitly if several are shared.
3. Ask for a read-only comparison, then an edit proposal. Check the dimensions and any warnings in the editor.
4. Accept or reject the proposal. Accepting it adds an Undo step. Save separately if desired.
5. Turn off sharing when finished. A new drawing or a closed window ends the current share.

Try these prompts with the practice copies.

- “For this bike, compare the OneUp V3 options. Show why each longer post fails and how much insertion space is left. Make no edits.”
- “List the drive chainstay starts, straight feeds, stock turns and stripe clocks from A. Repeat from B. Explain where to look from.”
- “Show the top tube setup at both ends with square at 90 degrees. Give the free-end direction, both stripe clocks and any limits on the receiver.”
- “Preview 5 mm more reach. Hold stack, check the front-center, and show a change table. Submit a proposal after the checks.”
- “Use the active shop profile to review the fixture readings and die assignments. Do not change the drawing.”

## Check a Sidewinder

[Move an existing yoke](ai-start.md#move-a-yoke-on-a-saved-bike) with `g.yokeOffset` in mm. Check the selected side, X + F and any fit holds before proposing a change.

[Try a single arm or a pair](ai-start.md#choose-a-body-and-matched-inserts) on a copy. Compare `fits[].axis` with `tangent` in `hardware_fit`. On a Sidewinder, `yokeAxis` gives the stock direction even when the builder has measured a modified plug. Keep the actual cut independent of future frame shell changes. [Read the measurement steps](custom-hardware.md#fit-a-sidewinder-to-the-bb).

## Compare stems

Use `list_standards` with `category: "stem"` to see all 32 built-in choices. For example, hold the rest of the trail bike fixed and compare `one-42` with `one-50`. See [the stem workflow](stems.md#through-mcp) for the fit measurements and twelve ENVE IN-Route sizes. The server can also propose local stem presets with a measured reach and stack pair. Your AI client reads a supplied product page or drawing, then passes the dimensions to Velodraft. An approved personal preset stays in your library.

## Reusable components, tube drawings and forks

Start with an unchanged `read_open_bike` snapshot. Use [the component workflow](ai-start.md#add-a-part-from-a-source) for a specific part and [the supplier workflow](ai-start.md#read-a-supplier-drawing) for a tube. The AI client reads any external web page or PDF. Velodraft receives fields, dimensions and a source label. It does not fetch that URL. Do not include private access links, credentials or sensitive notes in a reusable preset.

Previewing creates a review token. A proposal sends the exact preview back to the same shared revision. A pending proposal never silently installs a preset. Choose **Save to library**, **Apply once** or **Save & apply** in Velodraft. Review any unfilled fields before transferring a part to a different bike.

For a fork built from tubing, use [fork_setup](mcp-tools.md#fork_setup) on a copy. Select `fb` and `fbL` separately for cuts. For an independent fixture, see [fixture_setup](fixture-systems.md). Workshop settings must be shared explicitly to use local zero corrections.

## Suspension and build records

Start with the [Horst example](ai-start.md#design-a-horst-four-bar) or [compare component builds](ai-start.md#compare-components-as-a-build). Suspension tools calculate studies and return previews. [Moving tubes](ai-start.md#check-a-moving-tube) support a separate guide export after review. Use the normal preview, review and undo workflow for edits. Private cost ledgers, calibration histories, shop jobs and customer quotes are outside this interface. The builder records physical work in the desktop app.

## Data boundary

- A desktop window publishes a temporary snapshot only while sharing is enabled. Responses sent through the MCP client can become part of a conversation. Share only data appropriate to that client.
- The **Include workshop settings** switch is separate. It shares the active fixture, die parameters and calibration data, defaults and feed settings. It omits die notes and unrelated fixture profiles.
- File work is confined to copies placed in the **AI projects** folder under `%LOCALAPPDATA%\Velodraft`. The button in the sharing dialog opens that folder. Do not point it at a customer archive.
- The client maintains a private drawing in the current server process. A live proposal is tied to the shared revision. If the drawing changed, load it again. Pending proposals must be resolved before sending another.
- `save_copy` uses a new name. `export_guide` creates tracing geometry. Neither replaces an existing user project. Opening a source drawing in an editor or enabling sharing is separate from distributing it.
- The default model uses millimeters and degrees. Names, notes, design inputs and measurements can be sensitive. A private drawing can persist in a running client after sharing stops. End the client session when needed.

## Matching the workshop

- With `bend_schedule` inspect `provisional`, `stockWarning` and `cropWarning` before using any mark. For a joint datum, `lead` and `extra` include any extensions for tips. Compare to `requestedLead` and `requestedExtra`. Use `total`, `tipAFromEdge` and `tipBFromEdge` from the same result. A provisional record has no verified tip offsets.
- `cutLength` is the rough cut rounded up to 0.01 mm for a verified non-shell member. `total` retains the theoretical length. With the optional `reserve` in mm, `placement` checks the full wall remaining beyond each deepest miter. Inspect `status` and `note`, then `minA`, `maxA` and `balance`. The A crop locates the finished tip from usable A even when feeding from B. Compare the two feasible intervals before applying one crop to a linked pair. Local inventory and printer readings stay outside the shared design.
- [`trace_hood`](mcp-tools.md#trace_hood) fits a side-view arc from three or more measured points. [`trace_joint`](mcp-tools.md#trace_joint) previews the two centers of a plug or socket, including lateral depth. Both are read-only. Use coordinates in mm, never unscaled pixels. Only the editor imports a drawing directly.
- `hardware_fit` reports stay endpoints, provisional lengths, straight available and plug or socket fit. A `landing` request returns a trial patch for one round hood. Keep unrelated contacts and preserve drafts. See [worked examples](custom-hardware.md#ai-workflow). The desktop checks local model samples. Live AI sharing omits the stored triangles.
- `preview_stay_joint` takes `tube` (`cs`, `ss`, `csL` or `ssL`), optional `clear` (0–200 mm), `range` (0–50 mm), `step` (0.5, 1 or 2 mm) and `bends`. It checks the pair on a scratch copy. Look at `current`, then compare the proposals' `affected` stays, `issues`, `blocks`, `meetsGap` and `applicable`. `clear` measures remaining straight inside B after trimming. `preview_stay_tail` measures the straight before trimming. A proposal may change both sides. Only use an applicable patch after reviewing it and the actual parts with the builder.
- Ask `miter_setups` for `tube` and optionally `firstEnd` (A or B). The `ends` array stays in physical A/B order. `passOrder.steps` follows the selected end first. A relief stays after its primary pass. A hold anywhere on the tube clears this sequence. Check `passOrder.holds` before interpreting a step.
- For `move` equal to `swap`, picture the level stock turning about vertical. `roll.beforeSingle` and `roll.beforeDouble` show the two marks in the new view before any roll. `degrees` is the nonnegative magnitude. `direction` is CW or CCW looking into the named end, either for a half turn, or none for a known zero. A null roll indicates an initial or unresolved orientation. Read `tilt` and `tiltReverses` separately. Use the local straight on a bent tube. A `manual` step has no proposed cutter. Its corresponding `ends` setup has `profileOnly`, receiver and contact information. It omits the spindle angles. Use the current drawing and check the finished profile.
- A held `miter_setups` end has no setups or work instructions. Tip, depth and grip are null. If `coverage` is present, its sectors run clockwise from 12 as viewed into the cut end with the single stripe up. `start` and `sweep` use degrees. `rim` is approximate arc length in mm at the datum. `fraction` is the unflagged share of that rim. Use this data for inspection only.
- `miter_setups` includes guide ID, allowable grip, local stock slopes and the split requirement. Check the end issue first. For `export_guide` request a split pair if the bore narrows and shorten the grip if needed. Match the raised ID and bands with the design. For the combined PDF and STL archive use Print packet in the editor.

## Comparing two setups

Ask Codex to preview a design edit with `workshop: true` on `preview_changes` or use `compare_design` to compare its working copy against the starting frame. Optionally choose a `tube` such as `tt`, `cs` or `ssL`. Only a named file in AI projects can be used as a file reference. Local backup history stays in the desktop app.

A practice prompt for Pine Ridge 29 is “Preview changing seatLength to 425. Compare the top tube in the workshop. Which end changes direction at the mill? Leave the design untouched.”

Read `orientationChanges` and `holds` first. Changed blanks include nominal starts and turns. Clocks look into the selected end. Both revisions use the same shared or built-in feed settings. Hole saw selection defaults to metric for these calls. Supply `saws` explicitly to compare a particular rack. Use `preview_die_setup` for die compensation. The desktop report includes drawings, jig adjustments, parts and a packet estimate.

## Tools

| Task | Tool names |
| --- | --- |
| Select a working copy | `list_open_bikes`, `read_open_bike`, `list_projects`, `load_project`, `new_bike` |
| Inspect standards and inputs | `list_standards`, `find_components`, `describe_inputs`, `get_design`, `measurements` |
| Review components and tube profiles | `component_fields`, `preview_custom_component`, `propose_custom_component`, `preview_tube_profile`, `propose_tube_profile` |
| Compare whole builds | `compare_build` |
| Study rear suspension | `suspension_report`, `preview_pivot`, `preview_flip_chip`, `tune_linkage` |
| [Preview a supplied SVG](drawing-studio.md#try-a-logo-through-mcp) | `get_design` group `style`, `preview_changes` with `patch.style.decalSvg` or `patch.style.badgeSvg`, then `patch_design` for an approved edit |
| [Read moving tube lengths](arm-work.md#read-the-same-lengths-through-mcp) | `measurements` without `keys` includes stock numbers, raw end, blank and rough cut by hand |
| [Compare moving tubes](moving-arms.md) | `arm_study` and `export_arm_guide` for STL files |
| Try [rocker plates and shock positions](rockers.md) | `pivot_bearings`, `rocker_study`, `shock_fit` |
| Review [shared print checks](packet-review.md) | `packet_review` with a separate preview ticket |
| Evaluate fit | `compare_posts`, `saddle_trial`, `fit_limits`, `travel_curve`, `frame_swap`, `slider_range`, `boss_layout`, `preview_fittings`, `preview_reliefs` |
| Plan fabrication | `preview_stay_joint`, `preview_stay_tail`, `bend_schedule`, `preview_flange`, `stay_slayer`, `miter_setups`, `export_guide` |
| Read shop settings | `list_tooling`, `fixture_setup`, `fork_setup`, `preview_die_setup` |
| Review and edit | `preview_changes`, `patch_design`, `apply_component`, `compare_design`, `undo_change` |
| Deliver an edit | `propose_changes`, `save_copy` |

For a fork and wheel trial, run `frame_swap` with `choices` such as `{"fork":"lyrik150","rear":"mx25"}`. Review the changed dimensions at sag, held paths and any design issues. The returned `patch` preserves rim and spoke settings at the same bead diameter unless you specify `keepFront: false` or `keepRear: false`. Switching bead diameters replaces the corresponding wheel settings. Measured OD and width overrides take priority. Use `patch_design` only on the unchanged source after reviewing the trial.

Use `tools/list` for the installed schemas. Check solver warnings, missing surfaces and calibration flags before using any output in the shop.

For the pinned Stay Slayer and actual dropouts on a dummy axle, start with `stay_slayer` and `{"pinned":true,"rod":false}`. Enter the dimensions of the actual fixture. Check the reference, pivot, sides and holds for each pair. [See the workshop exercise](framebuilders-guide.md#topic-slayer).

Custom bags use [panel coordinates and attachment groups](design-inputs.md#bag-panels-and-attachments). The app's mm/in preference changes display only. Use millimeters in patches even when a builder asks in inches. Ask before applying a physical boss proposal. Artwork bytes, the local bag library and the interactive maker export dialog stay on the PC.

For [shaped handlebar bags](design-inputs.md#verify-a-tapered-bag), first read `get_design` with group `bags`. The drawing can include `sideProfile` stations and optional `finish.piping`. Retain all rows, artwork references, fasteners and zipper endpoints when changing one item. Request a preview and compare volume and warnings before applying. Reconnect the client after upgrading from 1.3.0.

For clients that can read files or URLs, share [llms.txt](https://raw.githubusercontent.com/RedOctober357/velodraft/main/llms.txt) with the assistant. It links to the [1.4.2 tool definitions](mcp-tools.json), [example arguments](mcp-examples.json) and [practice bike data](design-reference.json). Connecting the MCP server alone does not load these files into the conversation.
