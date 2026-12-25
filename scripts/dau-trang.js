/**
 * THANH ĐẦU TRANG: mở/đóng menu trên điện thoại và đánh dấu mục khách đang xem.
 */
(function () {
  const nav = document.getElementById('siteNav');
  const toggle = document.getElementById('navToggleBtn');
  if (!nav || !toggle) return;

  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Đóng menu trang' : 'Mở menu trang');
  }

  toggle.addEventListener('click', function () {
    setOpen(!nav.classList.contains('is-open'));
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a, button')) setOpen(false);
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.site-header')) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.getElementById('navWifiBtn').addEventListener('click', function () {
    document.getElementById('headerWifiBtn').click();
  });

  if (!('IntersectionObserver' in window)) return;
  const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        const link = links.find((a) => a.hash === '#' + entry.target.id);
        if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    },
    { rootMargin: '-35% 0px -64% 0px' }
  );
  links.forEach(function (a) {
    const section = document.getElementById(a.hash.slice(1));
    if (section) observer.observe(section);
  });
})();
