import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Everything is drawn in pen and wash, like an old engineering plate: brown
 * ink over flat washes on paper.
 *
 * It takes two steps. First every material, instead of a lit colour, writes
 * down what a draughtsman would need to know about each point: its own colour,
 * which way it faces and how much light falls on it, and any strokes that
 * belong to the surface itself (hatching in the shade, tiles, stones, grass).
 * Then a second pass inks the outlines wherever depth, direction or colour
 * jumps, lays the washes, and puts the paper underneath.
 *
 * What a surface looks like is written on its corners, so that a whole model
 * is one mesh and all the models share one shader. Anything in the scene that
 * is not made of `inked` or `wash` material leaves a hole in the drawing.
 */

// ---------------------------------------------------------------------------
// Step one: what each surface writes down

const MARKS = [
  'plain', // hatching where no light falls
  'bare', // nothing: glass, lamps, dark gear
  'leaves',
  'needles',
  'ground', // tufts and pebbles
  'stones',
  'tiles', // slates and shingles
  'planks',
  'paper', // the sheet round the table
  'pantiles', // Japanese roof tiles, which run in ribs down the slope
  'boards', // siding laid across a wall, and the slats of a shutter
  'ribs', // corrugated iron, battens, anything upright
  'bricks', // and the glazed tiles that cover blocks of flats
  'setts', // blocks of stone, laid in a street
  'lawn', // grass that is kept short
  'turf', // the ground of the table, which is of more than one colour
] as const;

/** What is drawn on a surface besides its colour. */
export type Mark = (typeof MARKS)[number];

/** The marks whose colours run into one another without a line between them. */
const SOFT: ReadonlySet<Mark> = new Set(['ground', 'stones', 'paper', 'lawn', 'turf']);

/** A colour and what the pen does with it, as the four bytes that every corner of a solid carries. */
export type Paint = readonly [r: number, g: number, b: number, pen: number];

/** `changes` is how strongly a change of colour within the surface is drawn as a line, 0 to 1. */
export function paint(color: string, mark: Mark = 'plain', changes = SOFT.has(mark) ? 0 : 1): Paint {
  const hex = new THREE.Color(color).getHex();
  return [hex >> 16, (hex >> 8) & 255, hex & 255, MARKS.indexOf(mark) + 16 * Math.round(changes * 15)];
}

/** Rendered pixels per CSS pixel. Strokes are measured in CSS pixels. */
const uRatio = { value: 2 };

const VERTEX = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 paint; // colour, then mark + 16 * changes
varying vec3 vAt;     // where on the model, so that what is drawn on it stays put
varying vec3 vFacing;
varying vec2 vSheet;
flat varying vec3 vColour;
flat varying vec2 vPen;

void main() {
  vAt = position;
  vSheet = uv;
  vColour = paint.rgb;
  float pen = floor(paint.a * 255.0 + 0.5);
  vPen = vec2(mod(pen, 16.0), floor(pen / 16.0) / 15.0);
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vFacing = transformedNormal;
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
}
`;

/** The other two things that every material writes, besides the colour. */
const WRITES = /* glsl */ `
layout(location = 1) out highp vec4 inkSurface; // direction, light
layout(location = 2) out highp vec4 inkMarks;   // strokes, weight of outlines, weight of colour changes
`;

const STROKES = /* glsl */ `
uniform float uRatio;

float inkHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float inkNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 o = vec2(0.0, 1.0);
  return mix(
    mix(mix(inkHash(i), inkHash(i + o.yxx), f.x), mix(inkHash(i + o.xyx), inkHash(i + o.yyx), f.x), f.y),
    mix(mix(inkHash(i + o.xxy), inkHash(i + o.yxy), f.x), mix(inkHash(i + o.xyy), inkHash(i + o.yyy), f.x), f.y),
    f.z);
}

/** Millimetres of the model that one CSS pixel covers here. */
float inkGrain(vec3 p) {
  return max(max(length(dFdx(p)), length(dFdy(p))) * uRatio, 1e-4);
}

/** A pen line, given how many CSS pixels away its middle is. */
float inkLine(float away, float width) {
  float soft = 0.55 / uRatio;
  return 1.0 - smoothstep(width * 0.5 - soft, width * 0.5 + soft, away);
}

/**
 * Parallel strokes across x, a distance in millimetres. Their spacing doubles
 * and halves with the size on the page, so they stay about gap pixels apart.
 */
float inkStrokes(float x, float gap, float width) {
  float mm = max(fwidth(x) * uRatio, 1e-4);
  float level = log2(gap * mm);
  float pitch = exp2(floor(level) + 1.0);
  float u = x / pitch;
  float every = abs(fract(u + 0.5) - 0.5) * pitch / mm;
  float between = abs(fract(u) - 0.5) * pitch / mm;
  return max(inkLine(every, width), inkLine(between, width) * (1.0 - smoothstep(0.25, 0.85, fract(level))));
}

/** Slanting strokes, ruled, that stick to the object whichever way its faces turn. */
float inkHatch(vec3 p) {
  return inkStrokes(dot(p, vec3(0.9, 0.8, 0.9)), 4.6, 0.8) * smoothstep(0.12, 0.30, inkNoise(p * 0.10 + 3.0));
}

float inkSegment(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0));
}

/** Here a tuft of grass, there two pebbles, and mostly nothing. */
float inkTufts(vec2 p, float mm) {
  const float CELL = 34.0;
  vec2 id = floor(p / CELL);
  float kind = inkHash(vec3(id, 1.0));
  vec2 at = (fract(p / CELL) - 0.5) * CELL;
  at -= (vec2(inkHash(vec3(id, 2.0)), inkHash(vec3(id, 3.0))) - 0.5) * CELL * 0.45;
  float away = 1e3;
  if (kind < 0.34) {
    for (int i = 0; i < 4; i++) {
      float k = float(i) - 1.5;
      float reach = 4.5 + 4.0 * inkHash(vec3(id, 5.0 + k));
      float lean = k * 0.36 + (kind - 0.17) * 1.5;
      vec2 foot = vec2(k * 0.9, 0.0);
      away = min(away, inkSegment(at, foot, foot + vec2(sin(lean), -cos(lean)) * reach));
    }
  } else if (kind < 0.42) {
    away = min(abs(length(at * vec2(1.0, 1.5)) - 1.9), abs(length((at - vec2(4.2, 0.9)) * vec2(1.0, 1.4)) - 1.3));
  }
  return inkLine(away / mm, 0.85) * (1.0 - smoothstep(1.5, 2.3, mm));
}

/** Loose ballast: small stones, drawn here and there rather than one by one. */
float inkStones(vec2 p, float mm) {
  const float CELL = 1.25;
  vec2 i = floor(p / CELL);
  vec2 f = fract(p / CELL);
  float first = 8.0;
  float second = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = g + 0.15 + 0.7 * vec2(inkHash(vec3(i + g, 4.0)), inkHash(vec3(i + g, 9.0))) - f;
      float d = dot(o, o);
      if (d < first) { second = first; first = d; } else if (d < second) { second = d; }
    }
  }
  float size = CELL / mm; // of a stone, in CSS pixels
  float gaps = inkLine((sqrt(second) - sqrt(first)) * 0.5 * size, 0.8) * smoothstep(3.0, 5.5, size);
  // from further off, a stone is a dot of the pen
  float dots = inkLine(sqrt(first) * size, 1.1) * step(0.62, inkHash(vec3(i, 6.0))) * smoothstep(1.3, 2.2, size);
  float drawn = smoothstep(0.34, 0.60, inkNoise(vec3(p * 0.16, 2.0)));
  return max(gaps * (0.22 + 0.50 * drawn), dots * 0.8);
}

/** Contour lines of a noise field, which read as scribbled foliage. */
float inkScribble(vec3 p, float mm) {
  float level = log2(mm * 11.0);
  float cell = exp2(floor(level));
  float line = 0.0;
  for (int i = 0; i < 2; i++) {
    float v = inkNoise(p / cell) * 2.6;
    float away = abs(fract(v + 0.5) - 0.5) / max(fwidth(v), 1e-4) / uRatio;
    line = max(line, inkLine(away, 0.8) * (i == 0 ? 1.0 - fract(level) : fract(level)));
    cell *= 2.0;
  }
  return line;
}

/** Distance along a wall or across a roof, whichever way it faces. */
float inkAcross(vec3 p) {
  vec3 n = abs(cross(dFdx(p), dFdy(p)));
  return n.x > n.z ? p.z : p.x;
}

/** Lines at a pitch of their own, which can be seen from near enough only. */
float inkRuled(float x, float pitch, float mm) {
  float size = pitch / mm; // in CSS pixels
  return inkLine(abs(fract(x / pitch) - 0.5) * size, 0.7) * smoothstep(3.2, 7.0, size);
}

/** Smooth random values over the plane. */
float inkField(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 o = vec2(0.0, 1.0);
  return mix(
    mix(inkHash(vec3(i, 5.0)), inkHash(vec3(i + o.yx, 5.0)), f.x),
    mix(inkHash(vec3(i + o.xy, 5.0)), inkHash(vec3(i + o.yy, 5.0)), f.x), f.y);
}

/**
 * The ground of the table: three thin washes on paper, of bare earth, of straw
 * and of grass, each with the darker rim that a drying wash leaves. They are
 * on the yellow side, so that they sit with the paper.
 */
vec3 inkTurf(vec2 p) {
  float broad = 0.55 * inkField(p / 234.0) + 0.30 * inkField(p / 81.0 + 40.0) + 0.15 * inkField(p / 26.6 + 7.0);
  float green = clamp((broad - 0.3) / 0.4, 0.0, 1.0);
  vec3 colour = mix(vec3(0.918, 0.878, 0.773), vec3(0.878, 0.851, 0.722), clamp((green - 0.36) / 0.035, 0.0, 1.0));
  colour = mix(colour, vec3(0.804, 0.812, 0.678), clamp((green - 0.68) / 0.035, 0.0, 1.0));
  float rim = max(0.0, 1.0 - abs(green - 0.385) / 0.03) + max(0.0, 1.0 - abs(green - 0.705) / 0.03);
  return colour * (1.0 - 0.05 * rim);
}

/** Blocks of stone laid across a street in courses, each half a block on from the last. */
float inkSetts(vec2 p, float mm) {
  const vec2 BLOCK = vec2(1.9, 3.4);
  float course = floor(p.x / BLOCK.x);
  float along = fract(p.y / BLOCK.y + 0.5 * mod(course, 2.0));
  float size = BLOCK.x / mm; // in CSS pixels
  float lines = max(inkLine(abs(fract(p.x / BLOCK.x + 0.5) - 0.5) * size, 0.7), inkLine((0.5 - abs(along - 0.5)) * BLOCK.y / mm, 0.7));
  return lines * smoothstep(3.0, 6.0, size);
}

/** The strokes that belong to a kind of surface, at p on the model. */
float inkMark(float mark, vec3 p, float light) {
  if (mark == BARE) return 0.0;
  float mm = inkGrain(p);
  float shade = 1.0 - smoothstep(0.05, 0.28, light);
  float hatch = shade * inkHatch(p);
  if (mark == PLAIN) return hatch;
  if (mark == PAPER) return 0.75 * hatch;
  if (mark == TURF) return max(0.8 * hatch, inkTufts(p.xz, mm));
  if (mark == GROUND) {
    // tufts are laid out on the map, and would be drawn out long on the flanks of a hill
    float level = abs(normalize(cross(dFdx(p), dFdy(p))).y);
    return max(0.8 * hatch, inkTufts(p.xz, mm) * smoothstep(0.62, 0.80, level));
  }
  if (mark == LAWN) return max(0.7 * hatch, 0.8 * max(inkTufts(p.xz * 4.5, mm * 4.5), inkTufts(p.zx * 5.5 + 11.0, mm * 5.5)));
  if (mark == SETTS) return max(0.45 * inkSetts(p.xz, mm), hatch);
  if (mark == STONES) return max(0.8 * hatch, inkStones(vec2(p.x, p.z + p.y), mm));
  if (mark == LEAVES) return max(0.7 * hatch, inkScribble(p, mm) * (0.35 + 0.65 * (1.0 - smoothstep(0.1, 0.75, light))));
  if (mark == NEEDLES) {
    float round = atan(p.z, p.x) * 9.0 + (inkNoise(p * 0.3) - 0.5) * 2.0;
    return inkStrokes(round, 3.6, 0.8) * smoothstep(0.35, 0.6, inkNoise(p * 0.35)) * (0.45 + 0.55 * shade);
  }
  if (mark == TILES) {
    // courses down the slope, and staggered joints between the tiles
    float down = p.y * 2.0;
    float joint = inkAcross(p) + 1.7 * floor(down / 3.4);
    float lines = max(
      inkStrokes(down, 4.2, 0.75),
      inkLine(abs(fract(joint / 3.4) - 0.5) * 3.4 / mm, 0.7) * smoothstep(4.0, 9.0, 3.4 / mm));
    return max(lines * (0.5 + 0.3 * inkNoise(p * 0.2)), 0.8 * hatch);
  }
  if (mark == PLANKS) {
    float grain = p.y + (inkNoise(vec3(p.x * 0.02, p.y * 0.12, p.z * 0.02)) - 0.5) * 14.0;
    return inkStrokes(grain, 6.0, 0.8) * smoothstep(0.3, 0.55, inkNoise(vec3(p.x * 0.03, p.y, p.z * 0.03)));
  }
  if (mark == PANTILES) {
    float lines = max(inkStrokes(inkAcross(p), 4.4, 0.75), 0.7 * inkRuled(p.y, 1.1, mm));
    return max(lines * (0.45 + 0.35 * inkNoise(p * 0.2)), 0.8 * hatch);
  }
  if (mark == BOARDS) return max(0.45 * inkRuled(p.y, 1.7, mm), hatch);
  if (mark == RIBS) return max(0.45 * inkRuled(inkAcross(p), 1.3, mm), hatch);
  if (mark == BRICKS) {
    float course = p.y / 1.1;
    float joint = inkAcross(p) / 2.2 + 0.5 * mod(floor(course), 2.0);
    float size = 1.1 / mm;
    float lines = max(inkRuled(p.y, 1.1, mm), inkLine(abs(fract(joint) - 0.5) * 2.0 * size, 0.6) * smoothstep(4.0, 8.0, size));
    return max(0.38 * lines, hatch);
  }
  return 0.0;
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${WRITES}
${MARKS.map((mark, i) => `#define ${mark.toUpperCase()} ${i}.0`).join('\n')}
${STROKES}
uniform sampler2D uSheet;
varying vec3 vAt;
varying vec3 vFacing;
varying vec2 vSheet;
flat varying vec3 vColour;
flat varying vec2 vPen;

void main() {
  // the drawing pasted on here, or plain paint where there is none
  vec4 sheet = mix(texture2D(uSheet, vSheet), vec4(1.0), step(vSheet.x, -0.5));
  // letter() leaves its lettering slightly see-through, which asks the pen to stay off it
  float lettering = 1.0 - smoothstep(0.84, 0.97, sheet.a);
  vec3 facing = normalize(vFacing);
  float light = max(dot(facing, directionalLights[0].direction), 0.0) * getShadowMask();
  float strokes = inkMark(vPen.x, vAt, light);
  vec3 colour = vPen.x == TURF ? inkTurf(vAt.xz) : vColour;
  gl_FragColor = vec4(colour * pow(sheet.rgb, vec3(1.0 / 2.2)), 1.0);
  inkSurface = vec4(facing * 0.5 + 0.5, light);
  inkMarks = vec4(strokes * (1.0 - 0.75 * lettering), 1.0, vPen.y * (1.0 - lettering), 1.0);
}
`;

const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.needsUpdate = true;

/** The material of everything that light falls on. Its colours are on the solids; `sheet` holds the drawings pasted on them. */
export const inked = (sheet: THREE.Texture = BLANK): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uRatio, uSheet: { value: sheet } },
    lights: true,
  });

/** For every model with nothing pasted on it. */
export const INK = inked();

/** The same for models drawn many at a time, which takes another variant of the shader. */
export const CROWD_INK = inked();

/** A flat colour that takes no light, like a lamp. If it is see-through, it tints what is under it and leaves the lines alone. */
export function wash(color: string, opacity = 1): THREE.ShaderMaterial {
  const [r, g, b] = paint(color);
  const sheer = opacity < 1;
  return new THREE.ShaderMaterial({
    vertexShader: `
void main() {
  vec4 at = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  at = instanceMatrix * at;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * at;
}`,
    fragmentShader: `${WRITES}
uniform vec4 uColour;
void main() {
  gl_FragColor = uColour;
  inkSurface = ${sheer ? 'vec4(0.0)' : 'vec4(0.5, 0.5, 1.0, 1.0)'};
  inkMarks = ${sheer ? 'vec4(0.0)' : 'vec4(0.0, 1.0, 1.0, 1.0)'};
}`,
    uniforms: { uColour: { value: new THREE.Vector4(r / 255, g / 255, b / 255, opacity) } },
    transparent: sheer,
    depthWrite: !sheer,
  });
}

/**
 * A breath of colour that the pen leaves alone, thick in the middle and gone at
 * the edge, for round things drawn many at a time. The red of each one's own
 * colour says how much there is of it.
 */
export function haze(color: string, opacity: number): THREE.ShaderMaterial {
  const [r, g, b] = paint(color);
  return new THREE.ShaderMaterial({
    vertexShader: `
varying vec3 vFacing;
varying vec3 vSeen;
varying float vThick;
void main() {
  vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vFacing = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal;
  vSeen = at.xyz;
  vThick = instanceColor.r;
  gl_Position = projectionMatrix * at;
}`,
    fragmentShader: `${WRITES}
uniform vec4 uColour;
varying vec3 vFacing;
varying vec3 vSeen;
varying float vThick;
void main() {
  float deep = max(-dot(normalize(vFacing), normalize(vSeen)), 0.0);
  gl_FragColor = vec4(uColour.rgb, uColour.a * vThick * deep * deep);
  inkSurface = vec4(0.0);
  inkMarks = vec4(0.0);
}`,
    uniforms: { uColour: { value: new THREE.Vector4(r / 255, g / 255, b / 255, opacity) } },
    transparent: true,
    depthWrite: false,
  });
}

// ---------------------------------------------------------------------------
// Step two: the drawing

/** Smooth, tiling noise: two channels of slow swells, one of blotches, one of fine grain. */
function noiseTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint16Array(size * size * 4);
  const half = THREE.DataUtils.toHalfFloat;
  let seed = 11;
  const next = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const lattice = (n: number): ((x: number, y: number) => number) => {
    const v = Float32Array.from({ length: n * n }, next);
    const at = (x: number, y: number): number => v[(y % n) * n + (x % n)];
    return (px, py) => {
      const x = (px / size) * n;
      const y = (py / size) * n;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const fx = (x - xi) ** 2 * (3 - 2 * (x - xi));
      const fy = (y - yi) ** 2 * (3 - 2 * (y - yi));
      const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
      const bottom = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
      return top + (bottom - top) * fy;
    };
  };
  const [a, b] = [lattice(16), lattice(16)];
  const octaves = [8, 16, 32, 64].map(lattice);
  const blotch = (x: number, y: number): number =>
    octaves.reduce((sum, octave, i) => sum + octave(x, y) * 0.5 ** i, 0) / 1.875;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = half(a(x, y));
      data[i + 1] = half(b(x, y));
      data[i + 2] = half(blotch(x, y));
      data[i + 3] = half(next());
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const DRAW = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tColour;
uniform sampler2D tSurface;
uniform sampler2D tMarks;
uniform sampler2D tDepth;
uniform sampler2D tNoise;
uniform vec2 uPage;   // size of the picture, in CSS pixels
uniform float uRatio; // rendered pixels per CSS pixel
uniform vec2 uClip;   // the camera's near and far planes
uniform float uFocus; // distance to what the camera is looking at
uniform float uView;  // height of the picture at that distance, in millimetres
uniform float uLens;  // CSS pixels taken up by one millimetre at a distance of one
uniform float uSky;   // where the sky begins, as a part of the height of the picture

const vec3 INK = vec3(0.180, 0.140, 0.105);
const vec3 PAPER = vec3(0.905, 0.868, 0.768);
const vec3 SKY = vec3(0.810, 0.830, 0.780);

float luma(vec3 c) {
  return dot(c, vec3(0.30, 0.59, 0.11));
}

/** One over the distance. Unlike the distance itself, it changes evenly across a flat surface. */
float nearness(vec2 uv) {
  return (uClip.y - texture2D(tDepth, uv).x * (uClip.y - uClip.x)) / (uClip.x * uClip.y);
}

void main() {
  vec2 at = vUv * uPage;
  vec4 slow = texture2D(tNoise, at / 640.0);
  vec4 quick = texture2D(tNoise, at / 220.0 + 0.37);

  // Depths are looked up in whole pixels. In between, a flat surface seen at a
  // slant would seem to have steps in it, and get lines it should not have.
  vec2 pixels = uPage * uRatio;
  vec2 spot = (floor(vUv * pixels) + 0.5) / pixels;

  float here = nearness(spot);
  // whatever lies well behind the subject is drawn faintly
  float far = smoothstep(0.80, 5.00, (1.0 / here - uFocus) / uView);
  float zoom = uLens * here;
  float pen = clamp(0.80 + 0.36 * zoom, 1.0, 2.5) * (0.88 + 0.24 * quick.z) * (1.0 - 0.4 * far);

  vec4 marks = texture2D(tMarks, vUv);
  float behind = 0.0; // something nearer starts within reach of the pen
  float before = 0.0; // this is the nearer thing, close to its own edge
  float crease = 0.0;
  float change = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = (float(i) + 0.3) * 0.5235988;
    vec2 wide = vec2(cos(a), sin(a)) * pen / uPage;
    vec2 fine = wide * 0.40;
    vec2 out1 = floor(wide * pixels + 0.5) / pixels;
    vec2 out2 = floor(fine * pixels + 0.5) / pixels;
    behind += smoothstep(0.003, 0.009, (nearness(spot + out1) + nearness(spot - out1)) / here - 2.0);
    before += smoothstep(0.003, 0.009, 2.0 - (nearness(spot + out2) + nearness(spot - out2)) / here);
    vec3 n1 = texture2D(tSurface, vUv + fine).xyz * 2.0 - 1.0;
    vec3 n2 = texture2D(tSurface, vUv - fine).xyz * 2.0 - 1.0;
    crease += smoothstep(0.86, 0.70, dot(n1, n2));
    vec3 c1 = texture2D(tColour, vUv + fine).rgb;
    vec3 c2 = texture2D(tColour, vUv - fine).rgb;
    // lettering and seams are dark already and need no line round them
    change += smoothstep(0.09, 0.22, distance(c1, c2)) * smoothstep(0.24, 0.38, min(luma(c1), luma(c2)));
  }
  // Outlines go round the outside of a thing, not over it, or a thin rail
  // between two lines would be nothing but ink.
  float inside = 1.0 - smoothstep(0.0, 0.25, before / 6.0);
  float ink = smoothstep(0.08, 0.42, behind / 6.0);
  ink = max(ink, 0.88 * inside * smoothstep(0.12, 0.60, crease / 6.0));
  ink = max(ink, 0.80 * inside * marks.b * smoothstep(0.12, 0.62, change / 6.0));
  ink *= marks.g * (1.0 - 0.70 * far);
  ink *= smoothstep(0.6, 0.8, max(14000.0, 1.2 * uFocus) * here); // the sheet ends somewhere out there, and not with a line

  vec3 wash = texture2D(tColour, vUv).rgb;
  float light = texture2D(tSurface, vUv).a;
  wash = mix(vec3(luma(wash)), wash, 0.70);          // quiet pigments
  wash = mix(wash, vec3(1.0), 0.10);                 // thin enough for the paper to show
  wash *= mix(vec3(1.0), PAPER / 0.90, 0.75);
  wash *= mix(vec3(0.83, 0.80, 0.77), vec3(1.0), smoothstep(0.05, 0.36, light));
  wash *= 1.0 + (slow.z - 0.5) * 0.16 + (quick.z - 0.5) * 0.07;

  vec3 col = mix(wash, PAPER, 0.62 * far);
  col = mix(col, INK, 0.56 * marks.r * (1.0 - 0.8 * far));
  col = mix(col, INK, 0.93 * ink);

  // Past the edge of everything there is only the sheet, with a breath of sky on it.
  if (texture2D(tDepth, spot).x > 0.99999) {
    col = mix(PAPER, SKY, smoothstep(uSky, uSky + 0.45, vUv.y) * (0.45 + 0.35 * slow.z));
  }

  // the sheet: tooth, and a few old stains, turned so that the noise does not show its grid
  vec2 askew = mat2(0.83, 0.56, -0.56, 0.83) * at;
  float tooth = texture2D(tNoise, at / 256.0).a;
  float stain = smoothstep(0.52, 0.72, texture2D(tNoise, askew / 1500.0).z);
  stain *= smoothstep(0.40, 0.66, texture2D(tNoise, askew / 310.0 + 0.4).z) * (0.5 + 0.5 * tooth);
  col *= mix(vec3(1.0), vec3(0.955, 0.930, 0.880), stain);
  col *= 0.972 + 0.056 * tooth;
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Draws a scene in pen and wash. */
export class InkRenderer {
  private readonly target = new THREE.WebGLRenderTarget(1, 1, {
    count: 3,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType),
  });
  private readonly material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: DRAW,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tColour: { value: this.target.textures[0] },
      tSurface: { value: this.target.textures[1] },
      tMarks: { value: this.target.textures[2] },
      tDepth: { value: this.target.depthTexture },
      tNoise: { value: noiseTexture() },
      uPage: { value: new THREE.Vector2(1, 1) },
      uRatio: { value: 2 },
      uClip: { value: new THREE.Vector2(1, 2) },
      uFocus: { value: 1 },
      uView: { value: 1 },
      uLens: { value: 1 },
      uSky: { value: 0.55 },
    },
  });
  private readonly quad = new FullScreenQuad(this.material);

  /** Draw on the whole canvas or, given the size of a smaller page in CSS pixels, on that much of its lower left corner. */
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number, size?: readonly [number, number]): void {
    const page = this.material.uniforms.uPage.value as THREE.Vector2;
    const full = gl.getSize(new THREE.Vector2());
    page.copy(full);
    if (size) page.set(...size);
    // fine lines need two pixels to the CSS pixel, whatever the screen has
    const ratio = Math.max(gl.getPixelRatio(), 2);
    const width = Math.round(page.x * ratio);
    const height = Math.round(page.y * ratio);
    if (this.target.width !== width || this.target.height !== height) this.target.setSize(width, height);

    uRatio.value = ratio;
    this.material.uniforms.uRatio.value = ratio;
    (this.material.uniforms.uClip.value as THREE.Vector2).set(camera.near, camera.far);
    this.material.uniforms.uFocus.value = focus;
    const spread = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    this.material.uniforms.uView.value = spread * focus;
    this.material.uniforms.uLens.value = page.y / spread;
    // it starts at the horizon, or there would be an edge where the sheet ends
    const down = -camera.getWorldDirection(new THREE.Vector3()).y;
    this.material.uniforms.uSky.value = Math.max(0.5 + Math.tan(Math.asin(down)) / spread, 0.55);

    gl.setRenderTarget(this.target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    if (size) gl.setViewport(0, 0, page.x, page.y);
    this.quad.render(gl);
    if (size) gl.setViewport(0, 0, full.x, full.y);
  }

  dispose(): void {
    this.target.dispose();
    this.target.depthTexture?.dispose();
  }
}
