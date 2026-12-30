# Source quality and upscaling

## Plan the pixels before generating

1. Read the [display layout](layout.md) or exact width × height first. Mark every visible area, monitor gap, icon margin and taskbar. Keep faces, text, contacts and the full motion range inside usable regions. A generator's available ratios are intermediate formats. Fit the output back to the planned canvas without stretching.
2. For a new still, use a suitable available creation tool approved for the task. Describe one full-bleed frame, subject placement, horizon, lighting, palette, the background behind moving elements and room to move. Give normalized subject and horizon coordinates if the tool accepts them. Keep all original files. Check actual dimensions, cost and permissions before using an external service.
3. Obtain the full file, never a gallery thumbnail. Record source and target width and height, crop, intended physical display size, and the origin of each layer. For cover fit use `scale = max(targetW/sourceW, targetH/sourceH)`. Visible source extent is `targetW/scale` by `targetH/scale`. Include extra zoom and drift when determining usable detail. Inspect nontrivial crops and recompose before animating. Do not stretch.
4. For strict native output, obtain a sufficient original, regenerate at size, or render geometry and procedural elements directly at target resolution or higher. If the tool only returns smaller images, explain the gap. Seek an accepted change before substituting enlargement for a strict native requirement. An output size, metadata tag or model name alone proves nothing about original detail.
5. When a single image cannot cover the scene, generate overlapping **new** regions at the required pixel density using locked perspective, fixed landmarks and common color references. Compare joins at full size, blend only overlaps and report a stitched result. Relabel enlarged or regenerated areas honestly. Keep approved faces and fine outlines away from joins.

| Evidence | Report |
| --- | --- |
| Original at or above target detail in both axes after crop | Native artwork at the specified size |
| Geometry rendered at or above target | Native render, identify limiting textures |
| 800 × 1200 film enlarged to 1600 × 2400 | 2× upscale, state the actual method |
| Detailed background with a smaller performance | Mixed source, give foreground coverage |
| Unknown processing history | Measured dimensions, provenance unverified |

For a performance insert, measure the actor at the tightest usable crop **throughout** the take. If 40% of a 2000-pixel-wide view belongs to the character, plan for at least 800 actual pixels of silhouette width. Check height independently. A lower-resolution take can supply the acting while a separately rendered plate supplies detail elsewhere.

## Budget detail for each display

Keep three measurements separate. The logical canvas locates the displays. The source resolution determines how much texture detail survives a crop. The drawing buffer determines how finely local motion, shading and edges are sampled. Increasing one cannot repair a shortage in another.

1. At the closest pose or greatest zoom, estimate the pixel footprint of each major subject and environmental effect on each visible display. When physical output dimensions are known, account for enlargement of smaller template regions during playback. Leave the measured rectangles unchanged.
2. Trace the lowest-resolution step for each element, including cutouts, masks, geometry, offscreen passes and reflections. For a large foreground model, check curves, bevels, normals and surface detail. For broad water, clouds or shadows, check both the fine structure and its movement across the whole visible area. See [motion and modeling](motion.md).
3. Give the most visible features enough original detail, then filter their edges at the final viewing size. For fine moving silhouettes, try targeted 4 × 4 sampling where practical. A 150% drawing buffer gives 2.25 times the pixel count over the whole canvas. It does not supply 16 samples per pixel or add missing detail to a film.
4. Keep the requested style. Preserve painted shading, authored depth of field, intentional pixel grids and film cadence. For Anime and hybrid work, check decoded frames and the resolution of each insert before compositing. Use the [Classic render scale](classic.md#render-scale) for real-time procedural detail.

## Lock scale before effects

Upscale the clean artwork early. If an animation tool returns fewer pixels than its input, retrieve the original movie, settle the crop and seam, then upscale the clean take before adding detail or reactive masks. Use one shared transform for all passes. Recheck edges after every resample. The movie builder can fit a source conventionally, but it cannot reconstruct missing detail.

Work at the exact logical size. For a 4:2:0 movie, round each odd axis **up** by one and extend the last column or row on the right or bottom. Keep the original top-left origin. Keep all scene geometry, artwork and masks at the logical size. The HTML clips the codec padding. Never center an odd extra pixel or resize the padded image into the logical rectangle. For pre-padded video, give the Anime builder the logical size and follow its passthrough instructions.

## Choose enhancement by comparison

Keep the unmodified source and create a deterministic Lanczos baseline at the same crop and dimensions. Fit SDR stills consistently in sRGB and handle video range, transfer and primaries explicitly. Do not silently reinterpret HDR as SDR. Use lossless intermediates when possible. For masks use coverage-aware filtering. Upscale clean color separately from coverage, extend edge colors and check compositing on dark and light backgrounds.

- **Still art.** Repair anatomy, broken outlines and missing surfaces with a suitable editor before enhancement. Lock approved regions. Test a locally available anime-specific Real-ESRGAN model or waifu2x for line art, or a general Real-ESRGAN model for detailed scenery. Verify actual executable, model files, license and supported scale. Use modest denoising. Disable automatic face replacement. Tile with overlapping context if memory is tight and check tile edges.
- **Video.** Prefer a verified sequence-aware enhancer. For a periodic clip, prepend final and append initial frames to cover its temporal window, process in order, then discard exactly that padding. For a frame-only tool retain lossless zero-padded frames and original timestamps, test consecutive frames and the wrap for crawling details, and reject unstable output. Check a stationary background patch, eyes, hair, line width and reflections against the baseline. No automatic sharpening pass after enhancement. Inspect the final encode for halos and compression shimmer.
- **Tool selection.** Use installed trusted tools or authorized connected options. Record model/version, scale, tile size, overlap, denoise, seed when exposed and input/output frame counts. Respect local-only work. If a requested AI tool is unavailable, identify it and keep the baseline labeled as conventional scaling. No invented model IDs, silent installs or unapproved uploads.
- **Motion cadence.** Preserve anime holds and the requested film rate, typically 24 fps. For realistic motion only when useful, test an installed optical-flow or RIFE interpolator with wrap context. Sample the target timeline once, including the last-to-first transition and excluding the duplicate endpoint. Check hands, occlusions and rain. Reject doubled limbs and warping. Record generated frames separately from captured or drawn frames.

For an installed [official Real-ESRGAN Python checkout](https://github.com/xinntao/Real-ESRGAN/blob/master/inference_realesrgan.py), first inspect its local help and verify the chosen weights are present to avoid an automatic download. For a **still**, adjust these paths to private working files and a verified local model.

```sh
python inference_realesrgan.py -n RealESRGAN_x4plus_anime_6B --model_path "weights/RealESRGAN_x4plus_anime_6B.pth" -i "source.png" -o "candidate" --outscale 2 --tile 512 --tile_pad 16 --ext png
```

This example uses a 4× network with a final 2× output. Verify the installed version's options and compare at 100%. Favor the baseline if the model invents details. After enhancement, cut layers and make the [rig](motion.md) at the final working scale, or scale all existing masks, pivots and displacement units consistently.

## When footage is needed

Prefer local procedural effects for an otherwise still scene. For acting, use the requested available workflow. Check the supported input roles, dimensions, duration and cost before a new job. Choose a locked camera, a continuous action and matching start and end images where supported. Track each authorized job once. Verify the full downloaded original with [inspection](verification.md). See [Anime](anime.md) for shot design and optional Higgsfield usage.
