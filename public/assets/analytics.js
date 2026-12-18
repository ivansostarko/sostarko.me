/* sostarko.me — loads Google Analytics 4 and/or Microsoft Clarity.
 * IDs come from Admin → Config and are passed via data-* attributes on this script tag.
 * When consent is required (default), nothing is loaded until the visitor clicks "Accept". */
(function () {
  'use strict';
  var me = document.currentScript;
  if (!me) return;
  var GA = me.getAttribute('data-ga') || '';
  var CLARITY = me.getAttribute('data-clarity') || '';
  var NEEDS_CONSENT = me.getAttribute('data-consent') === '1';
  var KEY = 'analytics-consent';
  var loaded = false;

  function getChoice() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setChoice(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function addScript(src) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  function loadGA(id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });
    addScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id));
  }

  function loadClarity(id) {
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    addScript('https://www.clarity.ms/tag/' + encodeURIComponent(id));
  }

  function loadAll() {
    if (loaded) return;
    loaded = true;
    if (GA) loadGA(GA);
    if (CLARITY) loadClarity(CLARITY);
  }

  if (!NEEDS_CONSENT) { loadAll(); return; }

  function banner() { return document.getElementById('consent'); }

  function init() {
    var openBtn = document.querySelector('[data-consent-open]');
    if (openBtn) {
      openBtn.hidden = false;
      openBtn.addEventListener('click', function () { var b = banner(); if (b) b.hidden = false; });
    }
    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest && ev.target.closest('[data-consent-choice]');
      if (!btn) return;
      var choice = btn.getAttribute('data-consent-choice');
      var previous = getChoice();
      setChoice(choice);
      var b = banner(); if (b) b.hidden = true;
      if (choice === 'granted') loadAll();
      // Withdrawing consent after scripts ran: reload so they are no longer active.
      else if (previous === 'granted' && loaded) location.reload();
    });

    var choice = getChoice();
    if (choice === 'granted') loadAll();
    else if (choice !== 'denied') { var b = banner(); if (b) b.hidden = false; }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
