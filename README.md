# Stillwind Community

[Help Wiki](https://github.com/eakhawkeye/Stillwind-Community/wiki) · [Wallpaper creation guide](docs/Stillwind-skill.md) · [Browse the skill](https://github.com/eakhawkeye/Stillwind-Community/tree/006120392a353455dd77712725d2ca58852461ac/.agents/skills/stillwind) · [Security policy](SECURITY.md)

**Unsafe wallpaper, suspect download or security issue?** Sign in to [Security Advisories](https://github.com/eakhawkeye/Stillwind-Community/security/advisories) and choose **Report a vulnerability**. Use a short private description. No HTML, personal media, settings or logs are needed. We aim to acknowledge reports within three business days.

Make an animated wallpaper that fits the screens on your desk. Give your assistant an exact resolution or a Stillwind template, then let movement carry across the gaps between displays. Keep the original look, add a day/night cycle, react to computer audio or combine both effects in one HTML wallpaper.

This repository contains the **Stillwind creation skill and help**. Public downloads of the Windows player are on hold. See [how to verify a future download and recover from a failed upgrade](docs/Verify-download.md).

## Review the creator kit

Review the [creator kit 1.0.0 release record](docs/Creator-1.0.0.md), the [read-only review prompt](docs/Stillwind-skill.md) and the [HTML security specification v1](docs/HTML-security-v1.md). Only install a verified version after an explicit decision. Never load a moving checkout, run a downloaded script automatically or send private artwork to a provider without permission.

Standard 1.8.4 development builds keep external HTML inactive. Use a trusted silent MP4 or **Media only**. On builds that allow external HTML, inspect it first. Even previews, poster generation and automatic playback can run approved scripts. A passing check cannot establish trust.

## Ask for a wallpaper

```text
Use the Stillwind skill to create an animated anime wallpaper. Show a beautiful woman from behind watching the sunrise. A breeze lifts her hair, then the strands settle gently. Make the motion loop seamlessly.
```

The assistant asks only for missing details. If you have several displays, open **Arrangements → select your arrangement → Wallpaper Size → Labels & guides → Create template** and keep the PNG local unless you explicitly approve sharing it with your assistant. Tell the assistant where you want the main action. For example, ask for a petal to drift from an upper display and land in a pool on a lower one.

| Your input | What you receive |
| --- | --- |
| Width × height | An offline HTML wallpaper and a silent full-canvas MP4 |
| Stillwind template | Both files plus an MP4 preview with the gaps between displays blacked out |

For an approved scene on a compatible build, use Stillwind for live effects. Use **H** for controls, **Space** to pause, **R** to reset and **F** for fullscreen.

With compatible playback and separate permission to share 32 frequency bands from the selected output, you can let the sun set over a lake while the lanterns brighten to the beat. Select **Time of Day** and open the gear to set up lighting. Select **Audio** and open the same gear to choose a playback device. When playback goes quiet, the lanterns settle back into the evening light.

## Find help

- [Check final files for private metadata](docs/Publishing.md)
- [Review a private support summary and clear local data](docs/Private-support.md)

- [Player download status and verification](https://github.com/eakhawkeye/Stillwind-Community/wiki/Installation-and-updates)
- [Arrange displays and set up audio](https://github.com/eakhawkeye/Stillwind-Community/wiki/How-To)
- [Set up lighting and schedules](https://github.com/eakhawkeye/Stillwind-Community/wiki/Lighting-and-schedules)
- [Troubleshoot playback](https://github.com/eakhawkeye/Stillwind-Community/wiki/Troubleshooting)

Use [public issues](https://github.com/eakhawkeye/Stillwind-Community/issues) only for ordinary bugs and feature requests. Keep security reports, personal details, paths, locations and artwork off the public tracker.
