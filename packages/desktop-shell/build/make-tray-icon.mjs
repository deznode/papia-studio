/**
 * Generates `tray-Template.png` — a 22×22 monochrome menu-bar template icon
 * (a simple filled dot). macOS recolors template images for light/dark menu bars,
 * so the pixels are black with the shape carried in the alpha channel.
 *
 * This is a placeholder mark for ADR-0027 Phase 1; a designed glyph can replace it
 * later (regenerate or drop in a new PNG of the same name). Run:
 *   node build/make-tray-icon.mjs
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const W = 22;
const H = 22;
const R = 8;

// --- raw RGBA scanlines (each row prefixed with a 0 "no filter" byte) ---
const raw = Buffer.alloc(H * (1 + W * 4));
let p = 0;
const cx = (W - 1) / 2;
const cy = (H - 1) / 2;
for (let y = 0; y < H; y++) {
  raw[p++] = 0; // filter: none
  for (let x = 0; x < W; x++) {
    const dist = Math.hypot(x - cx, y - cy);
    let alpha = 0;
    if (dist <= R - 1) alpha = 255;
    else if (dist < R) alpha = Math.round((R - dist) * 255); // 1px anti-aliased edge
    raw[p++] = 0; // R
    raw[p++] = 0; // G
    raw[p++] = 0; // B
    raw[p++] = alpha; // A
  }
}

// --- CRC32 (PNG chunk checksum) ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, body) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, body])), 0);
  return Buffer.concat([len, typeBuf, body, crc]);
}

const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type: RGBA
const png = Buffer.concat([
  sig,
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);

const out = join(dirname(fileURLToPath(import.meta.url)), 'tray-Template.png');
writeFileSync(out, png);
console.log(`wrote ${out} (${png.length} bytes)`);
