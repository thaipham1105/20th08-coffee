/**
 * MÀN LY BAY: đổi món ở đầu trang chủ (ly bay lên, ly mới trồi vào, nền đổi màu, nguyên liệu trôi).
 * Danh sách món nằm ở mục lyBay trong menu-data.js. Không dùng thư viện ngoài.
 */
(function () {
  const TU_DOI_MS = 6000;
  const ANH = './assets/images/ly-bay/';
  // x, y: vị trí theo % khung; co: bề rộng px; sau: độ gần (0 xa và mờ, 1 gần và rõ)
  const CHO_RONG = [
    { x: 4, y: 12, co: 74, sau: 0.9 },
    { x: 24, y: 7, co: 34, sau: 0.3 },
    { x: 33, y: 24, co: 44, sau: 0.55 },
    { x: 37, y: 74, co: 30, sau: 0.25 },
    { x: 2, y: 82, co: 58, sau: 0.75 },
    { x: 61, y: 12, co: 52, sau: 0.65 },
    { x: 66, y: 62, co: 38, sau: 0.4 },
    { x: 78, y: 5, co: 32, sau: 0.25 },
    { x: 92, y: 14, co: 70, sau: 0.85 },
    { x: 88, y: 84, co: 62, sau: 0.8 }
  ];
  const CHO_HEP = [
    { x: -4, y: 30, co: 56, sau: 0.9 },
    { x: 14, y: 46, co: 28, sau: 0.35 },
    { x: 5, y: 62, co: 40, sau: 0.65 },
    { x: 88, y: 27, co: 50, sau: 0.85 },
    { x: 76, y: 41, co: 26, sau: 0.3 },
    { x: 84, y: 58, co: 42, sau: 0.7 }
  ];

  function khoiDong() {
    const DATA = window.CAFE_DATA;
    const khung = document.getElementById('lyBay');
    if (!khung || !DATA || !DATA.lyBay) return;
    if (!DATA.lyBay.bat) {
      khung.hidden = true;
      khung.style.display = 'none';
      return;
    }

    const ds = DATA.lyBay.mon
      .map((m) => ({ cauHinh: m, mon: DATA.items.find((i) => i.id === m.id) }))
      .filter((x) => x.mon);
    const el = (id) => document.getElementById(id);
    const san = el('lyBaySan');
    const oHat = el('lyBayHat');
    const oDs = el('lyBayDs');
    const nutDung = el('lyBayDung');
    const itDong = window.matchMedia('(prefers-reduced-motion: reduce)');

    let viTri = 0;
    let ly = san.querySelector('.ly-bay__ly');
    let vach = null;
    let trongKhung = false;
    let dangRe = false;
    let khachDung = false;
    let daDung = false;

    function chay(node, khungHinh, tuyChon) {
      return node.animate(khungHinh, Object.assign({ fill: 'both', easing: 'cubic-bezier(.16,1,.3,1)' }, tuyChon));
    }

    function veChuLon(ten) {
      const o = el('lyBayChuLon');
      o.textContent = '';
      for (let i = 0; i < 6; i++) {
        const s = document.createElement('span');
        s.textContent = ten;
        o.appendChild(s);
      }
      if (!itDong.matches) o.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
    }

    function thaHat(hat) {
      Array.from(oHat.children).forEach(function (cu, i) {
        if (itDong.matches) return cu.remove();
        chay(
          cu,
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateY(-260px) rotate(' + (i % 2 ? -120 : 120) + 'deg)', opacity: 0 }
          ],
          { duration: 750, delay: i * 20, easing: 'cubic-bezier(.6,0,.9,.4)' }
        ).onfinish = () => cu.remove();
      });
      (window.innerWidth <= 960 ? CHO_HEP : CHO_RONG).forEach(function (c, i) {
        const o = document.createElement('span');
        o.style.cssText =
          'left:' + c.x + '%;top:' + c.y + '%;width:' + c.co + 'px;--sau:' + c.sau +
          ';--goc:' + ((i * 67) % 180 - 90) + 'deg;--tg:' + (3.2 + (i % 4) * 0.8) + 's;filter:blur(' +
          ((1 - c.sau) * 3).toFixed(1) + 'px) brightness(' + (0.6 + c.sau * 0.4).toFixed(2) + ')';
        const img = document.createElement('img');
        img.src = ANH + hat + '.webp';
        img.alt = '';
        o.appendChild(img);
        oHat.appendChild(o);
        if (!itDong.matches) {
          chay(
            o,
            [
              { transform: 'translateY(320px) rotate(' + (i % 2 ? 110 : -110) + 'deg) scale(.6)', opacity: 0 },
              { transform: 'none', opacity: 1 }
            ],
            { duration: 1300 + c.sau * 400, delay: 200 + i * 40 }
          );
        }
      });
    }

    function capNhatVach() {
      if (vach) vach.cancel();
      vach = null;
      if (itDong.matches || khachDung) return;
      const thanh = oDs.children[viTri].querySelector('i');
      vach = thanh.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: TU_DOI_MS });
      vach.onfinish = () => doiMon((viTri + 1) % ds.length, 1);
      xetNghi();
    }

    function xetNghi() {
      const nghi = !trongKhung || document.hidden;
      khung.classList.toggle('is-nghi', nghi);
      if (!vach) return;
      // Dừng khi khách rê chuột, đang mở hộp thoại hoặc đã cuộn qua, để món không tự đổi lúc sắp bấm
      const coHopThoai = document.querySelector('.modal-backdrop:not([hidden]), .site-nav.is-open');
      if (nghi || dangRe || coHopThoai) vach.pause();
      else vach.play();
    }

    function doiMon(i, chieu) {
      if (i === viTri) return capNhatVach();
      viTri = i;
      const { cauHinh, mon } = ds[i];
      const lyCu = ly;
      const lyMoi = lyCu.cloneNode();
      lyMoi.getAnimations().forEach((a) => a.cancel());
      lyMoi.loading = 'eager';
      lyMoi.src = ANH + cauHinh.anh + '.webp';
      lyMoi.alt = mon.name;
      ly = lyMoi;
      khung.dataset.nen = cauHinh.nen;
      // Các ly đang bay dở từ lần bấm trước
      san.querySelectorAll('.ly-bay__ly').forEach((n) => n !== lyCu && n.remove());
      san.appendChild(lyMoi);

      ['lyBayThem', 'lyBayChinh'].forEach((id) => el(id).setAttribute('data-id', mon.id));
      el('lyBayTen').textContent = mon.name;
      el('lyBayMoTa').textContent = mon.desc;
      el('lyBayGia').textContent = window.CafeApp.formatVND(mon.price);
      Array.from(oDs.children).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      veChuLon(mon.name);
      thaHat(cauHinh.hat);

      if (itDong.matches) {
        lyCu.remove();
      } else {
        chay(
          lyCu,
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateY(' + -42 * chieu + '%) rotate(' + -7 * chieu + 'deg) scale(.86)', opacity: 0 }
          ],
          { duration: 620, easing: 'cubic-bezier(.6,0,.9,.4)' }
        ).onfinish = () => lyCu.remove();
        chay(
          lyMoi,
          [
            { transform: 'translateY(' + 75 * chieu + '%) rotate(' + 9 * chieu + 'deg) scale(.9)', opacity: 0 },
            { transform: 'none', opacity: 1 }
          ],
          { duration: 1200, delay: 260 }
        );
        chay(el('lyBayTen'), [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 900, delay: 150 });
        chay(el('lyBayMoTa'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], {
          duration: 800,
          delay: 300
        });
        chay(el('lyBayGia'), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 350 });
      }
      capNhatVach();
    }

    function dungMan() {
      daDung = true;
      ds.forEach(function ({ cauHinh, mon }, i) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', mon.name);
        b.setAttribute('aria-pressed', String(i === viTri));
        const img = document.createElement('img');
        img.src = ANH + cauHinh.anh + '.webp';
        img.alt = '';
        b.append(img, document.createElement('i'));
        b.addEventListener('click', () => doiMon(i, i > viTri ? 1 : -1));
        oDs.appendChild(b);
      });
      veChuLon(ds[0].mon.name);
      thaHat(ds[0].cauHinh.hat);
      if (!itDong.matches) {
        nutDung.hidden = false;
        chay(ly, [{ transform: 'translateY(60%) rotate(6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
          duration: 1300
        });
      }
      capNhatVach();
    }

    nutDung.addEventListener('click', function () {
      khachDung = !khachDung;
      nutDung.classList.toggle('is-dung', khachDung);
      nutDung.setAttribute('aria-label', khachDung ? 'Cho tự đổi món' : 'Dừng tự đổi món');
      capNhatVach();
    });

    khung.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') dangRe = !!e.target.closest('.ly-bay');
      xetNghi();
    });
    khung.addEventListener('pointerleave', () => {
      dangRe = false;
      xetNghi();
    });
    khung.addEventListener('focusin', (e) => {
      if (e.target.matches(':focus-visible')) dangRe = true;
      xetNghi();
    });
    khung.addEventListener('focusout', () => {
      dangRe = false;
      xetNghi();
    });
    document.addEventListener('visibilitychange', xetNghi);
    document.addEventListener('click', () => setTimeout(xetNghi, 0));
    document.addEventListener('keyup', xetNghi);

    khung.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || itDong.matches) return;
      const r = khung.getBoundingClientRect();
      khung.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      khung.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });

    let cham = null;
    khung.addEventListener('touchstart', (e) => (cham = e.touches[0]), { passive: true });
    khung.addEventListener(
      'touchend',
      function (e) {
        if (!cham) return;
        const dx = e.changedTouches[0].clientX - cham.clientX;
        const dy = e.changedTouches[0].clientY - cham.clientY;
        cham = null;
        if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        const buoc = dx < 0 ? 1 : -1;
        doiMon((viTri + buoc + ds.length) % ds.length, buoc);
      },
      { passive: true }
    );

    // Thêm món: bản sao của ly bay vào nút Khay món
    el('lyBayThem').addEventListener('click', function () {
      if (itDong.matches) return;
      const a = ly.getBoundingClientRect();
      const b = el('headerCartBtn').getBoundingClientRect();
      const sao = ly.cloneNode();
      sao.className = 'ly-bay-ban-sao';
      sao.alt = '';
      sao.style.cssText =
        'left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px';
      document.body.appendChild(sao);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      sao.animate(
        [
          { transform: 'none', opacity: 0.95 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.06) rotate(24deg)', opacity: 0.4 }
        ],
        { duration: 750, easing: 'cubic-bezier(.5,0,.2,1)' }
      ).onfinish = () => sao.remove();
    });

    // Chỉ dựng khi màn này thật sự hiện ra. Chế độ quét QR tại bàn ẩn nó nên không tải thêm gì
    new IntersectionObserver(
      function (muc) {
        trongKhung = muc[muc.length - 1].isIntersecting;
        if (trongKhung && !daDung) dungMan();
        xetNghi();
      },
      { threshold: 0.15 }
    ).observe(khung);
  }

  document.addEventListener('DOMContentLoaded', khoiDong);
})();
