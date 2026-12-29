import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const cafeData = require('../scripts/menu-data.js');
const qrGen = require('../scripts/qr-gen.js');
const cafeApp = require('../scripts/app.js');

test('Dữ liệu thực đơn khớp đủ 33 món và đúng giá trên tờ Menu gốc', () => {
  assert.equal(cafeData.items.length, 33, 'Phải có đúng 33 món như tờ Menu gốc');
  assert.equal(cafeData.brand.wifi.ssid, '2008');
  assert.equal(cafeData.brand.wifi.pass, '20082008');

  const countsByCat = {};
  for (const item of cafeData.items) {
    countsByCat[item.categoryId] = (countsByCat[item.categoryId] || 0) + 1;
    assert.ok(item.price >= 15000 && item.price <= 40000, `Giá món ${item.name} ngoài biên 15k-40k`);
  }

  assert.deepEqual(countsByCat, {
    coffee: 5,
    latte: 4,
    tea: 8,
    milktea: 5,
    yaourt: 3,
    juice: 6,
    snack: 2
  });

  // Kiểm tra các mốc giá đặc biệt
  const findPrice = (id) => cafeData.items.find((x) => x.id === id)?.price;
  assert.equal(findPrice('cf-den'), 20000);
  assert.equal(findPrice('cf-sua'), 25000);
  assert.equal(findPrice('cf-muoi'), 30000);
  assert.equal(findPrice('ts-pho-mai-dam'), 40000);
  assert.equal(findPrice('sc-da'), 30000);
  assert.equal(findPrice('banh-trang-muoi-ot'), 15000);
  assert.equal(findPrice('banh-trang-met'), 40000);
});

test('Toàn bộ tài nguyên ảnh Logo, Menu gốc, QR Thanh toán và Gallery không gian đều tồn tại', () => {
  assert.equal(cafeData.brand.siteUrl, 'https://20th08.vn/');
  assert.equal(cafeData.brand.payment.merchantName, '20TH08 COFFEE');

  const requiredFiles = [
    'index.html',
    'styles/main.css',
    'scripts/menu-data.js',
    'scripts/qr-gen.js',
    'scripts/app.js',
    'scripts/dau-trang.js',
    'scripts/ly-bay.js',
    'scripts/thanh-toan.js',
    'styles/ly-bay.css',
    ...cafeData.lyBay.mon.flatMap((m) => [m.anh, m.hat].map((f) => `assets/images/ly-bay/${f}.webp`)),
    'assets/images/logo.png',
    'assets/images/menu-goc.png',
    'assets/images/qr-thanh-toan.png',
    'assets/images/qr-thanh-toan-ma.png',
    ...cafeData.gallery.map((g) => g.src.replace(/^\.\//, ''))
  ];

  for (const rel of requiredFiles) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Thiếu tệp: ${rel}`);
    const stat = fs.statSync(full);
    assert.ok(stat.size > 500, `Tệp quá nhỏ bất thường: ${rel}`);
  }
});

test('Tìm kiếm tiếng Việt không dấu và bộ lọc hoạt động chuẩn xác', () => {
  const q1 = cafeApp.filterMenuItems(cafeData.items, 'all', 'ca phe muoi');
  assert.equal(q1.length, 1);
  assert.equal(q1[0].id, 'cf-muoi');

  const q2 = cafeApp.filterMenuItems(cafeData.items, 'all', 'dua luoi la dua');
  assert.equal(q2.length, 1);
  assert.equal(q2[0].id, 'tra-dua-luoi-la-dua');

  const q3 = cafeApp.filterMenuItems(cafeData.items, 'under30', '');
  assert.ok(q3.every((i) => i.price <= 30000));
  assert.equal(q3.length, 7); // 5 món nhóm coffee + sữa chua đá 30k + bánh tráng muối ớt 15k = 7 món

  // Kiểm tra bộ lọc Gu & Tâm trạng kiểu Airbnb (moodFilters)
  const moodRefresh = cafeApp.filterMenuItems(
    cafeData.items,
    'mood-refresh',
    '',
    cafeData.moodFilters
  );
  assert.equal(moodRefresh.length, 11);
  assert.ok(moodRefresh.some((i) => i.id === 'tra-qua-mong'));

  // Kiểm tra gợi ý theo khung giờ kiểu Aesop (timeRituals)
  assert.equal(cafeApp.getRitualForHour(cafeData.timeRituals, 8.5).id, 'morning');
  assert.equal(cafeApp.getRitualForHour(cafeData.timeRituals, 14.0).id, 'afternoon');
  assert.equal(cafeApp.getRitualForHour(cafeData.timeRituals, 20.5).id, 'evening');
});

test('Tính toán tổng khay món và xuất phiếu gọi món chính xác', () => {
  const sampleCart = [
    {
      itemId: 'cf-muoi',
      name: 'Cà phê muối',
      unitPrice: 30000,
      qty: 2,
      sugarId: 'it-ngot',
      sugarLabel: 'Ít ngọt',
      iceId: 'da-vua',
      iceLabel: 'Đá vừa'
    },
    {
      itemId: 'banh-trang-met',
      name: 'Bánh tráng mẹt',
      unitPrice: 40000,
      qty: 1,
      note: 'Ít cay'
    }
  ];

  const totals = cafeApp.calculateCartTotals(sampleCart);
  assert.equal(totals.count, 3);
  assert.equal(totals.total, 100000);
  assert.equal(cafeApp.formatVND(totals.total), '100.000đ');

  const text = cafeApp.buildOrderSummaryText(sampleCart, 'Bàn 05', 'Cho xin thêm 2 ly trà đá');
  assert.match(text, /Bàn 05/);
  assert.match(text, /2x Cà phê muối/);
  assert.match(text, /Ít ngọt/);
  assert.match(text, /100\.000đ/);
});

test('Bộ sinh mã QR ISO/IEC 18004 tạo đúng cấu trúc Finder, Dark Module và giải mã chuẩn URL thật', () => {
  const url = cafeApp.buildQrMenuUrl(cafeData.brand.siteUrl, 'Bàn 01');
  assert.equal(url, 'https://20th08.vn/b/01');
  assert.equal(cafeApp.buildQrMenuUrl(cafeData.brand.siteUrl, 'Sân vườn'), 'https://20th08.vn/?t=S%C3%A2n+v%C6%B0%E1%BB%9Dn');

  const matrix = qrGen.createMatrix(url);
  assert.equal(matrix.size, matrix.version * 4 + 17);

  // Kiểm tra 3 Finder Patterns ở góc (0,0), (0,size-7), (size-7,0)
  for (const [tr, lc] of [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0]
  ]) {
    assert.equal(matrix.modules[tr][lc], 1);
    assert.equal(matrix.modules[tr + 3][lc + 3], 1); // Tâm 3x3 đen
    assert.equal(matrix.modules[tr + 1][lc + 1], 0); // Vòng trắng bên trong
  }

  // Dark module bắt buộc luôn bằng 1 tại (4*V + 9, 8)
  assert.equal(matrix.modules[4 * matrix.version + 9][8], 1);

  // Kiểm tra vector chuẩn ISO 18004 Annex C cho Format Info: ECC M (0), Mask 5 -> 0x40CE (100000011001110_2)
  assert.equal(qrGen.formatBits(0, 5), 0x40ce);

  // Giải mã ngược (Round-trip ISO/IEC 18004 decoder) từ chính ma trận QR để chứng minh điện thoại quét ra đúng 100% URL
  const { size, modules } = matrix;
  // Đọc Copy 1 Format Info (15 bits từ MSB 14 xuống LSB 0)
  const tlCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  let fmt1 = 0;
  for (const [r, c] of tlCoords) fmt1 = (fmt1 << 1) | modules[r][c];
  // Đọc Copy 2 Format Info
  let fmt2 = 0;
  for (let i = 0; i < 7; i++) fmt2 = (fmt2 << 1) | modules[size - 1 - i][8];
  for (let i = 0; i < 8; i++) fmt2 = (fmt2 << 1) | modules[8][size - 8 + i];
  assert.equal(fmt1, fmt2, 'Hai bản sao Format Info trên QR phải trùng khớp 100%');

  const unmaskedFmt = fmt1 ^ 0x5412;
  const maskId = (unmaskedFmt >>> 10) & 0b111;

  // Đánh dấu vùng Function Modules động cho Version 2..6 (alignment tại size - 7)
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
  const markBox = (r0, c0, r1, c1) => {
    for (let r = Math.max(0, r0); r <= Math.min(size - 1, r1); r++) {
      for (let c = Math.max(0, c0); c <= Math.min(size - 1, c1); c++) isFunc[r][c] = 1;
    }
  };
  markBox(0, 0, 8, 8);
  markBox(0, size - 8, 8, size - 1);
  markBox(size - 8, 0, size - 1, 8);
  const alignCenter = size - 7;
  markBox(alignCenter - 2, alignCenter - 2, alignCenter + 2, alignCenter + 2);
  for (let i = 0; i < size; i++) {
    isFunc[6][i] = 1;
    isFunc[i][6] = 1;
  }

  const maskFn = (m, r, c) => {
    if (m === 0) return (r + c) % 2 === 0;
    if (m === 1) return r % 2 === 0;
    if (m === 2) return c % 3 === 0;
    if (m === 3) return (r + c) % 3 === 0;
    if (m === 4) return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    if (m === 5) return ((r * c) % 2) + ((r * c) % 3) === 0;
    if (m === 6) return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  };

  const rawBits = [];
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (!isFunc[r][c]) {
          const bit = maskFn(maskId, r, c) ? modules[r][c] ^ 1 : modules[r][c];
          rawBits.push(bit);
        }
      }
    }
    up = !up;
  }

  const interleavedCw = [];
  for (let i = 0; i + 8 <= rawBits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | rawBits[i + j];
    interleavedCw.push(b);
  }

  // Giải mã de-interleave động cho Version 1..6 (ECC Level M)
  const blockSpecs = {
    1: [1, 16],
    2: [1, 28],
    3: [1, 44],
    4: [2, 32],
    5: [2, 43],
    6: [4, 27]
  };
  const [numBlocks, cwPerBlock] = blockSpecs[matrix.version];
  const blocks = Array.from({ length: numBlocks }, () => []);
  for (let i = 0; i < cwPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) {
      blocks[b].push(interleavedCw[i * numBlocks + b]);
    }
  }
  const dataBytes = blocks.flat();
  const dataBits = [];
  for (const cw of dataBytes) {
    for (let k = 7; k >= 0; k--) dataBits.push((cw >>> k) & 1);
  }
  const readBits = (pos, len) => {
    let v = 0;
    for (let i = 0; i < len; i++) v = (v << 1) | dataBits[pos + i];
    return v;
  };
  assert.equal(readBits(0, 4), 0b0100, 'Mode indicator phải là Byte mode 0100');
  const charLen = readBits(4, 8);
  const outBytes = new Uint8Array(charLen);
  for (let i = 0; i < charLen; i++) {
    outBytes[i] = readBits(12 + i * 8, 8);
  }
  const decodedUrl = new TextDecoder().decode(outBytes);
  assert.equal(decodedUrl, url, 'Giải mã ngược ma trận QR phải khớp chính xác 100% URL gốc');

  const svg = qrGen.toSVG(url);
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.ok(svg.includes('<rect'));
});

test('Liên hệ, chỉ đường và dữ liệu cho Google khớp với menu-data.js', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const { phone, zalo, links, openHour, closeHour } = cafeData.brand;
  assert.match(phone, /^0\d{9}$/);
  assert.equal(cafeApp.formatPhone(phone), '0967 333 239');

  const expected = {
    phone: `tel:${phone}`,
    zalo: `https://zalo.me/${zalo}`,
    maps: links.googleMaps,
    directions: links.directions,
    review: links.review
  };
  const tags = html.match(/<a\s[^>]*data-link="[^"]+"[^>]*>/g) || [];
  const seen = new Set();
  for (const tag of tags) {
    const kind = tag.match(/data-link="([^"]+)"/)[1];
    const href = tag.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&');
    assert.equal(href, expected[kind], `Link ${kind} trong index.html lệch menu-data.js`);
    seen.add(kind);
  }
  assert.deepEqual([...seen].sort(), Object.keys(expected).sort());
  for (const url of [links.googleMaps, links.directions, links.review]) {
    assert.ok(url.endsWith(links.googlePlaceId), 'Link Google phải trỏ theo mã địa điểm của quán');
  }

  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const toHour = (t) => Number(t.slice(0, 2)) + Number(t.slice(3)) / 60;
  assert.equal(ld.telephone, '+84' + phone.slice(1));
  assert.equal(ld.geo.latitude, links.mapLat);
  assert.equal(ld.geo.longitude, links.mapLng);
  assert.equal(toHour(ld.openingHoursSpecification.opens), openHour);
  assert.equal(toHour(ld.openingHoursSpecification.closes), closeHour);

  for (const rel of ['robots.txt', 'sitemap.xml', 'assets/images/anh-chia-se.jpg']) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Thiếu tệp: ${rel}`);
  }
});

test('Màn ly bay dùng món có thật và nội dung tĩnh khớp menu', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of cafeData.lyBay.mon) {
    assert.ok(cafeData.items.some((i) => i.id === m.id), `Không có món ${m.id}`);
  }
  const first = cafeData.items.find((i) => i.id === cafeData.lyBay.mon[0].id);
  assert.ok(html.includes(`id="lyBayTen">${first.name}<`));
  assert.ok(html.includes(`id="lyBayGia">${cafeApp.formatVND(first.price)}<`));
  assert.ok(html.includes(`id="lyBayMoTa">${first.desc}<`));
});

test('Mã QR có sẵn số tiền giữ nguyên tài khoản nhận của quán', () => {
  const tt = require('../scripts/thanh-toan.js');
  const { payment } = cafeData.brand;
  const goc = tt.tachThe(payment.emv);
  const ma = tt.maCoSoTien(payment.emv, 35000, 'BAN 01 20TH08');
  const moi = tt.tachThe(ma);
  const lay = (ds, t) => (ds.find((x) => x[0] === t) || [])[1];

  assert.equal(tt.crc16(ma.slice(0, -4)), ma.slice(-4));
  for (const the of ['26', '38', '53', '58']) assert.equal(lay(moi, the), lay(goc, the), `Thẻ ${the} bị đổi`);
  assert.equal(lay(moi, '54'), '35000');
  assert.equal(lay(moi, '62'), '0813BAN 01 20TH08');
  assert.throws(() => tt.maCoSoTien(payment.emv.replace('PMC2', 'PMC3'), 35000, 'X'));
  assert.throws(() => tt.maCoSoTien(payment.emv, 0, 'X'));

  const don = { tong: 35000, noiDung: 'BAN 01 20TH08', quayVe: 'https://20th08.vn/' };
  const url = new URL(tt.linkApp('mb', true, payment, don));
  assert.ok(lay(goc, '38').includes(url.searchParams.get('ba').split('@')[0]));
  assert.equal(url.searchParams.get('ba').split('@')[1], 'momo');
  assert.equal(url.searchParams.get('am'), '35000');
  assert.equal(url.searchParams.get('tn'), 'BAN 01 20TH08');
  assert.equal(tt.linkApp('vcb', false, payment, don), 'https://dl.vietqr.io/pay?app=vcb');
});

test('Link cố định của 99 bàn đều có và đổi đích được ở một chỗ', () => {
  const { DICH, dichCuaBan } = require('../b/dich-den.js');
  for (let i = 1; i <= 99; i++) {
    const so = String(i).padStart(2, '0');
    const html = fs.readFileSync(path.join(ROOT, 'b', so + '.html'), 'utf8');
    assert.ok(html.includes(`var SO_BAN = '${so}'`) && html.includes(`url=/?t=B%C3%A0n%20${so}"`), `Trang bàn ${so} sai số`);
    const dich = new URL(dichCuaBan(so), 'https://20th08.vn');
    assert.equal(dich.protocol, 'https:');
    if (dich.origin === 'https://20th08.vn' && !DICH.rieng[so]) {
      assert.equal(dich.pathname, '/ban/');
      assert.equal(dich.searchParams.get('b'), so);
    }
  }
  const moi = { chung: 'https://he-thong.vn/o?b={n}&t={so}', rieng: { '07': 'https://he-thong.vn/q/AbC' } };
  assert.equal(dichCuaBan('05', moi), 'https://he-thong.vn/o?b=5&t=05');
  assert.equal(dichCuaBan('07', moi), 'https://he-thong.vn/q/AbC');
  assert.equal(dichCuaBan('05', { chung: 'javascript:alert(1)' }), '/?t=B%C3%A0n%2005');
  assert.equal(dichCuaBan('05', { chung: '//trang-la.vn' }), '/?t=B%C3%A0n%2005');
});
