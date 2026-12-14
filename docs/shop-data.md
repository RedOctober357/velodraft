# Compare shop results

[All workflows](framebuilders-guide.md#chapter-5) · [Private data and backups](coverage.md) · [Windows release](../README.md)

Use **Build tools** for the records below. Try the examples on a practice drawing. They use invented measurements and prices. Search for the highlighted tools with **Ctrl+K**.

| Question | Where to look | What you can change |
| --- | --- | --- |
| Is the next lot bending differently on my TOOB Bender? | [Test bends → Repeatability](#repeat-a-bend) | Compare readings. Adopting a measured profile is a separate step. |
| How much did paint add to my last few frames? | [Scale log → Compare finishes](#check-finish-gains) | Inspect gains. Only a confirmed pair for the open frame can change its estimate. |
| What did the supplier quote last time? | [Estimate → Rates](#keep-a-rate-book) | Record dated prices and hours. Preview selected updates to a working bill. |
| Where did we spend more than planned? | [Fabrication → Job costs](#record-actual-usage) | Enter quantities, paid rates and labor. Review the breakdown. |
| Which jobs can I compare? | [Job costs → Compare jobs](#compare-two-jobs) | Choose saved setups and inspect the differences. |

## Repeat a bend

1. Match the machine, nominal die, groove, material, section height and width, wall, feed end, clock and bend plane. Give each heat or batch its own **Stock lot**. Enter a consistent measurement method. The matching text is case sensitive after trimming spaces at the ends.
2. For a repeatability test, hold the loaded angle and pointer mark fixed. Measure the released angle, centerline radius and actual lead on each fresh offcut. Enter the lead from the same end as the mark. Check every retained value before recording.
3. Open **Repeatability** and choose that exact setting. Click **Repeat setup** on a reading to recall the inputs for another sample. Enter the new results. A different load, mark or method has its own group.
4. Repeat with another named lot. Choose a reference lot when each lot has at least two readings at that setting. The chart shows mean positions and measured ranges. The table gives the range, sample standard deviation and each mean minus the reference mean.

![Release angle by lot](images/repeats.png)

For a numerical check, bend three practice samples to 14° with the same mark. Enter 12.30°, 12.40° and 12.35° released. The mean is 12.35°, the range is 0.10° and the sample standard deviation is 0.05°. **Springback** is loaded minus released. **Mark − lead** is pointer position minus measured distance to the start tangent. CLR means centerline radius.

A single reading has no range or standard deviation. The app treats a blank lot as unlabelled. Old notes stay verbatim, including notes that mention a batch. The app does not parse them into named lots. Unlabelled readings can mix batches. They stay out of named lot comparisons. Setup CSV contains the matching tooling history including retirements. Comparison CSV covers one load, mark and measurement method across lots.

### Save a calibration

Use [Correction & log](framebuilders-guide.md#topic-offcuts) to fit a correction. Collect readings that cover your intended angles. A repeated setting on its own cannot establish the correction over other angles. Include a separate **Fresh check** after the latest fit readings in the observed range. Check readings appear in the descriptive statistics. They never train the correction.

Keep the same lot and method for the fit and check. Use **Recall setup** to return to a previous group. Retiring an observation leaves it in the history and deactivates a measured profile tied to it. Check the material lot before using a saved profile. The app cannot identify the physical blank at the bender.

## Check finish gains

Assign a unique shop ID to each physical frame, even if two drawings have the same name. Under **Scale log**, enter the scale ID, date, bare weight in grams and the included hardware. Record **Finished frame** afterward with the same checklist, scale and ID. Add a process name like “Powder and clear”. Record a complete bike separately.

The app finds the most recent earlier bare reading of that design, serial, scale and hardware. On the same day, record bare metal first. A lower finished weight flags a discrepancy. A repeated finished reading can replace a prior one for comparisons. Both stay in history. Blank scale IDs can only match blank IDs.

In **Compare finishes**, filter by design, scale or process. Each serial counts at most once. The latest finished entry in the selection needs a valid bare match. Four practice gains of 78, 82, 85 and 88 g give a median of 83.5 g. For a drawing with 100 g allowed, the median is 16.5 g below the allowance. The table compares individual gains against the allowance at the time of weighing, when available.

**Finish CSV** includes the latest selected matches and issues. **Weigh-ins → Scale CSV** contains the visible log, including complete bikes, superseded readings and retirements. Scroll through it to check instrument conditions. The checklist cannot establish that the parts really were identical.

## Keep a rate book

1. Start or open a bill in [Estimate](framebuilders-guide.md#topic-costs). Choose the currency and frame or complete-bike scope first. Check the stock allocation and refresh an outdated bill.
2. Open **Rates → Record rates**. Start from estimated values, recorded actuals or a blank offer. Enter a rate per displayed unit, a labor duration in decimal hours, or both. Include the supplier, effective date and invoice reference. Select the rows to keep. Only selected visible items are saved. Identical active entries are skipped.
3. Use **History** to see earlier offers. A trend compares prices for one supplier and specification in the same currency. A retired price remains in history. Future offers are eligible on their effective date.
4. In **Use rates**, select a supplier and choose prices and times independently. The shortcut for unpriced rows considers the displayed offer for each standard item when it is at most 90 days old. Choose older prices and custom lines individually. Check the proposed bill totals before applying.

![Review an offer](images/rates.png)

Review the units, part number, material and revision. A stock rate per meter can match a different length of the same section. A custom item uses its category, unit and normalized description. A match cannot verify a vendor’s SKU, tax, shipping, availability or packaging. Prices are never converted across currencies.

## Use one bar for two hands

On [Moving arm practice](arm-work.md), the AB pair uses one 19 mm bar and the BC pair uses one 16 mm bar. Check **Tube lengths → Stock planner** before refreshing **Estimate**. Use the actual material, cross section, supplier number, remaining quantity, unusable length and kerf. Include each shared bar once. Check any basic arm pairs, bridge and brake arm separately.

**Build tools → Fabrication** keeps a record for every physical moving tube. Changing the first joint leaves the raw end unchanged. Use **Print → All arms PDF** to include the cut list, the current rack, job notes and full-size templates. Keep these records private and review the whole rack before reprinting a single part.

## Record actual usage

Use **Estimate → Actuals** for a working estimate. Use **Fabrication → Job costs** when the numbers need to stay with a particular build. These records are independent. The app never copies estimate actuals into a new job or marks fabrication steps complete from a cost entry.

1. Save the drawing. Price the bill, then start a job with the private estimate option checked. An out-of-date draft is skipped. To price an existing setup that has no estimate, refresh the bill first, return to the current saved setup and choose **Attach estimate**. Check all prices before confirming. Each setup can accept one baseline.
2. In **Usage**, choose a bill item. Enter its total so far, including scrap where appropriate. For labor enter 2:15 or 2.25 hours. Time is stored to 0.001 hour, so fractions of an hour can introduce cent-level differences. Rates use two decimal places. Costs round to the nearest cent per line. Use zero for an unused item. Keep unknowns open.
3. Use the planned rate or clear that option and enter a paid rate. Enter a supplier and note. Select **Record total**. A correction replaces the current total on that line. Clearing a total requires a reason. Open **History** for earlier values.
4. Use **Record as planned** for multiple priced open items after reviewing quantities. Hidden rows, held items and existing totals are excluded. The confirmation records those quantities and flags their price as planned.
5. On a recorded item, save a paid rate or time to **Rates** for future review. If the unit cost came from the plan, an hourly operation offers only the measured time. Correct the job total and review any previously saved rates separately.

### Read the breakdown

A complete plan needs all prices. A complete actual needs a total for every included item. Each setup starts with its own empty usage list. An earlier setup can be reviewed without changing it.

| Example | Plan | Actual | Change |
| --- | ---: | ---: | ---: |
| Stock | 1.5 m × 52.00 = 78.00 | 1.6 m × 58.00 = 92.80 | +14.80 |
| Stock allowance | 7.80 | 0.00 | −7.80 |
| Notching | 2.00 h × 96.00 = 192.00 | 2.25 h × 96.00 = 216.00 | +24.00 |
| Total | 277.80 | 308.80 | +31.00 |

The extra stock and time cost 29.20 at planned rates. Paying 6.00 more per meter on 1.6 m adds 9.60. Subtracting the 7.80 allowance already included in the plan leaves **31.00 over plan**. This comparison uses costs before markup or margin.

## Compare two jobs

Choose a reference job or a previous setup. Check the currency, purchased or allocated stock basis and quote scope. **Differences** shows changes on matched rows. **Unmatched** lists items found only on one side, specification changes and repeated custom descriptions that cannot be paired reliably. Full totals include those items. A missing value stays blank.

![Compare two setups](images/jobCompare.png)

Differences are selected minus reference. Record any carried work deliberately on a revised setup. Never add running totals from two setups unless you have accounted for work that spans both.

## Keep the shop records private

Use **Shop backups → Include private shop records** before moving the workshop history to another PC. Review the restore summary. A backup containing this group replaces the local group and saves the previous set. A settings-only backup leaves local records alone. Use RC16 or newer to reopen backups with the new fields.

Drawings do not carry the job ledger. A quotation PDF is a separate, reviewed customer output. CSV files can include supplier costs, shop IDs, receipts and notes. Keep those files and backups private. The MCP tools do not read the record book or sign off physical work. For help with a CSV, share only the rows you choose to disclose.
