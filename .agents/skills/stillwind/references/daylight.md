# Time of day

Start from the final upscaled, aligned, seamless scene. Keep the approved Original ungraded. Preview 24 hours of lighting at several fixed poses before judging it in motion. Decide what must move independently. A simple grade works for indoor ambient changes. For a sky, water and a silhouetted subject, plan separate lighting for each. Use a schedule in the player for unrelated scenes. Never bake a user's location into an asset.

## Shared controls

Classic and Anime time-enabled builds embed [time.js](../assets/time.js). The player supplies the controller to older files. H exposes Original, System clock, Manual and Preview day (60s), previously Day in 60s. In Adaptive and Hybrid modes the display drives the lighting, with the tour available for local previews. Scheduling is handled only by the Windows app. The selected source controls the light while the film loops at its own pace.

For [audio](audio.md) in the same scene, treat the lit frame as the resting appearance. Keep lighting updates running while the accent responds. Leave the clock, brightness, strength and any saved choices unchanged when audio starts or ends.

## Accelerated desktop playback

Select **Time of day**, **Adaptive**, **Accelerated**, then **Full day lasts**. Offer 60 seconds, 5, 15 or 30 minutes, 1 hour or Custom (10 to 86,400 seconds). Save the cycle and apply the wallpaper. Use Hybrid for lighting plus file changes or Schedule for files alone. Cues follow simulated time. Allow enough real time between cues to decode each replacement.

The Windows player supplies a shared start time and duration to each window on a display. The preview can close independently. Existing HTML that implements the Stillwind time API works without re-export. Standalone H tours stay temporary. For custom lighting, consume the supplied fractional hour, elevation and daylight even when `source` is `Accelerated`. Avoid deriving the day from the video position, hardcoding a one-minute period, or applying the slow Clock/Solar interpolation to fast updates.

Test the saved source separately from the H tour. Close the preview and observe the independent player at quarter, half, three-quarter and full period. Check rollover through midnight, including across video loops. Change the duration, pause and resume, then return to Manual and confirm the time stops advancing. Report which checks ran in a browser and which ran in Stillwind.

Custom pages can define `window.swRenderTime = t => { ... }` before time.js to handle lighting directly. The callback receives null for Original. Otherwise `t.hour` is a fractional hour on the normalized day, `t.minute` is the schedule position, `t.elevation` is in degrees, and `t.daylight`, `t.brightness` and `t.strength` are fractions. The host applies brightness once. The page handles strength. The controller exposes `window.swTime` and dispatches a `stillwind:time` event with the same detail.

For any number of named looks use strictly increasing hours in [0,24). For example, `swBlend([5, 7, 12, 17.5, 19, 22], t.hour)` returns indices `from`, `to` and a smooth `weight`. Blend colors or light levels between the two indices, including the last-to-first interval. The same slider works with different counts of looks.

## Design a full day

1. Pick at least dawn, day, dusk and night looks. Use a consistent direction for the key light, the rim on moving objects and the path of its reflection. At sunrise, warm the horizon before lighting the tips of hair and nearby surfaces. At dusk, dim direct light before lifting windows or stars. Preserve readable shadow detail at night. Vary the color and falloff by material.
2. Remove or isolate baked disks, highlights and deep shadows before moving them. Layer distant sky, lights, clouds and foreground in depth order. Grade the figure with the environment while shielding it from stars and cloud textures. Align separate masks at final canvas size. Dilate protected regions by tracking error, then feather edges.
3. Use one sky and one clock through every display box, including hidden portions. A sky on one display can light a pool or windows on another. Check the light path inside each visible area and compare matched frames across the handoff. Use cyclic transitions across midnight. Keep the recurring wind, water and performance independent of the user's day length.

## Classic

Set `"daylight": true` in a [Classic manifest](classic.md). In `paint`, sample your masks with `p/size`. Use `swHour`, `swAltitude` and `swDaylight` for lighting. Finish with `mix(original, lit, swStrength)` exactly once. The Original view sets strength to zero. Classic starts in Original, so explain how to choose a time source in H or Stillwind.

## Layered Anime

Reuse an approved, seamless, locked-camera loop where possible. Add a layers object to the [Anime manifest](anime.md). Work inside the manifest directory. In this example use a film at the exact canvas size. Supply the logical width and height for a padded take. Layered Anime starts with the system clock. H also offers Original.

```json
{
  "title": "Coast",
  "id": "coast-v1",
  "video": "loop.mp4",
  "layers": { "shader": "scene.glsl", "textures": { "skyMask": "sky-mask.png" } }
}
```

The shader must define `vec3 paint(vec2 p, vec3 c)`. Coordinates run from (0,0) at the top left to (1,1) at the bottom right. The source color is c. For neighboring colors use `sampleFilm(uv).rgb` so codec padding stays invisible. The WebGL 2 template supplies `resolution` in logical pixels, `hour`, `altitude`, `daylight`, `amount`, `seconds` and the trimmed film duration `loopSeconds`. Use integer multiples of `6.283185 * seconds / loopSeconds` for periodic motion. The template blends your result with c using amount. Optional textures are up to 15 embedded PNGs, each named with a unique GLSL identifier. Omit textures for procedural layers.

A minimal example for a static sky mask with a white sky and black foreground follows.

```glsl
vec3 paint(vec2 p, vec3 c) {
    float sky = texture(skyMask, p).r;
    vec3 night = c * mix(vec3(.37,.44,.63), vec3(.14,.24,.51), sky);
    return mix(night, c, daylight);
}
```

The [coastal shader](../assets/coast.glsl) includes motion-dependent foreground keys, clouds, stars, sun, moon, shoreline and reflected light. Copy it alongside the manifest and adjust the filename. It needs no mask files. Its horizon, mattes and colors fit one specific composition. Recalibrate against several frames for every new composition. Sample moving hair, bright fabric and fine details throughout the loop. Keep sky lights behind the subject. When a moving silhouette cannot be keyed cleanly, use a suitable clean plate or a separately prepared matte. Check the seam in any effect driven by seconds.

## Protect moving foregrounds

Pale fabric, shaded whites, rim lighting and thin ties can share colors with clouds or foam. A color key alone can let stars or waves show through solid objects. Separate **coverage** (what blocks the sky) from **lighting** (how bright the surface looks).

1. Prefer the layer's alpha or an animated matte. Preview the mask over a contrasting background. Opaque interiors should stay solid. Preserve intentional openings and translucent edges.
2. For a flattened loop, measure the full range of motion. Where a distinct lit outline encloses a solid surface, search a small area for that edge on each frame, fill inward and feather only the boundary. Keep the search away from unrelated lights. If the outline disappears or crosses another object, use a tracked matte.
3. In `coast.glsl`, `subject` searches from the left for a bright outline. The normalized bounds, scan direction, green threshold, fallback edge and feather width all belong to that shot. Refit or remove the entire scan for a new scene. A fixed rectangle can leave a visible patch of the original sky.

## Light on moving water

Use the reference photo to guide highlight color and falloff. Preserve the scene's existing sky and ocean palette unless the request includes them.

- Keep the source ripples' brightness variation. Subtracting a fixed amount of brightness to remove baked sunset color can turn the outer glints into dark outlines. Check that bright crests stay brighter than adjacent troughs.
- Separate the broad reflection from the individual wave glints. In `coast.glsl`, `sunpath` sets the broad glow and `gleam` follows the animated crests. Blend toward nearly white daylight with a trace of warm yellow at the brightest points. Let blue water show between glints. Avoid a solid white stripe or cyan halo.
- Feather the correction across the reflection, taper it at the shoreline and fade it with solar elevation. Refit the original reflection center, width, amber key and shoreline to each shot. Preserve dusk and moonlight when changing daytime only.
- Let the composition determine the celestial path. The coastal example allows the sun and moon to pass above the frame. Keep their reflections continuous as they leave view. Check the horizon for a second disk or a baked reflection left behind.

## Verification

Compare matched frames with drift disabled, including a close crop at native resolution and the full composition. Check the widest motion, the loop seam and intermediate frames. For a moving edge, inspect coverage through the full loop where practical. For reflections, compare the center, both edges, nearby water and shoreline at morning, noon and afternoon. Check sunset and midnight for unintended changes. A manual slider or accelerated tour tests the artwork. To test automatic updates, leave Clock or Solar running and observe `window.swTime` over several ten-second intervals.

Use a fresh output stem and review both the rendered HTML and original clip. For the template preview [export a tour](verification.md) and mask only the resulting preview. Scrub midnight, sunrise, noon, sunset and twilight. Inspect the 60-second tour, H and R, pause, resume, the horizon, fine edges and the source loop boundary. Verify that Original returns to the ungraded clip. Look for double reflections or visible rectangular masks. If WebGL 2 or compilation fails, the movie remains available. Inspect window.swLayerError and fix errors before shipping.

When testing scheduled changes, try at least two files in an isolated library with the user’s permission. Keep test data, private footage and generated HTML out of public reports.
