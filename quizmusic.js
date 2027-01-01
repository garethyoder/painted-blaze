"use strict";
// The music of the trail quiz. It is made here, note by note, so there is no sound file and nobody else's tune.
{
  const Sound = window.AudioContext ?? window.webkitAudioContext;
  let ctx = null, out = null, timer = null, next = 0, step = 0, fast = false;
  // A walking tune in C: eight notes to a chord, over C, G, A minor and F, and then with a second melody.
  const CHORDS = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]]];
  const TUNES = [
    [72, 0, 76, 79, 0, 76, 74, 0, 71, 0, 74, 79, 0, 74, 72, 0, 69, 0, 72, 76, 0, 81, 79, 76, 77, 0, 76, 72, 0, 74, 0, 0],
    [79, 76, 0, 72, 74, 76, 0, 0, 79, 74, 0, 71, 72, 74, 0, 0, 81, 76, 0, 72, 74, 76, 0, 79, 77, 81, 0, 79, 76, 74, 72, 0],
  ];
  const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

  function tone(note, at, long, kind, loud) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = kind;
    o.frequency.value = pitch(note);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.05);
  }
  // A short burst of noise, like a step on gravel.
  let gravel = null;
  function brush(at, loud) {
    if (!gravel) {
      gravel = ctx.createBuffer(1, ctx.sampleRate / 10, ctx.sampleRate);
      const data = gravel.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    const s = ctx.createBufferSource(), high = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = gravel;
    high.type = "highpass";
    high.frequency.value = 3000;
    g.gain.value = loud;
    s.connect(high).connect(g).connect(out);
    s.start(at);
  }

  function play() {
    // A little ahead of the clock, so that a busy page does not make it stumble.
    while (next < ctx.currentTime + 0.25) {
      const bar = Math.floor(step / 8), [bass, chord] = CHORDS[bar % 4], beat = step % 8, tune = TUNES[Math.floor(bar / 4) % 2];
      if (beat % 4 === 0) tone(bass, next, 0.4, "triangle", 0.5);
      if (beat % 4 === 2) tone(bass + 7, next, 0.3, "triangle", 0.35);
      if (beat % 2 === 1) for (const note of chord) tone(note, next, 0.16, "triangle", 0.09);
      const note = tune[step % 32];
      if (note) tone(note, next, 0.3, "square", 0.07);
      brush(next, beat % 2 ? 0.1 : 0.22);
      next += fast ? 0.19 : 0.26;
      step++;
    }
  }

  window.quizMusic = {
    // Browsers only let a page make sound after a tap, so this is called from one.
    start() {
      if (!Sound) return;
      if (!ctx) { ctx = new Sound(); out = ctx.createGain(); out.gain.value = 0.25; out.connect(ctx.destination); }
      ctx.resume();
      if (timer) return;
      next = ctx.currentTime + 0.05;
      step = 0;
      fast = false;
      timer = setInterval(play, 60);
    },
    stop() { clearInterval(timer); timer = null; },
    hurry(yes) { fast = yes; },
    cheer(right) {
      if (!ctx) return;
      const at = ctx.currentTime + 0.02;
      if (right) [72, 76, 79, 84].forEach((note, i) => tone(note, at + i * 0.08, 0.3, "triangle", 0.6));
      else [55, 50].forEach((note, i) => tone(note, at + i * 0.18, 0.35, "sawtooth", 0.25));
    },
  };
}
