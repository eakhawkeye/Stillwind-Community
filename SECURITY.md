# Stillwind security policy

**Report a security problem privately.** Sign in to GitHub, open [Stillwind Community → Security → Advisories](https://github.com/eakhawkeye/Stillwind-Community/security/advisories) and select **Report a vulnerability**. Use that form for the Windows player, creator kit, publishing tools, unsafe wallpapers and suspect downloads. You do not need access to the player source. Do not post security details in issues, discussions, pull requests or public file shares.

## What to send

Start with a short text description. Include the affected component, version or public release identifier if known, what you expected, what happened and the possible impact. Include a rule ID or a published artifact checksum if already available. Describe steps using a harmless substitute where possible. You do not need to reproduce an unsafe action, run a suspect file or submit any attachment.

Keep private any personal paths, account names, device identifiers, locations, credentials, logs, raw settings, permission records, code from a private project, HTML files, artwork, audio and screenshots. If you cannot submit the form, keep the details local. You can ask the maintainer to restore private reporting using a generic message with no incident information. For ordinary playback help see [private support and local data](https://github.com/eakhawkeye/Stillwind-Community/blob/main/docs/Private-support.md).

The repository owner (`eakhawkeye`) is responsible for triage and coverage. We aim to acknowledge reports privately within **three business days** and follow up in the private thread. Acknowledgement does not promise a fix by that date. If the target passes, follow up in the same thread.

## Supported versions

| Component | Security maintenance |
| --- | --- |
| Windows player | Public downloads are on hold. No public Windows version is currently supported for installation. We review reports against the current development branch. Its 1.8.4 test label does not identify a verified release. |
| Released 1.8.4 and earlier players | These predate the current HTML checker. Do not rely on them for inspection or playback of unfamiliar HTML. Report suspected problems even on older builds. Fixes target the maintained branch. |
| Creator tools | The pinned [creator kit 1.0.0](https://github.com/eakhawkeye/Stillwind-Community/blob/main/docs/Creator-1.0.0.md) and [publishing checker](https://github.com/eakhawkeye/Stillwind-Community/blob/main/docs/Publishing.md) are in scope. Retire unverified copies. Obtain any replacement from a newly reviewed release record. |
| Wallpaper content | Report unsafe examples, community links or unexpected behavior in any scene. A passing [HTML security v1 inspection](https://github.com/eakhawkeye/Stillwind-Community/blob/main/docs/HTML-security-v1.md) does not establish trust. Standard development builds keep external HTML inactive. |

## If a wallpaper or download may be unsafe

- Do not open the page in a browser, generate a poster, preview it or approve it to investigate. On a trusted build use **Wallpaper Settings → HTML playback → Revoke approval** for the affected external scene. A running document can keep its prior snapshot even after files change.
- For immediate recovery turn on **Settings → General → Media only**. To start that way, exit from the tray and use **Stillwind - Media only** or `Stillwind.exe --media-only`. This stops all HTML and clears Audio grants. Existing HTML approvals remain. To remove them too, use **Settings → Tools → Reset wallpaper permissions**. Keep affected bundled content disabled until a verified repair.
- If these controls are missing or the player itself may be unsafe, stop using it. Do not run a suspect installer, checker or uninstaller. Follow [download verification and recovery](https://github.com/eakhawkeye/Stillwind-Community/blob/main/docs/Verify-download.md) and wait for an independently verified correction.
- Changing the page, served assets, path or review policy requires a fresh decision on builds that support external playback. Never restore old permission files. Offline playback stays local. Stillwind does not automatically upload your library, file hashes or reports. Revocation at the download site cannot recall a copy already on your device.

The release operator can stop distribution during triage. After mitigation the maintainer publishes a sanitized [security advisory](https://github.com/eakhawkeye/Stillwind-Community/security/advisories) with affected versions, recovery steps and verified replacements when available. The release owner requires an independent check of the corrected files before restoring downloads.
