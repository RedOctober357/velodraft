# Working on Velodraft

## Report a problem

For a reproducible issue without private data, open a [GitHub issue](https://github.com/RedOctober357/velodraft/issues). Include the app version, where you were in the editor, steps to repeat, expected result and what happened. Use a sample bike where possible.

For a customer drawing, private note or screenshot use the app's [feedback workflow](docs/feedback.md). Crop or remove identifying details before sending. Choose the review permissions for that report. Keep private receipts, report contents and shop files out of public issues and pull requests.

## Propose a change

1. Check the [roadmap](docs/roadmap.md) and open pull requests. Agree on the builder's task and an example that shows when it works.
2. Start a short branch from the target branch. Use a focused pull request for one workflow. For a planned release, target the matching `feat/major.minor` branch. Target `main` for an independent fix.
3. Include the example as an automated check where possible. Run the relevant tests in the repository and describe any gaps. A screenshot can help explain a UI change. Geometry changes need numerical checks.
4. Update the guide and AI reference when a command, field, default or calculation changes. Keep private customer names, licensed drawings and local paths out of examples.
5. Record independent review findings, fixes and deferred work before merging.

## Release a version

Open a draft release pull request from the version branch into `main`. Link the smaller pull requests from it. List what changed on screen, what is held back, compatibility, independent review and the combined test results. Keep the release in draft until those checks pass. Close the linked public tasks when their fixes land. Mark private feedback as released only after the matching public version can be downloaded.

Build the Windows package from the reviewed revision. Verify updater signatures, hashes, restart behavior, preserved projects and the generated guides. Check the public downloads again after publishing. The [update guide](docs/updates.md) describes the user workflow and recovery options.
