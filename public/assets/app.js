/* sostarko.me — progressive enhancement: theme switch, back-to-top, active nav, service worker. */
(function () {
  'use strict';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  function stored() {
    try { return localStorage.getItem('theme') || 'system'; } catch (e) { return 'system'; }
  }

  function effective(pref) {
    return pref === 'system' ? (media.matches ? 'dark' : 'light') : pref;
  }

  function apply(pref) {
    if (pref === 'light' || pref === 'dark') root.setAttribute('data-theme', pref);
    else root.removeAttribute('data-theme');
    var color = effective(pref) === 'dark' ? '#0b0f17' : '#f7f8fb';
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', color); });
    document.querySelectorAll('.theme-switch input').forEach(function (i) { i.checked = i.value === pref; });
  }

  function setTheme(pref) {
    try {
      if (pref === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', pref);
    } catch (e) {}
    apply(pref);
  }

  apply(stored());
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t && t.name === 'theme' && t.closest('.theme-switch')) setTheme(t.value);
  });
  media.addEventListener('change', function () { if (stored() === 'system') apply('system'); });

  // Header shadow + back-to-top button
  var header = document.querySelector('.site-header');
  var toTop = document.querySelector('.to-top');
  function onScroll() {
    var y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (toTop) toTop.classList.toggle('is-visible', y > 600);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (toTop) toTop.addEventListener('click', function (ev) {
    ev.preventDefault();
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  // Highlight the section in view
  var links = document.querySelectorAll('.header-nav a');
  if ('IntersectionObserver' in window && links.length) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').replace('/#', '')] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && map[en.target.id]) {
          links.forEach(function (a) { a.removeAttribute('aria-current'); });
          map[en.target.id].setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('.section[id]').forEach(function (s) { io.observe(s); });
  }

  // PWA service worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
