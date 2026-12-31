# Stillwind HTML security specification v1

**Inspection policy** `sw-html-1` · **Approval policy** `review-1/sw-html-1` · **Creator kit** 1.0.0

An HTML wallpaper is executable code. **Never open unfamiliar HTML in a browser to check it.** Leave it inactive and choose a trusted silent MP4 if you cannot verify the code and its source.

The standard Windows development build can inspect external HTML. **External HTML playback remains disabled** pending independent checks of browser isolation. The exact bundled Tidal Glass scene can play. A clean report, a creator receipt or a saved approval cannot enable external playback.

## Check a wallpaper without running it

With a trusted compatible build, choose **Library → Add files** and read the native review. Reopen it from the Library item menu or **Wallpaper Settings → HTML playback**. For a report without adding anything, run this from the verified application directory in PowerShell. Replace the example path with the absolute path to your scene.

```powershell
.\Stillwind.exe --inspect-html 'C:\Scenes\Coast.html' | Out-String
$LASTEXITCODE
```

Inspection reads files locally without running the page, starting a renderer, uploading files, recording audio or granting access. A mapped drive still reads from its share. Never use a checker supplied with a wallpaper. Treat filenames and report text as data. Check the policy, origin, changes, inventory and findings. A missing Windows download marker says nothing about who made the file.

| JSON status | Exit | Decision |
| --- | ---: | --- |
| `review` | 0 | Check warnings and the source yourself. Inspection can miss behavior. Only approve trusted code where playback is available. |
| `blocked` | 1 | Keep inactive. The package or a detected capability violates the rules. |
| `incomplete` | 2 | Keep inactive. Repair the package, simplify the code or obtain a compatible checker. |

Treat an absent or inconsistent report as incomplete. A saved approval cannot override a blocked or incomplete result.

### What the user controls

- **No, keep inactive** is the default. **Skip remaining** stops a batch review. **Remove link** leaves originals on disk.
- On builds that allow approval, scripts can run in **preview, rendered thumbnails, playback, playlists, profiles and automatic startup at sign-in**. Merely inspecting the package or reading an embedded poster does not execute the page.
- **Wallpaper Settings → HTML playback → Revoke approval** stops the external scene on every display and removes its playback and Audio grants. **Forget scene** also removes its cached poster and saved H settings for that path.
- **Settings → General → Media only** stops all HTML, including bundled scenes, and clears Audio grants. Library links and HTML approvals remain. Turning it off can resume eligible scenes. To recover before restoration, exit Stillwind from the tray and start **Stillwind - Media only** or run `Stillwind.exe --media-only`.
- **Settings → Tools → Reset wallpaper permissions** enables Media only and clears all HTML approvals, Audio grants and output defaults. It retains assignments, H settings and posters. Uninstalling alone can leave user data in place.

## Compatibility and evidence

Match the policy in the report, even when two players show the same version number. The [shared compatibility cases](../tests/compatibility/) contain the expected statuses and rule IDs. They use benign local files and compare the desktop report with the [creator kit](Stillwind-skill.md) inspection command, which calls the desktop checker. No private repository access is needed to read the cases. Running the desktop comparison requires a trusted Windows build with this policy.

| Player or check | Creator input | Tested scope or limitation |
| --- | --- | --- |
| Windows x64 1.8.4 development build with `sw-html-1` | Kit 1.0.0 | All 29 static comparisons passed, including implicit heads, nested assets, ignored entries, size boundaries, declarations and unsupported dependencies. |
| Same standard development build | External HTML, including kit output | External playback stays inactive. Use the trusted silent movie. Tests of controlled fixtures in a diagnostic build do not enable public playback. |
| Released 1.8.4 and older builds | Any kit | These builds predate the checker. Do not assume these safeguards or use an older player to check HTML. |
| Missing or incompatible checker | Kit 1.0.0 | The creator inspection command returns `incomplete` with `TOOL-01`. Keep the scene inactive. |

The full suite generated and inspected three real kit outputs. All three returned `review` with storage information (`DATA-02`) and a runtime media warning (`DEP-04`). The Classic sample declared levels, Anime declared neither signal, and hybrid declared levels and bands. The reports included one `DATA-01` notice for each declared signal. The suite ran no wallpaper scripts.

See [Windows download verification](Verify-download.md) for distribution status. These comparisons do not verify the installer or browser isolation.

## Package requirements

**Must** and **must not** are requirements for authors. **Should** marks a recommendation. The inspection and runtime sections describe which checks Stillwind actually makes.

A package must have one UTF-8 `.html` or `.htm` entry page. Optional companion files belong under a sibling folder formed by replacing the extension with `.assets`.

```text
Coast.html
Coast.assets/
  main.mjs
  lib/
    paint.mjs
  sky.webp
```

The page can load `<script type="module" src="Coast.assets/main.mjs"></script>`. In that module, use `import { paint } from './lib/paint.mjs'`. A page-relative read can use `fetch('Coast.assets/sky.webp')`.

| Kind | Allowed companion extensions |
| --- | --- |
| Code and styles | `.js`, `.mjs`, `.css` |
| Data and shader source | `.json`, `.glsl` |
| Images and fonts | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.woff2` |
| Muted video | `.mp4`, `.webm` |

- Text must be strict UTF-8 without NUL bytes. Binary signatures must match their declared types. Use ordinary, readable files on a local or mapped Windows drive. Raw UNC paths, reserved or ambiguous names, trailing dots or spaces, hard links, symbolic links and junctions are refused. Names must be unique under Unicode NFC normalization and case-insensitive comparison.
- Use literal relative file URLs up to 4,096 characters with forward slashes, exact filename case and URL-encoded special characters. Do not use drive paths, leading slashes, schemes, encoded separators, remote dependencies or files outside the snapshot. Modules must use relative imports beginning with `./` or `../` and resolve inside the package. CSS imports and URLs resolve relative to the stylesheet.
- Inline JavaScript, module scripts and CSS are supported. For local requests use a single literal argument to `fetch`, resolved against the page. Only GET of an exact file in this reviewed snapshot is served. No other HTML page is served. Unsupported files are inventoried as ignored and cannot satisfy dependencies.
- For embedded resources use contiguous base64 with matching `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `video/mp4`, `video/webm` or `font/woff2` MIME types. The kit writes base64 MP4 bytes inside `<script type="text/plain" id="film">…</script>`.
- The runtime policy permits `data:` for images, media and fonts, and `blob:` for images and media only. Authors must create blobs from local content only. Neither scheme is for scripts, stylesheets, frames, workers, navigation or fetch targets. A recognized runtime media assignment can still produce a warning.

### Limits

| Resource | Limit and consequence |
| --- | --- |
| Page and all served assets | 128 MiB combined, including base64 text and unused supported files. Ignored bytes do not count. |
| Asset tree | 512 entries including directories and ignored files, up to 12 directory levels below the asset root. |
| Parsed HTML, JavaScript and CSS | 2 MiB per source and 4 MiB total after recognized inline base64 media is compacted for analysis. The original bytes count toward the package limit. |
| Nesting | HTML parser depth 128, CSS nesting 64, JavaScript syntax tree depth 160. Inspection limits embedded markup to six nested levels and parses at most 128 markup fragments including the document. |
| Inspection work | The scan checks a 500,000-step budget and five elapsed seconds. The worker has 768 MiB, six CPU seconds and eight elapsed seconds. The surrounding read has ten seconds. Complexity or timeout can leave inspection incomplete. |
| Declared image dimensions | At most 65,535 pixels per edge, 100 million pixels per image and 256 million combined. Above 64 million combined the checker warns about estimated RGBA memory. Animation frames, video and GPU copies can add more. |
| Embedded gallery poster | Use a JPEG or PNG data URL on the video. Above 40 million pixels or 12 MiB of base64, Stillwind skips native gallery decoding. Inspection counts the image before approval. |

## Static findings

The checker examines parsed markup, inline code, supported local scripts and styles, including unused files. It checks image headers without fully decoding the media. A finding gives its severity, relative source, line, column, reason and suggested repair. Zero indicates an unknown position. The report can omit repeated findings and positions may be approximate.

| Rule IDs | Meaning |
| --- | --- |
| `PKG-01` | Blocked path or link. An invalid command line can also produce this rule with status `incomplete`. |
| `PKG-02`, `PKG-03`, `PKG-04` | Blocked type or encoding, size or tree limit, or ambiguous name, respectively. |
| `PKG-05`, `SCAN-01`, `SCAN-02` | Incomplete read, interrupted or excessive inspection work, or excessive text or nesting. |
| `HTML-01`, `CSS-01`, `JS-01`, `JS-02` | Incomplete analysis of markup, styles, dynamic behavior or script syntax. Generated code, unresolved imports and computed request targets can prevent review. |
| `CAP-01` | Blocked capability, such as navigation, forms, browser connection hints, WebSocket, WebRTC, XMLHttpRequest, workers, device access or native messaging. |
| `DEP-01`, `DEP-02`, `DEP-03` | Blocked out-of-package URL, missing or mismatched local resource, or invalid embedded media. |
| `DEP-04`, `COST-02`, `COST-03` | Warnings for runtime media selection, estimated image cost or an oversized gallery poster. |
| `COST-01` | Blocked image with unverifiable or excessive dimensions. |
| `DATA-01`, `DATA-02` | Audio declaration information or warning, and browser storage information. Neither grants permission. |

## Runtime boundaries and author commitments

**Host enforcement.** Stillwind serves the captured bytes under a scene-specific local origin. It rechecks files at approval and fresh load. Approval is scoped to the canonical path, the digest of the page and served asset names and bytes, and the review policy. A change requires a new review. A running document reloads its existing snapshot. Revoke approval to stop it immediately.

The wallpaper controller is muted. The player restricts navigation and resource requests, denies browser permission prompts, frames, popups, downloads and external application launches, and disables host objects and native messaging. The Library uses its own profile. Every HTML view, including a poster, preview or shared span, has a separate InPrivate profile. Stillwind clears site data and cache before reuse. Storage can exist during playback. These controls do not erase earlier profiles or copies made elsewhere.

**Author obligations.** A wallpaper must work offline. It must not collect or transmit personal data, use remote services, launch applications, create workers or frames, submit forms, download files, generate executable code, request native commands or access devices, the clipboard, the microphone, camera or screen. Store only non-sensitive preferences. Static analysis cannot prove these promises. Use one animation loop, handle pause and resize, and respect `window.swRenderSize?.(width, height)` when available. Bound work after sleep. Sustained overload can reduce detail or stop the player.

### H controls and Properties

**H Controls** sends a keydown with key `h` to the preview. Authors should toggle a hidden control panel, use stable names and save only the user's settings. Handle unavailable storage. Use `window.swPreference?.(key) ?? key` for local preference keys. Do not depend on shared browser storage across views.

Register initialized controls once with `window.swRegisterProperties?.(1, items)`. Each item supplies `key`, `label`, `element` and `initial`. Bind range controls to `input`, checkboxes and single selects to `change`. Use 1–16 unique keys, starting with an ASCII letter and continuing with ASCII letters, digits, hyphens or underscores, up to 32 characters. Use 1–16 unique choices. Labels and choices must be nonblank, at most 64 characters, without control characters or an opening brace. Choices cannot begin with `--`. Set explicit range bounds within ±1,000,000 and a positive step. Use at most six decimal places and valid defaults. The Properties snapshot is limited to 4,096 characters. The separate H snapshot allows 65 rows, 96 characters per value and 8,192 characters total.

Supported H settings follow the same path, reviewed version and display scope. **Separate H controls and wallpaper settings for this display** gives a display independent values. A span follows its leader. Only compatible named slider and switch values can be copied from an earlier version through a reviewed Properties draft. This does not copy permissions or browser data.

### Audio

Audio starts off. For level support, include the first declaration below. For frequency bands, include both. Match the names and versions exactly. Each must occur exactly once as a direct child of the initial head, before the first script. An implicit head is valid.

```html
<meta name="stillwind-audio" content="level-v1">
<meta name="stillwind-spectrum" content="bands-v1">
```

The checker and active top-level document must agree. Missing, late, duplicate, misplaced or invalid level metadata disables both signals. Invalid spectrum metadata alone disables bands. Script insertion cannot add permission. Removing a declaration can withdraw support until reload.

- The user grants Audio separately for the reviewed file, output device and H scope. A saved device preference, a CLI command or an H control cannot grant access. A change of default output does not redirect an existing grant.
- **Show local frequency spectrum** displays a local graph. Sending bands requires a separate **Share 32 frequency bands with this wallpaper** confirmation. Clear that option and save to withdraw bands while keeping levels.
- To revoke both signals for one scope, open the Audio gear, clear **Enable audio response** and choose **Turn off audio**. **Stop audio response** in the tray stops metering and removes all Audio grants. Sharing starts off again for another version, output or independent scope.
- The signals reflect all applications on the selected output, including calls. The optional local analyzer processes short buffers in memory. The scene receives no raw audio, microphone input, app names or device identifiers. Authors must not record, retain or transmit readings.
- Eligible recipients are active approved players and an explicitly opened Live Preview. Browsing, posters, preloads and hidden or paused views receive no live signal. Lock, sleep, full blackout, battery or energy saver and loss of eligibility can stop delivery.

| One-way event on `window` | `event.detail` and cadence |
| --- | --- |
| `stillwind-level` | `{level}` with a normalized peak from 0 to 1 rounded to the nearest fifteenth, ties up. At most ten meter updates per second. Sustained nonzero levels are refreshed. Silence can go idle after zero. |
| `stillwind-spectrum` | `{bands}` with 32 numbers from 0 to 1 in hundredths, low to high over roughly 30 Hz–16 kHz, up to about 25 updates per second. |

Start at zero. The host drops stale updates and attempts a zero reset when delivery stops. A final event can be lost. Expire each reading after 300 ms without a fresh one, clear on hide or page exit, and retain existing Time of Day lighting. A silent MP4 contains no live response.
