HAUNTING HER: static website
Open index.html in a browser. Fonts need internet; everything else works offline.

PAGES
  index, how-to-read, figures, petni, shakchunni, sheekol-buri, prapti, daini, nishir-dak,
  compare, map (imagined village + spaces), methods, ethics, references

NISHIR DAK "CALL MY NAME"  (assets/js/call.js, assets/js/audio-data.js, assets/js/data.js)
  Audio is built with the Web Audio API: one gain node for the night ambience (0.12, ducked to 0.04
  while the voice plays, then faded back) and one for the voice (0.5, 0.75, 1.0 for calls 1, 2, 3).
  audio.volume is not used, so iOS follows the same mix.
  With no key, the typed name is spoken by an on-device whispered voice (assets/js/mespeak-bundle.js);
  nothing is sent anywhere. Names in Bengali script appear as a caption with the recorded sample voice.
  For a more natural voice, open assets/js/data.js and fill in tts.apiKey + tts.voiceId
  (an ElevenLabs TEST key, local use only) or tts.proxyUrl (live site; your server keeps the key).
  Never publish a real key inside data.js: anyone can read it.

MEDIA
  assets/video/*.mp4 (home + one per figure), assets/img/*.jpg (posters), assets/img/imagined-village.jpg (map),
  assets/audio/sample-nishir-dak.mp3 (original sample, kept for reference).
