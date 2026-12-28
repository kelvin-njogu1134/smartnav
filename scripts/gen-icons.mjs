/**
 * Generates 192x192 and 512x512 PNG app icons for Penya.
 * Draws the logo mark (arrow-through-gap) using raw PNG encoding.
 * Run once: node scripts/gen-icons.mjs
 * Requires no external dependencies.
 */
import { createWriteStream } from "fs";
import { mkdir } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import zlib from "zlib";

const __dir = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dir, "..", "public");

await mkdir(outDir, { recursive: true });

// ── colours ──────────────────────────────────────────────────────────────────
const GREEN  = [0x0B, 0x5D, 0x3B, 0xFF];
const YELLOW = [0xFF, 0xD2, 0x3F, 0xFF];
const BG     = [0x0B, 0x5D, 0x3B, 0xFF]; // green background
const TRANS  = [0x00, 0x00, 0x00, 0x00];

// ── rasteriser ───────────────────────────────────────────────────────────────
function makeIcon(size) {
  // RGBA pixel buffer
  const buf = new Uint8ClampedArray(size * size * 4);

  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = c[0]; buf[i+1] = c[1]; buf[i+2] = c[2]; buf[i+3] = c[3];
  };

  const fillRect = (x, y, w, h, c) => {
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++)
        set(x + dx, y + dy, c);
  };

  // Scale factor relative to 48-unit design grid
  const s = size / 48;
  const r = (v) => Math.round(v * s);

  // Background
  fillRect(0, 0, size, size, BG);

  // Rounded-rect helper (just a filled rect — close enough at icon size)
  const block = (x, y, w, h, c) => fillRect(r(x), r(y), r(w), r(h), c);

  // Left wall  — yellow, design coords: x2 y18 w13 h12
  block(2, 18, 13, 12, YELLOW);
  // Right wall — yellow, design coords: x33 y18 w13 h12
  block(33, 18, 13, 12, YELLOW);

  // Arrow shaft (white so it shows on green bg)
  const WHITE = [0xFF, 0xFF, 0xFF, 0xFF];
  block(14, 22, 20, 4, WHITE);

  // Arrowhead triangle — design coords: (31,16) (46,24) (31,32)
  // Rasterise by scanline
  const ax = r(31), bx = r(46), cx = r(31);
  const ay = r(16), by = r(24), cy = r(32);
  for (let y = ay; y <= cy; y++) {
    // Left edge: (ax,ay)→(cx,cy) — vertical
    // Right edge: (ax,ay)→(bx,by) for top half, (bx,by)→(cx,cy) for bottom
    const lx = ax;
    let rx;
    if (y <= by) {
      rx = Math.round(ax + (bx - ax) * (y - ay) / Math.max(1, by - ay));
    } else {
      rx = Math.round(bx + (cx - bx) * (y - by) / Math.max(1, cy - by));
    }
    for (let x = Math.min(lx, rx); x <= Math.max(lx, rx); x++) {
      set(x, y, WHITE);
    }
  }

  return buf;
}

// ── PNG encoder ──────────────────────────────────────────────────────────────
function crc32(buf) {
  let c = 0xFFFFFFFF;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let v = n;
      for (let k = 0; k < 8; k++) v = (v & 1) ? 0xEDB88320 ^ (v >>> 1) : v >>> 1;
      t[n] = v;
    }
    return t;
  })());
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crcBuf = Buffer.concat([typeBytes, data]);
  const crcVal = Buffer.alloc(4); crcVal.writeUInt32BE(crc32(crcBuf));
  return Buffer.concat([len, typeBytes, data, crcVal]);
}

async function encodePNG(pixels, size) {
  // Filter: prepend 0x00 (None) filter byte to each scanline
  const scanlines = [];
  for (let y = 0; y < size; y++) {
    scanlines.push(0x00);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      scanlines.push(pixels[i], pixels[i+1], pixels[i+2], pixels[i+3]);
    }
  }
  const raw = Buffer.from(scanlines);
  const compressed = await new Promise((res, rej) =>
    zlib.deflate(raw, { level: 9 }, (e, b) => e ? rej(e) : res(b)));

  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  const pixels = makeIcon(size);
  const png = await encodePNG(pixels, size);
  const path = join(outDir, `icon-${size}.png`);
  await new Promise((res, rej) => {
    const ws = createWriteStream(path);
    ws.on("finish", res);
    ws.on("error", rej);
    ws.end(png);
  });
  console.log(`Written ${path} (${png.length} bytes)`);
}
