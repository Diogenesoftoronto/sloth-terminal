#version 300 es
precision highp float;
uniform highp sampler2D pixels;
uniform vec2 resolution;
uniform float seconds;
uniform float amount;
uniform bool windowMode;
out vec4 result;

vec3 readScreen(vec2 p, float level) {
    vec3 c = textureLod(pixels, p, level).rgb;
    return windowMode ? c.bgr : c;
}

void main() {
    vec2 st = gl_FragCoord.xy / resolution;
    if (windowMode) st.y = 1.0 - st.y;
    if (amount < 0.001) {
        result = vec4(readScreen(st, 0.0), 1.0);
        return;
    }
    // Map the bright raster into a gently curved viewing area. The padded
    // terminal viewport keeps the first and last cells inside the glass.
    vec2 p = st * 2.0 - 1.0;
    vec2 bent = p * (1.0 + amount * vec2(.019, .028) * p.yx * p.yx);
    vec2 uv = .5 + .5 * bent * (1.0 + amount * vec2(.021, .032));
    vec2 texel = 1.0 / resolution;
    vec2 pos = uv * resolution - .5;
    vec2 sharp = (floor(pos) + smoothstep(.08, .92, fract(pos)) + .5) * texel;
    vec2 tap = mix(uv, sharp, .72 * amount);
    vec3 base = readScreen(tap, 0.0);
    vec2 fringe = texel * p * amount * .28;
    base.r = mix(base.r, readScreen(tap + fringe, 0.0).r, .64);
    base.b = mix(base.b, readScreen(tap - fringe, 0.0).b, .64);

    // The inner halo is strongest immediately around type. The second,
    // softer bloom brings out the aurora without lifting the dark sky.
    vec3 inner = readScreen(uv, 1.5);
    vec3 wide = readScreen(uv, 3.75);
    vec3 halo = max(inner - .075, 0.0) * .127 + max(wide - .085, 0.0) * .105;
    float pitch = max(2.8, resolution.y / 286.0);
    float scan = cos(6.2831853 * uv.y * resolution.y / pitch);
    float line = 1.0 + (.069 * scan + .014 * cos(2.0 * acos(clamp(scan, -1.0, 1.0)))) * amount;
    vec3 mask = 1.0 + .028 * amount * cos(2.0943951 * (gl_FragCoord.x + vec3(0,1,2)));
    float pulse = .008 * cos(6.2831853 * (st.y * .74 - seconds * .085));
    float vignette = 1.0 - amount * .065 * dot(p*p, p*p);
    vec3 phosphor = (base * (1.0 + amount * (.045 + pulse)) + halo * amount) * line * mask * vignette;
    // A shallow reflection in the top corner and a narrow two-tone rim.
    vec2 radius = vec2(resolution.x / resolution.y, 1.0);
    vec2 q = (abs(2.0 * uv - 1.0) - 1.0) * radius + .064;
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - .064;
    float aa = 1.5 / resolution.y;
    vec3 rim = mix(vec3(.15,.29,.31), vec3(.18,.142,.28), st.x);
    float gleam = pow(max(0.0, 1.0-length((st-vec2(.22,-.22))*vec2(1.25,1.6))), 5.0);
    phosphor += vec3(.056,.08,.097) * gleam * amount;
    vec3 casing = vec3(.016,.023,.039) + rim * .19 * exp(-abs(edge - .009) * 138.0);
    vec3 surface = mix(phosphor, casing, smoothstep(-aa, aa, edge));
    surface += rim * (.48 * exp(-abs(edge) * 380.0) + .15 * exp(-abs(edge+.004) * 145.0));
    result = vec4(mix(phosphor, surface, smoothstep(.03, .88, amount)), 1.0);
}
