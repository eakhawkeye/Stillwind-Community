# Audio authoring for Stillwind

Use this after the clean loop is aligned, upscaled and tested. The wallpaper stays silent. Choose a detail that makes sense when it reacts, such as a lantern's reflection or dust catching the light. With multiple displays, a shared beat might warm a window on one screen and accent its reflection on another. Keep the composition complete when all readings are zero. The HTML responds live in Stillwind. Render the MP4s at rest and explain this difference.

## Configure the builders

Choose **one audio input** in the scene manifest. Omit `audio` for a scene without sound reactions. For a day/night cycle with audio, include Classic `daylight` or Anime `layers` in the same manifest. Build one HTML file. Render the lighting for the current hour, then accent selected details using the latest permitted signal. The clock keeps running through silence, permission changes and missing readings.

| Manifest field | Automatic H controls | Effect inputs |
| --- | --- | --- |
| `"audio": "level"` | Audio pulse | `swLevel` |
| `"audio": "bands"` | Bass, Mids, Treble | `swBass`, `swMids`, `swTreble` |

Both builders use [audio.cjs](../scripts/audio.cjs) and [audio.js](../assets/audio.js). The inputs above already include the matching H slider (0–100%, default 100%). Volume is linear. The three band groups use squared peaks from indices 0–10, 11–24 and 25–31. A level alone leaves all band effects at rest. Retain one slider for each independent effect.

### Classic

Add aligned response masks to the usual `textures` object. Use the built-in float uniforms for the selected mode in `paint`. Keep their names out of `controls`. For `"daylight": true` with `"audio": "level"`, this example lights the background and adds a restrained warm light to a white-on-black `lantern` mask before compositing the foreground. For audio alone, use just the last line.

```glsl
vec3 night = c * vec3(.28, .34, .52);
c = mix(c, mix(night, c, swDaylight), swStrength);
c += texture(lantern, p / size).r * swLevel * vec3(.12, .06, .02);
```

For bands, this example packs three separate areas in an opaque RGB texture named `response`. Red marks water, green marks lit windows and blue marks sparks. Use all three live uniforms. Sample a moving surface at the same transformed coordinates as its color and matte.

```glsl
vec3 masks = texture(response, p / size).rgb;
c += masks.r * swBass * vec3(.06,.07,.10);
c += masks.g * swMids * vec3(.11,.07,.02);
c += masks.b * swTreble * vec3(.08,.11,.14);
```

The builder eases falling peaks over roughly 90 ms. Adjust the coefficients for the material. Check the brightest frame for clipping. Keep motion attached to the original geometry and let faces, lettering and rigid objects stay still.

### Anime and hybrid

For a finished film with a lighting shader and a response mask, combine both effects in one manifest.

```json
{
  "title": "Lanterns on the lake",
  "id": "lake-lanterns",
  "video": "lake.mp4",
  "layers": {"shader": "light.glsl"},
  "audio": "bands",
  "audioMask": "response.png"
}
```

Set `"audioMask": "response.png"` alongside `audio` for a local accent. Use one PNG matching the logical canvas before codec padding. Opaque white admits light, black or transparent protects the picture. The built-in response applies soft glows, with bass lower in the scene, mids near the center and treble higher up. Without a mask the gradients span the whole canvas. Check the actual affected areas at full size and tune the mask for the display layout. Keep static masks away from moving silhouettes. If precise tracking or separate moving zones are required, adapt a private copy of the overlay to use registered animated mattes. Keep the film muted and its speed independent of the signal.

## Signal contract for custom pages

The builders already embed these declarations. A custom page must place each required tag exactly once in the initial document head before scripts. For overall volume alone use the first line. Frequency-reactive scenes require both lines.

```html
<meta name="stillwind-audio" content="level-v1">
<meta name="stillwind-spectrum" content="bands-v1">
```

The development build checks both the reviewed source and the current top-level document. An implicit head is valid. Missing, duplicated, late, misplaced or invalid level tags disable both signals. An invalid spectrum declaration leaves valid levels available. Inserting a tag from a script cannot add support.

Listen for these one-way `CustomEvent` signals on `window`.

| Event | Payload | Cadence |
| --- | --- | --- |
| `stillwind-level` | `event.detail.level` is a normalized peak in 16 steps from 0 to 1, spaced 1/15 apart. | Up to 10 Hz while active. Very short peaks can be missed. |
| `stillwind-spectrum` | `event.detail.bands` contains exactly 32 finite strengths from 0 to 1, spaced 0.01 apart. | Up to about 25 Hz. A scene can receive levels without any bands. |

Index 0 is the lowest frequency. Band i spans edge i through edge i+1, with `edge(i) = 30 * (16000 / 30) ** (i / 32)` Hz. The scale maps −72 to 0 dBFS to 0 through 1. Adjacent bands can overlap in practice. Frequencies above half the output sample rate are unavailable. Keep band effects at rest if only a level arrives.

For a custom draw loop, inline [audio.js](../assets/audio.js) before the scene script and call `const meter = stillwindAudio(90)` once. The optional argument is the release time in milliseconds. The helper reads events without timers or its own draw loop. In each draw pass the normalized H amounts for the chosen mode. For example, if `levels` has keys `swBass`, `swMids` and `swTreble`, the call below returns the three scaled strengths with `level` at zero.

```js
const {level, bass, mids, treble} = meter.sample(levels)
```

For custom band groups use the raw `meter.peak(first, end)` with an exclusive upper bound, or `meter.level` for raw volume. Scale raw values once by the corresponding H amount. Use a single `window.swRegisterProperties?.(1, items)` call with up to 16 inputs total. Persist only user settings through scoped `window.swPreference?.(key) ?? key` keys. Keep the current [time.js](../assets/time.js) for lighting.

The listener expires each stream independently after 300 ms without fresh data. Visibility changes and page hide clear its state. On local pause and resume call `meter.reset()` and paint the resting frame. Keep active samples across `stillwind:time` events. Reuse the existing draw loop for lighting and sound. A still scene without an ongoing draw loop needs its own wake-up and expiry handling.

## Permissions and lighting

Stillwind owns consent, the output and the lighting mode. The selected playback mix can include calls and other apps. Do not request devices, record audio, transmit or log readings, or call private host functions. HTML approval alone gives no audio permission. Only eligible desktop players and explicit Live Preview receive authorized events. A shared span follows the first display's H settings. Independent H scopes can use different outputs.

On builds that allow external playback, open the **Audio** gear and confirm the approved wallpaper’s output and display scope. **Show local frequency spectrum** draws the graph in Stillwind. Device and graph suggestions never grant access or select band sharing.

Frequency effects require a separate choice. Select **Share 32 frequency bands with this wallpaper**, save and review the confirmation. Scripts could retain readings from any app on the selected output. The wallpaper receives no samples or device identifiers. Band sharing starts off for a new or changed scene, a different device or independent scope, and after tray **Stop audio response**. Stopping revokes audio grants and leaves lighting alone. Older players may offer different defaults. Check every selection before saving.

**Older versions** — Stillwind v1.8.1 and v1.8.2 suspend lighting during Audio. Use v1.8.3 or later to run both at once. Some older exports also ignore audio while `window.swTime` is set. Rebuild these from their trusted sources with the updated listener when both behaviors are requested.

## Verify the scene

Use this console test only with your own reviewed local build. Inspect unfamiliar HTML with the static checker and leave it unopened. Select Original in H, keep playback running and try one event at a time in the console. This tests the page without using a device.

```js
function pulse(level) {
  window.dispatchEvent(new CustomEvent('stillwind-level', {detail: {level}}))
}
function tone(i) {
  const bands = Array.from({length: 32}, (_, j) => Number(j === i))
  window.dispatchEvent(new CustomEvent('stillwind-spectrum', {detail: {bands}}))
}
```

1. Try `pulse(0.6)` and `pulse(0)`. Only level-driven effects should respond. Try `tone(4)`, `tone(17)`, `tone(28)` and `tone(-1)` separately. Confirm the intended groups, then silence.
2. Set one response to zero and repeat. Verify the other effects, a missing final event, malformed frames, pause and restore. No stale reaction should carry over.
3. For combined playback, repeat during **Preview day (60s)**. Check that the accent stays visible through clock updates. Stop sending events and check that only the accent fades, leaving the current hour's light. Return to Original and confirm that the accent still responds.
4. In an isolated Stillwind library, when authorized, check the graph alone, explicit sharing, simultaneous lighting and tray Stop. State which checks used synthetic signals and which used live playback.
