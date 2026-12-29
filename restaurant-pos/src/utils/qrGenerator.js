// Pure-JS QR Code generator (Byte mode, single-block Versions 1-M, 2-M, 3-M, 4-L)
// Generates offline SVG data URLs and downloadable PNG check-in tickets with zero CORS issues.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

const polyMul = (p1, p2) => {
  const res = new Uint8Array(p1.length + p2.length - 1);
  for (let i = 0; i < p1.length; i += 1) {
    for (let j = 0; j < p2.length; j += 1) {
      res[i + j] ^= gfMul(p1[i], p2[j]);
    }
  }
  return res;
};

const getGeneratorPoly = (degree) => {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    poly = polyMul(poly, new Uint8Array([1, GF_EXP[i]]));
  }
  return poly;
};

const computeReedSolomon = (data, ecCount) => {
  const gen = getGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return res.slice(data.length);
};

// Version configs (single-block for reliability and simplicity)
// formatInfo: ECC Level M = 00, L = 01; Mask 0 = 000 -> BCH(15,5) masked with 0x5412
const VERSION_SPECS = [
  { version: 1, size: 21, dataBytes: 16, ecBytes: 10, maxChars: 14, eccBits: 0b00, align: [] }, // 1-M
  { version: 2, size: 25, dataBytes: 28, ecBytes: 16, maxChars: 26, eccBits: 0b00, align: [6, 18] }, // 2-M
  { version: 3, size: 29, dataBytes: 44, ecBytes: 26, maxChars: 42, eccBits: 0b00, align: [6, 22] }, // 3-M
  { version: 4, size: 33, dataBytes: 80, ecBytes: 20, maxChars: 78, eccBits: 0b01, align: [6, 26] }, // 4-L
];

const computeFormatBits = (eccBits, maskPattern) => {
  const data = (eccBits << 3) | maskPattern;
  let rem = data << 10;
  const poly = 0x537;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >> bit) & 1) rem ^= poly << (bit - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
};

const encodeBytePayload = (bytes, spec) => {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }
  const maxBits = spec.dataBytes * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < bits.length / 8; i += 1) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    data[i] = byte;
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < spec.dataBytes; i += 1) {
    data[i] = padBytes[padIdx % 2];
    padIdx += 1;
  }
  const ec = computeReedSolomon(data, spec.ecBytes);
  const full = new Uint8Array(data.length + ec.length);
  full.set(data);
  full.set(ec, data.length);
  return full;
};

export const generateQrMatrix = (text) => {
  const rawBytes = new TextEncoder().encode(String(text || 'VN-000000'));
  const spec = VERSION_SPECS.find(s => rawBytes.length <= s.maxChars) || VERSION_SPECS[VERSION_SPECS.length - 1];
  const bytes = rawBytes.slice(0, spec.maxChars);
  const n = spec.size;
  const modules = Array.from({ length: n }, () => Array(n).fill(null));
  const reserved = Array.from({ length: n }, () => Array(n).fill(false));

  const setFixed = (r, c, val) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      modules[r][c] = Boolean(val);
      reserved[r][c] = true;
    }
  };

  const drawFinder = (top, left) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFixed(rr, cc, inBox && (onOuter || onInner));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Alignment pattern for version >= 2
  if (spec.align.length >= 2) {
    const center = spec.align[1];
    for (let r = -2; r <= 2; r += 1) {
      for (let c = -2; c <= 2; c += 1) {
        const isEdge = Math.abs(r) === 2 || Math.abs(c) === 2;
        const isCenter = r === 0 && c === 0;
        setFixed(center + r, center + c, isEdge || isCenter);
      }
    }
  }

  // Dark module
  setFixed(n - 8, 8, true);

  // Reserve format info areas
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][n - 1 - i] = true;
  }
  for (let i = 0; i < 7; i += 1) {
    reserved[n - 1 - i][8] = true;
  }

  // Data placement + mask evaluation (masks 0..3 for best visual contrast)
  const codewords = encodeBytePayload(bytes, spec);
  const dataBits = [];
  for (let i = 0; i < codewords.length; i += 1) {
    for (let b = 7; b >= 0; b -= 1) {
      dataBits.push((codewords[i] >> b) & 1);
    }
  }

  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
  ];

  // Fill raw data coordinates
  const coords = [];
  let dir = -1;
  let col = n - 1;
  while (col > 0) {
    if (col === 6) col -= 1;
    let row = dir === -1 ? n - 1 : 0;
    while (row >= 0 && row < n) {
      for (let dc = 0; dc < 2; dc += 1) {
        const cc = col - dc;
        if (!reserved[row][cc]) coords.push([row, cc]);
      }
      row += dir;
    }
    dir = -dir;
    col -= 2;
  }

  let bestGrid = null;
  let bestPenalty = Infinity;

  maskFns.forEach((maskFn, maskIdx) => {
    const grid = modules.map(row => [...row]);
    coords.forEach(([r, c], idx) => {
      const bit = idx < dataBits.length ? dataBits[idx] : 0;
      grid[r][c] = Boolean(bit ^ (maskFn(r, c) ? 1 : 0));
    });

    const fmt = computeFormatBits(spec.eccBits, maskIdx);
    const fmtBits = Array.from({ length: 15 }, (_, i) => Boolean((fmt >> i) & 1));
    // Place format bits
    for (let i = 0; i <= 5; i += 1) grid[8][i] = fmtBits[14 - i];
    grid[8][7] = fmtBits[8];
    grid[8][8] = fmtBits[7];
    grid[7][8] = fmtBits[6];
    for (let i = 0; i <= 5; i += 1) grid[5 - i][8] = fmtBits[5 - i];

    for (let i = 0; i < 7; i += 1) grid[n - 1 - i][8] = fmtBits[14 - i];
    for (let i = 0; i < 8; i += 1) grid[8][n - 8 + i] = fmtBits[7 - i];

    // Simple balance + run penalty
    let dark = 0;
    let runs = 0;
    for (let r = 0; r < n; r += 1) {
      let runLen = 1;
      for (let c = 0; c < n; c += 1) {
        if (grid[r][c]) dark += 1;
        if (c > 0 && grid[r][c] === grid[r][c - 1]) {
          runLen += 1;
          if (runLen === 5) runs += 3;
          else if (runLen > 5) runs += 1;
        } else {
          runLen = 1;
        }
      }
    }
    const ratioPenalty = Math.abs((dark * 100) / (n * n) - 50);
    const score = runs + ratioPenalty;
    if (score < bestPenalty) {
      bestPenalty = score;
      bestGrid = grid;
    }
  });

  return bestGrid || modules;
};

export const createQrSvgDataUrl = (text, { darkColor = '#1F1B16', lightColor = '#FFFFFF', margin = 2 } = {}) => {
  const matrix = generateQrMatrix(text);
  const size = matrix.length;
  const total = size + margin * 2;
  let paths = '';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (matrix[r][c]) {
        paths += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${lightColor}"/><path d="${paths}" fill="${darkColor}"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

export const renderBookingTicketPng = (booking, restaurantInfo = {}) => {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, 720, 960);

  // Header band
  ctx.fillStyle = '#E8590C';
  ctx.fillRect(0, 0, 720, 148);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(restaurantInfo.name || 'Vị Ngon Restaurant', 360, 62);
  ctx.font = '600 18px sans-serif';
  ctx.fillText('THẺ CHECK-IN ĐẶT BÀN TRỰC TUYẾN', 360, 102);

  // White card
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#EDE6DB';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(48, 178, 624, 734, 28);
  ctx.fill();
  ctx.stroke();

  // Booking code
  ctx.fillStyle = '#8A3100';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('MÃ ĐẶT BÀN', 360, 224);
  ctx.fillStyle = '#1F1B16';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(booking.code || booking.id || '', 360, 274);

  // QR matrix
  const matrix = generateQrMatrix(booking.code || booking.id || 'VN-000000');
  const qrPixels = 320;
  const cell = Math.floor(qrPixels / (matrix.length + 4));
  const boxSize = cell * (matrix.length + 4);
  const startX = Math.round((720 - boxSize) / 2);
  const startY = 304;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(startX, startY, boxSize, boxSize);
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 2;
  ctx.strokeRect(startX, startY, boxSize, boxSize);
  ctx.fillStyle = '#1F1B16';
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r][c]) {
        ctx.fillRect(startX + (c + 2) * cell, startY + (r + 2) * cell, cell, cell);
      }
    }
  }

  // Details
  const infoY = startY + boxSize + 44;
  ctx.textAlign = 'left';
  const rows = [
    ['Khách hàng:', `${booking.name || ''} (${booking.phone || ''})`],
    ['Thời gian:', `${booking.time || ''} · ${booking.date || ''}`],
    ['Số khách:', `${booking.adults || 0} người lớn, ${booking.children || 0} trẻ em`],
    ['Khu vực / Bàn:', booking.tableLabel || (booking.tableId ? `Bàn ${booking.tableId}` : 'Sắp xếp tại quầy')],
    ['Tiền cọc:', Number(booking.deposit || 0) > 0 ? `${new Intl.NumberFormat('vi-VN').format(booking.deposit)}đ (${booking.depositPaid ? 'Đã thu' : 'Chờ xác nhận'})` : 'Miễn cọc'],
  ];
  rows.forEach(([label, val], idx) => {
    const y = infoY + idx * 42;
    ctx.fillStyle = '#6B6258';
    ctx.font = '600 19px sans-serif';
    ctx.fillText(label, 84, y);
    ctx.fillStyle = '#1F1B16';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(val, 248, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B6258';
  ctx.font = '500 15px sans-serif';
  ctx.fillText(restaurantInfo.address || '', 360, 882);

  return canvas.toDataURL('image/png');
};
