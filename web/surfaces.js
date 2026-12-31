// Pixel-scale surface detail painted in the shader, so thousands of buildings cost no extra geometry.
// Patterns are pinned to the surfaces (they don't swim when the camera pans) but sized in *art pixels*,
// the way a sprite artist works: a brick course is ~3 pixels tall whether the building is a shed or a
// tower, and whether we're zoomed in or out. Sizes snap to powers of two so zooming steps between
// detail levels instead of shimmering.

// land is prepared before anyone builds on it: a block and its streets open this much of the timeline
// ahead of its first file (a few months in a decade-old repo), so the city is laid out, then filled in
export const LAND_LEAD = 0.04;
// when that is, along the timeline, for a block whose first file came at "born"; how long it takes to come up, and how far
// apart the first and the last of those that open on one day are (all of it before anything's built on them)
export const landOpens = born => born * 0.97 - LAND_LEAD;
export const LAND_RISE = 0.015, LAND_SPREAD = 0.025;

const COMMON = /* glsl */`
  uniform float uTime, uWave, uPx, uPaved, uUnit;
  varying vec3 vSurfWP, vSurfN;
  float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // world size of n art pixels, snapped to a power of two
  float P(float n) { return exp2(floor(log2(max(uPx * n, 1e-4)) + 0.5)); }
  // guard for the moments a snapped pattern lands just under a pixel
  float sFade(vec2 cells) { vec2 w = fwidth(cells); return 1.0 - smoothstep(0.45, 0.9, max(w.x, w.y)); }
  // 2D world coordinates across any vertical face
  vec2 sFacade(vec3 p, vec3 n) {
    vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), n + vec3(1e-4, 0.0, 0.0)));
    return vec2(dot(p, t), p.y);
  }
  vec3 sGrass(vec3 c) {
    float h = sHash(floor(vSurfWP.xz / P(2.0)));
    return c * (1.0 + step(0.95, h) * 0.12 - step(h, 0.04) * 0.12); // sparse: a lawn, not static
  }
`;

const FACADE = /* glsl */`
  vec3 sN = normalize(vSurfN);
  vec3 col = diffuseColor.rgb;
  // what there's only room for close up: 0 with the whole of a big city in view, 1 with a street of it
  float near = 1.0 - smoothstep(0.03, 0.055, uPx / uUnit);
  if (vSurfPart < 0.5 || abs(vSurfPart - 5.0) < 0.5) {
    if (abs(sN.y) < 0.5) {
      vec2 f = sFacade(vSurfWP, sN);
      bool brick = col.r > col.g * 1.15 && col.r > col.b * 1.3;
      if (brick) {
        // running bond: 3-pixel courses offset by half a brick, 1-pixel light mortar, tone per brick
        float course = P(3.0);
        vec2 b = f / vec2(course * 2.3, course);
        b.x += 0.5 * mod(floor(b.y), 2.0);
        vec2 g = fract(b);
        float fade = sFade(b);
        float mortar = max(step(g.y, 0.34), step(g.x, 0.15));
        col *= 1.0 + (sHash(floor(b)) - 0.5) * 0.22 * fade;
        col = mix(col, mix(col, vec3(0.78, 0.74, 0.68), 0.45), mortar * fade);
      } else {
        // concrete / stone: panel joints and rain streaks running down each panel
        vec2 p = f / vec2(P(14.0), P(9.0));
        vec2 g = fract(p);
        float fade = sFade(p);
        float joint = max(step(g.x, 0.08), step(g.y, 0.12));
        float streak = step(0.72, sHash(vec2(floor(f.x / P(2.0)), 3.0))) * (0.5 + 0.5 * (1.0 - g.y));
        col = mix(col, col * 0.8, joint * fade);
        col = mix(col, col * 0.9, streak * fade);
      }
    }
  } else if (abs(vSurfPart - 3.0) < 0.5 || abs(vSurfPart - 6.0) < 0.5) {
    // glass: a diagonal sky reflection sweeping across, 1-pixel mullion grid
    vec2 f = sFacade(vSurfWP, sN);
    float d = fract((f.x * 0.7 + f.y) / P(40.0));
    float band = step(0.04, d) * (1.0 - step(0.2, d));
    vec2 m = f / vec2(P(5.0), P(6.0));
    vec2 g = fract(m);
    float mull = max(step(g.x, 0.2), step(g.y, 0.17));
    col = mix(col, col * 1.4 + vec3(0.1, 0.12, 0.14), band * 0.55);
    // (close up there are floors, and rooms a few panes wide: here the blinds are half down, there it's
    // dark inside. Pane by pane it would only be static)
    if (near > 0.0 && vSurfPart < 3.5 && abs(sN.y) < 0.5) {
      float floor_ = floor(m.y / 3.0), room = sHash(vec2(floor(m.x / 4.0 + sHash(vec2(floor_, 5.0)) * 4.0), floor_)), up = fract(m.y / 3.0);
      vec3 in_ = room < 0.07 ? mix(col, col * 0.5 + vec3(0.30, 0.29, 0.25), 0.7 * step(0.34, up)) : room > 0.9 ? col * 0.76 : col;
      col = mix(col, up < 0.09 ? col * 0.6 : in_, near * sFade(m));
    }
    col = mix(col, col * 0.55, mull * sFade(m));
    // by night, where someone's up (vUp), most of the panes have a light on, some brighter than others
    if (vUp > 0.5 && abs(sN.y) < 0.5) {
      vec2 id = floor(m);
      lampOn = step(sHash(id + 5.3), 0.75) * (1.0 - mull * sFade(m)) * (0.7 + 0.3 * step(0.4, sHash(id + 31.7)));
    }
  } else if (abs(vSurfPart - 1.0) < 0.5) {
    if (sN.y < 0.97 && sN.y > 0.15) {
      // pitched roof: rows of overlapping tiles
      vec3 down = normalize(vec3(sN.x, 0.0, sN.z) + vec3(1e-4, 0.0, 0.0));
      vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), down));
      vec2 b = vec2(dot(vSurfWP, along), vSurfWP.y) / vec2(P(4.0), P(3.0));
      b.x += 0.5 * mod(floor(b.y), 2.0);
      vec2 g = fract(b);
      float fade = sFade(b);
      col = mix(col, col * 0.72, step(g.y, 0.34) * fade);
      col = mix(col, col * 0.85, step(g.x, 0.25) * fade);
      // (close up, a tile here and there is darker than the rest)
      col *= 1.0 - near * fade * step(sHash(floor(b) + 4.1), 0.07) * 0.18;
    } else if (sN.y >= 0.97) {
      // flat roof: gravel
      col = mix(col, col * 0.84, step(0.85, sHash(floor(vSurfWP.xz / P(2.0)))));
      // (and close up the seams between its sheets)
      vec2 s = vSurfWP.xz / vec2(P(14.0), P(28.0));
      col = mix(col, col * 0.8, near * max(step(fract(s.x), 0.08), step(fract(s.y), 0.04)) * sFade(s));
    }
  } else if (vSurfPart > 9.5) {
    // an awning: stripes down it, whichever way it faces
    float s = (sN.x > sN.z ? vSurfWP.z : vSurfWP.x) / P(5.0);
    col = mix(col, vec3(0.90, 0.86, 0.78), step(0.5, fract(s)) * sFade(vec2(s)));
  }
  // Work on the building (the year in review's, on the last page of a year of renovation): scaffolding goes
  // up it and a tarpaulin over the roof (all there is to see of a low house), they stay a while, and it all
  // comes off from the top, leaving the wall in fresh paint.
  // vWork.x: how far on (0..1), vWork.y: how high the building is
  if (vWork.x > 0.0) {
    float stage = vWork.y * (vWork.x < 0.2 ? vWork.x / 0.2 : vWork.x < 0.72 ? 1.0 : 1.0 - (vWork.x - 0.72) / 0.28) * 1.02;
    if (abs(sN.y) >= 0.35) {
      if (vWork.x > 0.17 && vWork.x < 0.74 && vFoot > vWork.y * 0.5) {
        vec2 t = fract(vSurfWP.xz / P(9.0));
        col = min(t.x, t.y) < 0.12 ? vec3(0.85, 0.40, 0.06) : vec3(0.80, 0.77, 0.66);
      }
    } else if (vWork.x > 0.72 && vFoot > stage) {
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.25) * 1.22 + 0.03;
    } else if (vFoot <= stage && vWork.x < 0.995) {
      vec2 g = fract(vec2(sFacade(vSurfWP, sN).x, vFoot) / vec2(P(7.0), P(6.0)));
      col = mix(col, vec3(0.045, 0.04, 0.06), 0.6);          // (in its shade)
      if (g.x < 0.16) col = vec3(0.90, 0.55, 0.09);          // poles
      if (g.y < 0.19) col = vec3(0.85, 0.26, 0.05);          // planks
    }
  }
  // A building with a crane on it isn't finished (vSite: how high it's got): bare floors at the top, with
  // nothing behind their columns yet, a rail in orange round the deck, and below that it's as it'll be.
  if (vSite > 0.0) {
    float below = vSite - vFoot, storey = P(5.0);
    if (below < uPx * 0.7) col = mix(vec3(0.50, 0.46, 0.40), vec3(0.40, 0.37, 0.33), step(0.5, fract(vSurfWP.x / P(5.0))));
    else if (abs(sN.y) < 0.6 && below < min(storey * 3.0, vSite * 0.5)) {
      vec2 g = vec2(fract(sFacade(vSurfWP, sN).x / P(5.0)), fract(below / storey));
      col = min(g.x, g.y) < 0.3 ? vec3(0.44, 0.41, 0.37) : vec3(0.035, 0.03, 0.05);
      if (below < uPx * 2.2) col = vec3(0.88, 0.33, 0.05);
    }
  }
  // a building site worked on through the night: its floodlights, what they light up, and the lamp on the crane
  if (vUp > 0.5 && vSurfPart > 6.5) lampOn = vSurfPart < 7.5 ? 1.0 : 0.35;
  // (and light falls out of the door: a tent has no windows, but it glows at the foot)
  if (vUp > 0.5 && lampOn == 0.0 && abs(sN.y) < 0.5 && vFoot < P(8.0)) lampOn = 0.35;
  diffuseColor.rgb = col;
`;

const GROUND = {
  // little light dashes drifting across the water, at two scales
  water: /* glsl */`
    float wave = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 sz = k == 0 ? vec2(P(24.0), P(6.0)) : vec2(P(9.0), P(3.0));
      vec2 c = vSurfWP.xz / sz;
      c.x += uWave * (k == 0 ? 0.15 : 0.5) * (0.5 + sHash(vec2(floor(c.y), 7.0 + float(k))));
      vec2 g = fract(c);
      float w = step(k == 0 ? 0.8 : 0.84, sHash(floor(c) + float(k) * 13.0)) * step(g.y, 0.35) * step(0.15, g.x) * step(g.x, 0.85);
      wave = max(wave, w * sFade(c));
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.08, wave);`,
  // raw earth: clods, and the ruts lorries leave
  earth: /* glsl */`
    float clod = sHash(floor(vSurfWP.xz / P(2.0)));
    vec2 rut = vec2(vSurfWP.x + vSurfWP.z * 0.6, vSurfWP.z) / P(18.0);
    float track = step(fract(rut.x), 0.09) + step(fract(rut.x + 0.22), 0.09);
    diffuseColor.rgb *= 1.0 + step(0.9, clod) * 0.16 - step(clod, 0.08) * 0.2 - track * 0.2 * step(0.35, sHash(vec2(floor(rut.x), floor(rut.y))));`,
  // cut stone: courses of blocks, the joints of each halfway along the last
  ashlar: /* glsl */`
    vec3 aN = normalize(vSurfN);
    if (abs(aN.y) < 0.5) {
      vec2 f = sFacade(vSurfWP, aN) / vec2(P(11.0), P(6.0));
      f.x += mod(floor(f.y), 2.0) * 0.5;
      vec2 g = fract(f);
      float tone = sHash(floor(f) + 6.0);
      diffuseColor.rgb *= (tone < 0.2 ? 0.88 : 1.0) * (1.0 - 0.28 * max(step(g.x, 0.09), step(g.y, 0.17)) * sFade(f));
    }`,
  // a cliff: beds of rock, lighter and darker, split here and there, with a little green on the ledges
  rock: /* glsl */`
    vec3 rN = normalize(vSurfN);
    if (abs(rN.y) < 0.5) {
      vec2 f = sFacade(vSurfWP, rN);
      // (each bed's edge is ragged, and no two are as thick)
      float rag = (sHash(vec2(floor(f.x / P(6.0)), 1.0)) - 0.5) * P(3.0) + (sHash(vec2(floor(f.x / P(30.0)), 2.0)) - 0.5) * P(8.0);
      float y = (f.y + rag) / P(26.0), bed = floor(y), at = fract(y), cut = 0.35 + 0.4 * sHash(vec2(bed, 8.0));
      float tone = sHash(vec2(bed * 2.0 + step(cut, at), 3.0));
      vec3 col = diffuseColor.rgb * (tone < 0.35 ? 0.8 : tone < 0.72 ? 1.0 : 1.2);
      // (its shadow line comes and goes, or it would be masonry)
      float edge = step(at, 0.07) * step(0.45, sHash(vec2(floor(f.x / P(24.0)), bed)));
      col *= 1.0 - 0.3 * edge;
      float tuft = step(0.86, sHash(vec2(floor(f.x / P(4.0)), bed))) * step(0.07, at) * step(at, 0.07 + 0.12 * sHash(vec2(floor(f.x / P(2.0)), 4.0)));
      diffuseColor.rgb = mix(col, vec3(0.17, 0.32, 0.12), tuft);
    }`,
  // ploughed rows: a dark furrow every few art pixels, the crop between them a little patchy
  cropx: /* glsl */`
    vec2 c = vSurfWP.xz / vec2(P(3.0), P(2.0));
    float furrow = step(fract(c.x), 0.34) * sFade(c);
    diffuseColor.rgb *= (1.0 - furrow * 0.28) * (1.0 + (sHash(floor(c)) - 0.5) * 0.08);`,
  cropz: /* glsl */`
    vec2 c = vSurfWP.xz / vec2(P(2.0), P(3.0));
    float furrow = step(fract(c.y), 0.34) * sFade(c);
    diffuseColor.rgb *= (1.0 - furrow * 0.28) * (1.0 + (sHash(floor(c)) - 0.5) * 0.08);`,
  grass: /* glsl */`
    diffuseColor.rgb = sGrass(diffuseColor.rgb);`,
  paving: /* glsl */`
    vec2 c = vSurfWP.xz / P(8.0);
    vec2 g = fract(c);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.86, max(step(g.x, 0.12), step(g.y, 0.12)) * sFade(c));`,
  // the open ground: asphalt only where streets are (near blocks, from a distance field), a dashed
  // centre line where the street's two blocks are equally far, grass everywhere else
  street: /* glsl */`
    vec2 suv = (vSurfWP.xz - uStreetMin) / uStreetSize;
    vec4 st = texture2D(tStreet, suv);
    float D = st.r * 255.0;
    float inside = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
    vec3 col = sGrass(uGrass);
    // the street is paved once the block beside it has opened (G: its turn among them, 0..1)
    // (on the same clock as the block rising beside it, so no road appears before its land)
    if (inside > 0.5 && D > 0.5 && D <= uMaxHalf && st.g <= uPaved) {
      col = uAsphalt * (1.0 + (sHash(floor(vSurfWP.xz / P(1.5))) - 0.5) * 0.08);
      // the centre line: a pixel wide (wider with the street, close up), dashed every 8 pixels or every
      // dash, whichever is longer; how far along the street we are comes as an angle over uDashTurn dashes
      float off = abs(st.b * 255.0 - 128.0) / 32.0 * uTexel;
      if (st.a > 0.5 && off < max(P(1.0), uDash * 0.125) * 0.5) {
        vec2 cs = texture2D(tAlong, suv).rg * 2.0 - 1.0;
        float turn = atan(cs.y, cs.x) / 6.28318531;
        float dashes = uDashTurn / min(max(P(8.0), uDash) / uDash, uDashTurn);
        col = mix(col, uMark, step(0.55, fract(turn * dashes)));
      }
    }
    diffuseColor.rgb = col;`,
};

// add our varyings and uniforms to any built-in material; chains with an existing onBeforeCompile
function inject(material, opts) {
  const { shared, withPart, fragment, key, uniforms = {}, decl = '' } = opts;
  const prev = material.onBeforeCompile;
  // three.js caches programs by onBeforeCompile's source text, which is the same for every surface kind
  const prevKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${prevKey()}|surface:${key}`;
  material.onBeforeCompile = (sh, r) => {
    prev?.call(material, sh, r);
    Object.assign(sh.uniforms, { uTime: shared.uTime, uWave: shared.uWave, uPx: shared.uPx, uPaved: shared.uPaved, uUnit: { value: opts.unit || 1 } }, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSurfWP, vSurfN;${withPart ? '\nattribute float part; varying float vSurfPart;' : ''}`)
      .replace('#include <project_vertex>', `vSurfWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSurfN = normalize(mat3(modelMatrix) * objectNormal);${withPart ? '\nvSurfPart = part;' : ''}\n#include <project_vertex>`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}${decl}${withPart ? '\nvarying float vSurfPart;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${fragment}\n}`);
  };
  material.needsUpdate = true;
}

export function addFacadeDetail(material, opts) {
  inject(material, { ...opts, withPart: true, fragment: FACADE, key: 'facade', decl: '\nvarying float vUp, vFoot, vSite; varying vec2 vWork; float lampOn = 0.0;' });
  // (how bright a light is goes to the pixel pass in the alpha, which nothing else uses: see pixel.js)
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    prev.call(material, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 1.0 - lampOn;');
  };
}

export function addGroundDetail(material, kind, opts) {
  if (kind === 'street') {
    const s = opts.street;
    inject(material, {
      ...opts, withPart: false, fragment: GROUND.street, key: 'street',
      decl: '\nuniform sampler2D tStreet, tAlong; uniform vec2 uStreetMin; uniform float uStreetSize, uMaxHalf, uTexel, uDash, uDashTurn; uniform vec3 uAsphalt, uGrass, uMark;',
      uniforms: {
        tStreet: { value: s.texture }, tAlong: { value: s.along }, uStreetMin: { value: s.min }, uStreetSize: { value: s.size },
        uTexel: { value: s.texel }, uDash: { value: s.dash }, uDashTurn: { value: s.dashTurn },
        uMaxHalf: { value: s.maxHalf }, uAsphalt: { value: s.asphalt }, uGrass: { value: s.grass }, uMark: { value: s.mark },
      },
    });
  } else if (GROUND[kind]) inject(material, { ...opts, withPart: false, fragment: GROUND[kind], key: kind });
}

// Land that opens over time: each vertex carries aGrow = (when its block opens, the slab's base
// height). Until then the slab lies flat and out of sight; then it rises from its base in a moment.
const GROW = /* glsl */`
  float gOpen = smoothstep(aGrow.x, aGrow.x + ${LAND_RISE.toFixed(3)}, uLand);
  transformed.y = aGrow.y + (transformed.y - aGrow.y) * gOpen;
  if (gOpen < 0.001) transformed.y -= 1e5;`;
export function addGrowth(material, shared) {
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${prevKey()}|grow`;
  material.onBeforeCompile = (sh, r) => {
    prev?.call(material, sh, r);
    sh.uniforms.uLand = shared.uLand;
    if (!sh.vertexShader.includes('uniform float uLand')) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLand;');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aGrow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GROW}`);
  };
  material.needsUpdate = true;
  return material;
}
