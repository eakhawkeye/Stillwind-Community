# Check a wallpaper before sharing

Work on a private local copy. Keep the project, editable layers and original media unchanged. The pinned [creator kit](Creator-1.0.0.md) can carry an entire source texture or passthrough movie into its output. Check **every final file** after the last edit, including separate posters, stills, full-canvas and masked previews. Preparing a copy never grants permission to run or distribute it.

## Obtain the checker

This separate offline tool uses only Node built-ins. Keep it outside the verified creator kit. Use the reviewed Windows x64 Node 24 LTS executable from the kit guide. No npm installation is needed.

Review these two files as text at revision `de887c1e3b087e5e1d4b1b1d529cebdba2eac00f`. After permission to save them, place the original bytes together in a new private folder containing only those two files. Validate both SHA-256 values against an independently trusted record before executing either. Do not run a checker supplied by a wallpaper or pass a project as a tool directory. A hash from the same download channel cannot prove publisher identity.

| File | SHA-256 |
| --- | --- |
| [review.cjs](https://raw.githubusercontent.com/eakhawkeye/Stillwind-Community/de887c1e3b087e5e1d4b1b1d529cebdba2eac00f/publishing/review.cjs) | `3c3999d94f04cf8d5c6bdcebf069dee4c2b2750b6b43900732389e800fc1b237` |
| [media.cjs](https://raw.githubusercontent.com/eakhawkeye/Stillwind-Community/de887c1e3b087e5e1d4b1b1d529cebdba2eac00f/publishing/media.cjs) | `5aa1d7a5b5fab3f70734aece76d2cc7cbba933310a85c151567216a9f0921d46` |

## Inspect locally

After explicit approval, set `$node` and `$checker` to the verified absolute paths of Node and `review.cjs`. Use a private local working directory with your final files. Do not allow other writers during a check.

```powershell
& $node $checker check .\Scene.html
if ($LASTEXITCODE -ne 0) { throw 'Hold the page for review' }
& $node $checker check .\Scene.mp4
if ($LASTEXITCODE -ne 0) { throw 'Hold the movie for review' }
```

**check** is read-only. A zero exit means the supported asset metadata passed. A nonzero exit means **hold**. Never share a failed or partial output. Check filenames, permissions, limits and the original project. Preserve required credits, orientation, color and approved titles. For an approved media title, append `--title "Exact approved title"` to both commands. A different stored title still blocks the file. Review visible HTML titles and identifiers separately.

## Prepare new copies

After reviewing which fields may be removed, choose unused paths under an existing private folder. **prepare** cleans recognized render and encoding fields and verifies the result. It refuses to overwrite files or guess how to remove unfamiliar fields. Recheck both outputs.

```powershell
& $node $checker prepare .\Scene.html .\Reviewed.html
if ($LASTEXITCODE -ne 0) { throw 'Hold the page' }
& $node $checker prepare .\Scene.mp4 .\Reviewed.mp4
if ($LASTEXITCODE -ne 0) { throw 'Hold the movie' }
& $node $checker check .\Reviewed.html
if ($LASTEXITCODE -ne 0) { throw 'Page check failed' }
& $node $checker check .\Reviewed.mp4
if ($LASTEXITCODE -ne 0) { throw 'Movie check failed' }
```

| Supported input | Behavior |
| --- | --- |
| Standalone Classic and Anime HTML | Reads literal base64 textures, masks, posters and movies, including the Anime film block. Does not execute scripts. Companion folders, unknown declarations and unsupported encodings require separate review. |
| PNG | Strips known render fields such as File, Camera, Date and render times. Checks chunk CRCs and keeps pixel data and recognized display chunks. |
| JPEG | Removes a recognized encoder comment. Holds other comments, Exif, ICC and unknown application markers for review. |
| Single-track AVC MP4 | Checks container tags and structure, including passthrough. Clears creation and modification times and known encoder labels while keeping coded samples, timing, orientation matrices and color information. Extra tracks and unsupported boxes require review. |

The limit is 128 MiB per file and 512 embedded assets. Unknown metadata, rights fields and unsupported profiles require review at source. Never remove a notice merely to make the check pass. This is a format-specific metadata check. It cannot inspect arbitrary programs, dynamic data, codec payloads, hidden information in pixels, visible content or filesystem metadata. Examine source code, text, names, artwork and any other files separately. Start from approved originals and rebuild unfamiliar formats with a trusted workflow.

## Decide whether to share

1. Compare the original and cleaned image dimensions, orientation, colors and decoded pixels. For each movie verify silent video, dimensions, frame timing, loop length and the last-to-first join. Rebuild from approved sources if anything changed unexpectedly.
2. Run [Stillwind static inspection](HTML-security-v1.md) on the final HTML. Record the new package digest. Any changed package requires fresh review. Never transfer an approval or open unfamiliar HTML in a browser. Standard development builds keep external playback inactive.
3. Separately confirm authorship, source licenses, permitted distribution and promotional use, credits, title and any required disclosures. Keep distribution on hold until the relevant owner grants approval.
4. The local JSON output lists file and asset digests, sizes or counts, change status and pending decisions. File SHA-256 and Stillwind package digest are different identifiers. Use neutral IDs in a review record. Keep local paths, metadata values, prompts and artwork private. Nothing is uploaded.

Maintainers can run [the synthetic media tests](../tests/publishing-media.cjs) using `node tests/publishing-media.cjs` from a reviewed Community checkout. Add `--tools` after verified toolchain setup to test decoded comparisons, passthrough and actual exported media.
