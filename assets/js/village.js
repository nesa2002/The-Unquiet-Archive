/* Map page: "The imagined village".
   Pins are this archive's analytic placement of each documented setting (percent of the image). */
(function () {
  'use strict';
  var F = [
    { id: 'petni', bn: 'পেত্নী', en: 'Petni', type: 'Ghost', pos: [[33, 36]],
      where: 'The tamarind tree beside the pond.',
      note: 'She is tied to a tree at the water’s edge, and she craves fish. Compare Shakchunni, who has a different tree.',
      src: 'Documented setting: Day (1883) and Mitra Majumder (1907). Add edition and page.' },
    { id: 'shak', bn: 'শাঁকচুন্নি', en: 'Shakchunni', type: 'Ghost', pos: [[83, 34]],
      where: 'The sheora tree.',
      note: 'A tree figure like Petni, but on her own tree, apart from the pond. The tree species is what separates the two on this map.',
      src: 'Documented setting: Day (1883) and Mitra Majumder (1907). Add edition and page.' },
    { id: 'sheekol', bn: 'শেকল বুড়ি', en: 'Sheekol Buri', type: 'Water spirit', pos: [[60, 47], [84, 84]],
      where: 'In the water: the pond, and by extension the river.',
      note: 'The only figure who lives inside water rather than beside it. The second pin marks the river as another water body; the sources name only “a water body”.',
      src: 'Documented setting: a water body. Name the pond or river in your source and add page.' },
    { id: 'daini', bn: 'ডাইনি', en: 'Daini', type: 'Witch, a living woman', pos: [[17, 43]],
      where: 'An ordinary village house.',
      note: 'The only figure placed inside the domestic space, and the only one who is a living woman. Her power is among neighbours, not out in the dark.',
      src: 'Documented setting: Day (1883) and Mitra Majumder (1907). Add edition and page.' },
    { id: 'prapti', bn: 'প্রাপ্তি', en: 'Prapti', type: 'Ghost', drift: true,
      where: 'No place. The pin drifts.',
      note: 'No source I found gives her a location. She could be anywhere, so she is not fixed to any building, tree or water.',
      src: 'No documented setting. The gap is the finding.' },
    { id: 'nishi', bn: 'নিশির ডাক', en: 'Nishir Dak', type: 'Boundary case: a calling, not a figure', night: true,
      where: 'Anywhere in the village, but only at night.',
      note: 'Defined by the hour, not the place. Switch to night and watch the voice come from different spots, never the same twice.',
      src: 'No fixed place. Oral and popular attestation; no primary passage confirmed.' }
  ];
  var stage = document.getElementById('v-stage'), chips = document.getElementById('v-chips'),
      panel = document.getElementById('v-panel'), nbtn = document.getElementById('v-night');
  if (!stage || !chips || !panel || !nbtn) return;
  var timer = null;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  F.forEach(function (f) {
    var c = document.createElement('button');
    c.className = 'v-chip'; c.type = 'button'; c.setAttribute('aria-pressed', 'false');
    c.dataset.id = f.id; c.textContent = f.en;
    c.addEventListener('click', function () { sel(f.id); });
    chips.appendChild(c);
    if (f.night) return;
    (f.pos || [[0, 0]]).forEach(function (p, i) {
      var b = document.createElement('button');
      b.className = 'v-pin' + (i ? ' sec' : '') + (f.drift ? ' drift' : '');
      b.type = 'button'; b.dataset.id = f.id; b.textContent = f.en;
      b.setAttribute('aria-label', f.en + ': ' + f.where); b.setAttribute('aria-pressed', 'false');
      if (!f.drift) { b.style.left = p[0] + '%'; b.style.top = p[1] + '%'; }
      b.addEventListener('click', function () { sel(f.id); });
      stage.appendChild(b);
    });
  });

  function sel(id) {
    var f = F.filter(function (x) { return x.id === id; })[0];
    Array.prototype.forEach.call(document.querySelectorAll('#v-chips [data-id], #v-stage [data-id]'), function (e) {
      e.setAttribute('aria-pressed', e.dataset.id === id ? 'true' : 'false');
    });
    panel.className = 'layer ' + (f.night ? 'layer-creative' : 'layer-evidence');
    panel.innerHTML = '<h3 style="margin-top:0">' + f.en + ' <span class="bn">' + f.bn + '</span></h3>' +
      '<p class="caption" style="margin-top:-.4rem">' + f.type + '</p>' +
      '<p><strong style="color:var(--' + (f.night ? 'aleya' : 'turmeric') + ')">Where she is found.</strong> ' + f.where + '</p>' +
      '<p><strong style="color:var(--' + (f.night ? 'aleya' : 'turmeric') + ')">What the map shows.</strong> ' + f.note + '</p>' +
      '<p style="margin:0"><span class="badge ' + (f.night ? 'oral' : 'verify') + '" style="white-space:normal">' + f.src + '</span></p>';
    if (f.night && !stage.classList.contains('night')) setNight(true);
  }
  function ripple() {
    var r = document.createElement('div');
    r.className = 'v-ripple';
    r.style.left = (10 + Math.random() * 80) + '%'; r.style.top = (25 + Math.random() * 60) + '%';
    stage.appendChild(r); setTimeout(function () { r.remove(); }, 3300);
  }
  function setNight(on) {
    stage.classList.toggle('night', on);
    nbtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    nbtn.textContent = on ? 'Switch to day' : 'Switch to night';
    clearInterval(timer);
    if (on && !reduced) { ripple(); timer = setInterval(ripple, 3800); }
  }
  nbtn.addEventListener('click', function () { setNight(!stage.classList.contains('night')); });
  stage.addEventListener('pointermove', function (e) {
    var r = stage.getBoundingClientRect();
    stage.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    stage.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
  sel('petni');
})();
