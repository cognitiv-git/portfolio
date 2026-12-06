// "Ribbon field" from @designcodeio/threeui 1.2.0, Copyright (c) 2026 Meng To.
// MIT licence: see ./LICENSE.
// Changed: themeable background and light-mode colours, adjustable dot size.

export const vertexShader = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`

export const fragmentShader = `
precision highp float;
uniform vec2 resolution;
uniform float time;
uniform vec2 pointer;
uniform float dotCell;
uniform bool lightMode;
uniform vec3 background;
// Light mode only. Dark mode keeps the original colours below.
uniform vec3 lightMain;
uniform vec3 lightLower;
uniform vec3 lightUpper;
uniform float lightStrength;
uniform float lightDotRadius;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ribbon(vec2 uv, float offset, float width, float phase) {
  float y = 0.55 + 0.20 * sin((uv.x * 2.15) + phase) + 0.045 * sin((uv.x * 7.0) - phase * 0.7);
  float d = abs(uv.y - y - offset);
  return exp(-(d * d) / width);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec2 p = uv;
  p.x *= resolution.x / resolution.y;

  float t = time * 0.22;
  float drift = (pointer.x - 0.5) * 0.06;

  float rightFade = smoothstep(0.0, 0.4, uv.x);
  float centerDark = 1.0 - smoothstep(0.0, 0.6, distance(uv, vec2(0.18, 0.48)));

  float r1 = ribbon(vec2(uv.x + drift, uv.y), 0.03, 0.0032, t + 0.9);
  float r2 = ribbon(vec2(uv.x - drift * 0.7, uv.y), -0.23, 0.0042, t + 3.25);
  float r3 = ribbon(vec2(uv.x + drift * 0.4, uv.y), 0.25, 0.007, t + 1.85);

  float glow = r1 * 1.14 + r2 * 1.05 + r3 * 0.48;

  vec3 teal = vec3(0.17, 0.83, 0.75);
  vec3 cyan = vec3(0.22, 0.82, 0.96);
  vec3 indigo = vec3(0.39, 0.38, 0.92);
  vec3 purple = vec3(0.66, 0.33, 0.98);
  vec3 blue = vec3(0.23, 0.51, 0.96);

  vec3 col = vec3(0.0);
  col += cyan * r1 * 0.92;
  col += teal * r1 * 0.62;
  col += indigo * r3 * 0.42;
  col += blue * r2 * 0.66;
  col += purple * (r2 + r3) * 0.30;

  float bloom = exp(-pow(distance(uv, vec2(0.76, 0.40 + 0.035 * sin(t))), 2.0) / 0.050);
  bloom += exp(-pow(distance(uv, vec2(0.71, 0.75 + 0.025 * cos(t))), 2.0) / 0.030);
  col += vec3(0.42, 0.85, 1.0) * bloom * 0.34;

  vec2 grid = fract(gl_FragCoord.xy / dotCell) - 0.5;
  // Dark dots on white look thinner than glowing dots on black, so light mode
  // draws them a little wider.
  float dotRadius = lightMode ? lightDotRadius : 0.20;
  float dotShape = smoothstep(dotRadius + 0.09, dotRadius - 0.09, length(grid));
  float noise = hash(floor(gl_FragCoord.xy / dotCell));
  float scan = 0.72 + 0.28 * sin((uv.x + uv.y) * 38.0 + time * 1.3);
  float dots = dotShape * (0.48 + 0.52 * noise) * scan;

  float micro = hash(gl_FragCoord.xy + time) * 0.035;
  float alpha = clamp((glow * 1.55 + bloom * 0.50) * dots * rightFade, 0.0, 1.0);
  alpha *= 1.0 - centerDark * 0.56;

  float coverage = clamp(alpha * 1.55, 0.0, 1.0);
  vec3 finalColor;

  if (lightMode) {
    // Adding glows washes out on white, so blend the colours by weight instead.
    float accentWeight = bloom * 0.6;
    // The soft glow takes the main ribbon's colour.
    vec3 ink = (lightMain * (r1 + accentWeight) + lightLower * r2 + lightUpper * r3)
      / max(r1 + r2 + r3 + accentWeight, 0.0001);
    // Dark mode sums glows past full brightness, which fills dots right to their
    // soft edges. Apply the same gain here so they look equally solid.
    float glowGain = max(col.r, max(col.g, col.b));
    float inkCoverage = clamp(coverage * max(glowGain, 1.0) * lightStrength, 0.0, 1.0);
    finalColor = mix(background, ink, inkCoverage);
    finalColor -= micro * 0.5 * rightFade;
  } else {
    finalColor = mix(background, col, coverage);
    finalColor += micro * rightFade;
  }

  gl_FragColor = vec4(finalColor, 1.0);
}
`
