/**
 * MÁY CHỦ NHẬN ĐƠN — 20th08 COFFEE
 * Khách ở 20th08.vn gửi đơn vào đây, trang quầy (20th08.vn/quay/) đọc đơn ra.
 * Không dùng thư viện ngoài: chỉ cần Node 24 (có sẵn SQLite).
 * Chỉ nghe 127.0.0.1; ra Internet qua Cloudflare Tunnel riêng.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const PHUT = 60_000;
// Quầy không hỏi đơn quá lâu thì coi như không có người trực: web tự quay về cách gọi món cũ.
export const QUAY_VANG_MS = 90_000;
const PHIEN_QUAY_MS = 30 * 24 * 60 * PHUT;

class LoiKhach extends Error {
  constructor(ma, thongBao, them) {
    super(thongBao);
    this.ma = ma;
    this.them = them || {};
  }
}

export function ngayVietNam(ms) {
  return new Date(ms + 7 * 60 * PHUT).toISOString().slice(0, 10);
}

function chuoi(v, max) {
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function bam(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

function bamPin(pin, muoi) {
  return crypto.scryptSync(String(pin), muoi, 32).toString('hex');
}

/** Đọc menu-data.js trong ngăn riêng, chỉ lấy ra JSON thuần rồi kiểm từng món. */
export function docThucDon(ma) {
  const json = vm.runInNewContext(
    ma + '\n;JSON.stringify({ items: CAFE_DATA.items, tuyChon: CAFE_DATA.customizeOptions })',
    Object.create(null),
    { timeout: 500 }
  );
  const d = JSON.parse(json);
  if (!Array.isArray(d.items) || d.items.length === 0) throw new Error('Thực đơn rỗng');
  const mon = new Map();
  for (const it of d.items) {
    if (!/^[a-z0-9-]{1,60}$/.test(it.id || '') || !it.name) throw new Error('Món sai định dạng');
    if (!Number.isInteger(it.price) || it.price < 1000 || it.price > 5_000_000) {
      throw new Error('Giá sai: ' + it.id);
    }
    mon.set(it.id, it);
  }
  return { mon, tuyChon: d.tuyChon || {} };
}

/** Tính lại đơn theo giá của quán. Không tin tên món và giá do máy khách gửi lên. */
export function tinhDon(thucDon, dsMon, hetMon) {
  if (!Array.isArray(dsMon) || dsMon.length === 0) throw new LoiKhach(400, 'Khay món đang trống.');
  if (dsMon.length > 40) throw new LoiKhach(400, 'Đơn quá dài, anh chị gọi nhân viên giúp nhé.');
  const T = thucDon.tuyChon;
  const nhan = (ds, id) => ((ds || []).find((x) => x.id === id) || {}).label || '';
  let tong = 0;
  let soMon = 0;
  const het = [];
  const dong = dsMon.map((x) => {
    const it = thucDon.mon.get(String((x && x.id) || ''));
    if (!it) throw new LoiKhach(409, 'Thực đơn vừa đổi, anh chị tải lại trang giúp tiệm nhé.', { taiLai: true });
    if (hetMon.includes(it.id)) het.push(it.name);
    const sl = Number(x.sl);
    if (!Number.isInteger(sl) || sl < 1 || sl > 50) throw new LoiKhach(400, 'Số lượng món chưa đúng.');
    let gia = it.price;
    const chon = [];
    const nong = it.hasTempOption && x.nhiet === 'nong';
    if (it.hasTempOption) chon.push(nhan(T.temperatures, nong ? 'nong' : 'da'));
    if (!it.isFood && !it.noSugarIce) {
      if (x.ngot && x.ngot !== 'vua') chon.push(nhan(T.sugarLevels, x.ngot));
      if (!nong && x.da && x.da !== 'da-vua') chon.push(nhan(T.iceLevels, x.da));
      for (const id of new Set(Array.isArray(x.topping) ? x.topping : [])) {
        const tp = (T.toppings || []).find((t) => t.id === id);
        if (!tp) throw new LoiKhach(409, 'Topping vừa đổi, anh chị tải lại trang giúp tiệm nhé.', { taiLai: true });
        gia += Number(tp.price) || 0;
        chon.push('+ ' + tp.name);
      }
    }
    tong += gia * sl;
    soMon += sl;
    return {
      id: it.id,
      ten: it.hasTempOption ? it.name.replace(/\s*đá\s*\/\s*nóng/i, '').trim() : it.name,
      sl,
      gia,
      chon: chon.filter(Boolean),
      ghiChu: chuoi(x.ghiChu, 80)
    };
  });
  if (het.length) {
    throw new LoiKhach(409, 'Quầy vừa báo hết: ' + het.join(', ') + '. Anh chị đổi món khác nhé.', { hetMon: true });
  }
  return { dong, tong, soMon };
}

function moKho(tep) {
  const db = new DatabaseSync(tep);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS don (
      id INTEGER PRIMARY KEY,
      ngay TEXT NOT NULL,
      so INTEGER NOT NULL,
      ma TEXT NOT NULL UNIQUE,
      khoa TEXT NOT NULL UNIQUE,
      ban TEXT NOT NULL,
      ghi_chu TEXT NOT NULL,
      mon TEXT NOT NULL,
      so_mon INTEGER NOT NULL,
      tong INTEGER NOT NULL,
      cach_tra TEXT NOT NULL CHECK (cach_tra IN ('chuyen-khoan', 'tai-quay')),
      trang_thai TEXT NOT NULL DEFAULT 'moi' CHECK (trang_thai IN ('moi', 'dang-lam', 'xong', 'huy')),
      bao_da_chuyen INTEGER,
      da_thu INTEGER,
      ly_do_huy TEXT,
      tao_luc INTEGER NOT NULL,
      nhan_luc INTEGER,
      xong_luc INTEGER,
      UNIQUE (ngay, so)
    );
    CREATE INDEX IF NOT EXISTS don_trang_thai ON don (trang_thai);
    CREATE TABLE IF NOT EXISTS nhat_ky (
      id INTEGER PRIMARY KEY, don_id INTEGER, luc INTEGER NOT NULL, ai TEXT NOT NULL, viec TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cai_dat (khoa TEXT PRIMARY KEY, gia_tri TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS phien_quay (bam TEXT PRIMARY KEY, het_han INTEGER NOT NULL);
  `);
  return db;
}

export function taoMayChu({
  tepDb,
  maThucDon,
  nguonChoPhep = ['https://20th08.vn', 'https://www.20th08.vn'],
  bayGio = Date.now,
  ghiLog = () => {}
}) {
  const db = moKho(tepDb);
  let thucDon = docThucDon(maThucDon);
  let quayThayLuc = 0;
  let phienBan = bayGio();

  const layCaiDat = (k, macDinh) => {
    const r = db.prepare('SELECT gia_tri FROM cai_dat WHERE khoa = ?').get(k);
    return r ? JSON.parse(r.gia_tri) : macDinh;
  };
  const datCaiDat = (k, v) => {
    db.prepare(
      'INSERT INTO cai_dat (khoa, gia_tri) VALUES (?, ?) ON CONFLICT (khoa) DO UPDATE SET gia_tri = excluded.gia_tri'
    ).run(k, JSON.stringify(v));
  };
  const ghiNhatKy = (donId, ai, viec) =>
    db.prepare('INSERT INTO nhat_ky (don_id, luc, ai, viec) VALUES (?, ?, ?, ?)').run(donId, bayGio(), ai, viec);
  const daDoi = () => {
    phienBan = Math.max(phienBan + 1, bayGio());
  };

  function datPin(pin) {
    if (!/^\d{6}$/.test(String(pin))) throw new LoiKhach(400, 'Mã PIN gồm đúng 6 chữ số.');
    const muoi = crypto.randomBytes(16).toString('hex');
    datCaiDat('pin', { muoi, bam: bamPin(pin, muoi) });
    db.prepare('DELETE FROM phien_quay').run();
  }
  function dungPin(pin) {
    const p = layCaiDat('pin', null);
    if (!p) throw new LoiKhach(503, 'Quầy chưa được đặt mã PIN.');
    return crypto.timingSafeEqual(Buffer.from(bamPin(chuoi(pin, 20), p.muoi)), Buffer.from(p.bam));
  }

  // Giới hạn số lần theo khung thời gian. Khách ngồi quán dùng chung một IP Wi-Fi nên mức theo IP để rộng.
  const dem = new Map();
  function gioiHan(nhom, toiDa, khungMs, thongBao, chiXem) {
    const now = bayGio();
    if (dem.size > 5000) for (const [k, v] of dem) if (v.het < now) dem.delete(k);
    let o = dem.get(nhom);
    if (!o || o.het < now) {
      o = { n: 0, het: now + khungMs };
      dem.set(nhom, o);
    }
    if (o.n >= toiDa) throw new LoiKhach(429, thongBao);
    if (!chiXem) o.n += 1;
  }

  function tinhTrang() {
    const tamNgung = layCaiDat('tamNgung', false);
    const coQuay = bayGio() - quayThayLuc < QUAY_VANG_MS;
    return { nhanDon: coQuay && !tamNgung, hetMon: layCaiDat('hetMon', []) };
  }

  const choKhach = (d) => ({
    ma: d.ma,
    so: d.so,
    ngay: d.ngay,
    ban: d.ban,
    ghiChu: d.ghi_chu,
    mon: JSON.parse(d.mon),
    soMon: d.so_mon,
    tong: d.tong,
    cachTra: d.cach_tra,
    trangThai: d.trang_thai,
    baoDaChuyen: Boolean(d.bao_da_chuyen),
    daThu: Boolean(d.da_thu),
    lyDoHuy: d.ly_do_huy || '',
    taoLuc: d.tao_luc
  });
  const choQuay = (d) => {
    const { ma, ...con } = choKhach(d);
    return { id: d.id, ...con, nhanLuc: d.nhan_luc, xongLuc: d.xong_luc };
  };

  function donTheoMa(ma) {
    const d = /^[A-Za-z0-9_-]{22}$/.test(ma) && db.prepare('SELECT * FROM don WHERE ma = ?').get(ma);
    if (!d) throw new LoiKhach(404, 'Không tìm thấy đơn này.');
    return d;
  }

  function nhanDon(b, ip) {
    const khoa = String(b.khoa || '');
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(khoa)) throw new LoiKhach(400, 'Đơn thiếu mã gửi.');
    // Mạng chập chờn, khách bấm gửi lại: trả về đúng đơn cũ, không tạo đơn thứ hai.
    const cu = db.prepare('SELECT * FROM don WHERE khoa = ?').get(khoa);
    if (cu) return choKhach(cu);

    const tt = tinhTrang();
    if (!tt.nhanDon) {
      throw new LoiKhach(503, 'Quầy đang tạm ngưng nhận đơn qua web. Anh chị gọi nhân viên giúp tiệm nhé.', { ngung: true });
    }
    const ban = chuoi(b.ban, 30);
    if (!ban) throw new LoiKhach(400, 'Anh chị ghi giúp số bàn hoặc "Mang về" nhé.');
    if (!['chuyen-khoan', 'tai-quay'].includes(b.cachTra)) throw new LoiKhach(400, 'Chưa chọn cách thanh toán.');
    const don = tinhDon(thucDon, b.mon, tt.hetMon);
    if (Number(b.tong) !== don.tong) {
      throw new LoiKhach(409, 'Giá món vừa được cập nhật, anh chị tải lại trang giúp tiệm nhé.', { taiLai: true });
    }
    const cho = db.prepare("SELECT COUNT(*) n FROM don WHERE trang_thai = 'moi' AND ban = ? AND ngay = ?");
    if (cho.get(ban, ngayVietNam(bayGio())).n >= 5) {
      throw new LoiKhach(429, 'Bàn này đang có 5 đơn chờ quầy nhận. Anh chị đợi chút nhé.');
    }
    const qua = 'Quầy đang nhận quá nhiều đơn, anh chị thử lại sau ít phút hoặc gọi nhân viên nhé.';
    gioiHan('don:' + ip, 40, 10 * PHUT, qua);
    gioiHan('don:tat-ca', 120, 10 * PHUT, qua);

    const now = bayGio();
    const ngay = ngayVietNam(now);
    const so = db.prepare('SELECT COALESCE(MAX(so), 0) + 1 so FROM don WHERE ngay = ?').get(ngay).so;
    const ma = crypto.randomBytes(16).toString('base64url');
    const r = db
      .prepare(
        `INSERT INTO don (ngay, so, ma, khoa, ban, ghi_chu, mon, so_mon, tong, cach_tra, tao_luc)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(ngay, so, ma, khoa, ban, chuoi(b.ghiChu, 100), JSON.stringify(don.dong), don.soMon, don.tong, b.cachTra, now);
    ghiNhatKy(r.lastInsertRowid, 'khach', 'gui-don');
    daDoi();
    return choKhach(donTheoMa(ma));
  }

  function khachDoiThanhToan(ma, b) {
    const d = donTheoMa(ma);
    if (d.trang_thai === 'huy') throw new LoiKhach(409, 'Đơn này đã hủy.');
    if (d.da_thu) return choKhach(d);
    if (!['chuyen-khoan', 'tai-quay'].includes(b.cachTra)) throw new LoiKhach(400, 'Chưa chọn cách thanh toán.');
    const bao = b.cachTra === 'chuyen-khoan' && b.daChuyen === true ? d.bao_da_chuyen || bayGio() : null;
    if (b.cachTra !== d.cach_tra || Boolean(bao) !== Boolean(d.bao_da_chuyen)) {
      db.prepare('UPDATE don SET cach_tra = ?, bao_da_chuyen = ? WHERE id = ?').run(b.cachTra, bao, d.id);
      ghiNhatKy(d.id, 'khach', bao ? 'bao-da-chuyen' : 'tra:' + b.cachTra);
      daDoi();
    }
    return choKhach(donTheoMa(ma));
  }

  function khachHuy(ma) {
    const d = donTheoMa(ma);
    if (d.trang_thai === 'huy') return choKhach(d);
    if (d.trang_thai !== 'moi' || d.da_thu || d.bao_da_chuyen) {
      throw new LoiKhach(409, 'Đơn đã vào pha chế hoặc đã báo chuyển khoản. Anh chị gọi nhân viên để đổi giúp nhé.');
    }
    db.prepare("UPDATE don SET trang_thai = 'huy', ly_do_huy = ? WHERE id = ?").run('Khách tự hủy', d.id);
    ghiNhatKy(d.id, 'khach', 'huy');
    daDoi();
    return choKhach(donTheoMa(ma));
  }

  // ---------------------------------------------------------------- QUẦY
  function dangNhap(b, ip) {
    const qua = 'Nhập sai quá nhiều lần. Đợi 15 phút rồi thử lại.';
    gioiHan('pin:' + ip, 5, 15 * PHUT, qua, true);
    gioiHan('pin:tat-ca', 60, 60 * PHUT, qua, true);
    if (!dungPin(b.pin)) {
      gioiHan('pin:' + ip, 5, 15 * PHUT, qua);
      gioiHan('pin:tat-ca', 60, 60 * PHUT, qua);
      ghiLog('Quay nhap sai PIN');
      throw new LoiKhach(401, 'Mã PIN chưa đúng.');
    }
    const the = crypto.randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM phien_quay WHERE het_han < ?').run(bayGio());
    db.prepare('INSERT INTO phien_quay (bam, het_han) VALUES (?, ?)').run(bam(the), bayGio() + PHIEN_QUAY_MS);
    return { the };
  }

  function kiemQuay(req) {
    const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '');
    const r = m && db.prepare('SELECT het_han FROM phien_quay WHERE bam = ?').get(bam(m[1]));
    if (!r || r.het_han < bayGio()) throw new LoiKhach(401, 'Hết phiên, nhập lại mã PIN.', { dangNhap: true });
    return m[1];
  }

  function bangQuay(tu) {
    quayThayLuc = bayGio();
    const chung = {
      phienBan,
      bayGio: bayGio(),
      tamNgung: layCaiDat('tamNgung', false),
      hetMon: layCaiDat('hetMon', [])
    };
    if (tu === phienBan) return { ...chung, khongDoi: true };
    const ngay = ngayVietNam(bayGio());
    const ds = db
      .prepare(
        `SELECT * FROM don WHERE ngay = ? OR trang_thai IN ('moi', 'dang-lam')
         OR (trang_thai = 'xong' AND da_thu IS NULL AND tao_luc > ?) ORDER BY id`
      )
      .all(ngay, bayGio() - 36 * 60 * PHUT);
    const tk = db
      .prepare(
        `SELECT COUNT(*) so_don, COALESCE(SUM(tong), 0) tong,
           COALESCE(SUM(CASE WHEN da_thu IS NOT NULL THEN tong END), 0) da_thu,
           COALESCE(SUM(CASE WHEN da_thu IS NOT NULL AND cach_tra = 'chuyen-khoan' THEN tong END), 0) ck,
           COALESCE(SUM(CASE WHEN da_thu IS NOT NULL AND cach_tra = 'tai-quay' THEN tong END), 0) tm
         FROM don WHERE ngay = ? AND trang_thai <> 'huy'`
      )
      .get(ngay);
    return {
      ...chung,
      don: ds.map(choQuay),
      homNay: { soDon: tk.so_don, tong: tk.tong, daThu: tk.da_thu, chuyenKhoan: tk.ck, taiQuay: tk.tm },
      thucDon: [...thucDon.mon.values()].map((m) => ({ id: m.id, ten: m.name, nhom: m.categoryId }))
    };
  }

  function quayXuLy(id, b) {
    const d = db.prepare('SELECT * FROM don WHERE id = ?').get(id);
    if (!d) throw new LoiKhach(404, 'Không tìm thấy đơn.');
    const now = bayGio();
    const sai = () => {
      throw new LoiKhach(409, 'Đơn vừa đổi trạng thái ở máy khác, xem lại giúp nhé.');
    };
    const chay = (sql, ...ts) => db.prepare('UPDATE don SET ' + sql + ' WHERE id = ?').run(...ts, id);
    switch (b.viec) {
      case 'nhan':
        if (d.trang_thai !== 'moi') sai();
        chay("trang_thai = 'dang-lam', nhan_luc = ?", now);
        break;
      case 'thu-va-nhan':
        if (d.trang_thai !== 'moi') sai();
        chay("trang_thai = 'dang-lam', nhan_luc = ?, da_thu = COALESCE(da_thu, ?)", now, now);
        break;
      case 'xong':
        if (d.trang_thai !== 'dang-lam') sai();
        chay("trang_thai = 'xong', xong_luc = ?", now);
        break;
      case 'lam-lai':
        if (d.trang_thai !== 'xong') sai();
        chay("trang_thai = 'dang-lam', xong_luc = NULL");
        break;
      case 'da-thu':
        if (d.trang_thai === 'huy') sai();
        if (b.cachTra && !['chuyen-khoan', 'tai-quay'].includes(b.cachTra)) throw new LoiKhach(400, 'Cách trả chưa đúng.');
        chay('da_thu = COALESCE(da_thu, ?), cach_tra = ?', now, b.cachTra || d.cach_tra);
        break;
      case 'chua-thu':
        chay('da_thu = NULL, bao_da_chuyen = NULL');
        break;
      case 'huy':
        if (d.trang_thai === 'huy') sai();
        chay("trang_thai = 'huy', ly_do_huy = ?", chuoi(b.lyDo, 80) || 'Quầy hủy đơn');
        break;
      default:
        throw new LoiKhach(400, 'Thao tác không hợp lệ.');
    }
    ghiNhatKy(id, 'quay', b.viec + (b.lyDo ? ': ' + chuoi(b.lyDo, 80) : ''));
    daDoi();
    return bangQuay();
  }

  function quayCaiDat(b) {
    if (typeof b.tamNgung === 'boolean') {
      datCaiDat('tamNgung', b.tamNgung);
      ghiNhatKy(null, 'quay', b.tamNgung ? 'tam-ngung' : 'mo-nhan-don');
    }
    if (Array.isArray(b.hetMon)) datCaiDat('hetMon', [...new Set(b.hetMon.map(String))].filter((id) => thucDon.mon.has(id)));
    daDoi();
    return bangQuay();
  }

  // ---------------------------------------------------------------- HTTP
  function docThan(req) {
    return new Promise((ok, hong) => {
      let dai = 0;
      const manh = [];
      req.on('data', (c) => {
        dai += c.length;
        if (dai > 24_000) {
          hong(new LoiKhach(413, 'Đơn quá dài.'));
          req.resume();
          manh.length = 0;
          return;
        }
        manh.push(c);
      });
      req.on('error', hong);
      req.on('end', () => {
        try {
          const v = JSON.parse(Buffer.concat(manh).toString('utf8') || '{}');
          if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('sai');
          ok(v);
        } catch {
          hong(new LoiKhach(400, 'Dữ liệu gửi lên chưa đúng.'));
        }
      });
    });
  }

  async function dinhTuyen(req) {
    const u = new URL(req.url, 'http://noi-bo');
    const p = u.pathname;
    // Máy chủ chỉ nghe 127.0.0.1, mọi lượt từ ngoài đều qua Cloudflare nên đầu này là IP thật.
    const ip = chuoi(req.headers['cf-connecting-ip'] || req.socket.remoteAddress, 60);
    const GET = req.method === 'GET';
    const POST = req.method === 'POST';
    let m;
    if (GET && p === '/api/suc-khoe') return { ok: true, soMon: thucDon.mon.size };
    if (GET && p === '/api/tinh-trang') return tinhTrang();
    if (POST && p === '/api/don') return nhanDon(await docThan(req), ip);
    if (GET && (m = /^\/api\/don\/([^/]+)$/.exec(p))) return choKhach(donTheoMa(m[1]));
    if (POST && (m = /^\/api\/don\/([^/]+)\/thanh-toan$/.exec(p))) return khachDoiThanhToan(m[1], await docThan(req));
    if (POST && (m = /^\/api\/don\/([^/]+)\/huy$/.exec(p))) return khachHuy(m[1]);

    if (POST && p === '/api/quay/dang-nhap') return dangNhap(await docThan(req), ip);
    if (p.startsWith('/api/quay/')) {
      const the = kiemQuay(req);
      if (GET && p === '/api/quay/don') return bangQuay(Number(u.searchParams.get('tu')) || 0);
      if (POST && (m = /^\/api\/quay\/don\/(\d{1,12})$/.exec(p))) return quayXuLy(Number(m[1]), await docThan(req));
      if (POST && p === '/api/quay/cai-dat') return quayCaiDat(await docThan(req));
      if (POST && p === '/api/quay/doi-pin') {
        const b = await docThan(req);
        gioiHan('doi-pin', 5, 15 * PHUT, 'Nhập sai quá nhiều lần. Đợi 15 phút rồi thử lại.');
        if (!dungPin(b.pinCu)) throw new LoiKhach(403, 'Mã PIN cũ chưa đúng.');
        datPin(b.pinMoi);
        return { ok: true };
      }
      if (POST && p === '/api/quay/dang-xuat') {
        db.prepare('DELETE FROM phien_quay WHERE bam = ?').run(bam(the));
        // Máy quầy cuối cùng nghỉ thì ngưng nhận đơn ngay, không đợi hết 90 giây.
        if (!db.prepare('SELECT 1 FROM phien_quay WHERE het_han > ?').get(bayGio())) quayThayLuc = 0;
        return { ok: true };
      }
    }
    throw new LoiKhach(404, 'Không có đường dẫn này.');
  }

  const server = http.createServer(async (req, res) => {
    const dau = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
      Vary: 'Origin'
    };
    const nguon = req.headers.origin;
    if (nguon && nguonChoPhep.includes(nguon)) {
      dau['Access-Control-Allow-Origin'] = nguon;
      dau['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
      dau['Access-Control-Allow-Methods'] = 'GET, POST';
      dau['Access-Control-Max-Age'] = '7200';
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, dau).end();
      return;
    }
    try {
      if (nguon && !nguonChoPhep.includes(nguon)) throw new LoiKhach(403, 'Trang này không được gửi đơn.');
      const kq = await dinhTuyen(req);
      res.writeHead(200, dau).end(JSON.stringify(kq));
    } catch (e) {
      const biet = e instanceof LoiKhach;
      if (!biet) ghiLog('LOI ' + req.method + ' ' + String(e && e.stack));
      const than = biet ? { loi: e.message, ...e.them } : { loi: 'Máy chủ trục trặc, anh chị gọi nhân viên giúp nhé.' };
      if (!res.headersSent) res.writeHead(biet ? e.ma : 500, dau);
      res.end(JSON.stringify(than));
    }
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;

  return {
    server,
    datPin,
    coPin: () => Boolean(layCaiDat('pin', null)),
    capNhatThucDon(ma) {
      thucDon = docThucDon(ma);
      daDoi();
    },
    saoLuu(tep) {
      db.prepare('VACUUM INTO ?').run(tep);
    },
    dong() {
      server.close();
      server.closeAllConnections();
      db.close();
    }
  };
}

// ------------------------------------------------------------------ CHẠY THẬT
async function chay() {
  const goc = path.resolve(process.argv[3] || process.env.DON_DATA || path.join(import.meta.dirname, 'data'));
  const cong = Number(process.env.DON_PORT || 3260);
  const urlThucDon = process.env.DON_MENU_URL || 'https://20th08.vn/scripts/menu-data.js';
  const tepThucDon = path.join(goc, 'menu-data.js');
  fs.mkdirSync(path.join(goc, 'sao-luu'), { recursive: true });

  const tepLog = path.join(goc, 'may-chu.log');
  const ghiLog = (s) => {
    try {
      if (fs.existsSync(tepLog) && fs.statSync(tepLog).size > 2_000_000) fs.renameSync(tepLog, tepLog + '.cu');
      fs.appendFileSync(tepLog, new Date().toISOString() + ' ' + s + '\n');
    } catch {}
  };

  let ma = fs.existsSync(tepThucDon) ? fs.readFileSync(tepThucDon, 'utf8') : '';
  async function taiThucDon() {
    const r = await fetch(urlThucDon, { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const moi = await r.text();
    if (moi.length > 300_000) throw new Error('Tệp thực đơn quá lớn');
    docThucDon(moi);
    return moi;
  }
  if (!ma) {
    ma = await taiThucDon();
    fs.writeFileSync(tepThucDon, ma);
  }

  const app = taoMayChu({
    tepDb: path.join(goc, 'don.sqlite'),
    maThucDon: ma,
    nguonChoPhep: process.env.DON_NGUON ? process.env.DON_NGUON.split(',') : undefined,
    ghiLog
  });

  if (process.argv[2] === 'dat-pin') {
    const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    app.datPin(pin);
    app.dong();
    console.log('PIN quay: ' + pin);
    return;
  }

  // Anh Thái đổi giá trên GitHub như cũ, máy chủ tự lấy bản mới; bản hỏng thì giữ bản đang chạy.
  const dongBo = async () => {
    try {
      const moi = await taiThucDon();
      if (moi !== ma) {
        app.capNhatThucDon(moi);
        ma = moi;
        fs.writeFileSync(tepThucDon, moi);
        ghiLog('Da cap nhat thuc don');
      }
    } catch (e) {
      ghiLog('Chua lay duoc thuc don moi: ' + e.message);
    }
  };
  setInterval(dongBo, 3 * PHUT);
  dongBo();

  // Sao lưu mỗi ngày một bản, giữ 30 bản. Sổ đơn gốc không bao giờ tự xóa (Luật TMĐT Điều 16).
  const saoLuu = () => {
    const thuMuc = path.join(goc, 'sao-luu');
    const tep = path.join(thuMuc, 'don-' + ngayVietNam(Date.now()) + '.sqlite');
    try {
      if (!fs.existsSync(tep)) app.saoLuu(tep);
      const cu = fs.readdirSync(thuMuc).filter((f) => /^don-\d{4}-\d\d-\d\d\.sqlite$/.test(f)).sort();
      for (const f of cu.slice(0, -30)) fs.unlinkSync(path.join(thuMuc, f));
    } catch (e) {
      ghiLog('Sao luu loi: ' + e.message);
    }
  };
  saoLuu();
  setInterval(saoLuu, 60 * PHUT);

  app.server.on('error', (e) => {
    ghiLog('Khong nghe duoc cong ' + cong + ': ' + e.message);
    process.exit(1);
  });
  app.server.listen(cong, '127.0.0.1', () => ghiLog('Dang nghe 127.0.0.1:' + cong));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await chay();
