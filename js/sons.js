/* Sons synthétisés : aucun fichier audio à charger. */
window.SONS = (() => {
  let ctx = null, actif = true, sortie = null;
  function pret() {
    if (!actif) return null;
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); sortie = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = .55; sortie.connect(g); g.connect(ctx.destination); }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    } catch (e) { return null; }
  }
  function note(f, t, d, type = "triangle", v = .3, vers) {
    const c = pret(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, a); if (vers) o.frequency.exponentialRampToValueAtTime(vers, a + d);
    g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(v, a + .012); g.gain.exponentialRampToValueAtTime(.0001, a + d);
    o.connect(g); g.connect(sortie); o.start(a); o.stop(a + d + .03);
  }
  function choc(t, d, f, v) {
    const c = pret(); if (!c) return; const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; q.type = "bandpass"; q.frequency.value = f; q.Q.value = 1.2; g.gain.value = v;
    s.connect(q); q.connect(g); g.connect(sortie); s.start(c.currentTime + t);
  }
  const GAMME = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319];
  return {
    regler(v) { actif = v; }, reveiller: pret,
    clic() { note(520, 0, .06, "square", .06); },
    rebond(f) { choc(0, .09, 1500 + f * 900, .9); note(170 + f * 50, 0, .07, "sine", .3); },
    pas(i) { note(GAMME[i % GAMME.length], 0, .11, "triangle", .22); },
    recul(i) { note(420 * Math.pow(.88, i), 0, .16, "sawtooth", .1, 300 * Math.pow(.88, i)); },
    envol() { note(220, 0, .55, "sine", .25, 900); note(330, .08, .5, "triangle", .12, 1200); },
    carte() { choc(0, .16, 3200, .5); note(700, .1, .08, "triangle", .12); },
    tour() { note(392, 0, .1, "triangle", .2); note(587, .09, .18, "triangle", .22); },
    juste() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .08, .22, "triangle", .26)); },
    faux() { note(233, 0, .22, "sawtooth", .15, 196); note(175, .2, .45, "sawtooth", .16, 110); },
    speciale() { [392, 494, 587, 740].forEach((f, i) => note(f, i * .06, .3, "square", .07)); },
    tic(v) { note(v ? 1200 : 900, 0, .04, "square", .06); },
    buzz() { note(140, 0, .3, "sawtooth", .25); note(210, 0, .3, "square", .1); },
    seisme() { for (let i = 0; i < 7; i++) choc(i * .09, .2, 120 + (i % 3) * 60, 1.4); },
    finale() { [196, 196, 196, 311].forEach((f, i) => { note(f, i * .2, i === 3 ? 1 : .17, "sawtooth", .14); note(f * 1.5, i * .2, i === 3 ? 1 : .17, "triangle", .14); }); },
    victoire() { [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => { const t = [0, .13, .26, .4, .62, .84, .97, 1.12][i]; note(f, t, i === 7 ? 1.1 : .24, "triangle", .28); note(f / 2, t, i === 7 ? 1.1 : .24, "sawtooth", .08); }); },
  };
})();
