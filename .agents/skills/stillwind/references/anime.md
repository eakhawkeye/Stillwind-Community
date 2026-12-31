# Film-based wallpapers

Use a movie as the foundation when the cast, fabric and surroundings need continuous, coordinated animation. A finished clip can go straight to inspection. Changes to packaging, lighting, audio or overlays rarely need a new take.

For a looping idle with intermittent gestures, plan [Anchor-Based Modular Animation](anchor-animation.md) before the first take. Approve one shared drawing for all starts and ends. Follow the [extension steps](anchor-animation.md#add-an-idle-breaker) when adding a gesture to an existing set.

## Design the shot

Start with the [display map](layout.md) or the requested pixel dimensions. Draw the opening pose, the largest gesture, the response and the return on the full canvas. Check each display crop separately. Reserve room for wind, hair tips, fingers and shadows. Never send a template, monitor labels or coordinates to an image model as scenery.

For example, a woman seen from behind watches the sunrise. A gust moves her hair at the roots, then the loose ends catch up. A petal leaves a strand and crosses the edge of the main display. It travels through the unseen gap before a bright speck appears on the second display and a ripple spreads. The ripple fades and the hair settles into its initial motion. Place the water and choose the wind direction to suit the actual display positions. If the displays cannot share a convincing trajectory, echo the gust through moving clouds and grass. Keep the payoff visible.

For a single screen, the same gesture can lead from a silhouetted figure to a bright reflection within that frame. Keep a depicted sunrise stable throughout a short loop. A requested day/night cycle will change the lighting on its own clock.

Choose a route that fits the brief and available tools.

- **Existing media** — Check rights, input quality, motion, framing and loop closure. Work on a copy.
- **Local creation** — Render the acting in an animation or 3D tool, or use [Classic](classic.md) for articulated layers and procedural motion. Animate secondary motion with pinned roots, bends, overlap and wind delays. Use a [hybrid composite](hybrid.md) for an independently framed performance over a detailed plate.
- **Connected generator** — Use one reviewed film frame or the approved artwork. Create it with an available, authorized tool. Check pose, linework, identity, clothing, anatomy and edge clearance before animating it. For a model sheet, first turn the design into a single scene. Use the nearest supported framing as an intermediate if necessary. Plan the extension or composite before rendering.

## Optional Higgsfield Anime Studio

Use the connected workflow only when the user chose it. Read its current provider instructions, supported model settings, upload requirements, allowance and quote. Confirm the actual renderer when an exact model was requested. If the connection, model or desired endpoint control is unavailable, explain the limitation. Continue with approved local work.

- Give a concise shot plan. Obtain explicit permission for the destination and exact prompt, files and metadata before sending anything, even for free jobs. Upload just the necessary approved artwork. Keep private labels, paths, unneeded references and metadata out of the submission.
- Choose duration, frame rate, aspect and highest useful source resolution from the actual options and budget. Prefer one uninterrupted silent take. When supported, use the same reviewed frame as both endpoints. Keep the reference roles distinct.
- Inspect the current total for those settings. Obtain approval covering the quoted cost and take count before spending. Reuse the approved quote when supported. An earlier free generation gives no guarantee about the next one. A paid retry, provider change or material quality change needs its own agreement.
- Submit once. Save the job ID privately and monitor that job through completion. Recover it after an interruption. Retrieve the original media via an authorized download and verify the local stream. Keep temporary addresses and job details out of the wallpaper.

A direction example for that shot follows.

> Locked camera, one hand-drawn anime film shot, the same woman facing away throughout. Preserve the horizon, anatomy, silhouette, color and light direction. Begin mid-breeze. Hair lifts in small groups from the roots, with delayed tips. Sleeves follow more slowly. She raises her chin slightly, then settles. Fine waves keep moving in the same direction. End at the opening pose and velocity without a hold. Keep the sky clear for later lighting. No transitions, lettering, extra people or camera movement.

Reserve precisely timed crossings and reactions for local animation where needed. Leave those objects out of the generated take.

## Finish and inspect the core movie

1. Inspect stream metadata and frames across the entire take. Look for title cards, drift, jumps, flicker, disappearing details, broken limbs and frozen frames. Recheck moving edges at target size.
2. Follow [source quality](resolution.md) for early enhancement. Make the center crop, extension or hybrid fit once, before drawing masks. Keep fine work in the final logical coordinate system. Reserve the final padded row or column for encoding.
3. Compare several consecutive frames on each side of the seam. Match position, velocity, wind, waves and brightness. A 12-second clip at 24 fps has 288 frames. A 289th frame might repeat the first. Trim it only after checking. Avoid reversed surf, held frames and double contours. Check the final encode again.
4. Lock the full visible canvas, duration and cadence. For lighting or audio, create and inspect the masks against this registered film before final packaging. If the base film already meets the playback requirements, use passthrough to avoid a second lossy encode.

## Package a scene

Use the [verified toolchain](toolchain.md). The builder checks the configured FFmpeg and FFprobe paths and hashes before media processing. Keep the UTF-8 manifest, movie and any shader or texture files in one private project directory. Use relative paths within that directory. Copy relevant templates there for customization. Start with a fresh output stem without an extension.

```json
{
  "title": "First Light",
  "id": "first-light-v1",
  "video": "film.mkv",
  "width": 1080,
  "height": 1920,
  "trimStart": 0,
  "trimEnd": 0
}
```

```sh
node "<skill>/scripts/anime.cjs" scene.json "outputs/First-Light"
```

- **Canvas** — Replace both dimensions with the exact target, including odd sizes. Omit both only when the unpadded source already matches. The builder accepts 2–16384 pixels per axis. Verify real decoder, memory and GPU limits before promising playback. Use a unique stable lowercase ID with digits or hyphens for saved settings.
- **Input** — Prefer a square-pixel SDR movie such as a lossless FFV1 MKV or high-quality MP4. Bake rotation, pixel aspect and any HDR tone mapping into the input first. Use self-contained files. The normal path trims whole frames, scales with Lanczos, center crops, strips audio and source metadata, then encodes H.264 4:2:0. Inspect all crops. A crop over 5% requires `"acceptCrop": true` after checking display bounds and motion.
- **Padding** — Odd width gets one extra encoded column on the right. Odd height gets one extra row on the bottom. The HTML clips these edges and samples the exact logical image. For example, a 1601 × 901 canvas uses a 1602 × 902 MP4. Author every mask and display box at 1601 × 901.
- **Passthrough** — Set `"passthrough": true` only for an already sanitized, silent, single-stream H.264 yuv420p MP4 at the exact encoded dimensions with any required padding already in place. Supply the logical dimensions explicitly. Verify the crop, metadata and padding yourself. This copies every byte, including embedded metadata. Set both trims to zero.
- **Size** — Stillwind accepts HTML and associated assets up to 128 MiB total. Base64 adds about a third. Budget well below 96 MiB for the film, often 90 MiB or less once the poster and textures are included. The builder checks the finished page size before writing it and keeps the MP4 on overflow. Optimize textures or compress a fresh copy from the best master, inspect it and repack with a new stem.
- **Controls** — The default neutral theme preserves framing and color. The optional `"theme": "coast"` adds gulls in the upper left, motes and a warm glow. Use only where the flight path is clear. These HTML overlays follow the film loop. Screen drift starts at zero. The player can still apply its own pixel shift. In Auto, ownership can change on the next display refresh after adjusting drift.

### Add lighting, audio or both

For a [day/night cycle](daylight.md), add `"layers": {"shader":"light.glsl","textures":{"skyMask":"sky.png"}}`. Use the actual scene shader and aligned textures. The fragment function `vec3 paint(vec2 uv, vec3 src)` receives top-left normalized coordinates and the unlit film. Use `sampleFilm(uv).rgb` for offset lookups, `resolution` for logical dimensions, and `seconds / loopSeconds` for periodic motion. The clock drives lighting independently. The renderer blends Original with the result and falls back to the plain video if WebGL fails.

For [system audio](audio.md), add `"audio": "level"` or `"audio": "bands"`. Use `"audioMask": "response.png"` to localize the response. Supply a canvas-sized PNG with white for full response, black or transparent for none, soft gray for falloff. Keep facial features and moving outlines protected. The built-in controls scale a gentle glow or separate lower, middle and upper light effects. Customize their placement to the scene.

For both, keep `layers`, `audio` and any `audioMask` in the same manifest. The template places the audio glow over the relit film. Check that silence leaves the current light intact and that Original still allows the glow.

## Verify and deliver

Compare the builder's wrap change with neighboring steps, then watch the seam. Check dimensions, cadence, frame count and absence of audio. Confirm the standalone HTML plays offline. Exercise H, Space, R, F, speed, persistence and the chosen behavior. For a layered build wait for `window.ready` and `window.swLayerReady`, inspect `window.swLayerError`, and compare the same frame at different hours. For example, `await window.swSeekFrame(0.5, 360)` pauses at half a second and previews 06:00. Verify WebGL recovery and the fallback movie. Keep the user's live desktop unchanged.

Follow [verification and export](verification.md). The builder's MP4 contains the clean film. If essential animation is in the HTML, render a representative look for the full movie. For templates also generate the [display preview](layout.md). Use a rendered day tour for that preview when lighting is requested. Keep any intermediates private. Return the standalone HTML and the one or two silent MP4s with the actual dimensions, enhancement, padding, cadence, controls and any untested behavior.
