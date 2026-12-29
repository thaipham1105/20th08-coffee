/**
 * BỘ TẠO MÃ QR THUẦN JAVASCRIPT (ISO/IEC 18004 — BYTE MODE, REED-SOLOMON GF(256))
 * Hoạt động 100% offline không cần thư viện ngoài, xuất SVG sắc nét cho in ấn thẻ đặt bàn 20th08 Coffee.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.QRGen = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Bảng cấu hình Version 1..10 (Byte mode): ưu tiên ECC Level M (15%) cho URL ngắn/vừa, Level L (7%) cho URL dài
  // [version, eccLevel ('M'|'L'), eccFormatBits, totalDataCodewords, ecCodewordsPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksGroup2, dataPerBlockG2, alignmentCenters]
  const VERSIONS = [
    [1, 'M', 0, 16, 10, 1, 16, 0, 0, []],
    [2, 'M', 0, 28, 16, 1, 28, 0, 0, [6, 18]],
    [3, 'M', 0, 44, 26, 1, 44, 0, 0, [6, 22]],
    [4, 'M', 0, 64, 18, 2, 32, 0, 0, [6, 26]],
    [5, 'M', 0, 86, 24, 2, 43, 0, 0, [6, 30]],
    [6, 'M', 0, 108, 16, 4, 27, 0, 0, [6, 34]],
    [7, 'M', 0, 124, 18, 4, 31, 0, 0, [6, 22, 38]],
    [8, 'M', 0, 154, 22, 2, 38, 2, 39, [6, 24, 42]],
    [9, 'L', 1, 232, 30, 2, 116, 0, 0, [6, 26, 46]],
    [10, 'L', 1, 274, 18, 2, 68, 2, 69, [6, 28, 50]]
  ];

  // Mức chịu hỏng cao nhất (H, khoảng 30%) cho mã in lâu dài trên mica: Version 3, tối đa 24 ký tự
  const BEN = [3, 'H', 2, 26, 22, 2, 13, 0, 0, [6, 22]];

  // chú ý: V4-M theo chuẩn ISO 18004 Table 9 là 2 blocks x (32 data, 18 EC) = 64 data, 36 EC! Đã khai báo chính xác ở trên.

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      EXP[i] = EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = new Uint8Array([1]);
    for (let i = 0; i < degree; i++) {
      const next = new Uint8Array(poly.length + 1);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, degree) {
    const gen = rsGeneratorPoly(degree);
    const rem = new Uint8Array(degree);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < degree - 1; j++) {
        rem[j] = rem[j + 1];
      }
      rem[degree - 1] = 0;
      for (let j = 0; j < degree; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function pickVersion(byteLen) {
    for (const cfg of VERSIONS) {
      const ver = cfg[0];
      const totalData = cfg[3];
      const countBits = ver <= 9 ? 8 : 16;
      // 4 mode bits + countBits <= totalData * 8
      const maxBytes = Math.floor((totalData * 8 - 4 - countBits) / 8);
      if (byteLen <= maxBytes) return cfg;
    }
    throw new Error('Chuỗi mã QR quá dài (tối đa ~270 ký tự).');
  }

  function encodeCodewords(bytes, cfg) {
    const ver = cfg[0];
    const totalData = cfg[3];
    const ecLen = cfg[4];
    const g1Blocks = cfg[5];
    const g1Data = cfg[6];
    const g2Blocks = cfg[7];
    const g2Data = cfg[8];

    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Mode indicator: Byte mode = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const capacityBits = totalData * 8;
    const terminator = Math.min(4, capacityBits - bits.length);
    pushBits(0, terminator);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      dataCw.push(byte);
    }

    let padToggle = 0;
    while (dataCw.length < totalData) {
      dataCw.push(padToggle % 2 === 0 ? 0xec : 0x11);
      padToggle++;
    }

    // Chia blocks & tính EC
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < g1Blocks; b++) {
      const block = dataCw.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(block);
      ecBlocks.push(Array.from(rsRemainder(block, ecLen)));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const block = dataCw.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(block);
      ecBlocks.push(Array.from(rsRemainder(block, ecLen)));
    }

    // Interleave data codewords + EC codewords
    const finalCw = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalCw.push(blk[i]);
      }
    }
    for (let i = 0; i < ecLen; i++) {
      for (const blk of ecBlocks) {
        finalCw.push(blk[i]);
      }
    }
    return finalCw;
  }

  function formatBits(eccFormatBits, mask) {
    const data = (eccFormatBits << 3) | mask;
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) {
        rem ^= 0x537 << (i - 10);
      }
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function versionBits(ver) {
    let rem = ver << 12;
    for (let i = 17; i >= 12; i--) {
      if ((rem >>> i) & 1) {
        rem ^= 0x1f25 << (i - 12);
      }
    }
    return (ver << 12) | rem;
  }

  function maskCond(mask, r, c) {
    switch (mask) {
      case 0:
        return (r + c) % 2 === 0;
      case 1:
        return r % 2 === 0;
      case 2:
        return c % 3 === 0;
      case 3:
        return (r + c) % 3 === 0;
      case 4:
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5:
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7:
        return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default:
        return false;
    }
  }

  function penaltyScore(modules, size) {
    let score = 0;
    // Rule 1: 5+ consecutive modules in row/col
    for (let r = 0; r < size; r++) {
      let runColor = modules[r][0];
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (modules[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) score += 3 + (runLen - 5);
          runColor = modules[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) score += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = modules[0][c];
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (modules[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) score += 3 + (runLen - 5);
          runColor = modules[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) score += 3 + (runLen - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = modules[r][c];
        if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) if (modules[r][c]) dark++;
    }
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    if (k > 0) score += k * 10;
    return score;
  }

  function createMatrix(text, ben) {
    const bytes = utf8Bytes(String(text || ''));
    if (ben && bytes.length > 24) throw new Error('Mã bền chỉ chứa tối đa 24 ký tự');
    const cfg = ben ? BEN : pickVersion(bytes.length);
    const ver = cfg[0];
    const eccFmt = cfg[2];
    const alignCenters = cfg[9];
    const size = ver * 4 + 17;

    const base = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      base[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function placeFinder(topR, leftC) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = topR + dr;
          const c = leftC + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const onInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          const inBounds = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          setFunc(r, c, inBounds && (onOuter || onInner));
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    for (const ar of alignCenters) {
      for (const ac of alignCenters) {
        if (
          (ar <= 8 && ac <= 8) ||
          (ar <= 8 && ac >= size - 9) ||
          (ar >= size - 9 && ac <= 8)
        ) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(ar + dr, ac + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & Reserve format info slots
    setFunc(4 * ver + 9, 8, true);
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, false);
    }
    for (let i = 0; i < 7; i++) {
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, false);
    }

    // Version info for ver >= 7
    if (ver >= 7) {
      const vBits = versionBits(ver);
      for (let i = 0; i < 18; i++) {
        const bit = ((vBits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(b, a, bit);
        setFunc(a, b, bit);
      }
    }

    // Place data bits zigzag
    const codewords = encodeCodewords(bytes, cfg);
    const dataBits = [];
    for (const cw of codewords) {
      for (let b = 7; b >= 0; b--) dataBits.push((cw >>> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            base[r][c] = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }

    function writeFormat(mat, mask) {
      const fmt = formatBits(eccFmt, mask);
      // Copy 1: around top-left
      const tlCoords = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >>> (14 - i)) & 1;
        mat[tlCoords[i][0]][tlCoords[i][1]] = bit;
      }
      // Copy 2: bottom-left (MSB 14..8) & top-right (7..0)
      for (let i = 0; i < 7; i++) {
        mat[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
      }
      for (let i = 0; i < 8; i++) {
        mat[8][size - 8 + i] = (fmt >>> (7 - i)) & 1;
      }
    }

    let bestMatrix = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = base.map((row, r) =>
        Uint8Array.from(row, (val, c) => (!isFunc[r][c] && maskCond(mask, r, c) ? val ^ 1 : val))
      );
      writeFormat(candidate, mask);
      const sc = penaltyScore(candidate, size);
      if (sc < bestScore) {
        bestScore = sc;
        bestMatrix = candidate;
      }
    }

    return {
      version: ver,
      size,
      modules: bestMatrix
    };
  }

  function toSVG(text, opts) {
    const options = Object.assign(
      {
        margin: 3,
        darkColor: '#3A2315',
        lightColor: '#FCF9F3',
        rounded: true
      },
      opts || {}
    );
    const qr = createMatrix(text);
    const total = qr.size + options.margin * 2;
    const radius = options.rounded ? ' rx="0.18" ry="0.18"' : '';
    let rects = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          rects += `<rect x="${c + options.margin}" y="${r + options.margin}" width="1" height="1"${radius}/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision" role="img" aria-label="Mã QR thực đơn 20th08 Coffee"><rect width="${total}" height="${total}" rx="1.6" fill="${options.lightColor}"/><g fill="${options.darkColor}">${rects}</g></svg>`;
  }

  return {
    createMatrix,
    toSVG,
    formatBits
  };
});
