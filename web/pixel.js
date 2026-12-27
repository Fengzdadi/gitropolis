// Retro pixel-art output: render the lit scene at a fraction of the resolution, then in one pass
// bring it to a fixed palette and draw the edges where depth jumps, then clear away the stray pixels
// and blow it up with hard square ones.
import * as THREE from 'three';
import { PALETTE as BUILDING_PALETTE } from './buildings.js';

// an original 32-colour palette tuned for a sunlit isometric city
export const PIXEL_PALETTE = [
  '#14121c', '#2b2737', '#4a4458', '#6e6880', '#9c97a8', '#cdc8d2', '#f2efe9', // ink → paper
  '#5a2e2a', '#8c4a3c', '#b8684e', '#d9926a', '#f0c49a',                       // brick, terracotta, sandstone
  '#6b6250', '#968a6e', '#bdb293', '#e0d7b8',                                   // concrete, stone
  '#1f3d5a', '#2f6188', '#4d8db5', '#86bfd9', '#c4e4ee',                        // glass, water, sky
  '#24402a', '#3d6b36', '#61944a', '#93bf62', '#c9df8f',                        // parks, grass
  '#7a2a35', '#c0413b', '#e8833a', '#f2c14e',                                   // accents: signage, cranes, the hub
  '#3a3a3f', '#58585e',                                                         // asphalt
];

const flatHex = p => typeof p === 'string' ? [p] : Array.isArray(p) ? p.flatMap(flatHex) : Object.values(p).flatMap(flatHex);

// How dark it is at a place on the screen (0..1 each way), of a night that's uNight deep. With uTurn (0..1)
// it's night only in a band across it, leaning a little, as on the globe: it comes in from the right as
// the world turns under it, and has gone out on the left, morning behind it, once uTurn's 1.
export const BAND = { from: 1.8, to: -0.8, dark: 0.35, dusk: 0.6 };
export const NIGHT_AT = `float nightAt(vec2 p) {
  float off = abs(p.x + (p.y - 0.5) * 0.3 - mix(${BAND.from.toFixed(1)}, ${BAND.to.toFixed(1)}, uTurn));
  return uNight * (uTurn > 0.0 ? 1.0 - smoothstep(${BAND.dark}, ${BAND.dusk}, off) : 1.0);
}`;

export function createPixelPipeline(renderer, scene, camera, { pixel = () => 3, outline = '#14121c', pxUniform = null, finer = { value: 1 }, night = { value: 0 }, turn = { value: 0 }, snow = { value: 0 }, time = { value: 0 } } = {}) {
  const size = new THREE.Vector2();
  const lowRes = new THREE.Vector2();
  // (four samples to an art pixel, so a house a few pixels wide has the colour of its roof and its walls,
  // and not of whichever window happened to be under the middle of each)
  const target = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  // terrain colours plus the architecture's own, so brick stays brick and glass stays glass
  const hexes = [...new Set([...PIXEL_PALETTE, ...flatHex(BUILDING_PALETTE)].map(h => h.toLowerCase()))];
  const palette = hexes.map(h => new THREE.Color().setStyle(h, THREE.SRGBColorSpace)).map(c => c.convertLinearToSRGB()); // compare in sRGB
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      tColor: { value: target.texture }, tDepth: { value: target.depthTexture },
      uRes: { value: lowRes }, uPalette: { value: palette.map(c => new THREE.Vector3(c.r, c.g, c.b)) },
      uInk: { value: new THREE.Color(outline) }, uNear: { value: 1 }, uFar: { value: 1000 }, uOrtho: { value: 1 }, uEdgePx: { value: 0 },
      uNight: night, uTurn: turn, uSnow: snow, uTime: time, uToWorld: { value: new THREE.Matrix4() }, uPx: { value: 1 }, uFiner: finer,
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tColor, tDepth; uniform vec2 uRes; uniform vec3 uPalette[${palette.length}];
      uniform vec3 uInk; uniform float uNear, uFar, uOrtho, uEdgePx, uNight, uTurn, uSnow, uTime, uPx, uFiner; uniform mat4 uToWorld; varying vec2 vUv;
      ${NIGHT_AT}
      float lampAt(vec2 px) { return 1.0 - texture2D(tColor, (px + 0.5) / uRes).a; }
      float lin(float d) {
        return uOrtho > 0.5 ? uNear + d * (uFar - uNear)
          : (uNear * uFar) / (uFar - d * (uFar - uNear));
      }
      float depthAt(vec2 px) { return lin(texture2D(tDepth, (px + 0.5) / uRes).r); }
      float bayer4(vec2 p) {
        int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
        int i = x + y * 4;
        float m[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
        return m[i] / 16.0 - 0.5;
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 worldAt(vec2 px) { return (uToWorld * vec4((px + 0.5) / uRes * 2.0 - 1.0, texture2D(tDepth, (px + 0.5) / uRes).r * 2.0 - 1.0, 1.0)).xyz; }
      // the side of a pixel that's on the same surface as it: the one that's less of a step away
      vec3 along(vec2 px, vec3 at, vec2 by) { vec3 a = worldAt(px + by) - at, b = at - worldAt(px - by); return dot(a, a) < dot(b, b) ? a : b; }
      // Snow (the year in review's) lies on whatever faces up, roofs, grass, streets and parked cars, in
      // patches that spread until they meet, and goes the way it came. What's under it shows in its
      // shade: a street stays a street. Water only ices over a little.
      vec3 snowed(vec3 c, vec2 px) {
        vec3 at = worldAt(px), n = normalize(cross(along(px, at, vec2(0, 1)), along(px, at, vec2(1, 0))));
        if (abs(n.y) < 0.45) return c;
        float cell = exp2(floor(log2(max(uPx * 2.0, 1e-4)) + 0.5));
        vec2 p = at.xz / (cell * 7.0), i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float patchy = mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        float when = patchy * 0.45 + hash(floor(at.xz / cell)) * 0.55;
        if (when > uSnow * 0.97) return c;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        if (c.b > c.r * 1.35 && c.b > c.g) return mix(c, vec3(0.77, 0.89, 0.93), 0.28);
        return l > 0.43 ? vec3(0.949, 0.937, 0.914) : l > 0.30 ? vec3(0.86, 0.87, 0.90) : vec3(0.70, 0.73, 0.82);
      }
      // the flakes: three depths of them, whole art pixels, the near ones bigger and faster
      float flakes(vec2 px) {
        float on = 0.0;
        px = floor(px / uFiner);
        for (int k = 0; k < 3; k++) {
          float z = float(k), size = 34.0 - z * 6.0;
          vec2 q = px + vec2(floor(sin(uTime * 0.7 + z * 2.0) * 4.0) - floor(uTime * (4.0 + z * 2.0)), floor(uTime * (34.0 - z * 9.0)));
          vec2 i = floor(q / size), o = floor(vec2(hash(i + z * 7.0), hash(i + 3.7 + z)) * (size - 3.0)), d = q - i * size - o;
          float w = k == 0 ? 2.0 : 1.0;
          if (d.x >= 0.0 && d.y >= 0.0 && d.x < w && d.y < w && hash(i + 9.1) < uSnow) on = 1.0;
        }
        return on;
      }
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec2 px = floor(vUv * uRes);
        vec3 c = toSRGB(clamp(texture2D(tColor, (px + 0.5) / uRes).rgb, 0.0, 1.0));
        // (many small things to a pixel come out greyer than any of them: brick and tile get a little of
        // their red back. Sand and glass keep the colour they have)
        float grey = dot(c, vec3(0.299, 0.587, 0.114));
        c = clamp(mix(vec3(grey), c, 1.0 + 0.4 * smoothstep(0.17, 0.32, c.r - c.b)), 0.0, 1.0);
        // where a neighbour is farther away is the edge of whatever is in front. In the isometric view a
        // few art pixels' worth is enough, so neighbouring houses read as separate blocks: that's drawn in
        // a darker shade of their own colour. Only a big jump, a tower's against the street, is in ink:
        // with every house in black, a city of thousands was black specks
        float d0 = depthAt(px);
        float far = max(max(depthAt(px + vec2(1, 0)), depthAt(px - vec2(1, 0))), max(depthAt(px + vec2(0, 1)), depthAt(px - vec2(0, 1)))) - d0;
        float least = uEdgePx > 0.0 ? uEdgePx : d0 * 0.012 + 2.0, edge = step(least, far), ink = uEdgePx > 0.0 ? step(least * 5.0, far) : edge;
        c *= 1.0 - 0.5 * (edge - ink);
        // nearest palette entry, weighted towards how the eye judges brightness: per channel, 9·w² for
        // the luma weights w = (0.30, 0.59, 0.11) plus 0.35 overall, folded into one dot product (this
        // loop runs for every pixel against every palette colour)
        vec3 best = uPalette[0]; float bd = 1e9;
        for (int k = 0; k < ${palette.length}; k++) {
          vec3 d = c - uPalette[k];
          float e = dot(d * d, vec3(0.30 * 0.30 * 9.0 + 0.35, 0.59 * 0.59 * 9.0 + 0.35, 0.11 * 0.11 * 9.0 + 0.35));
          if (e < bd) { bd = e; best = uPalette[k]; }
        }
        if (uSnow > 0.0) best = snowed(best, px);
        best = mix(best, uInk, ink * 0.85);
        float keep = 0.0; // (a light or a snowflake may well be a pixel on its own: see below)
        if (uSnow > 0.0) best *= mix(vec3(1.0), vec3(0.95, 0.97, 1.0), uSnow);
        // night (the year in review's): the evening reddens and goes blue over the finished picture, so
        // it keeps its few flat colours, and what has a light on (surfaces.js) isn't darkened with it
        float late = uNight > 0.0 ? nightAt((px + 0.5) / uRes) : 0.0;
        // (across its edge the evening goes by in steps, one dithered into the next, not in a smooth wash)
        if (uTurn > 0.0) late = clamp(floor(late * 7.0 + bayer4(px) + 0.5) / 7.0, 0.0, 1.0);
        if (late > 0.0) {
          vec3 sky = mix(mix(vec3(1.0), vec3(1.0, 0.76, 0.66), smoothstep(0.0, 0.3, late)), mix(vec3(0.33, 0.37, 0.66), vec3(0.27, 0.38, 0.56), uSnow), smoothstep(0.25, 0.7, late)); // (over snow, less of a purple)
          float lamp = lampAt(px), near = lampAt(px + vec2(1, 0)) + lampAt(px - vec2(1, 0)) + lampAt(px + vec2(0, 1)) + lampAt(px - vec2(0, 1));
          // a window is plain light, in one of two colours; a wall with light on it keeps its own, warmed
          if (lamp > 0.6) best = lamp > 0.85 ? vec3(1.0, 0.87, 0.53) : vec3(0.95, 0.66, 0.30);
          else if (lamp > 0.2) best = best * vec3(1.05, 0.80, 0.50) + vec3(0.10, 0.05, 0.0);
          if (lamp > 0.2) keep = 1.0;
          else best = best * sky + vec3(0.16, 0.10, 0.03) * min(near, 1.5); // (and a little of it falls beside it)
        }
        if (uSnow > 0.0) { float f = flakes(px); best = mix(best, mix(vec3(1.0), vec3(0.66, 0.76, 0.88), late), f); keep = max(keep, f); }
        gl_FragColor = vec4(best, 1.0 - keep);
      }`,
  }));
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // That pass is done once for each art pixel, into a picture of the art's own size, and the picture
  // is then blown up onto the canvas. Done straight onto the canvas it ran for every screen pixel of
  // an art pixel (four of them on a sharp screen), each working out the same colour from the same
  // 79 palette entries: nearly half of what a frame of a small city cost.
  // On the way, a pixel that's like none of the four round it takes the colour of the one most like the
  // others, as somebody drawing this would tidy it: at a city's size those are only noise.
  const art = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const blown = new THREE.Mesh(quad.geometry, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tArt: { value: art.texture }, uRes: { value: lowRes }, uBig: { value: 1 } }, // (uBig: how many screen pixels to an art pixel, each way)
    vertexShader: quad.material.vertexShader,
    fragmentShader: `uniform sampler2D tArt; uniform vec2 uRes; uniform float uBig;
      vec3 at(vec2 p) { return texture2D(tArt, (p + 0.5) / uRes).rgb; }
      bool unlike(vec3 a, vec3 b) { return dot(abs(a - b), vec3(0.30, 0.59, 0.11)) > 0.05; }
      void main() {
        vec2 p = floor(gl_FragCoord.xy / uBig);
        vec4 own = texture2D(tArt, (p + 0.5) / uRes);
        vec3 c = own.rgb, n = at(p + vec2(0, 1)), s = at(p - vec2(0, 1)), e = at(p + vec2(1, 0)), w = at(p - vec2(1, 0));
        if (own.a > 0.5 && unlike(n, c) && unlike(s, c) && unlike(e, c) && unlike(w, c)) {
          float ns = distance(n, s), ne = distance(n, e), nw = distance(n, w), se = distance(s, e), sw = distance(s, w), ew = distance(e, w);
          vec4 off = vec4(ns + ne + nw, ns + se + sw, ne + se + ew, nw + sw + ew);
          float least = min(min(off.x, off.y), min(off.z, off.w));
          c = least == off.x ? n : least == off.y ? s : least == off.z ? e : w;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const blowScene = new THREE.Scene(); blowScene.add(blown);

  // (a very big picture has two samples to the pixel, not four: they're what it takes the memory for)
  const fit = (w, h) => {
    const samples = w * h > 4.5e6 ? 2 : 4;
    if (target.samples !== samples) { target.dispose(); target.samples = samples; }
    target.setSize(w, h); art.setSize(w, h);
  };
  let big = 1;
  function resize() {
    renderer.getDrawingBufferSize(size);
    // one art pixel = `pixel()` screen pixels, a whole number, so they all come out the same size (the last
    // ones, at the right and the top, may run off the edge)
    big = pixel();
    lowRes.set(Math.max(1, Math.ceil(size.x / big)), Math.max(1, Math.ceil(size.y / big)));
    fit(lowRes.x, lowRes.y);
  }
  resize();

  function draw(out) {
    const u = quad.material.uniforms;
    // tell surface shaders how big one art pixel is in world units, so their patterns can match it
    if (pxUniform && camera.isOrthographicCamera) pxUniform.value = (camera.top - camera.bottom) / camera.zoom / lowRes.y;
    u.uEdgePx.value = camera.isOrthographicCamera ? 3 * (camera.top - camera.bottom) / camera.zoom / lowRes.y : 0;
    u.uNear.value = camera.near; u.uFar.value = camera.far; u.uOrtho.value = camera.isOrthographicCamera ? 1 : 0;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    u.uToWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    u.uPx.value = pxUniform?.value ?? 1;
    renderer.setRenderTarget(art);
    renderer.render(postScene, postCam);
    // (a card's picture is the art's own size)
    blown.material.uniforms.uBig.value = out ? 1 : big;
    renderer.setRenderTarget(out);
    renderer.render(blowScene, postCam);
    renderer.setRenderTarget(null);
  }
  let shot = null;

  return {
    resize,
    render() { draw(null); },
    // the current view at exactly w × h art pixels, off screen (for share cards): an ImageData
    capture(w, h) {
      const keep = lowRes.clone();
      lowRes.set(w, h); fit(w, h);
      shot ??= new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      shot.setSize(w, h);
      draw(shot);
      const buf = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(shot, 0, 0, w, h, buf);
      lowRes.copy(keep); fit(keep.x, keep.y);
      // WebGL rows run bottom-up
      const img = new ImageData(w, h), row = w * 4;
      for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
      return img;
    },
  };
}
