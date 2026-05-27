// hand-rolled cuboid mesh for SimpleMeshLayer.
// avoid luma's CubeGeometry attribute shape variance across versions.
// returns positions (Float32Array, size 3), normals, and triangle indices.

export function busBox(lengthM: number, widthM: number, heightM: number) {
  const hw = widthM / 2;
  const hl = lengthM / 2;
  const h = heightM; // sits on baseline z=0

  // 8 corners, but we duplicate per face so face normals work.
  // face order: bottom, top, front (+y), back (-y), right (+x), left (-x)
  const v: number[][] = [
    // bottom (z=0, normal -Z)
    [-hw, -hl, 0], [ hw, -hl, 0], [ hw, hl, 0], [-hw, hl, 0],
    // top (z=h, normal +Z)
    [-hw, -hl, h], [ hw, -hl, h], [ hw, hl, h], [-hw, hl, h],
    // front (y=+hl, normal +Y)
    [-hw,  hl, 0], [ hw,  hl, 0], [ hw,  hl, h], [-hw,  hl, h],
    // back (y=-hl, normal -Y)
    [-hw, -hl, 0], [ hw, -hl, 0], [ hw, -hl, h], [-hw, -hl, h],
    // right (x=+hw, normal +X)
    [ hw, -hl, 0], [ hw,  hl, 0], [ hw,  hl, h], [ hw, -hl, h],
    // left (x=-hw, normal -X)
    [-hw, -hl, 0], [-hw,  hl, 0], [-hw,  hl, h], [-hw, -hl, h],
  ];

  const n: number[][] = [
    ...new Array(4).fill([0, 0, -1]),
    ...new Array(4).fill([0, 0,  1]),
    ...new Array(4).fill([0,  1, 0]),
    ...new Array(4).fill([0, -1, 0]),
    ...new Array(4).fill([ 1, 0, 0]),
    ...new Array(4).fill([-1, 0, 0]),
  ];

  const positions = new Float32Array(v.flat());
  const normals = new Float32Array(n.flat());

  // two triangles per face, ccw
  const idx: number[] = [];
  for (let face = 0; face < 6; face++) {
    const o = face * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const indices = new Uint32Array(idx);

  return {
    positions: { value: positions, size: 3 },
    normals: { value: normals, size: 3 },
    indices: { value: indices, size: 1 },
  };
}
