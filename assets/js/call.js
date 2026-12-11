/* Nishir Dak: "Call my name"
   Creative interpretation, not the folkloric record.

   Audio balance (Web Audio API gain nodes; HTMLMediaElement.volume is NOT used, because iOS ignores it):
     ambience gain node  ~0.12, ducked to ~0.04 while the voice plays, then faded back
     voice gain node     1.0 scale; call 1 / 2 / 3 at 0.5 / 0.75 / 1.0 (each nearer than the last)
   Settings live in assets/js/data.js (HH_CONFIG.mix, HH_CONFIG.tts). */
(function () {
  'use strict';
  var stage = document.getElementById('call-stage');
  if (!stage) return;

  var cfg = window.HH_CONFIG || {};
  var tts = cfg.tts || {};
  var mix = { ambience: 0.12, ambienceDucked: 0.04, calls: [0.5, 0.75, 1.0] };
  var u = cfg.mix || {};
  if (typeof u.ambience === 'number') mix.ambience = u.ambience;
  if (typeof u.ambienceDucked === 'number') mix.ambienceDucked = u.ambienceDucked;
  if (u.calls && u.calls.length === 3) mix.calls = u.calls.slice();

  var $ = function (s) { return document.querySelector(s); };
  var form = $('#call-form'), input = $('#call-name'), callBtn = $('#call-btn'),
      caption = $('#call-caption'), dist = $('#call-dist'),
      answerBtn = $('#call-answer'), muteBtn = $('#call-mute'), stopBtn = $('#call-stop'),
      ttsNote = $('#call-tts-note'), sampleNote = $('#call-sample-note'),
      cLocked = $('#culture-locked'), cBody = $('#culture-body'), cOpen = $('#culture-open');

  /* how each call is heard: far, nearer, right beside the listener */
  var DIST = [
    { label: 'from far away',     lp: 1500, wet: 0.55, echo: 0.30, pan: -0.40, rate: 0.96 },
    { label: 'nearer',            lp: 3300, wet: 0.32, echo: 0.16, pan: 0.25,  rate: 0.98 },
    { label: 'right beside you',  lp: 9000, wet: 0.16, echo: 0.06, pan: 0.0,   rate: 1.0 }
  ];
  var FIRST_CALL_MS = 3200, PAUSE_MS = 4800, ANSWER_DELAY_MS = 1800;

  var ctx = null, g = null;          // audio context, node graph
  var bufs = null;                   // decoded buffers
  var timers = [], active = [], bedSrc = null, windSrc = null, lfo = null;
  var running = false, muted = false, token = 0, mode = 'sample';   // mode: 'cloud' | 'offline' | 'sample'

  /* ---------- helpers ---------- */
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function cleanName(s) { return (s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 40); }
  function canTTS() { return !!(tts.proxyUrl || (tts.apiKey && tts.voiceId)); }
  function dataUriToBuffer(uri) {
    var b = atob(uri.split(',')[1]), u8 = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
    return u8.buffer;
  }
  function decode(ab) {
    return new Promise(function (res, rej) {
      var p = ctx.decodeAudioData(ab, res, rej);   // callback form for older Safari
      if (p && p.then) p.then(res, rej);
    });
  }
  function makeIR(c) {                              // soft, dark, night-air reverb tail
    var len = Math.floor(c.sampleRate * 2.8), ir = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch), last = 0;
      for (var i = 0; i < len; i++) {
        var n = Math.random() * 2 - 1;
        last = last + 0.12 * (n - last);            // one-pole low-pass: darker tail
        d[i] = last * Math.pow(1 - i / len, 3.2);
      }
    }
    return ir;
  }
  function noiseBuf(c, secs) {
    var b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  /* ---------- audio graph ---------- */
  function ensureAudio() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return false;
    if (!ctx) {
      ctx = new C();
      var master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
      master.connect(comp); comp.connect(ctx.destination);

      var amb = ctx.createGain(); amb.gain.value = 0; amb.connect(master);        // AMBIENCE gain node

      var voice = ctx.createGain(); voice.gain.value = 0;                          // VOICE gain node
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = 0.5;
      var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      var post = ctx.createGain();
      voice.connect(lp); if (pan) { lp.connect(pan); pan.connect(post); } else { lp.connect(post); }
      var dry = ctx.createGain(); dry.gain.value = 1; post.connect(dry); dry.connect(master);
      var conv = ctx.createConvolver(); conv.buffer = makeIR(ctx);
      var wet = ctx.createGain(); wet.gain.value = 0.3; post.connect(conv); conv.connect(wet); wet.connect(master);
      var dly = ctx.createDelay(1.5); dly.delayTime.value = 0.42;
      var dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1500;
      var fb = ctx.createGain(); fb.gain.value = 0.32;
      var echo = ctx.createGain(); echo.gain.value = 0.15;
      post.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(echo); echo.connect(master);

      g = { master: master, amb: amb, voice: voice, lp: lp, pan: pan, wet: wet, echo: echo };
      window.HH_debug = function () {
        return { ambience: amb.gain.value, voice: voice.gain.value, master: master.gain.value, state: ctx.state };
      };
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function loadSample() {
    if (bufs) return Promise.resolve(bufs);
    var A = window.HH_AUDIO;
    if (!A) return Promise.reject(new Error('audio-data.js missing'));
    return Promise.all([decode(dataUriToBuffer(A.bed))].concat(A.calls.map(function (c) { return decode(dataUriToBuffer(c)); })))
      .then(function (arr) { bufs = { bed: arr[0], calls: arr.slice(1) }; return bufs; });
  }

  function fetchTTS(name) {
    var text = name + '…';
    var req;
    if (tts.proxyUrl) {
      req = fetch(tts.proxyUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text }) });
    } else {
      req = fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(tts.voiceId) + '?output_format=mp3_44100_128', {
        method: 'POST',
        headers: { 'xi-api-key': tts.apiKey, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
        body: JSON.stringify({ text: text, model_id: tts.modelId || 'eleven_multilingual_v2',
          voice_settings: { stability: 0.35, similarity_boost: 0.7, style: 0.35, use_speaker_boost: false } })
      });
    }
    return req.then(function (r) { if (!r.ok) throw new Error('tts ' + r.status); return r.arrayBuffer(); }).then(decode);
  }

  /* Offline voice: the typed name is synthesised on the visitor's device (eSpeak via meSpeak, whispered),
     then goes through the same gain nodes, echo and reverb as every other voice. Nothing is sent anywhere. */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = rej; document.head.appendChild(el);
    });
  }
  function normalise(buf) {
    var peak = 0, ch, i, d;
    for (ch = 0; ch < buf.numberOfChannels; ch++) { d = buf.getChannelData(ch); for (i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i])); }
    if (peak > 0) for (ch = 0; ch < buf.numberOfChannels; ch++) { d = buf.getChannelData(ch); for (i = 0; i < d.length; i++) d[i] = d[i] / peak * 0.9; }
    return buf;
  }
  function offlineVoice(name) {
    // A female whisper: a breathy whispered layer (carries the "ghost") under a quiet voiced female layer
    // (about 225 Hz, carries the "she"). Same text and speed, so the two layers line up.
    var p = window.HH_meSpeak ? Promise.resolve() : loadScript('assets/js/mespeak-bundle.js');
    return p.then(function () {
      var M = window.HH_meSpeak;
      var whisper = M.speak(name, { rawdata: true, variant: 'whisperf', pitch: 70, speed: 80, amplitude: 100, wordgap: 0 });
      var voiced = M.speak(name, { rawdata: true, variant: 'f2', pitch: 80, speed: 80, amplitude: 100, wordgap: 0 });
      if (!whisper || !voiced) throw new Error('no audio');
      return Promise.all([decode(whisper), decode(voiced)]);
    }).then(function (pair) {
      var w = normalise(pair[0]), v = normalise(pair[1]);
      var len = Math.max(w.length, v.length);
      var out = ctx.createBuffer(1, len, w.sampleRate), o = out.getChannelData(0);
      var wd = w.getChannelData(0), vd = v.getChannelData(0), i;
      for (i = 0; i < len; i++) o[i] = (i < wd.length ? wd[i] * 0.85 : 0) + (i < vd.length ? vd[i] * 0.5 : 0);
      return normalise(out);
    });
  }

  function startAmbience() {
    var t = ctx.currentTime;
    bedSrc = ctx.createBufferSource(); bedSrc.buffer = bufs.bed; bedSrc.loop = true; bedSrc.connect(g.amb); bedSrc.start(t);
    // a little wind under the bed (shares the ambience gain node, so it ducks with it)
    windSrc = ctx.createBufferSource(); windSrc.buffer = noiseBuf(ctx, 3); windSrc.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
    var wg = ctx.createGain(); wg.gain.value = 0.10;
    lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
    var lg = ctx.createGain(); lg.gain.value = 0.06; lfo.connect(lg); lg.connect(wg.gain);
    windSrc.connect(bp); bp.connect(wg); wg.connect(g.amb); windSrc.start(t); lfo.start(t);
    g.amb.gain.cancelScheduledValues(t);
    g.amb.gain.setValueAtTime(0, t);
    g.amb.gain.setTargetAtTime(mix.ambience, t, 0.8);             // fade in to ~0.12
  }
  function stopAmbience(fadeSecs) {
    if (!ctx || !g) return;
    var t = ctx.currentTime;
    g.amb.gain.cancelScheduledValues(t);
    g.amb.gain.setTargetAtTime(0, t, fadeSecs / 3);
    var b = bedSrc, w = windSrc, l = lfo;
    bedSrc = windSrc = lfo = null;
    setTimeout(function () { [b, w, l].forEach(function (s) { try { if (s) s.stop(); } catch (e) {} }); }, fadeSecs * 1000 + 200);
  }

  /* one call: voice gain 0.5 / 0.75 / 1.0, ambience ducked while it plays, then faded back */
  function playCall(i, buf) {
    var d = DIST[i], t = ctx.currentTime + 0.08;
    g.voice.gain.cancelScheduledValues(t);
    g.voice.gain.setValueAtTime(mix.calls[i], t);
    g.lp.frequency.setValueAtTime(d.lp, t);
    g.wet.gain.setValueAtTime(d.wet, t);
    g.echo.gain.setValueAtTime(d.echo, t);
    if (g.pan) g.pan.pan.setValueAtTime(d.pan, t);

    g.amb.gain.cancelScheduledValues(t);
    g.amb.gain.setTargetAtTime(mix.ambienceDucked, ctx.currentTime, 0.12);       // duck to ~0.04

    var s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = d.rate; s.connect(g.voice);
    s.start(t); active.push(s);
    var dur = buf.duration / d.rate;
    var back = t + dur + 0.35;                                                    // after the voice (and its first echo)
    g.amb.gain.setTargetAtTime(mix.ambience, back, 0.9);                          // fade back to ~0.12
    return dur;
  }

  /* ---------- the call sequence ---------- */
  function setCaption(name, i) {
    caption.textContent = 'Nishi calls: ' + name + '…';
    dist.textContent = '(' + DIST[i].label + ')';
  }

  function begin(name) {
    var my = ++token;
    running = true; mode = 'sample';
    callBtn.disabled = true; input.disabled = true;
    answerBtn.hidden = true; stopBtn.hidden = false;
    sampleNote.hidden = true; ttsNote.textContent = '';
    caption.textContent = 'The night is quiet…'; dist.textContent = '';

    var audioOK = ensureAudio();                 // created inside the click: required on iOS
    var ready;
    if (!audioOK) {
      ready = Promise.resolve(null);
    } else {
      ready = loadSample().then(function () {
        if (!canTTS()) return null;
        return fetchTTS(name).then(function (b) { mode = 'cloud'; return b; }).catch(function () { return null; });
      }).then(function (b) {
        if (b) return b;
        if (/[^\u0000-\u024f]/.test(name)) return null;      // Bengali script etc.: caption only (see note)
        return offlineVoice(name).then(function (v) { mode = 'offline'; return v; }).catch(function () { return null; });
      }).catch(function () { return null; });
    }
    var t0 = Date.now();
    ready.then(function (nameBuf) {
      if (my !== token) return;
      if (audioOK && bufs) {
        startAmbience();
        if (mode === 'cloud') ttsNote.textContent = ' It is sent to the voice service only to make the sound.';
        else {
          sampleNote.textContent = mode === 'offline'
            ? 'This voice is generated on your device, so some names may be pronounced imperfectly.'
            : 'This preview uses a recorded voice that does not say your name aloud; your name appears as a caption.';
          sampleNote.hidden = false;
        }
      }
      var wait = Math.max(0, FIRST_CALL_MS - (Date.now() - t0));
      var at = wait;
      for (var i = 0; i < 3; i++) (function (i) {
        later(function () {
          if (my !== token) return;
          setCaption(name, i);
          var dur = 2.0;
          if (audioOK && bufs) dur = playCall(i, nameBuf || bufs.calls[i]);
          later(function () { if (my === token && i < 2) { caption.textContent = 'Silence…'; dist.textContent = ''; } }, dur * 1000 + 600);
          if (i === 2) later(function () {
            if (my !== token) return;
            answerBtn.hidden = false;
            try { answerBtn.focus({ preventScroll: false }); } catch (e) { answerBtn.focus(); }
          }, dur * 1000 + ANSWER_DELAY_MS);
        }, at);
        var d = (audioOK && bufs) ? ((nameBuf ? nameBuf.duration : bufs.calls[i].duration) / DIST[i].rate) : 2.0;
        at += d * 1000 + PAUSE_MS;
      })(i);
    });
  }

  function endCall(fade) {
    token++;                                     // cancels pending steps
    clearTimers();
    active.forEach(function (s) { try { s.stop(); } catch (e) {} }); active = [];
    stopAmbience(fade || 0.5);
    running = false;
    callBtn.disabled = false; input.disabled = false;
    stopBtn.hidden = true;
  }
  function resetUI() {
    answerBtn.hidden = true; caption.textContent = ''; dist.textContent = '';
    sampleNote.hidden = true; ttsNote.textContent = '';
  }
  function unlockCulture() {
    if (!cBody || !cBody.hidden) return;
    cLocked.hidden = true; cBody.hidden = false;
    var sec = document.getElementById('culture');
    if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- events ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (running) return;
    var name = cleanName(input.value);
    if (!name) { caption.textContent = 'Write your name first.'; dist.textContent = ''; input.focus(); return; }
    begin(name);
  });
  answerBtn.addEventListener('click', function () {
    endCall(2.0);
    caption.textContent = 'You answered after the third call.'; dist.textContent = '';
    answerBtn.hidden = true;
    unlockCulture();
  });
  stopBtn.addEventListener('click', function () { endCall(0.8); resetUI(); });
  muteBtn.addEventListener('click', function () {
    muted = !muted;
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteBtn.textContent = muted ? 'Sound: off' : 'Sound: on';
    if (ctx && g) g.master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
  });
  if (cOpen) cOpen.addEventListener('click', unlockCulture);
  window.addEventListener('pagehide', function () { endCall(0.1); });

  window.HH_stopCall = function () { if (running) { endCall(0.5); resetUI(); } };
})();
