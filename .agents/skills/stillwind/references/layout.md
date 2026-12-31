# Display layout

For a pixel-size request, use the whole rectangle and deliver one full-canvas MP4 with the HTML. For a template, use the following workflow. The PNG is a local planning aid. Keep it out of the wallpaper, reference uploads and final package.

## Measure the original PNG

Run the commands from the private scene folder. Replace `<skill>` with the installed skill directory. The [layout helper](../scripts/layout.cjs) needs only the reviewed Node executable for manual JSON. PNG templates and display previews require the [verified media tools](toolchain.md).

```text
node "<skill>/scripts/layout.cjs" read template.png layout.json
```

The helper reads the canvas from the PNG header, measures the solid outer borders in the current plain or guided export, and checks center marks in guided mode. It prints the rectangles and optionally writes a new JSON file. It does no OCR. Its scan order is top to bottom, then left to right at the same height. Match rectangles to the visible labels and the user's descriptions before choosing the main display.

Check **every** rectangle against the original at full size. Use template artwork pixels measured from the upper left, with X increasing right and Y increasing down. Include the colored border in the view. Right and bottom edges are exclusive. Keep empty bands and offsets exactly where they are. The arrangement's zoom and calibration are already reflected in the export. Applying OS scaling or adjusting for bezels again would move the scene.

If a screenshot, resized image, altered colors, broken borders or an ambiguous label prevents reliable measurement, use the original PNG or the values under **Wallpaper size**. Ask for the missing geometry if needed. For a verified manual layout, write `manual.json` like this example and run the second command.

```json
{
  "width": 2400,
  "height": 1601,
  "displays": [
    {"x": 0, "y": 0, "width": 1600, "height": 1000},
    {"x": 450, "y": 1201, "width": 900, "height": 400},
    {"x": 1680, "y": 100, "width": 720, "height": 1280}
  ]
}
```

```text
node "<skill>/scripts/layout.cjs" read manual.json layout.json
```

Canvas sides must be whole pixels from 1 through 16,384. The helper checks positive, in-bounds, non-overlapping rectangles. They may touch. For fractional values, it rounds each of X, Y, X + width and Y + height independently to the nearest pixel with ties to even, as the exporter does. Labels can have fewer decimals than the underlying values. Prefer the original intact border if a displayed number is rounded. Use a fresh output name for revisions.

## Plan one shared shot

Sketch a crop of each screen from the same wide or tall canvas at each important beat. Use those crops to choose poses, paths and where to spend detail. Build scenery through the gaps. A subject traveling behind a physical gap should disappear for the corresponding time, even when the gap is taller than a visible screen.

For the example above, a gust could bend grasses toward the portrait screen. Leaves flicker there as a seed drops past the lower edge of the main view at X = 900. At 300 artwork pixels per second it takes 201 ÷ 300 = 0.67 seconds to reach the lower view. Show the splash farther inside that view. Let rings die and foliage return to its opening pose before the loop repeats. Check the object's entire silhouette at both crossings. Keep any essential expression, contact or flash clear of the seams.

## Make and check the display preview

After upscaling, compositing and exporting the clean movie, run the following command once per template edition.

```text
node "<skill>/scripts/layout.cjs" preview layout.json finished.mp4 display-preview.mp4
```

Supply a silent, square-pixel, upright SDR MP4 with one video track at the canvas size. If the codec needs even dimensions, pad the right or bottom by one pixel only. The helper preserves the origin and cadence, blacks out the complement of all display rectangles, and encodes an H.264 preview with even dimensions. It adds no outlines, crosshairs or labels. The HTML and full movie keep the complete scene.

Follow [verification and export](verification.md) on **both** movies. Compare their frame counts, duration and frame rate. At the same timestamps, check alignment near edges, crossings and the loop seam. If the screens completely tile the canvas, the two movies can look identical. Do not invent a gap. For an exact playback comparison in Stillwind, the saved arrangement should have **Use this size for playback** enabled with centered framing at 100%, no added crop and zero pixel shift. Explain these settings without changing them.
