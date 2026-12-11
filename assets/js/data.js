/* ==========================================================
   Haunting Her: settings you can edit
   ========================================================== */
window.HH_CONFIG = {
  /* ---- Nishir Dak "Call my name" ----
     Default (no key needed): the typed name is spoken by a voice generated on the visitor's
     device (assets/js/mespeak-bundle.js, a whispered eSpeak voice). Nothing is sent anywhere.
     It pronounces Latin-letter names; names in Bengali script show as a caption with the
     recorded sample voice.
     For a more natural voice, fill in ONE of the following (it takes priority over the default):
       A) apiKey + voiceId  (testing on your own computer only: the key is visible in the page)
       B) proxyUrl          (for the live site: your own small server holds the key and
                             returns audio for  POST {"text": "Name..."} )                  */
  tts: {
    provider: "elevenlabs",
    apiKey: "",          // paste an ElevenLabs TEST key here to try it locally
    voiceId: "",         // an ElevenLabs female voice id (low, breathy, slow)
    modelId: "eleven_multilingual_v2",
    proxyUrl: ""         // e.g. "https://your-worker.example.workers.dev/call"
  },
  /* ---- Audio balance (Web Audio gain nodes; HTML audio.volume is not used) ---- */
  mix: {
    ambience: 0.12,        // night bed level
    ambienceDucked: 0.04,  // bed level while the voice plays
    calls: [0.5, 0.75, 1.0] // voice gain for call 1, 2, 3 (each nearer than the last)
  }
};
