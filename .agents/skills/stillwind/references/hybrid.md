# Hybrid anime composition

Use this when character acting and a detailed, independently lit environment both matter. This production technique uses the [Anime](anime.md) builder. The player's **Hybrid** time setting separately combines schedules and lighting.

For [Anchor-Based Modular Animation](anchor-animation.md), reuse the same placement across takes. Check every gesture against the foreground masks and [keep the environment moving](anchor-animation.md#keep-the-world-moving) when switching performances.

## Plan the shot

1. Prepare a clean full-resolution background (the plate) and an approved pose in the same perspective. Keep a foreground railing, branch or other occluder separate if it crosses the actor. Lock the camera. Match light direction, horizon and contact shadows. Start with the [display boxes](layout.md). Follow the Anime guide for permissions, optional generation, matching endpoints and seam checks. Reuse an approved clip when possible.
2. Budget pixels from the actor's **visible bounds**. At 35% of 3840 the actor needs 1344 pixels of width. A 1920-wide shot that devotes 75% to the actor supplies 1440. Check height too. Fit one uniform scale and allow room for the widest movement. A 1080-high source cannot cover a 1600-high figure at full detail. Reframe, enhance with disclosure, or rebuild the acting from rigged high-resolution art if every element must be native. Report the source, bounds, transforms and final canvas independently.
3. Apply [early upscaling](resolution.md) and lock the registration at working scale. Segment the subject, track or rotoscope the silhouette through the entire loop and hand-correct hair, fingers, contacts and translucent edges. Stabilize against fixed scenery before tracking. Keep frame indices, trims, rate and loop phase identical for color and alpha. Decontaminate edge color, extend foreground color under transparency and inspect over white, black and the plate. Resize premultiplied color and alpha together before converting back to straight RGBA. Lock the layout to the same origin across all frames. Do not center each moving silhouette separately.

## Make a complete fallback movie

Composite back to front offline. For straight RGB foreground F, plate B and coverage a in [0,1], each output pixel is `a*F + (1-a)*B`. Prefer linear light in a color-managed compositor. Place contact shadows below the actor and occluders above. Use the actual animated matte here, so gaps reveal the correct background on every frame.

This simpler FFmpeg example blends in encoded RGB. It assumes matching colors, square pixels, a static 3840×2160 `plate.png` and 576 consistently registered 1536×864 straight RGBA files numbered `actor-0000.png` through `actor-0575.png`. For this example the centered offset is (1152, 648). Replace the plate size and anchor with your measured placement inside the correct display. After [checking the toolchain](toolchain.md), set `$ffmpeg` to the absolute path of the pinned executable. Use this PowerShell example only for reviewed inputs in a private scene folder.

```powershell
& $ffmpeg -nostdin -n -v error -loop 1 -framerate 24 -i plate.png -framerate 24 -start_number 0 -i actor-%04d.png -filter_complex "[0:v][1:v]overlay=x=1152:y=648:shortest=1:format=rgb:alpha=straight[out]" -map "[out]" -frames:v 576 -an -c:v ffv1 -pix_fmt bgr0 composite.mkv
```

Check available disk space first. Verify all 576 frames, 24 fps, 24 seconds and no missing or repeated poses. A gap in numbering can end the sequence early. For animated environments, render the matching plate sequence at the same cadence and dimensions. Preserve moving regions in the film in the next step.

Never use a raw side-by-side mask or green-screen source as the builder's movie. The poster, Original, MP4 preview and WebGL fallback must each show the finished composite.

## Add environmental animation and lighting

Copy [hybrid.glsl](../assets/hybrid.glsl) alongside the manifest. Prepare an opaque RGB PNG called `zones.png` aligned exactly to the film and plate. Each channel stores a separate grayscale weight.

- **Red** permits replacing video with crisp static plate detail. Take the union of all tracked foreground positions in canvas space, including faint outline pixels, shadows, occluders and any moving background. Dilate for registration error and filtering. Set red to zero throughout this protected region and feather outward to white only where the plate matches the film. Avoid fixed bounding boxes. A red value of zero keeps the film and its common day/night grade.
- **Green** marks water where glints may animate. **Blue** marks sky where stronger night darkening is allowed. Keep these surfaces separate. The shader multiplies both by red so the effects cannot overwrite the protected actor.
- This conservative mask may leave a still area behind a moving subject. If visible, render the environmental motion under the true per-frame matte offline, then protect the animated area. For per-frame relighting up to each strand, use a custom synchronized matte renderer or pre-render the required lighting variations. A single PNG cannot track motion.

Use the supplied `loopSeconds` in the shader phase calculation. Integer cycle counts keep the wave value and slope continuous across the join. Use a fresh ID and output stem.

```json
{
  "id": "hybrid-coast-v1",
  "title": "Hybrid Coast",
  "video": "composite.mkv",
  "width": 3840,
  "height": 2160,
  "layers": {
    "shader": "hybrid.glsl",
    "textures": {
      "plate": "plate.png",
      "zones": "zones.png"
    }
  }
}
```

```sh
node "<skill>/scripts/anime.cjs" scene.json Hybrid-Coast
```

With full lighting strength at daylight 1, black zones preserve the film, red alone selects the plate and yellow enables water glints. Original and zero strength return the movie. The shader omits the strength mix because the template applies it. Match colors at boundaries after H.264 encoding and check [time of day](daylight.md) across the loop.

## Verify playback

- Stock controls cover film speed, light variation, screen drift and time of day. Hair and limbs baked into the video share its clock. Test H, Space, R, F, speed, persistence, offline start, poster and simulated WebGL loss. Inspect `window.swLayerError`. Compare the MP4 and Original with drift and light variation disabled.
- Check actual canvas size under display overrides. Inspect fast edges and stationary details at 100%, the loop at several speeds, midday and midnight. Check for a frozen halo in the protected area. The builder MP4 omits HTML-only effects. Follow [export and verification](verification.md) for the final files and any display preview.
- The standard layered shader updates with decoded frames and lighting changes. A 24 fps take supplies 24 actor frames per second. For an independent 60 Hz environment, customize a private copy of both the layer renderer and the template. The Anime template requests `swPreferredFPS(30)` and otherwise gates overlays at 31 ms. Adjust the request and pacing for 60 Hz, check the display cap, use a separate pause-aware elapsed clock and reuse the video texture between decoded frames. Changing the FPS preference alone cannot animate a shader driven by film time.
- Alternatively composite 1440 output frames over 24 seconds at 60 fps, selecting actor frame `floor(i*24/60)` for output frame i from 0 through 1439. This repeats poses with alternating holds. Check for judder and measure actual playback before promising 60 fps.
