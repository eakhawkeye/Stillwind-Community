# Animation and modeling

Choose the simplest representation that survives the intended motion. Keep a private, editable master and output only assets understood by the selected [Classic](classic.md) or [Anime](anime.md) packager. Neither imports rigs, GLB files, Blender projects or simulations directly.

## Separate the scene

1. Start from the [measured layout](layout.md) and [final working scale](resolution.md). Annotate the still. Mark the horizon, ground plane, vanishing points, light and wind vectors, contact shadows, joints and maximum displacement. Decide which elements pass behind or in front of others. Keep a clean, ungraded reference.
2. Use existing layers or obtain initial masks with an available local segmentation tool. For animated footage propagate masks in both directions from reliable keyframes. Correct drifting boundaries at occlusions and verify every reappearance. Trace hard silhouettes and refine semitransparent edges and holes by hand. Inspect hair, fingers and lettering at 100% and against contrasting backgrounds.
3. Rebuild exposed surfaces separately at each depth. Expand the footprint by the maximum relative motion at 180% control settings, parallax and filter radius. Preserve static background registration. Decontaminate edge pixels and extend foreground colors under transparency. Keep moving cast shadows on their receiver.
4. Composite far to near. Store depth and coverage separately. A bright sleeve can be opaque. Use straight-alpha PNGs for the Classic packager and pack independent scalar masks into opaque RGB where practical. Check the zero-motion reconstruction against the source.

## 2.5D and rigged characters

For tiny camera offsets project the layers onto planes. A simple perspective offset is proportional to `1/z - 1/focusDepth`, with positive camera-space depth z. Clamp offsets to available background. Avoid perspective changes that expose an unmodeled side. Keep global parallax separate from screen drift.

Build a torso root with shoulder, neck, head and limb children. Parent eyes, lids and hair roots to the head, sleeves to the arms and held objects to the grasp. Set pivots at joints, overlap seams under rigid parts and normalize skin weights. Use inverse kinematics or pinned targets for the feet and grip. Preserve bone lengths. Test silhouette, elbows and contact points at both extremes.

- Start with five gentle breaths per 24 seconds. A 0.2–0.35% lift is roughly 4–8 pixels at 2160 lines. Transfer only part to the head and delay fabric. Draw or rig actual eyelids for blinks. Keep the iris behind the closing lid.
- For hair, anchor roots and split independent locks. For normalized distance s from the anchor, try `A*s*s*sin(k*t - lag*s + phase)` along the local wind direction. Here t is the Classic angle, k is a positive integer, and A is in pixels. Vary stiffness, mass and phase. Test for crossings, inverted triangles and penetration.
- Use pin constraints on collars, hems at attachment points and cape clasps. Let loose fabric follow the gust with inertia. Rigidly transform armor and weapons. Use damped secondary motion on hanging objects.
- For Classic, implement simple inverse transforms and local displacement in the supplied fragment shader. Sample color and coverage at the same displaced coordinate. A skinned vertex mesh needs a custom renderer or a baked pass. Never expect the stock fullscreen triangle to load a skeleton.

## Environmental motion

For a crossing, mark positions on one path in canvas pixels. For constant velocity, hidden time equals path length through the gap divided by speed. For an accelerating object, evaluate its position continuously through that interval. Never restart the trajectory at a monitor edge. Simulate the arrival and local response inside the receiving box.

Check each visible effect at full display size during the first build. Match the requested style and preserve intentional softness.

- **Wind and atmosphere.** Drive related effects with a shared breeze. Split near and far foliage, vary branch leverage and restrain trunk movement. Give clouds distinct drift speeds and fog depth-dependent density. Keep fine cloud edges stable under motion. Seed particles once, weight rain and snow by distance and use tileable coordinates or fade particles through offscreen wraps. Keep foreground effects clear of eyes.
- **Water.** For realistic seas, combine long swells, shorter crossing waves and fine wind ripples in world space. Vary direction and phase speed by wavelength. Project the surface in perspective and derive normals from its slopes. Keep nearby crests crisp and progressively filter waves smaller than a pixel toward the horizon. Check for repetitive bands and stretched noise.
- **Light and reflections.** Reflect the sky, light sources and moving silhouettes at the same instant. Distort only the reflection inside the water matte. Filter it by surface roughness and pixel footprint using mipmaps or multiple samples. Match the broad light path to the source and let individual facets catch glints. Check consecutive frames for jagged cutouts and flicker. If highlights strobe, integrate samples over a short shutter interval with time wrapped at the seam. Follow [daylight](daylight.md) for shoreline and sky changes. Keep fire and neon illumination local to receiving surfaces and avoid global flashes.

Use elapsed seconds and integer cycles for seamless loops. Periodic modulation must also close at the boundary. For a simulation use a fixed integration step, warm up through repeated forcing, then compare the first and following-cycle state and velocity. Repair any discontinuity before baking. For output rate f and duration T, sample frames i at i/f with 0 ≤ i < T×f. Exclude the repeated endpoint.

## 3D authoring

Use real geometry for visible perspective changes, rotating objects, articulated action, self-occlusion or view-dependent reflections.

1. Check for a local Blender installation, compatible project and render engine. For an authorized external 3D job, check the selected model and supported inputs, cost, usage rights and export types first. Keep offline tasks local. Treat generated geometry as a starting mesh. Never execute scripts from an untrusted scene.
2. Block out at consistent world scale. Match focal length, horizon, vanishing lines, ground contacts and camera crop to the approved frame. Lock the wallpaper camera unless movement was requested. Confirm an unlit silhouette before detailing.
3. Inspect each subject at its largest projected size. Subdivide visible curves until unwanted facets disappear. Model openings, bevels and trim that affect the outline or catch light. Repair nonmanifold surfaces, flipped normals and intersections. Smooth normals across curves and split them at hard edges. Retopologize along bends, unwrap UVs, pad textures and check texel density at the closest view. Anchor approved art to the surface and reconstruct hidden sides. For realism, vary roughness and normal detail by material and check highlights through rotation. For cel shading, preserve controlled light bands and stable outlines.
4. Rig, weight-paint and test extreme poses. Configure collision proxies, cloth pins and hair constraints. Cache simulations only after checking contacts and the loop. Keep volumetric effects behind the correct surfaces. Use stable sampling to limit shimmer.
5. Test a full-size close-up in motion and use a lower-resolution cycle for timing. For fine moving edges, try 4 × 4 supersampling (16 samples per output pixel) where supported. In a custom renderer, reuse a padded tile around the subject and resolve premultiplied color and coverage together. Account for any existing render scale before allocating samples. Compare thin features and diagonal edges in adjacent frames. Avoid blurring the whole subject to hide aliasing.
6. Render at 100% of target dimensions or supersample, preserve a lossless sequence, separate depth, alpha and shadows if needed, and apply the display transform once. For 24 seconds at 24 fps in Blender use frames 1–576, with the matching endpoint keyed on 577. At 60 fps use 1–1440 with the matching key on 1441.
7. Export still passes to Classic or a complete silent loop to Anime. For separate performance and scenery follow [hybrid compositing](hybrid.md). Keep source rigs, maps, caches and license notes private. Verify [playback and delivery](verification.md).
