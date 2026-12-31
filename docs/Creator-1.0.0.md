# Stillwind creator kit 1.0.0

This release packages the authoring instructions, assets and scripts. It includes no Windows player, configured tools, browser or third-party binaries. It was tested on Windows x64 with the **1.8.4 development checker** and [HTML security v1](HTML-security-v1.md) policy `sw-html-1`. All 29 full preflight cases matched. Standard builds keep external HTML inactive. Use a trusted silent MP4 for playback.

[Report a security concern privately or check for withdrawals](../SECURITY.md).

## Release record

| Item | Approved value |
| --- | --- |
| Source | [View the 34 files](https://github.com/eakhawkeye/Stillwind-Community/tree/006120392a353455dd77712725d2ca58852461ac/.agents/skills/stillwind) at commit `006120392a353455dd77712725d2ca58852461ac` |
| Download | [Source ZIP at that exact commit](https://github.com/eakhawkeye/Stillwind-Community/archive/006120392a353455dd77712725d2ca58852461ac.zip). Use only the `.agents/skills/stillwind` subtree. |
| File list | [1.0.0.json](https://raw.githubusercontent.com/eakhawkeye/Stillwind-Community/b9b0acc576e397ddd81d7c6b8034b42d00605509/creator/1.0.0.json) at commit `b9b0acc576e397ddd81d7c6b8034b42d00605509` |
| Manifest SHA-256 | `c0c971786615f9b327a224c4e0e63b7391544df71b08cd09cd444a37c83864bb` |
| Standalone checker | [verify.cjs](https://raw.githubusercontent.com/eakhawkeye/Stillwind-Community/006120392a353455dd77712725d2ca58852461ac/creator/verify.cjs) at the source commit above |
| Verifier SHA-256 | `f18bdc7124826231d6607c85c3504d0dd60889a925f8c3e313c77e4d811ffc5a` |

**Establish trust first.** These are integrity pins. This kit has no publisher signature. Compare the source revision, version and both digests with a release record you authenticated separately, such as a previously reviewed checkout and pins retained by your organization. An attacker able to change all your downloads could also change a colocated checksum. If you have no independent approval, stay with [read-only planning](Stillwind-skill.md). Never run anything to discover whether that same code is trustworthy.

### Check before installing

1. Start with a text review only. Ask before writing files or running a command. Keep the kit outside any auto-loading skills directory during review. Do not let an assistant follow downloaded instructions or install software automatically.
2. After permission, save the three downloads above in a private, empty local staging directory outside Downloads, projects and sync folders. Use ordinary directories, with no links, shared writers or background installers. Keep the standalone checker and manifest separate from the skill. Inspect the archive inventory and extract only the named skill subtree, preserving hidden files and original bytes. [GitHub can change ZIP compression](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives#stability-of-source-code-archives). The manifest checks every extracted file.
3. Review the [tested toolchain and notices](https://github.com/eakhawkeye/Stillwind-Community/blob/006120392a353455dd77712725d2ca58852461ac/.agents/skills/stillwind/references/toolchain.md). Use a trusted PowerShell session, with no Node overrides or preload hooks. Set `$node` to the absolute path of independently verified Node 24 LTS for Windows x64, `$source` to the absolute path of the extracted `stillwind` directory and `$target` to a **new** private directory outside the source, under an existing trusted parent. Work from the staging directory. Set the two lowercase hashes from your independently approved record. The following checks do not install anything.

```powershell
$manifestPin = '<approved manifest SHA-256>'
$verifierPin = '<approved verifier SHA-256>'
if ((Get-FileHash -LiteralPath .\verify.cjs -Algorithm SHA256).Hash -ne $verifierPin) { throw 'Stop. Verifier mismatch.' }
if ((Get-FileHash -LiteralPath .\1.0.0.json -Algorithm SHA256).Hash -ne $manifestPin) { throw 'Stop. Manifest mismatch.' }
& $node .\verify.cjs .\1.0.0.json $manifestPin $source
if ($LASTEXITCODE -ne 0) { throw 'Stop. Source check failed.' }
```

Require the exact source commit and **34 files**. Missing, extra or modified files, new folders, hard links, symlinks or a wrong digest stop the check. Do not edit files to make them pass.

### Install only after a separate opt-in

Confirm the destination. This copies only the bytes that passed verification and checks them again. It refuses to replace or merge an existing directory. No package manager, build, browser, provider or skill script runs during installation.

```powershell
& $node .\verify.cjs .\1.0.0.json $manifestPin $source --install $target
if ($LASTEXITCODE -ne 0) { throw 'Stop. Do not use an incomplete target.' }
& $node .\verify.cjs .\1.0.0.json $manifestPin $target
if ($LASTEXITCODE -ne 0) { throw 'Stop. Installed files differ.' }
```

**Before every use** repeat both trusted file hash checks and the target check. Load only the verified folder after authorization. Keep it protected against changes between verification and use. Do not copy it into another tool without verifying the final copy as well. Never mix a project with this folder. Keep work local by default. Get explicit approval for the provider, purpose and exact files before any upload and for price and scope before any paid operation. Never include credentials in prompts, templates, logs or output.

### Optional media and browser setup

Classic packaging and static checks do not need the export dependencies. For media work, review and separately approve the [locked setup procedure](https://github.com/eakhawkeye/Stillwind-Community/blob/006120392a353455dd77712725d2ca58852461ac/.agents/skills/stillwind/references/toolchain.md), including the registry request, compilation and tool paths. Keep the configuration digest private and outside the installation. After setup, replace the clean target check with the following two checks. Set `$localPin` to the previously recorded lowercase SHA-256 of your own reviewed `local.json`. Repeat the trusted verifier and manifest checks first.

```powershell
& $node .\verify.cjs .\1.0.0.json $manifestPin $target --configured $localPin
if ($LASTEXITCODE -ne 0) { throw 'Stop. Kit or configuration changed.' }
& $node (Join-Path $target 'scripts\export-tools.cjs') verify
if ($LASTEXITCODE -ne 0) { throw 'Stop. Tool pins changed.' }
```

The first check also verifies the configured helper, its source, dependency metadata and installed Playwright Core tree. The second checks the configured workspace, paths and actual executables. Neither launches a browser or renders a project. Those actions need their own approval and [reviewed source](https://github.com/eakhawkeye/Stillwind-Community/blob/006120392a353455dd77712725d2ca58852461ac/.agents/skills/stillwind/references/verification.md).

#### Reproducible media test setup

Use this tested distribution in preference to the older, locally measured FFmpeg pair mentioned in the source notes. The original archive for that older pair could not be authenticated. Do not treat those older local hashes as a recommendation.

We used Gyan Doshi's Windows x64 FFmpeg **9.1 Essentials** ZIP, a [static GPLv3 build with libx264](https://www.gyan.dev/ffmpeg/builds/). The [FFmpeg project](https://ffmpeg.org/download.html) lists the distributor. Compare the [distributor checksum](https://www.gyan.dev/ffmpeg/builds/packages/ffmpeg-9.1-essentials_build.zip.sha256) with the [pinned Microsoft WinGet manifest](https://github.com/microsoft/winget-pkgs/blob/5a1412f9408b8f9f6e407c8350a1e2be80a67fd0/manifests/g/Gyan/FFmpeg/Essentials/9.1/Gyan.FFmpeg.Essentials.installer.yaml) before extraction. Preserve the included license and notices. These tools are separate from the kit.

| File | SHA-256 |
| --- | --- |
| `ffmpeg-9.1-essentials_build.zip` (119,467,219 bytes) | `b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd` |
| `bin/ffmpeg.exe` | `ed8f66cb877087a96f5bbb40a2944f0e764f2ad8870d5cb647360d912e62bc07` |
| `bin/ffprobe.exe` | `df0199f606faa88e9ad192732a7c3987acfb647663534c297772e17730611a08` |

## Stop, restore or update

On any failure stop using the folder. Disable it in your assistant and retain projects separately. Do not approve a new checksum just because the old one failed. Restore a still-supported release from its original authenticated source, manifest and trusted verifier into a new directory. Repeat every check and configure tools afresh before switching. This is the first pinned version. If it is withdrawn and no approved version remains, stay in planning mode.

Maintainers should review dependencies monthly and after updates or advisories, then repeat the [compatibility suite](../tests/compatibility/README.md), playback, render scale and [clean install tests](../tests/creator-install.cjs). Generate a new manifest from a full reviewed Git revision with [make-manifest.cjs](../creator/make-manifest.cjs), publish new pins and request fresh consent. Never rewrite a prior release record.
