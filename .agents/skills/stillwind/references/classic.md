# Stillwind Classic

Use Classic for locally animated layers and procedural effects. First follow the [intake](../SKILL.md#ask-once-for-the-missing-details) and settle the [display layout](layout.md). Use the original composition, identity and palette unless the brief changes them. Plan the motion and its timing in the full canvas, then inspect each display crop. For more complex separation, rigging, physics or rendered geometry see [animation and modeling](motion.md).

## Inspect and separate

1. Obtain the full-resolution source. Follow [source quality](resolution.md) to fit or extend the artwork and upscale before tracing the cutouts. Register all layers to the requested width and height, including odd dimensions, offsets and unseen gaps. Preserve proportions. Verify that crops keep important features and their entire paths in view. Remove all planning guides.
2. Identify the static plate, occlusion order, attached points, depth, wind direction, light sources and small elements worth moving. Use actual layers if provided. For a flat image, isolate moving silhouettes with carefully traced curves, segmentation refined by color and edge information, or hand-corrected masks. Check the mattes at 100%, including gaps between fingers, hair wisps and cloth trim. Keep sharp edges crisp with subpixel antialiasing. Do not reuse coordinates from another composition.
3. Reconstruct what each moving edge will uncover. Extend the correct surface behind it at least the maximum relative displacement plus filtering margin, including at 180% slider settings. Fill hair over clothing with clothing, fabric over a crowd with market detail, and so on. Reconstruct separately for each depth. Clean color fringes and dilate foreground edge colors. Preserve the untouched source elsewhere. Avoid double silhouettes, holes, smeared strips and baked shadows that move with the wrong object.
4. Composite back to front. Sample each layer's color and matte at the same independently transformed coordinates. Leave underlying geometry fixed in world space. Prefer articulated transforms and anchored deformation meshes or spatially varying shader coordinates on individual cutouts. Never simply warp a rectangular region of the flattened source. Preserve rigidity of armor, architecture, faces and lettering. Keep global camera drift separate from local movement.

## Animate

- Start with a 24-second loop targeting 60 fps. Use elapsed time, integer cycle counts and periodic phase modulation. Match pose and velocity at the seam. Fade particles through their wraps. Keep the frame steady apart from intentional camera drift.
- For a resting character, begin with five gentle breaths per loop, chest and shoulder lift around 0.2–0.35% of frame height, smaller delayed secondary motion consistent with clothing, and slight arm sway pivoting near the shoulders. Keep hands and equipment connected. Adjust for pose, anatomy and support. Anchor hair roots and cloak fasteners. Let independent sections of hair and fabric trail the same breeze with varying inertia. Let curls move across clothing and the cape move across the background. Avoid rubbery motion.
- For scenery or objects, choose suitable mechanics such as separate foliage, ripples, shifting reflected light, mist or restrained particles. Use local illumination only where motivated. Select meaningful controls for the actual scene.
- Keep the bundled Screen drift and Color variation controls at zero for precise alignment. Check the path with both enabled as well. Preserve dark values and avoid flashing. Do not claim burn-in prevention.

## Build

Use the bundled [pack.cjs](../scripts/pack.cjs) with Node.js. Keep [paths.cjs](../scripts/paths.cjs), [audio.cjs](../scripts/audio.cjs), [audio.js](../assets/audio.js) and [time.js](../assets/time.js) in their installed relative locations. In the private scene folder write a UTF-8 manifest, a shader and the aligned textures. Reference only local files inside that folder. Start with the original scene and a fresh output name. This example uses a portrait canvas.

```json
{
  "title": "Evening Wind",
  "id": "evening-wind-v1",
  "width": 1440,
  "height": 2560,
  "renderScale": 150,
  "seconds": 24,
  "textures": {"plate":"clean.png","cloth":"cloak.png","hair":"hair.png"},
  "controls": {"wind":"Cloak","curls":"Hair"},
  "shader": "scene.glsl"
}
```

- Supply 2–16 same-size PNG textures, each side 2–16,384 pixels and within the target GPU's texture limit. Use opaque RGB for packed masks and straight alpha for cutouts. Include width and height to catch mismatches. When both are omitted the texture size defines the canvas. The builder does no cropping or scaling.
- Stillwind accepts at most 128 MiB for the HTML and any accompanying assets together. Embedded PNGs grow by roughly one third through base64 encoding. Leave headroom for scripts and shader code. If needed, combine masks into separate color channels, remove redundant layers and compress PNGs losslessly. Retain the exact canvas dimensions.
- `pack.cjs` checks decoded pixels separately. Allow 100 million pixels per image and 256 million in total. Above 64 million total, the packer warns and estimates memory for one RGBA copy. Eleven 3840 × 2160 layers need roughly 348 MiB for that copy alone. Preserve the requested version and offer fewer layers or a separate lower-resolution version when needed.
- Choose a stable ID of lowercase letters, digits and hyphens per wallpaper edition. Use unique GLSL identifiers. Control keys must start with an ASCII letter, include only letters, numbers or underscores, and fit in 32 characters. Give each a plain label of up to 64 characters. Use at least one scene control and at most 16 controls in total, including drift, tone and any audio channels.
- Implement GLSL ES 3.00 `vec3 paint(vec2 p)` returning opaque RGB in 0–1. The builder supplies `vec2 size`, top-left pixel coordinates p, angle `float t` from 0 to 2π, sampler2D uniforms named by textures and float uniforms named by controls (0–1.8, default 1). Use every control. Omit version, uniform declarations and main. For example, this complete shader moves cloth and hair over a background. Adapt the motion and anchors to the supplied art.

```glsl
vec3 paint(vec2 p) {
  float distanceFromRoot = smoothstep(.28, .64, p.y / size.y);
  vec2 clothOffset = vec2(3.0 * wind * smoothstep(.52, .9, p.y / size.y) * sin(t), 0.0);
  vec2 hairOffset = vec2(4.0 * curls * distanceFromRoot * sin(t - .4 * distanceFromRoot), 0.0);
  vec3 c = texture(plate, p / size).rgb;
  vec4 fabric = texture(cloth, (p - clothOffset) / size);
  vec4 strands = texture(hair, (p - hairOffset) / size);
  return mix(mix(c, fabric.rgb, fabric.a), strands.rgb, strands.a);
}
```

Run from the scene folder. Replace `<skill>` with the installed skill directory.

```text
node "<skill>/scripts/pack.cjs" scene.json Evening.html
```

The builder embeds the source images and shader in a silent WebGL 2 page. It provides drift and tone, H controls, live percentages, persistent settings, cross-window updates, Space pause, R reset, F fullscreen and context recovery. Reserve `drift`, `tone`, `size`, `swBuffer`, `t`, `frag` and the lighting and audio uniforms below. Keep the export offline.

## Render scale

For a new detailed scene, start with `"renderScale": 150`. This enables **H → Render scale** from 100% to 200% in 25-point steps. It uses one of the 16 property slots. Reserve `swRenderScale` when enabled. Set the field at the top level, outside `controls`. Omitting it preserves the original builder behavior and control count.

Keep the manifest, textures, template coordinates, `size` and `p` at the requested logical dimensions. The builder rounds each scaled axis to the nearest pixel. A 3840 × 2160 scene at 150% requests 5760 × 3240 internally. The player can constrain the buffer, and the builder steps down if the GPU cannot supply it. Use `swBuffer` for the actual drawing dimensions and `size / swBuffer` for one physical pixel in scene units. Resize custom render targets with the drawing buffer. Keep display zoom at 100%.

Compare 100% and 150% in motion on the target hardware when available. Choose the highest useful setting that sustains the requested cadence and respects memory and power constraints. Use 100% for a native pixel grid or when extra samples give no benefit. For thin edges, see [targeted sampling](motion.md). The slider controls the overall buffer independently of any sampling inside the shader.

## Add lighting, audio or both

First verify the unmodified loop at full size. Add the requested behaviors in one manifest and save a new output. For both, set `"daylight": true` alongside `"audio": "level"` or `"audio": "bands"`. Apply the audio accent after the lighting mix so it still works at zero lighting strength. For neither, omit both fields.

**Time of Day** — Set `"daylight": true`. The builder passes `swHour` (fractional local or simulated hour), `swAltitude` (degrees), `swDaylight` (0–1) and `swStrength` (0–1). Use `swStrength` and at least one time signal. Keep all lighting changes proportional to strength and restore the precise base color at zero. The host handles brightness. For example, add a full-size `skyMask` texture with white sky, then insert the following after sampling the clean plate and before compositing the hair and clothing. Adjust each surface separately for the actual artwork.

```glsl
float sky = texture(skyMask, p / size).r;
vec3 night = c * mix(vec3(.46,.50,.61), vec3(.16,.24,.55), sky);
float twilight = 1.0 - smoothstep(0.0, 12.0, abs(swAltitude));
vec3 relit = mix(night, c, swDaylight) + sky * twilight * vec3(.12,.05,.01);
c = mix(c, relit, swStrength);
```

Check H → Manual and Preview day (60s). Use System clock or the player's time settings for ongoing changes. See [lighting checks](daylight.md#verification).

**Audio** — Set `"audio": "level"` or `"audio": "bands"`. Use `swLevel` or all three of `swBass`, `swMids`, `swTreble` in the shader. The [audio guide](audio.md) shows how to place a local effect with an ordinary texture. The builder manages live uniforms and their H controls.

## Verify and deliver

- Compare zero-motion output to the original. With drift and lighting off, check that the background stays still outside moving silhouettes. Inspect overlaps, maximum motion in both directions and onset of the next loop. Fix ghost edges, exposed borders, geometry slipping and abrupt changes. Check OLED variation at multiple times. Distinguish measured results from expectations.
- Test offline loading, shader compilation, sliders, H show/hide, reset, persistence and pause/resume. Resolve any `window.swError`. After `window.ready`, `window.swSeek(seconds)` pauses at an exact loop phase. For paired comparisons set `window.swPreviewMinute(minute)` first. Read back the canvas in the same call.
- Follow [verification and export](verification.md) to render the silent MP4 from the final HTML, plus the [display preview](layout.md#make-and-check-the-display-preview) for a template. Check duration, frame count, padding, loop and alignment before delivery. Report which checks ran.
