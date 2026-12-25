import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { taoMayChu, docThucDon, tinhDon, QUAY_VANG_MS } from '../may-chu-don/server.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const cafe = require('../scripts/menu-data.js');
const datMon = require('../scripts/dat-mon.js');
const MENU = fs.readFileSync(path.join(ROOT, 'scripts/menu-data.js'), 'utf8');
const GOC = cafe.brand.payment.emv;
const PIN = '246810';

async function dung(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'don20th08-'));
  const dh = { ms: Date.UTC(2026, 11, 26, 3, 0) };
  const app = taoMayChu({ tepDb: path.join(dir, 'd.sqlite'), maThucDon: MENU, bayGio: () => dh.ms });
  app.datPin(PIN);
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const goc = 'http://127.0.0.1:' + app.server.address().port;
  t.after(() => {
    app.dong();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const goi = async (duong, than, dau = {}) => {
    const r = await fetch(goc + '/api/' + duong, {
      method: than ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...dau },
      body: than ? JSON.stringify(than) : undefined
    });
    return { ma: r.status, dau: r.headers, kq: await r.json() };
  };
  const the = (await goi('quay/dang-nhap', { pin: PIN })).kq.the;
  const quay = (duong, than) => goi('quay/' + duong, than, { Authorization: 'Bearer ' + the });
  return { app, dh, goi, quay, goc };
}

let dem = 0;
const donMau = (them = {}) => ({
  khoa: 'khoa-thu-nghiem-' + String(++dem).padStart(6, '0'),
  ban: 'Bàn 01',
  cachTra: 'chuyen-khoan',
  ghiChu: '',
  mon: [{ id: 'dua-tuoi', sl: 2 }],
  tong: 70000,
  ...them
});

test('QR thanh toán: gắn đúng số tiền, nội dung và giữ nguyên tài khoản nhận', () => {
  assert.ok(datMon.kiemEmv(GOC), 'Mã gốc phải đúng mã kiểm');
  const ma = datMon.taoMaThanhToan(GOC, 85000, '20TH08 DON7 BAN 01');
  assert.ok(datMon.kiemEmv(ma));
  const o = Object.fromEntries(datMon.tachEmv(ma));
  const g = Object.fromEntries(datMon.tachEmv(GOC));
  for (const k of ['00', '26', '38', '53', '58']) assert.equal(o[k], g[k]);
  assert.equal(o['01'], '12');
  assert.equal(o['54'], '85000');
  assert.equal(o['62'], '081820TH08 DON7 BAN 01');
  assert.throws(() => datMon.taoMaThanhToan(GOC.replace('PMC26', 'PMC27'), 1000, ''));
  assert.throws(() => datMon.taoMaThanhToan(GOC, 0, ''));
  assert.equal(datMon.noiDungChuyen(12, 'Bàn số 3 — Đèn lồng ngoài vườn'), '20TH08 DON12 BAN SO 3 DEN');
  // Đủ chỗ trong bộ sinh QR kể cả đơn lớn nhất
  require('../scripts/qr-gen.js').createMatrix(datMon.taoMaThanhToan(GOC, 99999999, 'X'.repeat(25)));
});

test('Giá tính trên máy chủ, khớp giá web cho cả 33 món', () => {
  const td = docThucDon(MENU);
  for (const it of cafe.items) {
    const r = tinhDon(td, [{ id: it.id, sl: 1, nhiet: 'nong', ngot: 'it-ngot', da: 'it-da' }], []);
    assert.equal(r.tong, it.price);
    assert.equal(r.dong[0].chon.includes('Uống nóng'), Boolean(it.hasTempOption));
  }
  for (const xau of [[], [{ id: 'khong-co', sl: 1 }], [{ id: 'dua-tuoi', sl: -1 }], [{ id: 'dua-tuoi', sl: 1.5 }], [null]]) {
    assert.throws(() => tinhDon(td, xau, []));
  }
});

test('Quầy không mở trang thì không nhận đơn; mở lại thì nhận', async (t) => {
  const { goi, quay, dh } = await dung(t);
  assert.equal((await goi('tinh-trang')).kq.nhanDon, false);
  assert.equal((await goi('don', donMau())).ma, 503);
  await quay('don');
  assert.equal((await goi('tinh-trang')).kq.nhanDon, true);
  assert.equal((await goi('don', donMau())).ma, 200);
  dh.ms += QUAY_VANG_MS + 1;
  assert.equal((await goi('don', donMau())).ma, 503);
  await quay('don');
  await quay('cai-dat', { tamNgung: true });
  assert.equal((await goi('don', donMau())).ma, 503);
});

test('Trọn luồng: gửi đơn, báo chuyển, quầy thu và làm, xong', async (t) => {
  const { goi, quay } = await dung(t);
  await quay('don');
  const mau = donMau();
  const d = (await goi('don', mau)).kq;
  assert.equal(d.so, 1);
  assert.equal(d.tong, 70000);
  const lai = (await goi('don', mau)).kq;
  assert.equal(lai.ma, d.ma, 'Gửi lại cùng khóa không tạo đơn thứ hai');

  let b = (await quay('don')).kq;
  assert.equal(b.don.length, 1);
  assert.equal(b.don[0].ma, undefined, 'Quầy không cần mã riêng của khách');
  assert.equal((await quay('don?tu=' + b.phienBan)).kq.khongDoi, true);

  assert.equal((await goi('don/' + d.ma + '/thanh-toan', { cachTra: 'chuyen-khoan', daChuyen: true })).kq.baoDaChuyen, true);
  assert.equal((await goi('don/' + d.ma + '/huy', {})).ma, 409, 'Đã báo chuyển thì không tự hủy');
  assert.equal((await goi('don/' + d.ma)).kq.daThu, false, 'Khách tự báo không được tính là đã thu');

  const id = b.don[0].id;
  b = (await quay('don/' + id, { viec: 'thu-va-nhan' })).kq;
  assert.equal(b.homNay.daThu, 70000);
  assert.equal((await quay('don/' + id, { viec: 'nhan' })).ma, 409, 'Hai máy quầy bấm trùng');
  await quay('don/' + id, { viec: 'xong' });
  const cuoi = (await goi('don/' + d.ma)).kq;
  assert.equal(cuoi.trangThai, 'xong');
  assert.equal(cuoi.daThu, true);
});

test('Khách tự hủy khi quầy chưa nhận; quầy hủy thì khách thấy lý do', async (t) => {
  const { goi, quay } = await dung(t);
  await quay('don');
  const a = (await goi('don', donMau({ cachTra: 'tai-quay' }))).kq;
  assert.equal((await goi('don/' + a.ma + '/huy', {})).kq.trangThai, 'huy');
  const c = (await goi('don', donMau())).kq;
  const id = (await quay('don')).kq.don.find((x) => x.so === c.so).id;
  await quay('don/' + id, { viec: 'huy', lyDo: 'Hết món' });
  assert.equal((await goi('don/' + c.ma)).kq.lyDoHuy, 'Hết món');
  assert.equal((await quay('don')).kq.homNay.soDon, 0);
});

test('Sai giá, món hết, thiếu bàn, dữ liệu lạ đều bị chặn', async (t) => {
  const { goi, quay } = await dung(t);
  await quay('don');
  assert.equal((await goi('don', donMau({ tong: 1000 }))).ma, 409);
  assert.equal((await goi('don', donMau({ ban: '  ' }))).ma, 400);
  assert.equal((await goi('don', donMau({ khoa: 'x' }))).ma, 400);
  assert.equal((await goi('don', donMau({ ghiChu: 'x'.repeat(30000) }))).ma, 413);
  await quay('cai-dat', { hetMon: ['dua-tuoi', 'mon-la'] });
  assert.deepEqual((await goi('tinh-trang')).kq.hetMon, ['dua-tuoi']);
  const het = await goi('don', donMau());
  assert.equal(het.ma, 409);
  assert.match(het.kq.loi, /Dừa tươi/);
  assert.equal((await goi('don/' + 'A'.repeat(22))).ma, 404);
});

test('Số đơn quay về 1 khi sang ngày mới theo giờ Việt Nam', async (t) => {
  const { goi, quay, dh } = await dung(t);
  dh.ms = Date.UTC(2026, 11, 26, 16, 59);
  await quay('don');
  await goi('don', donMau());
  assert.equal((await goi('don', donMau())).kq.so, 2);
  dh.ms += 60_000;
  const m = (await goi('don', donMau())).kq;
  assert.equal(m.so, 1);
  assert.equal(m.ngay, '2026-12-27');
});

test('Bảo vệ quầy: cần PIN, khóa sau 5 lần sai, đổi PIN thì đuổi phiên cũ', async (t) => {
  const { goi, quay } = await dung(t);
  assert.equal((await goi('quay/don')).ma, 401);
  assert.equal((await goi('quay/don/1', { viec: 'da-thu' }, { Authorization: 'Bearer ' + 'a'.repeat(43) })).ma, 401);
  const ke = { 'CF-Connecting-IP': '203.0.113.9' };
  for (let i = 0; i < 5; i++) assert.equal((await goi('quay/dang-nhap', { pin: '000000' }, ke)).ma, 401);
  assert.equal((await goi('quay/dang-nhap', { pin: PIN }, ke)).ma, 429);
  assert.equal((await quay('doi-pin', { pinCu: '111111', pinMoi: '135790' })).ma, 403);
  assert.equal((await quay('doi-pin', { pinCu: PIN, pinMoi: '135790' })).ma, 200);
  assert.equal((await quay('don')).ma, 401);
});

test('Trang lạ không gọi được máy chủ; 20th08.vn thì được', async (t) => {
  const { goi } = await dung(t);
  assert.equal((await goi('tinh-trang', null, { Origin: 'https://trang-la.example' })).ma, 403);
  const r = await goi('tinh-trang', null, { Origin: 'https://20th08.vn' });
  assert.equal(r.ma, 200);
  assert.equal(r.dau.get('access-control-allow-origin'), 'https://20th08.vn');
});

test('Chống dồn đơn: một bàn tối đa 5 đơn chờ', async (t) => {
  const { goi, quay } = await dung(t);
  await quay('don');
  for (let i = 0; i < 5; i++) assert.equal((await goi('don', donMau())).ma, 200);
  assert.equal((await goi('don', donMau())).ma, 429);
  assert.equal((await goi('don', donMau({ ban: 'Bàn 02' }))).ma, 200);
});

test('Chỉ bật đặt món khi đã có thông tin chủ quản để công khai', () => {
  const { api, chuQuan } = cafe.datMon;
  if (api) {
    assert.match(api, /^https:\/\/[a-z0-9.-]+$/);
    assert.ok(chuQuan, 'Luật Thương mại điện tử Điều 11: phải công khai thông tin chủ quản trước khi bật');
  }
});
