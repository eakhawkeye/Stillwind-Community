# Verify a Stillwind download on Windows

**Public downloads are on hold.** There is no approved public version, publisher fingerprint or verifier distribution listed here yet. Do not run an installer offered as a public release until Stillwind publishes these details through an independent trusted channel. A matching checksum from the same download page cannot establish who made a file.

[Check security advisories](https://github.com/eakhawkeye/Stillwind-Community/security/advisories) for affected versions, withdrawals and recovery instructions. If a download may be unsafe, stop and [report it privately](../SECURITY.md). You do not need to run it or submit a file.

## Before running Setup

1. Obtain the release announcement independently of the download. Check the approved version, the full 40-character source revision, and the 64-character SHA-256 fingerprint of the publisher's signing certificate. Check for withdrawals or a newer approved release. Stop if any detail is missing.
2. Obtain the matching reviewed `Test-Release.ps1` and `Verification.ps1` from the independent channel. Verify their hashes against that channel's announcement. Keep the scripts together outside the download folder. Never run a script supplied inside a candidate ZIP or disable a Windows protection to get past an error.
3. In a new folder, put only the ZIP named `Stillwind-vX.Y.Z-x64.zip`, the signed `manifest.cat`, and `manifest.json` inside a subfolder named `manifest`. If you downloaded `Stillwind-Setup-x64.exe` separately, place it beside the ZIP for an additional comparison.
4. Open Windows PowerShell in the trusted scripts folder. Replace each placeholder with the independent details and the actual download folder. Run the verifier as your usual Windows user.

```powershell
powershell.exe -NoProfile -File .\Test-Release.ps1 -Candidate "C:\Downloads\Stillwind" -Version X.Y.Z -Revision APPROVED_COMMIT -CertificateSha256 APPROVED_CERTIFICATE_SHA256
```

Look for **Verified = Download** with the expected version, revision and certificate fingerprint. The verifier checks Windows publisher and timestamp trust, the signed catalog, the exact manifest, the ZIP, Setup and both reviewed examples. Windows must be able to check certificate status. If verification fails or a warning appears, stop. Keep the error and version for support. Do not share personal paths or settings.

5. Extract the ZIP into a different, empty folder. It should contain only Setup and `Examples\Halo.html` and `Examples\Prism.html`. Run `Get-FileHash -Algorithm SHA256 -LiteralPath "C:\path\to\Stillwind-Setup-x64.exe"` on the exact installer you plan to launch. Compare every digit with **InstallerSha256** in the successful result. If the publisher shown by Windows differs from the announced publisher, cancel.
6. Exit Stillwind from the tray and back up your settings privately. Run the verified Setup as your Windows user and leave **Launch Stillwind** unchecked. Repeat the verification command with `-Installed "$env:LOCALAPPDATA\Programs\Stillwind"` appended. Expect **Verified = Installation** before launching. This checks installed files, including the app and uninstaller. An example file never grants itself permission to play or receive audio.

## Repair or roll back

- For a damaged installation, exit Stillwind, reverify the exact approved version, run its Setup again and repeat the installed check.
- If the release is withdrawn or the problem remains, stop using it. Keep original media separate and preserve a private copy of your settings. Follow the publisher's recovery notice. Never run a suspect uninstaller. If compromise is suspected, seek trusted Windows support first.
- Setup rejects an in-place downgrade. Use a verified uninstaller only after checking the installed copy. Reinstall an earlier version only if the publisher explicitly approves it for rollback, its checks pass and it supports your settings format. Otherwise wait for a corrected release. Never return to an unsigned package or manually restore old permission files.
- Settings can remain after removal. **Settings → Tools → Reset wallpaper permissions…** clears saved permissions and output defaults and enables **Media only**. Confirm this before a planned removal if you want to revoke access. Your linked originals and display assignments stay in place.

## WebView2 updates and offline repair

The current development player needs the x64 Microsoft Edge WebView2 Evergreen Runtime **159.0.4402.78 or later**. If you have an earlier version, update Evergreen before installing this build. A current runtime does not grant external HTML permission or make an older Stillwind installer safe.

When Windows makes a newer runtime available, Stillwind offers **Restart for WebView2 update…** in the tray menu. Save or finish edits first. **No** leaves the current session running. Choose the tray action when ready. **Yes** saves assignments, stops previews, playback and Audio, then reopens Stillwind. On restart the player checks the selected version and the saved permission state before restoring content. Changed HTML requires fresh review. Check **Settings → General → About Stillwind → Running WebView2** for the version in use.

If the runtime is missing, damaged or too old, exit Stillwind. Get the x64 **Evergreen Standalone Installer** from [Microsoft WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). For an offline PC, transfer it from a trusted connected PC. Check the valid Microsoft digital signature in file properties before running it. Return to Stillwind Setup and choose **Retry**, or **Cancel** to repair later. Reopen Stillwind and check the running version. If the app reports damaged packaged files instead, repair Stillwind itself with a verified matching installer. Never copy DLLs from another app. Stillwind removal leaves the shared Windows runtime in place.
