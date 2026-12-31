# Local data and private support

These controls describe the current development build. Older releases may retain full error text and may lack the preview and clear controls. Treat older logs as private.

## Report a security concern

For an unsafe wallpaper, suspicious download or possible vulnerability, use [private security reporting](../SECURITY.md). Sign in to [Security Advisories](https://github.com/eakhawkeye/Stillwind-Community/security/advisories) and select **Report a vulnerability**. Start with a short text description. No diagnostic summary or attachments are required. Do not run a suspect file to gather evidence.

## Review before sharing

1. Open **Settings → Tools → Playback Diagnostics** while the problem is visible. The live window can contain personal information. Avoid screenshots and copying its live text.
2. Choose **Review support summary…**. Read the frozen text. It includes the app version, coarse CPU and GPU ranges, playback state, media type, lighting mode, frame rate range and whether video drops were observed. It omits free-form errors, logs, filenames, profile and device names, identifiers, coordinates, Audio readings, settings and wallpaper content.
3. **Cancel** leaves the clipboard untouched. **Copy summary** copies only the reviewed text. Windows clipboard history or sync may retain copies. Stillwind never uploads the report.
4. For ordinary playback help, send only the reviewed text and minimal steps through a private support channel you have verified with the maintainer. If you have no verified contact, keep the summary local. [Community issues](https://github.com/eakhawkeye/Stillwind-Community/issues) and attachments there are public. Never send the data folder, logs, trust records, raw settings, backups, artwork or HTML.

## Clear logs or remove local data

Open `%LOCALAPPDATA%\Stillwind` in File Explorer. The application keeps two local activity files, `activity.log` and `activity.previous.log`. Each is at most 64 KiB. Entries use UTC time rounded down to the minute, application version, an event ID, category and a coarse error class. A startup entry also records the numerical WebView2 version in use. Access is restricted to the current Windows user. The app retires files at seven days from their first entry. It checks on startup, on writes and hourly while running. Expired or older unstructured logs can remain while the app is closed or access is blocked.

Use **Settings → Tools → Clear activity logs…** and confirm. This removes only those two logs. Future activity can create new ones. If a file is busy, close the program using it and retry. If necessary, exit Stillwind from the tray, confirm the location and delete only those two files yourself.

**Uninstalling can leave data behind.** The same folder can contain your library, profiles, display settings, personal paths, location, permission records, renderer storage, posters, settings backups and damaged recovery copies. Clearing logs leaves these intact. Resetting wallpaper permissions also leaves other data behind.

To remove all local Stillwind data, first move any personal media you intend to keep out of that folder. On a trusted installation revoke permissions under **Settings → Tools → Reset wallpaper permissions**, then choose **Exit Stillwind** from the tray. After uninstalling, confirm the exact folder and delete `%LOCALAPPDATA%\Stillwind` only if you intend to lose the library, settings, recovery files and local grants. Original media stored elsewhere, independent backups, clipboard history and exported copies are separate. Review those locations and the Recycle Bin separately.
