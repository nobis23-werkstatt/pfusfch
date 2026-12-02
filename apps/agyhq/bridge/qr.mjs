/**
 * Zero-dependency ISO/IEC 18004 QR Code Generator (Byte Mode, ECC Level L, Versions 1..6).
 * Defaults to pure Black-on-White (#000000 on #ffffff) for reliable camera scanning through a Privacy-Folie.
 */

const VERSIONS = [
  null,
  { v: 1, size: 21, total: 26, data: 19, ecPerBlock: 7, blocks: 1, align: [] },
  { v: 2, size: 25, total: 44, data: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { v: 3, size: 29, total: 70, data: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { v: 4, size: 33, total: 100, data: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { v: 5, size: 37, total: 134, data: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { v: 6, size: 41, total: 172, data: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(dataBytes, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (const b of dataBytes) {
    const factor = b ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function computeFormatBits(eccBits, maskPattern) {
  const data = (eccBits << 3) | maskPattern;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

export function encodeQrMatrix(text) {
  const utf8 = Buffer.from(String(text), "utf8");
  const spec = VERSIONS.find((s) => s && utf8.length + 2 <= s.data);
  if (!spec) {
    throw new Error(`QR payload too long (${utf8.length} bytes; max 134 bytes).`);
  }

  // Build bit stream: Byte mode (0100) + 8-bit length + bytes + terminator + pad 0xEC/0x11
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(utf8.length, 8);
  for (const b of utf8) pushBits(b, 8);
  const maxBits = spec.data * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords = new Uint8Array(spec.data);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    dataWords[i] = byte;
  }
  let padToggle = true;
  for (let i = bits.length / 8; i < spec.data; i++) {
    dataWords[i] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }

  // Split into RS blocks & interleave
  const blockSize = spec.data / spec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataWords.subarray(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
  }

  const finalBytes = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) finalBytes.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) finalBytes.push(ecBlocks[b][i]);
  }

  const size = spec.size;
  const grid = Array.from({ length: size }, () => new Int8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setModule = (r, c, dark, reserve = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = dark ? 1 : 0;
    if (reserve) reserved[r][c] = 1;
  };

  const placeFinder = (row, col) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setModule(row + dr, col + dc, inOuter && (onBorder || inInner), true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  if (spec.align.length > 0) {
    for (const r of spec.align) {
      for (const c of spec.align) {
        if (reserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setModule(r + dr, c + dc, dark, true);
          }
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setModule(6, i, i % 2 === 0, true);
    if (!reserved[i][6]) setModule(i, 6, i % 2 === 0, true);
  }

  // Dark module + reserve format areas
  setModule(size - 8, 8, true, true);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = 1;
    if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = 1;
  }

  // Zigzag data placement with Mask 0 ((r + c) % 2 === 0)
  const allBits = [];
  for (const byte of finalBytes) {
    for (let b = 7; b >= 0; b--) allBits.push((byte >> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          const masked = rawBit ^ ((r + c) % 2 === 0 ? 1 : 0);
          grid[r][c] = masked;
        }
      }
    }
    upward = !upward;
  }

  // Write format bits for ECC Level L (0b01) and Mask 0 (0b000)
  const fmt = computeFormatBits(0b01, 0);
  const fmtTopLeft = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> i) & 1;
    const [r, c] = fmtTopLeft[14 - i];
    grid[r][c] = bit;
  }
  for (let i = 0; i < 7; i++) {
    grid[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
  }
  for (let i = 7; i < 15; i++) {
    grid[8][size - 15 + i] = (fmt >> (14 - i)) & 1;
  }

  return { version: spec.v, size, grid };
}

export function renderQrSvg(text, { margin = 4, darkColor = "#000000", bgColor = "#ffffff" } = {}) {
  const { size, grid } = encodeQrMatrix(text);
  const total = size + margin * 2;
  const rects = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) {
        rects.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bgColor}"/><path d="${rects.join("")}" fill="${darkColor}"/></svg>`;
}

/**
 * Renders a high-contrast UTF-8 half-block QR matrix directly to the PC terminal
 * (white quiet-zone + dark modules) so uncoupled phones can pair on first boot without 401 deadlock.
 */
export function renderQrTerminal(text, { margin = 2 } = {}) {
  const { size, grid } = encodeQrMatrix(text);
  const total = size + margin * 2;
  const isDark = (r, c) => {
    const gr = r - margin;
    const gc = c - margin;
    if (gr < 0 || gc < 0 || gr >= size || gc >= size) return false;
    return grid[gr][gc] === 1;
  };
  const lines = [];
  for (let r = 0; r < total; r += 2) {
    let row = "  ";
    for (let c = 0; c < total; c++) {
      const top = isDark(r, c);
      const bot = r + 1 < total ? isDark(r + 1, c) : false;
      // Inverted light-background blocks for dark terminals -> high camera scan reliability
      if (top && bot) row += " ";
      else if (top && !bot) row += "▄";
      else if (!top && bot) row += "▀";
      else row += "█";
    }
    lines.push(row);
  }
  return lines.join("\n");
}
