import { deflateSync, inflateSync } from 'node:zlib';

// Source : illustration fournie, PNG RGB 8 bits non entrelacé.
export function christmasIcon(source: Buffer, size: number) {
  const w = source.readUInt32BE(16), h = source.readUInt32BE(20);
  if (source[24] !== 8 || source[25] !== 2 || source[28] !== 0) throw new Error('Format de l’icône source inattendu');
  const chunks: Buffer[] = [];
  for (let i = 8; i < source.length; ) {
    const length = source.readUInt32BE(i);
    if (source.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(source.subarray(i + 8, i + 8 + length));
    i += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), stride = w * 3 + 1;
  for (let y = 0; y < h; y++) {
    const start = y * stride, filter = rows[start];
    for (let x = 1; x < stride; x++) {
      const i = start + x, a = x > 3 ? rows[i - 3] : 0, b = y ? rows[i - stride] : 0, c = y && x > 3 ? rows[i - stride - 3] : 0;
      const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
      const predictor = da <= db && da <= dc ? a : db <= dc ? b : c;
      rows[i] += [0, a, b, Math.floor((a + b) / 2), predictor][filter];
    }
    rows[start] = 0;
  }
  const scaled = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = Math.floor((y + 0.5) * h / size) * stride + 1 + Math.floor((x + 0.5) * w / size) * 3;
    rows.copy(scaled, y * (size * 3 + 1) + 1 + x * 3, i, i + 3);
  }
  const header = Buffer.from(source.subarray(16, 29));
  header.writeUInt32BE(size); header.writeUInt32BE(size, 4);
  return Buffer.concat([source.subarray(0, 8), pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(scaled)), pngChunk('IEND', Buffer.alloc(0))]);
}

function pngChunk(type: string, data: Buffer) {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length); chunk.write(type, 4); data.copy(chunk, 8);
  let crc = -1;
  for (const byte of chunk.subarray(4, -4)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  chunk.writeUInt32BE((~crc) >>> 0, chunk.length - 4);
  return chunk;
}
