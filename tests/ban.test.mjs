import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const menu = require('../scripts/menu-data.js');
const b = require('../ban/ban.js');
const { dichCuaBan } = require('../b/dich-den.js');

test('Mã trên bàn mở mini app đúng số bàn, link lạ thì hỏi lại', () => {
  for (let i = 1; i <= 99; i++) {
    const so = String(i).padStart(2, '0');
    assert.equal(b.docBan(new URL(dichCuaBan(so), 'https://20th08.vn').search), so);
  }
  assert.equal(b.docBan('?b=7'), '07');
  assert.equal(b.docBan('?t=B%C3%A0n+07'), '07');
  assert.equal(b.docBan('?b=mang-ve'), 'mang-ve');
  for (const la of ['', '?b=0', '?b=100', '?b=<b>', '?b=-1', '?t=Sân vườn']) assert.equal(b.docBan(la), '', la);
});

test('Mỗi món vào khay với lựa chọn mặc định và đúng giá', () => {
  for (const it of menu.items) {
    const d = b.chuanDong(menu, { id: it.id, sl: 1 });
    assert.equal(b.xemDong(menu, d).gia, it.price);
    assert.equal(Boolean(d.nhiet), Boolean(it.hasTempOption));
    if (it.isFood || it.noSugarIce) assert.equal(d.ngot + d.da, '');
    assert.ok(fs.existsSync(path.join(ROOT, 'assets/images/menu', it.id + '.webp')), 'Thiếu ảnh ' + it.id);
  }
  const nong = b.chuanDong(menu, { id: 'cf-sua', sl: 1, nhiet: 'nong', da: 'it-da' });
  assert.equal(nong.da, '', 'Uống nóng thì không có lựa chọn đá');
  assert.equal(b.xemDong(menu, nong).ten, 'Cà phê sữa');
  assert.match(b.xemDong(menu, nong).chon, /Uống nóng/);
});

test('Khay gộp món giống nhau, tách món khác lựa chọn, bỏ dữ liệu hỏng', () => {
  const d = (x) => b.chuanDong(menu, { sl: 1, ...x });
  let k = b.themVaoKhay([], d({ id: 'cf-muoi' }));
  k = b.themVaoKhay(k, d({ id: 'cf-muoi' }));
  k = b.themVaoKhay(k, d({ id: 'cf-muoi', ngot: 'it-ngot' }));
  k = b.themVaoKhay(k, d({ id: 'banh-trang-met', ghiChu: '  ít   cay ' }));
  assert.deepEqual(k.map((x) => x.sl), [2, 1, 1]);
  assert.equal(k[2].ghiChu, 'ít cay');
  assert.deepEqual(b.suaTrongKhay(k, b.khoaDong(k[0]), { ...k[0], sl: 5 }).map((x) => x.sl), [5, 1, 1], 'Sửa món không đổi chỗ');
  assert.deepEqual(b.suaTrongKhay(k, b.khoaDong(k[1]), d({ id: 'cf-muoi' })).map((x) => x.sl), [3, 1], 'Sửa thành món trùng thì gộp');
  assert.deepEqual(b.tinhTong(menu, k), { sl: 4, tien: 130000 });
  for (const xau of [null, {}, { id: 'khong-co', sl: 1 }, { id: 'cf-muoi', sl: 0 }, { id: 'cf-muoi', sl: 1.5 }]) {
    assert.equal(b.chuanDong(menu, xau), null);
  }
});

test('Tìm món không dấu', () => {
  assert.deepEqual(b.timMon(menu, 'ca phe muoi').map((x) => x.id), ['cf-muoi']);
  assert.ok(b.timMon(menu, 'ÉP').length >= 5);
  assert.equal(b.timMon(menu, 'pizza').length, 0);
});

test('Trang mini app gọi đủ tệp và có đủ ô cho khung chuyển khoản', () => {
  const html = fs.readFileSync(path.join(ROOT, 'ban/index.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'ban/ban.js'), 'utf8');
  for (const [, rel] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, rel)), 'Thiếu ' + rel);
  const tra = fs.readFileSync(path.join(ROOT, 'scripts/thanh-toan.js'), 'utf8');
  for (const [, id] of tra.matchAll(/el\('(\w+)'\)/g)) assert.ok(js.includes(`id="${id}"`), 'Thiếu ô ' + id);
});
