# Update Velodraft on Windows

[Windows releases](https://github.com/RedOctober357/velodraft/releases) · [Changes by version](../CHANGELOG.md) · [Workshop backups](framebuilders-guide.md#topic-backup) · [AI connection](connect-ai.md)

## Which version do I have?

Press **Ctrl+,** to open Settings. Look for the version near **What’s new**.

**RC21 or earlier** needs a one-time manual update. Download the latest Windows x64 ZIP and use **Extract All** into a fresh, empty folder. Leave the old folder intact. Open **Velodraft.exe** in the new folder. Verify a familiar bike and your shop settings. If your AI app points to the previous folder, change its command to the new **velodraft-mcp.exe** and restart the AI app.

**RC22 or later** includes App updates. Keep the whole extracted folder together, including **Velodraft.update.json**. A shortcut to **Velodraft.exe** keeps working across in-place updates. If you use several copies, only the folder you opened gets updated.

[Feedback notes and private receipts](feedback.md) live in the Windows profile. Installing a newer package leaves them in place. Close or save any unfinished note first. Feedback status checks are independent and start off. The maintainer checks the public release before assigning a released fix to a report.

## See what changed at startup

Velodraft checks GitHub in the background each time you open the editor. A **Velodraft update available** pop-up appears only if a newer Windows release is available on your channel. The pop-up waits while you’re editing a field, recovering a drawing or using another dialog. From 1.3.1 onward it also waits until you leave **Frame Bags**. Velodraft stays quiet when you’re current or offline. If the check fails, it tries once more when Windows reconnects. The first relaunch after installing an update skips the check.

Review the new version, your installed version, the download size and **What’s new**. **GitHub releases** opens the full notes. Choose **Later** or press **Esc** to dismiss the pop-up until your next launch. To get back to it sooner, open **Settings → App updates**. **Download & verify** starts the download. **Install & restart** is a separate choice.

![Preview of the 1.6.0 update prompt with Later and Download & verify buttons](images/update-prompt.png)

*Preview of the 1.6.0 offer for a builder running 1.5.0. The download begins only when you choose Download & verify.*

To turn automatic checks off, open **Settings → App updates** and switch off **Check for updates at startup**. You can still check manually or install from a signed ZIP. If you use RC22 or RC23, check once manually to get the current stable release.

## Install a newer release

1. Open **Settings → App updates**. You can also press **Ctrl+K**, type *check for updates* and choose **App updates**.
2. Choose **Check for updates**. Preview builds look for newer release candidates and stable versions. Stable builds look for newer stable versions.
3. If a release appears, choose **Download & verify**. Close the panel to keep working and reopen it to check progress. The new version runs a startup test with a temporary profile.
4. Review pending AI proposals. Save your changes if prompted. If you have an imported working copy that you want reopened, save it as a .velo first.
5. Choose **Install & restart**. Leave the window open while Velodraft backs up the current package and starts the replacement. The current saved .velo reopens. Sharing is off in the new window. Restart your AI app to reload the tools.

![App updates showing the installed version and choices](images/updates.png)

**Later** keeps a verified package available during this session. **Discard download** removes the staged package. Closing Velodraft before installation leaves your current version in place. Startup checks only fetch release details. You decide when to download and when to install.

## Updating to 1.6.0

Save the open bike, then choose **Download & verify → Install & restart** from the startup prompt or **Settings → App updates → Check for updates**. Check for **v1.6.0** beside Feedback. Restart any AI app using the old server. Existing drawings retain their previous reader requirement until you add something a previous release cannot preserve.

**Sharing with someone on an older release?** Keep an untouched copy. The first saved 3D dimension, attached suspension yoke or dedicated tandem fabrication settings use drawing format 16. This also applies to new tandem brace or lateral landing settings. The editor calculates the minimum version from the contents on save. Removing the last such setting restores the earlier requirement if there are no other new features. Never change the version number by hand.

**What stays separate?** Table inspections are local to the saved drawing on this PC. Export CSV and PDF for another builder. Keep the protected-end trial sheet with the tube and the original master separate from the trial. A standard packet describes the full tube. Print the dedicated tandem packet from **Geometry → Tandem layout → Fabrication → Shop files**. Save X3 observations with **Save check kit** before closing a study.

[Try the five workshop bikes](workshop-practice.md) · [Release checks](reviews/1.6.0.md)

## Updating to 1.5.0

Save the bike. On the startup offer, choose **Download & verify** then **Install & restart**. You can also use **Settings → App updates → Check for updates**. Look for **v1.5.0** beside Feedback. Restart a running MCP client to load the new server.

**Components → Fork → Fork arch** starts on **Auto**. Existing FOX 32 SC and TC drawings keep their reverse arch. Set **Rear** for a custom reverse-arch fork, or **Front** for an arch ahead of the lowers. Rigid and inverted forks have no lower arch. On frames without a BB, Fit and the rider sheet now use seated ground reach.

**Printed a packet before updating?** Open **Print packet → Reprint changes → On this PC** with the same bike and saved packet. For example, upgrading Pine Ridge 29 from 1.4.2 marks Frame dimensions, Build specification and Rider position for replacement. The cover and bench checklist accompany them. Your list depends on the bike and the version used to print it.

Existing Strato offsets stay put when you open the file. Check **BB to shoulder** before changing the shell. With **Follow BB OD** enabled, the next change to outside diameter replaces the saved F using a fixed 38.1 mm reference. If you already included an allowance in X or need a special position, disable tracking first. Confirm both B ends and refresh the affected shop sheets.

[Start a kids’ bike, inspect a yoke or compare cut lists](starters-and-workshop.md) · [Release checks](reviews/1.5.0.md)

## Updating to 1.4.2

Save the bike. From 1.4.1 use **Settings → App updates → Check for updates → Download & verify → Install & restart**. Confirm **v1.4.2** beside Feedback. Restart any AI client that still has the previous local server open.

On existing bikes, open [Frame → Yokes](custom-hardware.md#set-the-yoke-bb-offset) and read **BB to shoulder** first. Existing offsets are preserved, even zero. If the shoulder is already in the right place, leave it there. To move it, enter the desired value of F. In 1.4.1 this field was **F · front to BB** in the yoke dimensions. In 1.4.2 the T47 starting offset was +6.35 mm and BSA started at zero. The [1.5.0 rule](#updating-to-150) uses the actual outside diameter instead. Recheck both stay ends and reprint affected sheets after editing.

## Updating to 1.4.1

Save the open bike first. From 1.4.0 use **Settings → App updates → Download & verify → Install & restart**. Check for **v1.4.1** beside Feedback. Reconnect any AI client still using the older local server.

On a saved Sidewinder bike, check the [BB seat and plug axis](custom-hardware.md#fit-a-sidewinder-to-the-bb) before reusing a printout. Opening a copy keeps its shoulder positions and explicit axis measurements. A stock plug now stays square to the spindle. A misaligned stay may gain a hold. Selecting a new preset loads new reference dimensions. Keep an original copy, update both editors before sharing a measured BB cut and regenerate the affected drawings.

## Updating to 1.4.0

From 1.3.2, save any open project and finish or cancel unsent edits. Use the startup offer or **Settings → App updates**. Choose **Download & verify**, then **Install & restart**. Confirm **v1.4.0** beside Feedback. Restart an AI client that has kept its old server running and check the server version.

Existing projects open with the same geometry. Bags use Packed mode and no added contents until you enter weights. New cable depth, lower-leg tracking, length allowances, stored loadouts, contents, mirrored straps or an attachment gap can require **drawing format 15**. Before sharing with someone on an older app, keep a copy of the original and ask them to update. Paint masks, size rules and tandem layout also need the new editor for full display. [Compatibility checks](reviews/compatibility-14.md).

Local saved measurement sets stay with this PC. Reopen the matching saved file with the same frame revision, dimensions and fixture. Check both ends of any changed tube before regenerating a packet. Previously issued packets keep their original data.

## Updating from 1.3.1 to 1.3.2

Save the bike. Leave **Frame Bags** and use **Settings → App updates → Check for updates → Download & verify → Install & restart**. Confirm **v1.3.2** next to **Feedback**. Your projects and bag library use the same format as 1.3.1.

Reopen a bag and select **Attachments**. Explicit positions stay in place. [Repair a stacked strap](bag-designer.md#fix-an-overlap-in-a-saved-bag) by selecting its group and choosing **Move to open space**. Review suggested positions if multiple bags share a tube. Check and reprint any affected maker sheets. Installed boss rows stay put. See the [1.3.2 release checks](reviews/1.3.2.md).

## Updating from 1.3.0 to 1.3.1

Save the open bike. Choose **Settings → App updates → Check for updates** or use the startup offer. Choose **Download & verify**, then restart from the updater. Check the version beside **Feedback** on the bottom bar. The upgrade keeps designs, shop settings and **My bags** in their existing locations. Restart a connected AI app so it reads the new server schema.

Open **Frame Bags** below **Fork builder** or right-click a bag in the 2D drawing. The bundled **Bag designer practice** now includes a sloped lid on **Divide**. Try **Side profile** there.

An optional side profile or sewn piping requires format **14**, even on a disabled bag. A saved library copy with these details also needs an editor that understands them. A uniform panel without piping can still use format **13**. If a maker uses the older app, save a separate original before adding those features or send the maker PDF and projections.

## Updating from 1.2.0 to 1.3.0

Use the startup offer or **Settings → App updates**. Save a separate copy before editing a bike you need to open in an older version. The [inch/mm preference](units.md) lives on this PC. Set **Decimal places** in Settings. A saved drawing preference is retained. New profiles start at two places. Changing the display keeps your original measurements. The updater leaves the [My bags library](bag-designer.md#keep-a-bag-for-later) in your Windows profile.

Older preset bags continue to open. Custom panel points, explicit zipper layouts, fabric, artwork and other extended bag features can require project format 13. A project using only the earlier bag presets can remain at format 12. Older apps reject newer formats. Keep the original if you expect to go back. An app backup and a project backup serve different purposes.

If you connect an AI assistant, restart the client after the update and check for **64 tools**, including `preview_bag_bosses`. All machine-readable lengths remain in mm.

## Updating from 1.1.2 to 1.2.0

Save a separate copy before using new project features on a bike you plan to open with an older editor. Extra tubes, bags, cargo mock-ups and extended accessory settings can require project version 12. The Windows app version is shown next to Feedback in the status bar.

Your existing stay points and draft hoods are preserved. For an older slider, open **Frame → Dropouts** and [preview the updated preset](rear-hardware.md#review-an-older-dropout). Review both sides before applying and reprint affected sheets after changing the fit. If you keep your original measurements, the revised drawing alone does not require new prints.

When a saved packet predates 1.2.0, **Reprint changes** may flag **Build specification** and **Cut list** even on an unchanged bike. The specification added saddle width and the cut list changed how its heading is drawn. A new page code alone doesn’t tell you whether a tube dimension changed. Compare the sheet with your earlier packet.

New [feedback](feedback.md) starts with AI review allowed. Clear the checkbox before sending for human review only. Reports you already sent or queued retain their original choice.

## Updating from 1.1.1 to 1.1.2

**Stays** moved from Workshop to Design, directly below **Frame**. In **Stays → Installed**, check the [dropout landing](rear-hardware.md#check-the-stay-landing) from the side or above. A preset preview leaves your measurements and print status untouched. Check any older single-end wrap against the intended end and receiver. A missing end could previously substitute the opposite wrap. [Print a fresh sheet](rear-hardware.md#print-the-correct-miter) if the label is wrong or unclear. New labels can change page codes, orientation or scale-check sheets even when the contour is unchanged. Refresh the Stay Slayer pages for the updated cutter diagram and saw labels.

## Updating from 1.1.0 to 1.1.1

The new hardware views are display aids. Installing the update by itself does not change cuts or require a reprint. Applying a different part, moving a landing or adjusting a bend can affect shop sheets. Check the packet after those edits.

## Print history in 1.1.0

A previous packet can be present even if **Reprint changes** lists replacements. Ends with two passes now use labels such as **A1** and **A2** on the mill sheet, matching Shop floor. After upgrading the Pine Ridge 29 example from 1.0.1, the default 25-sheet packet keeps 22 pages and replaces the cover, checklist and down tube mill sheet. Other designs and saved layouts can vary. Check the old cover code, then compare each page code before keeping a sheet.

## Recover from a restart timeout

If you saw **Update paused** and **The previous app was restored**, the installer rolled back to the working copy. Version 1.0.1 fixes a Windows startup timeout affecting updates from RC22, RC23 and 1.0.0.

1. Save the drawing as a .velo file. Keep the original app folder, app backups and Windows profile.
2. If **Update paused** is still open, choose **Try again**. Otherwise open **Settings → App updates → Check for updates**. Confirm the new version is **1.0.1 or later**. If you already have a 1.0.0 ZIP, use a fresh download.
3. Choose **Download & verify**, then **Install & restart**. Leave the window open. The old editor may pause briefly during this one update. The replacement checks the saved bike in a hidden window and opens it in your usual profile, including your print references.
4. Verify the installed version under **Settings**. Reopen your AI client if you use the design tools.

If the same message returns, close other copies after saving their work. Use **Extract All** on the [latest Windows ZIP](https://github.com/RedOctober357/velodraft/releases/latest) in a **new empty folder**. Open the new **Velodraft.exe** and open your saved bike. Keep the original folder until you have checked your work. Include the old and new version, the message and whether a drawing was open in a [private report](feedback.md).

If the message says restoration could not finish, use the verified backup location shown in the message. Avoid installing over a partially restored folder.

## Using a downloaded ZIP

Download both files from the same [GitHub release](https://github.com/RedOctober357/velodraft/releases). Keep their original names in the same local folder.

- `Velodraft-<version>-Windows-x64.zip`
- `Velodraft-<version>-Windows-x64.zip.sig`

In **App updates**, choose **Install from ZIP…** and pick the ZIP. Leave the signature beside it. You still decide when to restart. The optional `.sha256` checksum is separate from the signature. This method works without a network connection on the destination PC.

## Files and recovery

- **Your work.** Velodraft replaces only package files authenticated by the release inventory. It checks the existing copies before staging and again at installation. An unexpected filename collision, a changed example or a missing managed file stops the update. Unrelated files and retired package files remain in place.
- **Your settings.** Shop records, previous saves, local component data, drafts and AI projects are separate from the app package. Keep normal backups of project files and use **Shop backups** for workshop data. The app backup covers program files only.
- **Your previous version.** Choose **App backups** to open `%LOCALAPPDATA%\Velodraft\App backups`. Each completed backup has its own **Velodraft.exe**. Run it there if needed. A previously running process may leave an additional `.previous` file. Leave that file alone. Under a custom data directory, look for **App backups** in that directory instead.
- **A failed update.** If a file swap fails or the new editor cannot confirm startup, the installer attempts to restore the previous package. A last-second conflict can prevent full restoration. Read the message for the verified backup location. If a power interruption leaves a mixed installation, keep the folder and open the backup or extract a fresh release separately. Save any personal edits before moving files.
- **A changed example.** Keep your edited copy. Extract into a fresh folder if the installed package no longer matches its inventory. Avoid overwriting shipped examples with active builds.
- **A file is busy.** Close other copies of the app and any viewer using its PDFs. Try again. For a read-only, linked or cloud-placeholder directory, extract the ZIP into a writable local folder.
- **An older app cannot read a newer design.** Open it with the version that created the file or a newer one. For example, a tabulated stem center requires RC22. Opening an old app is separate from reverting project changes.

## What gets checked?

With startup checks enabled, the updater requests public release details from GitHub at launch. It also contacts GitHub for a manual check or a requested download. The request includes no project data, filenames, settings, API token or machine identifier. A local update reads the selected ZIP and signature. Version and platform checks reject older or unrelated archives.

The updater verifies a detached P-256 signature over the ZIP before unpacking. It also verifies the signed inventory, allowed paths, sizes and SHA-256 digests, then tests the staged application. The ZIP signature protects future in-app updates. Windows Authenticode signing for the executables is a separate step. These executables have no Windows publisher certificate.

## Checking the practice templates

With Python, pypdf and ezdxf installed, run `python tests/check_bag_templates.py PATH-TO-WINDOWS-ZIP` from the repository. It reads Juniper’s actual Letter and A4 PDF paths and checks dimensions, overlap and scale bars. The [1.3.1 release checks](reviews/1.3.1.md) cover signed upgrades, file retention and comparisons between the two outlines, station measurements and 3D envelope. See the [1.3.0 review](reviews/1.3.0.md) for the original bag editor and export checks.

## Building and testing releases

For the maintainer, the [Windows build](../README.md#development) is unsigned by default. The official signing step uses the current user's matching Windows CNG key and the [pinned public key](../packaging/update-public-key.txt). The private key stays outside the repository. Keep an encrypted recovery plan for that key. Changing the public key alone will strand existing installations. Forks should use their own publisher key and release feed.

1. Build from a reviewed release commit using locked dependencies. Run `npm test` and the MCP smoke test. Confirm the package version matches the release history.
2. On the release host with PowerShell 7 and the matching key, use `python packaging/windows.py --sign-update --out dist/Velodraft-<version>-Windows-x64.zip`, substituting the actual version. The script verifies each signature as it signs. Use the exact filename and keep the matching `.zip.sig`.
3. In PowerShell, set `$env:VELODRAFT_TEST_ZIP` to the full ZIP path. Run `cargo test --locked --bin velodraft packaged_update -- --ignored --nocapture`. This verifies an isolated install, startup and backup against the pinned public key.
   To create the two optional practice GLBs from an extracted release, run `node packaging/assembly-samples.mjs "path/to/Example designs" "new-folder"` against the same local release build. This exercises **Save GLB** and checks the parts, normals, mesh bounds and mounting rows.

   To check the real signed versions without using the active desktop, also set `$env:VELODRAFT_PREVIOUS_ZIP` to the earlier Windows ZIP. Keep both `.zip.sig` files next to their ZIPs. Run `cargo test --locked --bin velodraft signed_previous_update -- --ignored --nocapture`. It installs both packages in a temporary directory, forces a restart failure, checks restoration, retries, waits for the hidden editor, and compares personal files and backups. The interactive test below separately covers the on-screen controls.
4. From the repository root, run `python tests/windows-upgrade/run.py PREVIOUS.zip NEW.zip` with the actual filenames and both matching `.zip.sig` files. Start with the previous stable release, then repeat with RC23 and RC22. This [Windows integration test](../tests/windows-upgrade/run.py) needs PowerShell 7.2+, WebView2 and an interactive Windows session. It opens the signed builds on a separate test desktop, without switching away from your workspace. The two editors share a disposable profile. It saves a packet, changes the print history preference, clicks the real update controls and verifies the open drawing, print reference, installed files, previous backup and personal files. The isolated startup test in step 3 cannot detect a blocked handoff between two running editors.
5. Publish a GitHub release tagged `v<version>` with the ZIP with its notices, signature, checksum, matching STEP source archive and guides. Keep incomplete releases as drafts. Confirm the uploaded assets match the local digests. Put a short bulleted **What’s new** section above installation instructions. The updater shows up to eight plain text highlights for the offered version.
6. Run `cargo test --locked --bin velodraft published_update -- --ignored --nocapture` against the newest release. This downloads the public ZIP and signature, verifies the digest and repeats the temporary installation. Repeat step 4 with `--online` to test the public **Check for updates** path against the same expected ZIP. These release tests never select the user's real app directory.
7. Run `python tests/windows-upgrade/run.py PREVIOUS.zip NEW.zip --startup` with the preceding stable release and the current public release. It checks the automatic offer and changelog, chooses **Later**, saves a workshop packet, opens the app again and installs from the second offer. It verifies the original files before restarting and checks the exact replacement pages, saved bike, preferences, personal files and backup after the update.
