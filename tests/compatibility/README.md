# Stillwind HTML compatibility cases

[Read the test data and expected rule IDs](cases.json) without downloading or running anything. The cases target `sw-html-1`. A `review` result only means the snapshot is eligible for a separate decision. None of these checks approves a file or demonstrates runtime containment.

## Run on Windows

Use a reviewed copy of this repository, its matching creator skill, a supported Node installation and a trusted local Stillwind executable that supports `--inspect-html`. Open a terminal in this folder. Replace the example path with the full path to that executable.

```text
node run.cjs "C:\Apps\Stillwind\Stillwind.exe"
```

The core suite creates disposable packages and a tiny Classic wallpaper. For each package it compares the complete report, policy and exit code of the desktop checker with the creator's `inspect.cjs` result. The creator delegates HTML inspection to the same desktop executable. The independent expectations in `cases.json` check the status and exact set of severity and rule ID pairs. Repeated `DATA-01` entries count separate declarations.

- Check implicit and explicit heads, valid and invalid Audio declarations, inline code, nested module and stylesheet paths, a literal local GET, embedded PNG data, UTF-8 and browser storage notices.
- Confirm that ignored files appear in the inventory with zero served bytes. Changing an ignored note must preserve the digest. Editing a served module must change it.
- Require the expected rejection or incomplete result for unsupported and missing dependencies, a form, unresolved script input and ambiguous syntax. The external URL uses the reserved `.invalid` domain as inert text.
- Compare the exact 2 MiB parsed source and 12-level folder limits with the first disallowed value.

## Full suite

After separately reviewing and configuring the pinned creator tools, run the following command. Allow space for a 128 MiB test package and for the desktop checker to inspect it.

```text
node run.cjs "C:\Apps\Stillwind\Stillwind.exe" --full
```

This also tests 512 versus 513 ignored entries and exactly 128 MiB versus one byte over across a page and its asset. The size-only asset uses an ISO media type header and padding. It has no playable frames. The actual Anime and hybrid builders use a separate, locally generated one-second silent color clip from the configured FFmpeg. No browser, scene code, media device, provider or payment is involved.

A missing checker, unexpected policy, timeout, report mismatch or missing full-suite dependency fails the run. Never open a failed fixture in a browser. Inspect the reported rule and compare it with the matching version of the specification.
