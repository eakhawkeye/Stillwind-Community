# Anchor-Based Modular Animation

Use this option when the user wants quiet motion most of the time, occasional distinct actions, or a scene they can extend later. An **idle** is the default loop. Each **idle breaker** is a self-contained performance that leaves and returns to the same **anchor**, a single approved frame of the subject and set. This is a small animation state machine. A continuous story or a moving camera usually works better as one [film](anime.md).

- [Design the anchor and the performances](#design-the-anchor-and-the-performances)
- [Match the cuts](#match-the-cuts)
- [Schedule the actions](#schedule-the-actions)
- [Keep the world moving](#keep-the-world-moving)
- [Add an idle breaker](#add-an-idle-breaker)
- [Prove the joins and deliver](#prove-the-joins-and-deliver)

## Design the anchor and the performances

1. Map the [displays](layout.md) first. Sketch the idle and the largest gesture at final scale. Reserve clearance for fingertips, loose hair, reflections, camera drift and the taskbar. A 16:9 performance can occupy part of an ultrawide scene. Plan the extension of the set and the secondary display before production. Save one transform from source pixels to canvas pixels for the actor, mattes and effects.
2. Approve one drawing in the final style. Save the lossless master and the exact frame used for generation. Lock camera, perspective, line weight, palette, exposure, framing, expression, costume, contact shadows and background details. Record anatomical left/right, joint landmarks and which hand supports weight. Keep limbs distinct through turns. If a roll swaps a mechanical arm or merges the feet, simplify the turn, stage a readable silhouette and fix the action before matching.
3. Start with the idle. Choose a restful point in the breath where motion is small. Direct secondary motion to settle naturally there. Give each breaker one readable action with a neutral lead, anticipation, response and recovery. Match the direction and speed of the breath, hair and fabric on both sides. Keep changes to the world on separate layers.
4. Animate locally or follow the [approved provider workflow](anime.md). Check actual start **and** end image support, duration, aspect, cadence, resolution and quote. When available, supply the identical approved frame to both controls for every take. A style reference alone gives no endpoint guarantee. If an endpoint is unsupported, plan a local return or choose another approved route. Never chain from the last generated frame. Keep display guides local. Confirm transfers and cost separately, including new takes and retries.
5. Test motion cheaply at a supported draft resolution when useful. Inspect anatomy, gaze, contact and the loop before committing to final quality. Keep a private record of the approved anchor version, source rights, settings, prompts, frame counts, fit, masks, cues and export order. Preserve existing masters. Distinguish native detail from [upscaling](resolution.md).

### Example from Lena's orbital scene

| Module | Direction | Example automatic interval |
| --- | --- | --- |
| `idle` | Kneeling on the bed, gaze on the planet, quiet breathing, occasional blink, gentle hair follow-through | Default |
| `hair` | Tuck a strand back, allow the ends to settle, resume the same gaze and supporting pose | Every 4 completed idles |
| `wisp` | Look down, open the mechanical hand, receive a light, lift it, release it and settle | Every 7 completed idles |

Keep the palm empty in the film if adding the light locally. This lets the same wisp travel from the lower receiver across the gap into the moving hand. Reuse the structure with other subjects. The numbers, gestures and layout are examples.

## Match the cuts

- Measure each original with the reviewed FFprobe. Check decoded frame count, first and last timestamps, cadence, pixel and display aspect, color range and transfer, streams and rotation. A nominal 1080p, 15-second take arrived at 1912 × 1080 with 361 frames. At 24 fps the target was 360 frames numbered 0–359. Inspect the extra frame before trimming. Preserve the recovery.
- Apply the same fit, crop or extension, grade and [final resolution](resolution.md) to every module. Align fixed landmarks at native size. Normalize to square pixels and the same constant frame rate, zero-based timestamps and track timebase. For already regular 24 fps material, `settb=1/24,setpts=N` after trimming aligns the interior. Convert variable-rate material intentionally first. Use matching silent H.264 yuv420p encodes with identical color tags and no private metadata.
- Match the pose by hand first. If only a slight residual difference remains, ease the first and last few interior frames toward the approved drawing. Inspect the eyes, fingers and hair during this correction. Doubled contours, a drifting set or an arm that changes sides require a repair or a new take.
- For exact decoded endpoints, encode a single canonical intra frame once. Surround **N − 2** interior frames with a copy of that same encoded frame at each end. Use compatible stream parameters, a self-contained first keyframe in each piece and closed GOPs. The 24 fps example used no B-frames and a 24000 track timescale. Concatenate by stream copy with exact durations (1 + 358 + 1 frames). Verify timestamps and decode the result. A fresh lossy transcode can break equality.
- Compare the first and last decoded pixel hashes of **every** module to the decoded canonical frame. For a 360-frame module, this local check should produce two data rows. Compare the final hash column, ignoring timing columns. Repeat for each actual last index and check the canonical clip with frame 0 alone. Use the approved executable and reviewed local media only.

```sh
ffmpeg -nostdin -v error -xerror -i hair.mp4 -map 0:v:0 -vf "select='eq(n,0)+eq(n,359)'" -fps_mode passthrough -pix_fmt yuv420p -f framehash -hash sha256 -
```

Watch several frames either side of each cut at full speed and frame by frame. Exact pixel equality can still produce a hitch from two adjacent identical frames. Adjust the easing or presentation timing at a quiet point, remove excess holds and recheck the duration and cue times.

## Schedule the actions

For a **custom offline HTML scene** use the [optional player](../assets/anchor.js). The stock [Anime builder](../scripts/anime.cjs) accepts a single movie. Keep its existing workflow for a single loop or a prepared finite tour. The following `clips.json` is private project data read only by your custom builder.

```json
[
  {"id":"idle", "label":"Breathe", "file":"idle.mp4"},
  {"id":"hair", "label":"Hair tuck", "file":"hair.mp4", "every":4},
  {"id":"wisp", "label":"Call light", "file":"wisp.mp4", "every":7}
]
```

Validate the registry before building. Require `idle` first, unique stable lowercase IDs beginning with a letter and containing only letters, digits, underscores or hyphens, plain labels, approved local files inside the private project and whole nonnegative intervals. Reject traversal, links outside the project, remote URLs and executable fields. Keep file paths in the builder. Emit a separate muted, inline, non-looping video per entry with a literal embedded MP4 source and ID such as `clip-hair`. Include the reviewed player once. Build controls from data, put labels in `textContent` and use safe JSON serialization.

```js
// registry is the validated list of {id, label, every} embedded by the builder.
const player = createAnchorPlayer(registry.map(entry => ({
  ...entry, video: document.getElementById('clip-' + entry.id)
})))
// Inside the scene's async startup, after restoring H settings
await player.start()
// In the draw loop, read player.video and player.id on every frame.
// Bind each H slider to player.setEvery(entry.id, Number(slider.value)).
// Bind each audition button to player.request(entry.id).
```

- Count **completed idle loops**, independent of elapsed time, pauses, speed and breaker length. Zero disables only automatic playback of that action. The earliest due action wins, with registry order for ties. After an automatic breaker play at least one idle before the next automatic action. At idle 28 the example plays hair, then idle 29, then the overdue wisp. Both retain their own schedules.
- In **H**, show a named interval and a “Play next” button for each breaker. A request queues one audition at the next boundary, including a disabled action. The latest request wins and re-times only its own deadline when played. Persist validated controls by stable ID where supported. Keep **Space** for `setPaused`, **R** for `reset()` and **F** for fullscreen. Reset clears deadlines and the queue, starts at idle zero and preserves intervals and pause state. Await transitions. Respect host pause and visibility without catching up hidden time.
- Use one playing video. Warm the next first frame, keep the last good composite until the new video has data and never expose a blank texture during a seek. The player switches on `ended`, so leave native looping off. It supplies the active video, ID, pause status and completed idle count. The scene owns drawing, controls, persistence, clocks and export.
- Handle rejected operations and surface `player.error` even when paused. After a failure the player stays paused to avoid counting the same idle twice. Disable the faulty action, await `player.reset()` and then resume with `player.setPaused(false)` when appropriate. If the idle fails, offer a trusted movie.

## Keep the world moving

| Clock | Drives | At a cut |
| --- | --- | --- |
| Decoded clip time | Eye line, tracked palm, moving mattes, gesture-only particles | Select by stable ID and restart local cues |
| Continuous scene time | Rotating planet, clouds, ambient motes, receiver motion | Continue across clips, freeze on pause |
| Stillwind time and audio events | Daylight, eclipse, exposure and sound accents | Preserve lighting and signal smoothing |

- Follow [hybrid compositing](hybrid.md). Replace only the window interior. Keep the frame, glass reflections, hair, clothing and moving hand in front. Check a difference matte against real moving frames. Use tracked holdouts where dark clothing or skin resembles space. Test the widest reach in both light extremes. Avoid cutouts, halos and duplicate planets.
- Use one [day/night](daylight.md) value for the sky, eclipse position, room bounce, rim light and lower console. Keep Original available. Give the planet its own slow rotation. Leave stars, lighting and the receiver running when the actor returns home.
- Plot a crossing on the measured [canvas](layout.md). Sample the **returned** action frame by frame. In the example the wisp leaves the lower receiver, travels through the invisible gap, reaches the palm near 7.25 s, follows it through 10.75 s and departs near 11 s. Track contact, depth and occlusion, carry velocity through the gap and fade the trail before the cut. Re-measure for each take. Clear transient effects on reset or a clip change.
- For [audio](audio.md), use the host's 32-band spectrum for the receiver and smooth bass accents on light or motes across both displays. Keep the scripted hand contact independent of sound. Reject invalid or stale samples. Check silence, level-only input, permission loss and recovery. Never record playback or access the microphone.

## Add an idle breaker

1. Open the private sources. Find the canonical drawing, encoded anchor, registry, original framing, timing, control IDs, effect bindings and review sequence. Preserve the old working version. If a master is missing, recover and verify the existing anchor before commissioning another take. A changed pose or camera belongs to a new compatible set.
2. Produce **only the new action**. For example, have the character acknowledge a passing star with a small wave, then return to the same breathing pose. Match and validate it against the existing anchor. Keep the other encoded modules unchanged.
3. Append this entry to the example array, adding a comma after the previous entry. Keep IDs and order stable.

```json
{"id":"wave","label":"Wave","file":"wave.mp4","every":9}
```

4. Rebuild the video list, H controls and audition buttons from the registry. Add any new time-coded effect and holdout keyed by `wave`. Keep existing bindings intact. For older projects with numeric indices, append only, preserve the first three slots and inspect every switch, shader uniform, button, saved key, playlist length and index bound. Follow the project's actual schema. Add the new action to explicit capture and review lists.
5. Recheck the total size, every new join in both directions and the old controls. Verify “Wave” only, all disabled, the new action alongside the others, and a saved configuration from before the addition. With 4/7/9 intervals, hair wins idle 36, wave follows idle 37 and is due again at 45. Rebuild all requested deliverables and keep the updated registry and matching instructions with the private sources.

With only the stock exporter, precompose one finite film with the planet moving continuously over the entire timeline. The `--tour` option advances daylight only. It cannot sequence actions. A four-clip showcase demonstrates the new gesture in one minute at 15 seconds per clip. It does not reproduce a nine-idle wait or provide live controls.

## Prove the joins and deliver

- Test idle → idle, idle → each action, each action → idle and every permitted direct action pair, including auditions. Freeze the world at the same clock and audio values for comparisons, then watch real-time playback with all effects active. Check full-size crops, crossings and the loop back from the last clip. Exercise collisions, late loads, pause mid-transition, reset, reload and disabled actions.
- For deterministic capture, map each output frame to module ID, local frame and continuous scene time. Wait for a decoded presentation timestamp matching the requested frame. A `seeked` event can leave the previous texture visible. Check `requestVideoFrameCallback` media time or a supported `VideoFrame.timestamp` in microseconds, close frames promptly and use a bounded timeout. Flag stale frames and repeat the check.
- Follow [verification and export](verification.md). Budget the entire 128 MiB package including base64 overhead, masks, poster and scripts. Inspect each rebuilt package. Keep masters and private notes outside it. Use only supported, reviewed export paths. A custom multi-video player needs its own compatible implementation. Never pass a playlist to a single-movie builder or bypass inspection or sandbox requirements.
- Deliver the requested offline HTML and a silent full-canvas movie. With a template also make the masked display preview. A deterministic tour can play each module once (three 15-second modules give 45 seconds). Keep the world seamless at the tour wrap. Identify compressed timing, accelerated daylight or synthetic audio tests. State which behavior is live, which is baked in and which checks actually ran. If live HTML is unavailable, keep it inactive and offer the trusted silent movie.
