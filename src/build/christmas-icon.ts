import { deflateSync, inflateSync } from 'node:zlib';

// Source : icône Hello Keys, PNG RGBA 8 bits non entrelacé.
export function christmasIcon(source: Buffer) {
  const w = source.readUInt32BE(16), h = source.readUInt32BE(20);
  if (source[24] !== 8 || source[25] !== 6 || source[28] !== 0) throw new Error('Format de l’icône source inattendu');
  const chunks: Buffer[] = [];
  for (let i = 8; i < source.length; ) {
    const length = source.readUInt32BE(i);
    if (source.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(source.subarray(i + 8, i + 8 + length));
    i += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), stride = w * 4 + 1;
  for (let y = 0; y < h; y++) {
    const start = y * stride, filter = rows[start];
    for (let x = 1; x < stride; x++) {
      const i = start + x, a = x > 4 ? rows[i - 4] : 0, b = y ? rows[i - stride] : 0, c = y && x > 4 ? rows[i - stride - 4] : 0;
      const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
      const predictor = da <= db && da <= dc ? a : db <= dc ? b : c;
      rows[i] += [0, a, b, Math.floor((a + b) / 2), predictor][filter];
    }
    rows[start] = 0;
  }
  // Bonnet incliné : calotte, revers blanc et pompon. Le reste du logo reste intact.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x * 256 / w - 174, dy = y * 256 / h - 65;
    const u = dx * .97 - dy * .24, v = dx * .24 + dy * .97;
    let color: number[] | undefined;
    if (v >= -44 && v <= 0 && u > -38 + Math.pow(-v / 44, 1.4) * 50 && u < 38 - (-v / 44) * 21) color = u > 20 ? [180,34,54] : [222,47,66];
    if (u > 12 && u < 51 && v > -44 + (u - 16) * .44 && v < -41 + (u - 12) * .98) color = [194,36,54];
    if (Math.hypot(Math.max(Math.abs(u) - 34, 0), v) <= 7 || Math.hypot(u - 49, v + 13) <= 9) color = [251,248,241];
    if (color) rows.set([...color, 255], y * stride + 1 + 4 * x);
  }
  const data = deflateSync(rows), chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length); chunk.write('IDAT', 4); data.copy(chunk, 8);
  let crc = -1;
  for (const byte of chunk.subarray(4, -4)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  chunk.writeUInt32BE((~crc) >>> 0, chunk.length - 4);
  return Buffer.concat([source.subarray(0, 33), chunk, Buffer.from('0000000049454e44ae426082','hex')]);
}
