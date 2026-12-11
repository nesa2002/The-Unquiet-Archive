/* Haunting Her — site behaviour
   lamp · plain mode · turmeric test · name drawer · media · compare · map · call */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Mobile nav ---------- */
  var menuBtn = $('.menu-btn'), nav = $('.nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---------- Plain / high-contrast mode ---------- */
  var plainBtns = $$('[data-plain-toggle]');
  function setPlain(on) {
    root.classList.toggle('plain', on);
    plainBtns.forEach(function (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    store.set('hh-plain', on ? '1' : '0');
  }
  plainBtns.forEach(function (b) {
    b.addEventListener('click', function () { setPlain(!root.classList.contains('plain')); });
  });
  setPlain(root.classList.contains('plain'));

  /* ---------- The lamp ---------- */
  var lamp = document.createElement('div');
  lamp.className = 'lamp-dark';
  lamp.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lamp);

  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var lx = window.innerWidth * 0.5, ly = window.innerHeight * 0.4, raf = 0;
  var radius = coarse ? 170 : 250;
  root.style.setProperty('--lr', radius + 'px');
  var targets = [];
  function collect() { targets = $$('[data-lit], .layer'); }
  collect();

  function lightTargets() {
    var vh = window.innerHeight;
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i], r = el.getBoundingClientRect();
      if (r.bottom < -radius || r.top > vh + radius) { el.classList.remove('is-lit'); continue; }
      var dx = Math.max(r.left - lx, 0, lx - r.right);
      var dy = Math.max(r.top - ly, 0, ly - r.bottom);
      el.classList.toggle('is-lit', Math.sqrt(dx * dx + dy * dy) < radius * 0.8);
    }
  }
  function apply() {
    raf = 0;
    root.style.setProperty('--lx', lx + 'px');
    root.style.setProperty('--ly', ly + 'px');
    lightTargets();
  }
  function moveLamp(x, y) { lx = x; ly = y; if (!raf) raf = requestAnimationFrame(apply); }
  window.addEventListener('pointermove', function (e) { moveLamp(e.clientX, e.clientY); }, { passive: true });
  // Mobile: a tap reveals a lit circle
  window.addEventListener('pointerdown', function (e) { moveLamp(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches[0]) moveLamp(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(apply); }, { passive: true });
  window.addEventListener('resize', function () { if (!raf) raf = requestAnimationFrame(apply); });
  // Keyboard: the lamp follows focus
  document.addEventListener('focusin', function (e) {
    var r = e.target.getBoundingClientRect();
    if (r.width || r.height) moveLamp(r.left + r.width / 2, r.top + r.height / 2);
  });
  apply();

  /* ---------- Reveal on scroll ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.08 });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else { $$('.reveal').forEach(function (el) { el.classList.add('in'); }); }

  /* ---------- Video: play when visible, sound / pause controls ---------- */
  var videos = $$('video[data-autoplay]');
  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !v.dataset.userPaused && !document.body.classList.contains('turmeric-test')) {
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else { v.pause(); }
      });
    }, { threshold: 0.15 });
    videos.forEach(function (v) { vio.observe(v); });
  }
  if (reduced) { videos.forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); v.dataset.userPaused = '1'; }); }

  $$('[data-video-sound]').forEach(function (b) {
    var v = document.getElementById(b.getAttribute('data-video-sound'));
    if (!v) return;
    b.addEventListener('click', function () {
      v.muted = !v.muted;
      if (!v.muted) { var p = v.play(); if (p && p.catch) p.catch(function () {}); v.dataset.userPaused = ''; }
      b.setAttribute('aria-pressed', v.muted ? 'false' : 'true');
      b.textContent = v.muted ? 'Sound: off' : 'Sound: on';
    });
  });
  $$('[data-video-pause]').forEach(function (b) {
    var v = document.getElementById(b.getAttribute('data-video-pause'));
    if (!v) return;
    b.addEventListener('click', function () {
      if (v.paused) { v.dataset.userPaused = ''; var p = v.play(); if (p && p.catch) p.catch(function () {}); b.textContent = 'Pause moving image'; b.setAttribute('aria-pressed', 'false'); }
      else { v.dataset.userPaused = '1'; v.pause(); b.textContent = 'Play moving image'; b.setAttribute('aria-pressed', 'true'); }
    });
  });

  /* ---------- Turmeric test ---------- */
  var tBtns = $$('[data-turmeric-toggle]');
  var tStatus = $('#turmeric-status');
  function setTurmeric(on) {
    document.body.classList.toggle('turmeric-test', on);
    tBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? 'Put the turmeric down' : 'Hold up the turmeric';
    });
    videos.forEach(function (v) { if (on) v.pause(); else if (!v.dataset.userPaused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } });
    if (tStatus) tStatus.textContent = on ? 'Creative and scholarly layers removed. Showing documented evidence only.' : 'All layers restored.';
    if (window.HH_stopCall) window.HH_stopCall();
    setTimeout(function () { collect(); apply(); }, 50);
  }
  tBtns.forEach(function (b) { b.addEventListener('click', function () { setTurmeric(!document.body.classList.contains('turmeric-test')); }); });

  /* ---------- Name drawer (hover or tap a name) ---------- */
  var drawer = document.createElement('aside');
  drawer.className = 'drawer'; drawer.id = 'name-drawer';
  drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-label', 'Spelling variants');
  drawer.innerHTML = '<button class="close" aria-label="Close name drawer">×</button><h4>Spelling variants</h4><ul></ul><p class="dn"></p>';
  document.body.appendChild(drawer);
  var pinned = false, hideT = 0, lastTerm = null;
  function openDrawer(term, pin) {
    var data; try { data = JSON.parse(term.getAttribute('data-variants')); } catch (e) { return; }
    var ul = $('ul', drawer); ul.innerHTML = '';
    data.forEach(function (v, i) {
      var li = document.createElement('li'); li.textContent = v;
      if (i === 0 && /[\u0980-\u09FF]/.test(v)) li.className = 'bn';
      ul.appendChild(li);
    });
    $('.dn', drawer).textContent = term.getAttribute('data-note') || '';
    drawer.classList.add('open'); lastTerm = term; clearTimeout(hideT);
    if (pin) pinned = true;
  }
  function closeDrawer() { drawer.classList.remove('open'); pinned = false; }
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('.name-term');
    if (t && !pinned) openDrawer(t, false);
  });
  document.addEventListener('mouseout', function (e) {
    var t = e.target.closest && e.target.closest('.name-term');
    if (t && !pinned) { hideT = setTimeout(function () { if (!pinned) closeDrawer(); }, 350); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.name-term');
    if (t) {
      if (t.tagName === 'A') { return; }
      e.preventDefault();
      if (pinned && lastTerm === t) closeDrawer(); else openDrawer(t, true);
    } else if (!e.target.closest('.drawer')) { closeDrawer(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
  $('.close', drawer).addEventListener('click', closeDrawer);
  // links styled as names: open the drawer on keyboard focus, tap on touch shows drawer once
  $$('a.name-term').forEach(function (a) {
    a.addEventListener('focus', function () { if (!pinned) openDrawer(a, false); });
  });

})();
