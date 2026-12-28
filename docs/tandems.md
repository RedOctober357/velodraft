# Tandem design plan

[Roadmap](roadmap.md) · [Extra frame members available today](extra-tubes.md) · [Workshop guide](framebuilders-guide.md)

**Status** · Proposed. Velodraft 1.3.2 has one rider position and one bottom bracket. The extra tube editor can make a brace or gusset. A tandem needs another bottom bracket, a second fit system and a timing drive. Do not rely on a two-rider layout built with decorative tubes for a tandem cut list.

## First design case

Start with a rigid or hardtail tandem, continuous lateral or double-diamond frame and a rear final drive. Use **Captain** for the front rider and **Stoker** for the rear rider. Ask which station drives the rear wheel. Keep wheel, headset, fork, dropouts, yokes, accessories and workshop settings compatible with the existing bike.

| Phase | What the builder can do | Acceptance check |
| --- | --- | --- |
| 1. Datums and frame | Choose wheel sizes, BB spacing, independent BB heights and seat angles. Switch the drawing origin between the two shells. | Transform twice and recover all joint positions. Lock either station and detect conflicting dimensions. Existing one-rider drawings round-trip unchanged. |
| 2. Rider positions | Set each saddle, rails, post and bars separately. Attach a stoker stem to the captain post. | Move either contact point and report only the affected fit and clamp limits. Check the hand, knee and saddle envelopes. |
| 3. Timing and final drives | Choose same-side or crossover timing, ring sizes, crank lengths, phase, eccentric or slider take-up and final drive origin. | Compare chain lengths, tension range and chainline against hand calculations. Sweep all cranks, both chains, feet and stays through one cycle. |
| 4. Frame construction | Place lateral, keel, diagonal and bridge tubes on named receivers. Reuse bend, wall and miter tools. | Resolve compound joints in a declared order. Verify tip lengths, independent tube IDs, weld space and clocking across both bays. |
| 5. Fixture and print | Choose a reference shell, set the second shell, then locate the head tube and rear axle. Show reach limits and optional re-clamping datums. | Compare a known fixture setup at both origins. Print a two-bay station map, full miter packet and work order without duplicate marks. |
| 6. Exchange and review | Add both stations to GLB, STEP tube exports, the AI schema and versioned saves. | Reopen exported solids, verify shell axes and units, and reproduce the build from the drawing. Check older files and reject partial one-rider exports. |

## Before calling it ready

Use measured tandem drawings with permission. Test short and long riders in both orders, mixed wheels, offset shells, independent crank lengths and a timing-chain adjustment at both limits. Get a separate builder review of the drawing, fixture datums and cut packet. Treat stiffness, fatigue, braking loads and structural qualification as separate engineering work.

The first milestone excludes a suspension tandem, a third station and motor drive. They can build on the two-station model after the timing drive and fabrication checks are demonstrated.
