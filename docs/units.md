# Switch between inches and millimeters

Choose **mm** or **in** at the top of the inspector. Velodraft remembers the choice on this PC. Use **Ctrl+,** to find the same choice in Settings. When the inspector is hidden, look in the status bar. Measuring tools have their own shortcut to the same preference.

## Choose the number of decimal places

Open **Settings → Drawing → Decimal places** or use the same control in **Drawing**. Choose **0**, **1**, **2**, **3** or **4**. New profiles start at **2**. An existing saved drawing preference carries forward. For example, a 376 mm bag appears as **14.80 in** at two places and **14.8031 in** at four.

![Change units and decimal places together in Settings](images/length-settings.png)

Clicking through a rounded box keeps its exact underlying value. Deliberately typing a replacement sets a new value, even when the rounded text looks the same. Use more places when distinguishing small clearances or similar tooling. A coarse label can show zero for a nonzero value. Supplier names and nominal saw sizes may use their original precision.

Try **Tube lengths**, a stay bend, a jig setting, a hole saw or **Components → Bags**. Switch units while the tool stays open. Click back to mm at any time. A display change leaves the saved dimensions, preset, undo history and setup geometry intact.

![The same inch control is available while specifying the ends of a zipper](images/bag-inches.png)

## Type a dimension in either unit

A normal length box interprets an unmarked number in its displayed unit. Press **Enter** or leave the field to apply. Press **Esc** while editing to cancel. You can give a single entry a different unit.

| Enter | The length you set |
| --- | --- |
| `1 1/8"` or `1 1/8 in` | 28.575 mm |
| `3/4 in` | 19.05 mm |
| `35 mm` | 35 mm, about 1.378 in |
| `2.5` | 2.5 mm in metric mode or 63.5 mm in inch mode |

Use a space between the whole number and fraction. Enter one unit per expression. A second suffix such as `1 in + 3 mm` is rejected. A rounded inch display is for reading. Switching units repeatedly keeps the stored value.

## Which files change?

- **Bag maker drawings** use the selected unit. In **Bag layout → Export**, override **Maker PDF units** and **Decimal places** for a particular recipient. The sheet footer shows the rounding increment. Workshop packet bag drawings use the app preference.
- **1:1 paper templates** stay actual size. Print at 100%, disable page fitting and measure the 100 mm check line (about 3.937 in). Do this on the printout before transferring any marks.
- **Shop drawings, machining records, supplier dimensions and checks** retain their stated units. A catalog item like a 29-inch wheel keeps its name. Angles, grams, liters, percentages and tooth counts keep their own units.
- **Projects and the AI connection** use millimeters for lengths. **STEP**, **DXF** and bag **SVG** use mm. Choose mm when importing the unitless **STL**. **GLB** stores meters.

[Bag designer](bag-designer.md) · [Workshop guide](framebuilders-guide.md) · [Input reference](design-inputs.md)
