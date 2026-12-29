# Workspace review for 1.4

[Appearance](../appearance.md) · [Shop fit trials](fit-trials.md) · [3D inspection and cable motion](scene-motion.md)

The review used the integrated editor at `4d73784` with synthetic trail hardtail and Horst four-bar projects. A headless desktop renderer ran one window at a time. The minimum window was 970 × 640. The same checks used Light and Dark, with additional runs of the settings and bend dialogs at larger sizes.

## Changes from the review

| Finding | Change | Regression check |
| --- | --- | --- |
| A builder could see two disabled save buttons while the required confirmation was below a long list of bends and warnings. | **Both ends are still uncut** stays in the Bend recovery footer beside **Trial CSV** and **Save as new bike**. The explanation warns that the trial can reposition both miters. | Scroll the body from top to bottom. Confirm the switch stays in view and clearing it disables both actions. Invalid readings and short stock still block saving. |
| In a narrow 3D view, **Non-drive** overlapped **Drive**. The close button could move to its own row after measuring. | Camera buttons fit their labels. The compact measurement toolbar keeps the tool names and drops the redundant icons. | Check both camera labels with the Geometry inspector open. Isolate the BB shell, measure across it and open a section. |
| The less prominent family outlines were difficult to see on a dark background. | The frame centerlines retain a light drawing surface with a fine grid. Colors on the size buttons keep their original identities. | Render five sizes in Dark and check the drawing background after the size calculations finish. |

## Workflow checks

- **As built** used front-welded Cobra readings of H1 663.28507 mm, H2 260.982 mm and S1 9.8°. The example offered all four alternatives. Keeping the head angle yielded 60 mm drop and 442 mm reach. Keeping the BB drop yielded 66.15° head angle. Selecting either option changed the displayed rear position and height.
- **Stays → Bender → Recover bends** used a 456 mm blank, an 80.84 mm first mark and 3.7° finished bend. The displayed miss changed from 3.91 mm to 0.13 mm. The copy and CSV remained unavailable before confirmation.
- **Geometry → Frame family** displayed XS through XL, an overlay aligned at the bottom bracket and separate chart and bike exports. **Tandem layout** showed both riders, stoker measurements and the second bottom bracket in the fixture table.
- **Cable routing → 3D travel** showed the front brake housing shortage for a deliberately short 50 mm input. Rear brake travel at the longest sampled pose kept the lower-arm guides, steering and rear position controls in view. X-ray could be switched off.
- **3D → Inspect** showed a hollow BB shell in isolation. Picking the same two points near opposite edges gave 38.62 mm in each theme. That value is a sampled mesh distance. It does not specify a machining diameter.
- **Settings** exposed both Appearance and Keyboard shortcuts. Opening key capture and pressing Esc returned to the shortcut list. Feedback opened over As built, accepted a rectangular selection and displayed the image and note controls. The test used a local stand-in for capture and did not submit a report.

## Repeating the automated checks

With the test engine available, run these commands in order.

```powershell
node build.mjs
node tests/appearance.mjs
node tests/bend-recovery.mjs
```

The renderer emulates changes to the Windows color preference. Testing did not include a live desktop theme change, a physical jig, a cut blank or a real feedback service.
