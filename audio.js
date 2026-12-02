// Num Rush — music and sound effects, synthesized with Web Audio (no audio files).
// Sound.unlock() must be called from a user gesture (the Play button) before anything plays.
window.Sound = (() => {
  'use strict';

  const PREFS_KEY = 'numrush.sound';
  let prefs = { music: true, sfx: true };
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) { /* storage blocked: use defaults */ }
  const savePrefs = () => {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
  };

  let ctx = null;
  let master, musicBus, sfxBus, delay;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = prefs.music ? 1 : 0;
    // Soft lowpass + feedback echo keep the music in the background.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    musicBus.connect(lp);
    lp.connect(master);
    lp.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = prefs.sfx ? 1 : 0;
    sfxBus.connect(master);
  }

  function unlock() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  // One enveloped oscillator note.
  function tone(bus, { freq, type = 'sine', at = 0, dur = 0.2, vol = 0.2, attack = 0.005, release = null, slideTo = null, detune = 0 }) {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    o.detune.value = detune;
    const rel = release ?? dur;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.01, rel));
    o.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + rel + 0.05);
  }

  let noiseBuf = null;
  function noise(bus, { at = 0, dur = 0.1, vol = 0.2, freq = 1200, q = 1, type = 'bandpass' }) {
    if (!ctx) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ---------- Sound effects ----------
  const SFX = {
    // card leaves the hand
    card: () => {
      noise(sfxBus, { dur: 0.12, vol: 0.18, freq: 2400, q: 0.8 });
      tone(sfxBus, { freq: 520, slideTo: 880, type: 'triangle', dur: 0.08, vol: 0.06 });
    },
    // the number goes down: a soft thud
    hitDown: () => {
      tone(sfxBus, { freq: 220, slideTo: 70, type: 'sine', dur: 0.22, vol: 0.35 });
      noise(sfxBus, { dur: 0.06, vol: 0.2, freq: 900, q: 1.2 });
    },
    // the number goes up: a rising zip
    hitUp: () => {
      tone(sfxBus, { freq: 260, slideTo: 620, type: 'triangle', dur: 0.18, vol: 0.18 });
      noise(sfxBus, { dur: 0.05, vol: 0.12, freq: 3000, q: 2 });
    },
    // exactly zero
    zero: () => {
      [72, 76, 79, 84].forEach((n, i) => tone(sfxBus, { freq: midi(n), type: 'triangle', at: i * 0.07, dur: 0.35, vol: 0.16 }));
      tone(sfxBus, { freq: midi(96), type: 'sine', at: 0.28, dur: 0.6, vol: 0.06 });
    },
    // illegal move
    error: () => {
      tone(sfxBus, { freq: 150, type: 'square', dur: 0.08, vol: 0.07 });
      tone(sfxBus, { freq: 120, type: 'square', at: 0.1, dur: 0.12, vol: 0.07 });
    },
    // selecting a card
    tick: () => tone(sfxBus, { freq: 1200, type: 'sine', dur: 0.04, vol: 0.05 }),
    // one damage orb lands; i = orb index so the pitch steps down
    orb: (i = 0) => tone(sfxBus, { freq: Math.max(180, 700 - i * 22), type: 'sine', dur: 0.07, vol: 0.09 }),
    // all orbs landed
    hurt: () => {
      tone(sfxBus, { freq: 140, slideTo: 45, type: 'sawtooth', dur: 0.35, vol: 0.12 });
      noise(sfxBus, { dur: 0.3, vol: 0.25, freq: 400, q: 0.7, type: 'lowpass' });
    },
    // the leftover number breaks apart
    shatter: () => noise(sfxBus, { dur: 0.35, vol: 0.22, freq: 1800, q: 0.6 }),
    coin: () => {
      tone(sfxBus, { freq: midi(88), type: 'square', dur: 0.08, vol: 0.05 });
      tone(sfxBus, { freq: midi(93), type: 'square', at: 0.08, dur: 0.22, vol: 0.05 });
    },
    // marker sliding along the stage path
    whoosh: () => noise(sfxBus, { dur: 0.6, vol: 0.12, freq: 700, q: 0.5 }),
    step: () => tone(sfxBus, { freq: midi(79), type: 'triangle', dur: 0.15, vol: 0.1 }),
    boss: () => {
      tone(sfxBus, { freq: 55, type: 'sawtooth', dur: 1.2, vol: 0.14, attack: 0.2 });
      tone(sfxBus, { freq: 58, type: 'sawtooth', dur: 1.2, vol: 0.1, attack: 0.2 });
    },
    gameOver: () => [67, 63, 60, 55].forEach((n, i) => tone(sfxBus, { freq: midi(n), type: 'triangle', at: i * 0.22, dur: 0.4, vol: 0.14 })),
    click: () => tone(sfxBus, { freq: 660, type: 'triangle', dur: 0.05, vol: 0.06 }),
    // BUILD_28 D2: a chain of five or more: two quick rising notes and a short snap
    chain: () => {
      tone(sfxBus, { freq: midi(84), type: 'square', dur: 0.07, vol: 0.07 });
      tone(sfxBus, { freq: midi(91), type: 'triangle', at: 0.06, dur: 0.16, vol: 0.13 });
      noise(sfxBus, { dur: 0.05, vol: 0.1, freq: 3200, q: 2 });
    },
  };

  function play(name, ...args) {
    if (!ctx || !prefs.sfx || !SFX[name]) return;
    SFX[name](...args);
  }

  // ---------- Background music ----------
  // A slow, soft loop: pad chords (Am F C G), a sine bass and a sparse pentatonic pluck.
  const BPM = 76;
  const EIGHTH = 60 / BPM / 2;
  const CHORDS = [
    [57, 60, 64], // Am
    [53, 57, 60], // F
    [48, 52, 55], // C
    [55, 59, 62], // G
  ];
  const PENTA = [69, 72, 74, 76, 79, 81];
  let musicTimer = null;
  let nextTime = 0;
  let step = 0;

  function scheduleStep(t) {
    const at = t - ctx.currentTime;
    const chord = CHORDS[Math.floor(step / 16) % CHORDS.length];
    if (step % 16 === 0) {
      const len = EIGHTH * 16;
      chord.forEach((n) => {
        tone(musicBus, { freq: midi(n), type: 'triangle', at, dur: len, release: len + 0.8, vol: 0.035, attack: 1.2, detune: -6 });
        tone(musicBus, { freq: midi(n), type: 'sine', at, dur: len, release: len + 0.8, vol: 0.035, attack: 1.2, detune: 6 });
      });
      tone(musicBus, { freq: midi(chord[0] - 12), type: 'sine', at, dur: EIGHTH * 6, vol: 0.09, attack: 0.05 });
    }
    if (step % 16 === 8) tone(musicBus, { freq: midi(chord[0] - 12), type: 'sine', at, dur: EIGHTH * 5, vol: 0.06, attack: 0.05 });
    // Sparse plucks: about half the off-beats, never two in a row.
    if (step % 2 === 1 && Math.random() < 0.45) {
      const n = PENTA[Math.floor(Math.random() * PENTA.length)];
      tone(musicBus, { freq: midi(n), type: 'sine', at, dur: 0.5, vol: 0.05, attack: 0.01 });
    }
  }

  function musicLoop() {
    while (nextTime < ctx.currentTime + 0.6) {
      scheduleStep(nextTime);
      nextTime += EIGHTH;
      step++;
    }
  }

  function startMusic() {
    if (!ctx || musicTimer) return;
    nextTime = ctx.currentTime + 0.1;
    step = 0;
    musicTimer = setInterval(musicLoop, 120);
    musicLoop();
  }

  function setMusic(on) {
    prefs.music = on;
    savePrefs();
    if (musicBus) musicBus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.15);
  }
  function setSfx(on) {
    prefs.sfx = on;
    savePrefs();
    if (sfxBus) sfxBus.gain.value = on ? 1 : 0;
  }

  return {
    unlock,
    hold(on) { if (!ctx) return; if (on) ctx.suspend(); else if (ctx.state === 'suspended') ctx.resume(); },   // BUILD_19: the rotate screen or a hidden tab
    play,
    startMusic,
    setMusic,
    setSfx,
    get music() { return prefs.music; },
    get running() { return !!ctx && ctx.state === 'running'; },
    get sfx() { return prefs.sfx; },
  };
})();
