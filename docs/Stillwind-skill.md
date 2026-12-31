# Create a wallpaper with the Stillwind skill

The skill gives an AI assistant a workflow for designing a scene around your displays, animating it and checking the finished files. Stillwind plays the result offline. You can use your own artwork or describe a new scene.

## 1. Give your assistant the skill

Open [the Stillwind skill folder](../.agents/skills/stillwind) to review what you are installing. Use an assistant that can open GitHub and work with files. Paste this first message into the assistant.

```text
Please inspect the Stillwind skill at
https://github.com/eakhawkeye/Stillwind-Community/tree/main/.agents/skills/stillwind

Read SKILL.md and check the supporting files before installing anything. If your environment supports skills, install only the complete stillwind folder using your normal skill installer. Preserve its subfolders. Do not replace an existing installation, run project scripts, install other software or change my wallpaper. Verify that you can read the installed instructions, references, scripts and assets. Tell me what was installed and whether I need to reload.

If you can read files but cannot install skills, use the same instructions and supporting files in this chat and say so. If you cannot access the link, ask for a ZIP of the folder. Never ask me to paste credentials.
```

The skill is public. No access to the Stillwind app repository is required. If your assistant cannot open GitHub, download the [community repository ZIP](https://github.com/eakhawkeye/Stillwind-Community/archive/refs/heads/main.zip), extract it and find `.agents/skills/stillwind/` (enable hidden folders if needed). To share only the skill, include the entire `stillwind/` folder with `SKILL.md`, `agents/`, `assets/`, `references/` and `scripts/`. Attach it to a chat that accepts files and ask the assistant to follow the same steps with the attachment. An assistant with text-only access can plan the shot. Creating and verifying the files requires a workspace that can run the tools.

## 2. Describe the scene

```text
Use the Stillwind skill to create an animated anime wallpaper. Show a beautiful woman from behind as she watches the sunrise. A breeze lifts her hair, then the strands settle gently. Make the motion loop seamlessly.
```

Your assistant should ask only about details you left open.

- **Which displays?** Attach a template PNG or give the exact width and height in pixels. To make a template, open **Arrangements**, select your arrangement, expand **Wallpaper Size**, turn on **Labels & guides** and click **Create template**. Attach the original saved PNG. Mention which screen should hold the main action.
- **How should it respond?** Choose a day/night cycle, reactions to sound playing on your computer, both, or neither. With both, the same HTML wallpaper follows the light throughout the day and adds temporary accents when sound plays.
- **Use Higgsfield?** If the plugin is connected, you can opt in. You can also use existing media or local animation. Review any proposed upload and the cost before generation. The skill itself needs no account with a media provider.
- **Any finishing touches?** You might want a particular color palette, slower motion or space for desktop icons.

For example, attach a template with a smaller screen below the main display and reply with the following.

```text
Put her on the upper display. Have a petal blow past her shoulder, drift through the gap, and land in a pool on the lower screen. Let the ripples catch the morning light. Include a day/night cycle. Work locally and leave the far left clear for icons.
```

Or give a complete request in one message.

```text
Use Stillwind to animate my attached lake illustration at 1200 × 1920. Give the reeds a slow sway. Have the lake follow the time of day and let the lanterns brighten softly with audio playing on my computer. Use local tools only. Keep the top third quiet. No other changes.
```

For more examples, see [Wallpaper creators](https://github.com/eakhawkeye/Stillwind-Community/wiki/Wallpaper-creators) and [How-To](https://github.com/eakhawkeye/Stillwind-Community/wiki/How-To).

## 3. Review and apply

Before opening HTML, [inspect it without running its scripts](../.agents/skills/stillwind/references/verification.md#inspect-html-without-running-it) on Windows with a compatible Stillwind build. Keep blocked or incomplete files inactive. A completed check still needs your judgment and approval. Once approved, a page can run scripts during preview, thumbnail generation and automatic playback. Choose a trusted MP4 or **Media only** if you are unsure.

The assistant checks the first version at full size on each display, including close-ups of the main subjects, water, reflections and other visible effects. You can mention your GPU, preferred frame rate or power limits. For detailed live scenes the starting target is 60 fps with 150% internal rendering when supported.

| File | What to look for |
| --- | --- |
| HTML | The playable wallpaper with embedded media and controls. Open only files you trust. |
| Full MP4 | One silent loop of the whole composition. Watch the join. |
| Display preview MP4, with a template | Black covers areas outside your monitors. Watch a crossing to check the timing. |

Choose **+ Add** and read the HTML review. If your build keeps external HTML inactive, use the trusted silent movie. Only use **H Controls** and **Apply wallpaper** for a reviewed scene when playback is available. For a template, target the same saved arrangement. Check **Use this size for playback**, centered framing and 100% zoom. A one-pixel codec pad on the movie's right or bottom edge is cropped away in the HTML.

With versioned scene storage, edits to the HTML or a served asset start a new version. The shared H settings apply only to that version and display scope. In **Properties**, you can copy compatible named sliders and switches from an earlier version. Review the draft and choose **Apply** to share those values with the current scene. Browser storage and permissions never transfer this way.

**Wallpaper Settings → Forget scene** clears that file’s H values, cached poster and permissions across displays. It keeps your original, link and assignments. **Settings → Tools → Reset wallpaper permissions** stops all HTML, clears all grants and Audio defaults, and keeps H settings and posters. Uninstalling is not a privacy reset. Old shared browser data, preserved recovery files and separate backups can remain on the PC.

Use **H** for controls, **Space** to pause, **R** to reset and **F** for fullscreen in the preview. For a repeating day, select **Time of Day**, open the gear, choose **Adaptive → Accelerated** and set the length of a day. **Preview day (60s)** in H is temporary.

On builds that allow external playback, select **Audio** and open the gear to authorize a playback output for the trusted wallpaper. The local graph alone shares no frequency bands. For frequency effects, separately confirm [sharing 32 bands](../.agents/skills/stillwind/references/audio.md) for the chosen output, wallpaper version and display scope. Scripts could retain readings from other apps on that output. Lighting can stay on while you listen. Both MP4 previews are silent.

Stillwind v1.8.1 and v1.8.2 suspend lighting during Audio. To use both at once, use Stillwind v1.8.3 or later and a wallpaper authored for both. Older HTML files that ignore audio during lighting may need to be rebuilt with the updated skill.

In v1.8.4 and later, ending Live Preview with H Controls open keeps your selected graph visible. The spectrum may briefly flatten while the preview refreshes.

For Classic wallpapers with **H → Render scale**, try 150% for finer detail or 100% for lower GPU use. The slider goes up to 200% on supported hardware. It changes how many pixels the scene draws internally while keeping the arrangement and movie dimensions fixed. Keep the arrangement zoom at 100%. A larger drawing buffer cannot recover detail missing from the original artwork or video.

## Tools for assistants

The builders use Node.js 18.3+ with local FFmpeg and FFprobe. Browser export runs JavaScript and requires a reviewed local source project, Windows x64, Node.js 22+, pinned Playwright Core and a supported sandboxed Chrome 159 installation. Use the static checker for unfamiliar HTML. See [export and verification](../.agents/skills/stillwind/references/verification.md) for commands and [the skill](../.agents/skills/stillwind/SKILL.md) for the full workflow.
