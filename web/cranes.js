// Tower cranes for the last page of a year in review: they stand on the buildings put up in it, go up
// with them as the year's work is done once more, and swing about. (The city's own cranes, one on each of
// its most-edited files, are part of its buildings: see buildings.js.)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CRANES = 8; // at most: a skyline of them, not a thicket

// one crane, its mast a unit high, its jib along x
function model() {
  const part = (w, h, d, x, y, z, hex) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) col.set([c.r, c.g, c.b], k * 3);
    return g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  };
  const YELLOW = '#f2c14e', RED = '#c0413b', STEEL = '#4a4458';
  // (thick, for a crane: the pixel pass inks the outline of whatever stands before something farther off,
  // and a mast two art pixels wide would be nothing but outline)
  return mergeGeometries([
    part(0.26, 0.07, 0.26, 0, 0, 0, STEEL), part(0.12, 0.8, 0.12, 0, 0, 0, YELLOW),            // foot, mast
    part(0.24, 0.16, 0.24, 0, 0.7, 0, RED), part(0.11, 0.3, 0.11, 0, 0.86, 0, YELLOW),          // cab, peak
    part(1.2, 0.13, 0.12, 0.33, 0.86, 0, YELLOW), part(0.24, 0.24, 0.22, -0.32, 0.72, 0, STEEL), // jib, its weight
    part(0.04, 0.3, 0.04, 0.78, 0.58, 0, STEEL), part(0.2, 0.16, 0.2, 0.78, 0.44, 0, RED),        // the hook and what's on it
  ]);
}

export function buildCranes(unit) {
  const mesh = new THREE.InstancedMesh(model(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), CRANES);
  mesh.frustumCulled = false; mesh.visible = false; mesh.count = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  let on = [];
  return {
    mesh,
    // where they stand: [{ x, z, y (the building's foot), h (its height), i }], or none
    get on() { return on; },
    set(list) { on = (list ?? []).slice(0, CRANES); mesh.count = on.length; mesh.visible = !!on.length; },
    // px: an art pixel's size (they're never so small that they can't be made out);
    // rise: how far up a building is (1: all the way, and a little over as it settles)
    update(time, px, rise = () => 1) {
      on.forEach((c, k) => {
        const up = Math.max(0, rise(c.i)), s = Math.max(unit * 1.5, px * 34) * Math.min(1, up * 1.6);
        // (it starts out over the street in front, where it's seen, and swings a third of the way round)
        q.setFromAxisAngle(UP, k * 2.4 + Math.sin(time * 0.45 + k * 1.7) * 1.05);
        mesh.setMatrixAt(k, m.compose(pos.set(c.x, c.y + c.h * up, c.z), q, scl.set(s, s, s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
