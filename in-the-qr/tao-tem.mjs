// Tạo bộ tem QR bàn. Chạy: node in-the-qr/tao-tem.mjs [số bàn, mặc định 50] [thư mục ra]
// Mã in là link cố định https://20th08.vn/b/NN, đích đến chỉnh ở b/dich-den.js nên không phải in lại.
// Ra 3 tệp PDF: bản màu từng tem (lề xén 3 mm), bản màu A4 tự cắt, bản một màu để khắc laser.
// Sau đó chạy tach-tep.py để có SVG, PNG từng bàn và danh sách Excel.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const DAY = path.dirname(fileURLToPath(import.meta.url));
const { brand } = require('../scripts/menu-data.js');
const { buildQrMenuUrl } = require('../scripts/app.js');
const QR = require('../scripts/qr-gen.js');

const SO_BAN = Number(process.argv[2] || 50);
const RA = path.resolve(process.argv[3] || path.join(DAY, '../../20th08 coffee-RUNTIME/tem-ban'));
fs.mkdirSync(RA, { recursive: true });
if (!Number.isInteger(SO_BAN) || SO_BAN < 1 || SO_BAN > 99) throw new Error('Số bàn từ 1 đến 99');
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(DAY, '../assets/images/logo.png')).toString('base64');

function qrSvg(url) {
  const { size, modules } = QR.createMatrix(url, true);
  let d = '';
  for (let r = 0; r < size; r++) {
    for (let k = 0; k < size; k++) {
      if (!modules[r][k]) continue;
      let dai = 1;
      while (k + dai < size && modules[r][k + dai]) dai++;
      d += `M${k + 4} ${r + 4}h${dai}v1h-${dai}z`;
      k += dai - 1;
    }
  }
  return `<svg viewBox="0 0 ${size + 8} ${size + 8}" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
}

function tem(n) {
  const so = String(n).padStart(2, '0');
  return `<section class="tem"><header><img src="${LOGO}"><p>Bàn <b>${so}</b></p></header>
<div class="ma">${qrSvg(buildQrMenuUrl(brand.siteUrl, 'Bàn ' + so))}</div>
<h1>Quét để chọn món</h1><p class="phu">Xem menu, chọn món và chuyển khoản</p>
<footer>Wi-Fi <b>${brand.wifi.ssid}</b><i></i>Mật khẩu <b>${brand.wifi.pass}</b></footer></section>`;
}

// Bản khắc: chỉ có nét đen, đường đỏ mảnh là đường cắt
function temKhac(n) {
  const so = String(n).padStart(2, '0');
  return `<section class="tem khac"><svg class="cat" viewBox="0 0 80 110"><rect x=".05" y=".05" width="79.9" height="109.9" rx="5" fill="none" stroke="#f00" stroke-width=".1"/></svg>
<header><p class="ten">20<sup>th</sup>08 Coffee</p><p>Bàn <b>${so}</b></p></header>
<div class="ma">${qrSvg(buildQrMenuUrl(brand.siteUrl, 'Bàn ' + so))}</div>
<h1>Quét để chọn món</h1><footer>20th08.vn</footer></section>`;
}

const KIEU = `@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@500;600;700;800&family=Cormorant+Garamond:wght@700&display=block');
*{box-sizing:border-box;margin:0}body{font-family:'Be Vietnam Pro',sans-serif;color:#2a170d;-webkit-print-color-adjust:exact;font-variant-numeric:lining-nums}
.tem{width:80mm;height:110mm;padding:5.5mm 6mm 5mm;background:#f6f1e7;display:flex;flex-direction:column;align-items:center;text-align:center;overflow:hidden}
header{width:100%;display:flex;align-items:center;justify-content:space-between}header img{width:17mm;height:17mm;border-radius:50%;mix-blend-mode:multiply}
header p{font-size:15pt;font-weight:600}header b{font-size:33pt;font-weight:800;line-height:1;margin-left:1mm;color:#2f4b32}
.ma{width:58mm;height:58mm;margin-top:2.5mm;background:#fff;border-radius:3mm;overflow:hidden}.ma svg{display:block;width:100%;height:100%}
h1{font:700 20pt/1.1 'Cormorant Garamond',serif;margin-top:3mm;white-space:nowrap}.phu{font-size:8pt;font-weight:500;margin-top:.8mm}
footer{margin-top:auto;font-size:8.5pt;font-weight:500;white-space:nowrap}footer i{display:inline-block;width:4mm}
.khac{position:relative;background:none;color:#000}.khac .cat{position:absolute;inset:0;width:80mm;height:110mm}.khac header{height:17mm}.khac header b{color:#000}
.khac .ten{font:700 17pt/1 'Cormorant Garamond',serif;font-variant-numeric:lining-nums}.khac .ten sup{font-size:.6em}.khac .ma{background:none}.khac h1{font-size:22pt}.khac footer{font-size:10pt;font-weight:600}`;
const ds = Array.from({ length: SO_BAN }, (_, i) => tem(i + 1));
const nhom = [];
for (let i = 0; i < ds.length; i += 4) nhom.push(ds.slice(i, i + 4));
const TRANG = {
  ['2-ban-mau-A4-tu-cat.pdf']: `<style>${KIEU}@page{size:A4;margin:0}
.to{width:210mm;height:297mm;padding:24mm 20mm;display:grid;grid-template-columns:80mm 80mm;grid-template-rows:110mm 110mm;gap:12mm 10mm;break-after:page;overflow:hidden}
.to:last-child{break-after:auto}.to .tem{outline:.2mm dashed #9a8a7c}</style>${nhom.map((g) => `<div class="to">${g.join('')}</div>`).join('')}`,
  ['1-ban-mau-80x110mm-gui-tiem-in.pdf']: `<style>${KIEU}@page{size:86mm 116mm;margin:0}
.xen{width:86mm;height:116mm;padding:3mm;background:#f6f1e7;break-after:page;overflow:hidden}.xen:last-child{break-after:auto}</style>${ds.map((t) => `<div class="xen">${t}</div>`).join('')}`,
  ['3-ban-mot-mau-khac-laser-80x110mm.pdf']: `<style>${KIEU}@page{size:80mm 110mm;margin:0}
.khac{break-after:page}.khac:last-child{break-after:auto}</style>${Array.from({ length: SO_BAN }, (_, i) => temKhac(i + 1)).join('')}`
};

const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'tem-ban-'));
const cong = 9000 + Math.floor(Math.random() * 900);
const chrome = spawn(
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', `--remote-debugging-port=${cong}`, `--user-data-dir=${tam}/ho-so`, '--no-first-run', 'about:blank'],
  { stdio: 'ignore' }
);
const cho = (ms) => new Promise((r) => setTimeout(r, ms));
const hetGio = setTimeout(() => {
  console.error('Quá 60 giây, dừng');
  chrome.kill();
  process.exit(1);
}, 60000);
let trang;
for (let i = 0; i < 60 && !trang; i++) {
  await cho(250);
  try {
    trang = (await (await fetch(`http://127.0.0.1:${cong}/json`)).json()).find((t) => t.type === 'page');
  } catch {}
}
const ws = new WebSocket(trang.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const dang = {};
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) dang[m.id](m.result || m.error);
};
const goi = (method, params = {}) =>
  new Promise((r) => {
    dang[++id] = r;
    ws.send(JSON.stringify({ id, method, params }));
  });
for (const [ten, html] of Object.entries(TRANG)) {
  const tep = path.join(tam, 'tem.html');
  fs.writeFileSync(tep, `<!DOCTYPE html><html lang="vi"><meta charset="utf-8">${html}</html>`);
  await goi('Page.navigate', { url: pathToFileURL(tep).href });
  await cho(1200);
  const phong = await goi('Runtime.evaluate', {
    expression: `document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').length)`,
    awaitPromise: true,
    returnByValue: true
  });
  if (!phong.result.value) throw new Error('Chưa tải được phông chữ, kiểm tra mạng rồi chạy lại');
  const { data } = await goi('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(path.join(RA, ten), Buffer.from(data, 'base64'));
  console.log('Đã tạo', ten);
}
goi('Browser.close');
await cho(1500);
clearTimeout(hetGio);
fs.rmSync(tam, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
process.exit(0);
