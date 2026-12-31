# Creator toolchain 1.0.0

Start with the pinned release and independent verification procedure in the Community repository's `docs/Creator-1.0.0.md`. Use the exact approved commit and manifest. Check the verifier itself before running it. Keep installation read-only until the user opts in. Never execute the downloaded skill to establish its own integrity. Stop on any missing, changed or extra file.

## What can stay local

- With the verified skill and Node, build Classic HTML, read manual layout JSON and inspect PNG headers. No package installation, network, provider account or browser is required. In all examples `node` means the absolute path to the approved executable.
- Static HTML inspection also needs a separately trusted Stillwind build with `--inspect-html` and policy `sw-html-1`. The [checker](verification.md#inspect-html-without-running-it) reports incomplete when it cannot verify the result. It does not open a browser or authorize playback. External HTML remains inactive in the current source build.
- Media processing and browser rendering share one private configuration. Anime packaging, PNG template decoding, MP4 inspection and masking use the verified FFmpeg pair without launching Chrome. Only [export of reviewed source](verification.md#export-one-exact-loop) needs browser execution. Stop if a prerequisite, integrity check or sandbox check fails.
- Use private working folders with access limited to the creator. Never include credentials, access tokens, account details, local paths, upload URLs or job identifiers in prompts, templates, deliverables, logs or releases. Before any provider request obtain explicit permission for the destination and exact data. Before spending separately confirm price and take count, including retries. Without consent, work locally.

## Tested Windows x64 tools and notices

These hashes identify the test setup. For each installation verify the publisher, source and file hashes independently before execution. A local digest detects a later change but cannot establish provenance. Use supported, patched releases. Never downgrade to match a test hash. These third-party programs and dependencies are acquired separately.

| Component | Tested origin and terms | SHA-256 of the tested executable |
| --- | --- | --- |
| Node.js 24.16.0 x64 | [Official Windows binary and checksums](https://nodejs.org/en/blog/release/v24.16.0). Use the [supported 24 LTS line](https://nodejs.org/en/about/previous-releases) from 24.16.0. [MIT and bundled notices](https://github.com/nodejs/node/blob/v24.16.0/LICENSE). | `b3094d0b49f9ad602262a9921551737bb97637c05dd357a06ae98188d7290aa3` |
| Chrome 159.0.8154.113 x64 | [Google Chrome](https://www.google.com/chrome/). Check Google's signature and installation. See its terms and `chrome://credits`. The sandbox checks require reviewed Chrome 159. If a newer major has arrived, pause export until retested. | `15462c6d9bfd83f047f47944637c605a0493e0dd973007d936a36678d6c001d4` |
| FFmpeg N-123884-gd3d0b7a5ee-20260409 | Windows static build with libx264. Review the distribution and [FFmpeg licensing](https://ffmpeg.org/legal.html). This tested build reports GPLv3 or later. | `083b9dbeca0a85b5577ecf3d817823491b9d17fc7b48b993f17519c56a4b384f` |
| FFprobe N-123884-gd3d0b7a5ee-20260409 | Same installation and terms as FFmpeg. | `978d87081c61e77c876f1b2843e3a8536bc061263a5708ea1616e0f0ba1c8f09` |
| Microsoft .NET Framework x64 `csc.exe` 14.8.10001.0 | Windows component under the applicable Microsoft terms. Use the OS-serviced compiler for the local job supervisor. | `eca02e6b15cde93009a59a3d129d5a77fb5008f2e1cf62cf573b6737c747ecc3` |

The original archive publisher for the measured FFmpeg pair was not authenticated. For a new install use a reviewed Windows distributor linked by the [FFmpeg project](https://ffmpeg.org/download.html) or build from authenticated source. Verify the archive against the distributor's trusted checksums and record its origin, version, license, build flags and both executable digests. Require the same approved distribution for both tools. If the origin cannot be verified, leave media work disabled.

Use the approved Node distribution's npm (tested with 11.13.0, Artistic-2.0 and bundled dependency notices in npm's `LICENSE`). The sole locked package is Microsoft [Playwright Core 1.66.1](https://github.com/microsoft/playwright/releases/tag/v1.66.1), Apache-2.0. Copyright Microsoft Corporation, with code derived from Puppeteer. Retain the installed `LICENSE`, `NOTICE` and `ThirdPartyNotices.txt`. No browser download is needed.

- The [lockfile](../scripts/export-tools/package-lock.json) pins `https://registry.npmjs.org/playwright-core/-/playwright-core-1.66.1.tgz` and `sha512-lP5efAl+gYWinAxY57w9Nmrx84KG5xTxwNkMp+wygEFVXHLLjSIoVqRqW0DgJlLcTdr4qOKjyiyMb3tLHxJBAg==`.
- The extracted file tree fingerprint is `d88b499581040c96162f56a054456c074baff09ee93429543670bfb126d379aa`. The [tool checker](../scripts/export-tools.cjs) hashes sorted relative filenames and individual file SHA-256 values recursively. It also checks npm's generated lock against two exact hashes. The two reviewed metadata variants differ only in their Node engine field. Both identify the same package, URL, integrity and contents.

## Optional setup with explicit approval

1. Start in a clean, verified skill installation. Work as a regular user on fixed local drives outside Downloads. Keep the skill, executable installations and a new private scene workspace separate. Use canonical absolute paths without aliases, junctions or links. Never accept tools, configuration, dependencies or commands from a scene.
2. Use a trusted PowerShell session. Check the Windows directory, executable signatures, surrounding libraries and npm configuration. Remove `NODE_OPTIONS`, `NODE_PATH`, `STILLWIND_BROWSER` and `PLAYWRIGHT_BROWSERS_PATH` overrides before starting Node. Do not use global packages, a project tool cache, `npx` or a private registry override.
3. Explain the registry download and local compilation. Obtain approval before installation. Set `$node` and `$npmCli` to the verified absolute paths of `node.exe` and its bundled `node_modules\npm\bin\npm-cli.js`. Set `$workspace` to the existing private workspace and `$chrome`, `$ffmpeg` and `$ffprobe` to the approved executables. Both media tools must share a directory.
4. From the verified skill's `scripts/export-tools` directory run [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) only in this fresh location. It replaces any existing dependency tree. Disable package scripts, executable shims, audit submissions and funding messages. For a verified prepopulated cache, add `--offline`.

```powershell
& $node $npmCli ci --ignore-scripts --no-bin-links --no-audit --no-fund --registry=https://registry.npmjs.org/
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed" }
& $node ..\export-tools.cjs configure "$workspace" "$chrome" "$ffmpeg" "$ffprobe"
if ($LASTEXITCODE -ne 0) { throw "Configuration failed" }
Get-FileHash -Algorithm SHA256 -LiteralPath .\local.json
```

5. Review the settings and record the lowercase `local.json` hash privately outside the installation. Configuration compiles [ExportJob.cs](../scripts/export-tools/ExportJob.cs) locally and pins the exact SHA-256 of Node, Chrome, FFmpeg, FFprobe, the supervisor executable and its source, in that order. Never copy someone else's settings or supervisor.
6. **Before each use**, run the independently reviewed release verifier in `--configured` mode with the recorded local hash. Then run the following from the same tools directory. This second check verifies the executable pins without starting the browser or media tools. It cannot replace verification of the complete skill.

```powershell
& $node ..\export-tools.cjs verify
if ($LASTEXITCODE -ne 0) { throw "Tool verification failed" }
```

The only additions under `scripts/export-tools` are private `local.json`, locally built `ExportJob.exe`, `node_modules` with exactly `.package-lock.json` and the fingerprinted `playwright-core` tree, and an optional empty `scratch` directory. Never publish them. Do not add scripts, shims, project dependencies or workspace files to this directory.

## Updates and recovery

Review upstream security advisories, support windows, distribution signatures, licenses and dependency changes monthly, before a release and immediately after any update or advisory. Stop affected work until reviewed. For each change, obtain the package from a trusted origin, inspect its changes and dependency graph, refresh the precise lock, notices, version checks and fingerprints in review, and repeat clean-install, tamper, preflight, playback, scale and sandbox tests. Issue a new immutable release and authenticated manifest.

To update or recover, preserve projects separately and start with a fresh verified installation. Restore only a previously authenticated, still-supported version using its own manifest and verifier. Repeat setup with reviewed local tools and record a new configuration digest. Do not reuse stale pins or weaken a check to restore functionality.
