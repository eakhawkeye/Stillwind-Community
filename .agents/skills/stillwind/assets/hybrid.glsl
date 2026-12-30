// Layered Anime example. Use an already composited film for safe fallback.
// Coordinates match the full scene. R = safe plate, G = water, B = sky.
vec3 paint(vec2 p, vec3 c) {
    vec3 regions = texture(zones, p).rgb;
    vec3 base = mix(c, texture(plate, p).rgb, regions.r);
    vec3 night = mix(vec3(.40, .48, .64), vec3(.18, .26, .48), regions.r * regions.b);
    vec3 lit = base * mix(night, vec3(1.), daylight);

    // Use the actual period after trimming. Only whole waves cross the seam.
    float phase = 6.28318530718 * seconds / loopSeconds;
    float swell = sin(175. * p.y + 9. * p.x - 3. * phase);
    float ripple = sin(362. * p.y + 38. * p.x + swell - 5. * phase);
    float glint = smoothstep(.62, .98, .5 * (swell + ripple));
    float crest = smoothstep(.24, .90, dot(base, vec3(.2126, .7152, .0722)));
    float strength = regions.r * regions.g * crest * glint * mix(.035, .11, daylight);
    return mix(lit, mix(vec3(.70, .81, 1.), vec3(1., .96, .83), daylight), strength);
}
