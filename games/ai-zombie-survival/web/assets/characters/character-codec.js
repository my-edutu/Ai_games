// Compact, little-endian game-ready character meshes. Expand once at asset load.
// Disk vertex: float32 position3, snorm8 normal3, material uint8, unorm16 UV2,
// uint8 bone pair, unorm8 second weight, reserved uint8. Indices are uint16.
export function decodeCharacterMesh(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 16) {
    throw new RangeError('Character mesh header is incomplete');
  }
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x5a414331 || view.getUint32(12, true) !== 24) {
    throw new TypeError('Unknown character mesh format');
  }
  const vertexCount = view.getUint32(4, true);
  const indexCount = view.getUint32(8, true);
  const indexOffset = 16 + vertexCount * 24;
  if (!vertexCount || vertexCount > 65535 || !indexCount || indexCount % 3 ||
      indexCount > 36000 || buffer.byteLength !== indexOffset + 2 * indexCount) {
    throw new RangeError('Invalid character mesh dimensions');
  }
  const data = new Float32Array(vertexCount * 15);
  for (let i = 0; i < vertexCount; i++) {
    const source = 16 + i * 24;
    const target = i * 15;
    for (let axis = 0; axis < 3; axis++) {
      const position = view.getFloat32(source + 4 * axis, true);
      if (!Number.isFinite(position) || Math.abs(position) > 3) {
        throw new RangeError('Invalid character position');
      }
      data[target + axis] = position;
      data[target + 3 + axis] = view.getInt8(source + 12 + axis) / 127;
      data[target + 6 + axis] = 1;
    }
    const first = view.getUint8(source + 20);
    const second = view.getUint8(source + 21);
    const material = view.getUint8(source + 15);
    if (first >= 16 || second >= 16 || material >= 10) {
      throw new RangeError('Invalid character joint or material');
    }
    data[target + 9] = first;
    data[target + 10] = second;
    data[target + 11] = view.getUint8(source + 22) / 255;
    data[target + 12] = material;
    data[target + 13] = view.getUint16(source + 16, true) / 65535;
    data[target + 14] = view.getUint16(source + 18, true) / 65535;
  }
  const indices = new Uint16Array(indexCount);
  for (let i = 0; i < indexCount; i++) {
    const index = view.getUint16(indexOffset + 2 * i, true);
    if (index >= vertexCount) throw new RangeError('Invalid character index');
    indices[i] = index;
  }
  return {data, indices, vertexCount, triangles: indexCount / 3};
}
