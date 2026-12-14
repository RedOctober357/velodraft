# Review a workshop packet

[Using Codex](ai-start.md) · [Print changes](framebuilders-guide.md#topic-changes) · [All tools](mcp-tools.md)

## On the bench

1. Choose **Print & export → Workshop packet** and pick a preset. Expand **Packet check**. You can use it entirely on the desktop.
2. Review the sheet count, actual-size sheets and issues. Choose a check to jump to the full wording in the preview. Inspect every hold before relying on the affected setup. An omission may refer to a guide STL or a template left out of the packet.
3. Select the printer check for each orientation used by the templates. Set the viewer to actual size. Measure both 100 mm axes on this print. A saved reading only describes a previous test. Check driver settings after a paper, orientation or printer change.
4. For a reprint with skipped tiles, the preview retains the full set of pages. The output renumbers the selected pages. Check the tile identities against the map. A single sheet on its own can omit the warnings elsewhere in the preview.

## Ask an AI assistant

Keep the packet preview open and choose **Share checks with AI**. Select **Copy request**, then paste the request into your connected client. The full drawing can stay private. If **Share with Codex** is already enabled separately, turn it off first to limit the shared information to the packet review.

> Review my shared print packet. Start with holds by part and physical end. Tell me which templates were omitted and which tiles I excluded. Give the preview and output page numbers, then the scale checks I still need. Leave my bike and job records unchanged.

Closing the panel or changing the selected print set revokes that preview code. **Stop sharing checks** also revokes it. A print preview needs a fresh code after the app restarts. A client that has read a report can retain the data it already saw.

## What the tool receives

| Included | Excluded |
| --- | --- |
| Paper format, selection mode, section names from a fixed list and page ranges | Customer, project name, revision string, title block, notes and imported comments |
| Fixed part and end labels, check categories, hold and omission counts, preview references | Exact warning text, drawing geometry, images, file paths and the printable document |
| Scale status for each orientation | Printer name, physical measurements, dates, pricing and shop history |

The desktop permits one active review per window. A local file in the app’s **Packet checks** directory holds the restricted summary. The desktop refreshes access every 12 seconds and removes the file on normal closure. The server ignores a file after 45 seconds without a refresh. The app and server independently reject unrecognized fields. The review tool has no actions for applying changes, printing or recording physical progress.

## For MCP clients

Call `packet_review` with `{}`. No design tool is required. If several previews are shared, match the on-screen ticket before reading details. Use the returned `ticket` for later calls in this review. The code targets only that preview.

- `preview` and `output` are inclusive page ranges starting at one. A null output means the page was excluded. Each check refers to the first page with its full wording. A long note can continue on another page.
- `totals` covers the full preview. Check `holds` and `omitted` separately. A positive clearance under the chosen target is a review. A sampled overlap is a hold.
- `checks` and `sections` are two independently paged lists with one shared `offset`. Repeat with `ticket`, `offset` equal to `nextOffset` and the same `limit` until `nextOffset` is null. The default limit is 50 per list, maximum 100.
- Check `printer.missingTestOrientations`. A saved `recorded` result cannot verify the current print. A one-sheet selection can require a separate scale check.
- Use the desktop for the exact wording and physical measurements. Only the preview operator can establish which revision is in use. Never infer that a page was printed, a dimension was measured or a task was completed.
