# 1.4 project compatibility review

## Findings

- The project format tracks the oldest reader needed for the current design. Mode **Bike only** or **Empty**, packed contents, a strap gap, mirrored wraps, explicit cable depth including zero, lower-leg attachment, a service loop or available housing each require v15. Older drawings open in Packed mode with no added contents.
- Paint layers live in the finish. Frame family rules and the tandem study live in drawing metadata. A master retains those studies through edits and a separate MCP save. A generated size drops the master growth rules and riding setups, keeps its own bike dimensions and retains the tandem study. Recheck the second rider and bag fit for every size.
- A v7 drawing can use a non-drive arm pin as its only v7 feature. Clearing the final such pin previously produced a missing-data error, including after clearing the last v15 fields. A cable edit now recalculates the version. Opening an incomplete v7 file still fails.

## Repeatable checks

| Check | Coverage |
| --- | --- |
| `node tests/project-compat.mjs` | Synthetic versions 1 through 14, UTF-8 reopen, promotion and rollback, individual v15 fields, combined locked and packed designs, family generation and tandem geometry. Set `VELODRAFT_TEST_ENGINE` to test another engine build. |
| `python tests/mcp_smoke.py --release-14` | SDK schema and behavior for as-built fixture measurements, bend recovery, removal, loadouts, attachment symmetry, paint, cable settings, invalid edits, preview, undo and separate saved copies. The full smoke test includes these cases. |
| `cargo test --locked --no-default-features --test cables` | Last-pin reset, version recalculation, malformed v7 rejection and cable validation. Use a build that includes the reset fix. |

The tests generate their own examples. They do not certify every historical customer drawing or physical fit. The MCP compatibility cases use a private temporary project folder and require no connection to a running desktop or feedback service.
