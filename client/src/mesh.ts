// flat-shaded rectangular box mesh.
// returns positions/normals/indices for a unit cuboid centered at origin.
// scaled later via sizeScale on the deck.gl layer.

import { CubeGeometry } from '@luma.gl/engine';

export function busBox(lengthM: number, widthM: number, heightM: number) {
  // CubeGeometry is unit (-0.5..0.5). We'll scale by mesh dimensions.
  const cube = new CubeGeometry();
  // attribute access is engine-version-dependent; we extract attributes directly.
  const attrs = cube.getAttributes();
  const pos = attrs.POSITION?.value as Float32Array;
  // clone and scale so the layer doesn't have to.
  const scaled = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    scaled[i] = pos[i] * widthM;       // x = width
    scaled[i + 1] = pos[i + 1] * lengthM; // y = length (forward)
    scaled[i + 2] = pos[i + 2] * heightM; // z = height
  }
  return {
    positions: { value: scaled, size: 3 },
    normals: attrs.NORMAL,
    indices: attrs.indices,
  };
}
