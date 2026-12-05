// Áudio 100% gerado por código (Web Audio API). Nenhum arquivo de som.
// O navegador só libera áudio depois de um clique/toque: chame unlock() num gesto do usuário.
const MUTE_KEY = 'pousolunar:mudo';

export function createAudio(storage) {
  let geloGain;
  let ctx = null, master, noiseBuf, engineFilter, engineGain, osc, oscGain, rcsGain;
  let muted = false;
  try { muted = storage?.getItem(MUTE_KEY) === '1'; } catch { /* sem storage */ }
  let lowFuel = false;
  let beepIn = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);

    // Ruído "marrom" (grave) em laço: base do ronco do motor e da explosão.
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass'; engineFilter.frequency.value = 150;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    src.connect(engineFilter).connect(engineGain).connect(master);
    src.start();

    osc = ctx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = 48;
    oscGain = ctx.createGain(); oscGain.gain.value = 0;
    osc.connect(oscGain).connect(master);
    osc.start();

    // Jatos de giro: chiado agudo (ruído branco filtrado), ligado enquanto a tecla de giro está apertada.
    const white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const w = white.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    const rs = ctx.createBufferSource();
    rs.buffer = white; rs.loop = true;
    const rcsFilter = ctx.createBiquadFilter();
    rcsFilter.type = 'bandpass'; rcsFilter.frequency.value = 3200; rcsFilter.Q.value = 0.7;
    rcsGain = ctx.createGain(); rcsGain.gain.value = 0;
    rs.connect(rcsFilter).connect(rcsGain).connect(master);
    rs.start();

    // Gelo de Europa: ronco grave do que se move lá embaixo (ruído filtrado e dois graves que "batem" entre si).
    // 70 a 190 Hz: alto-falante de celular quase não toca abaixo disso.
    geloGain = ctx.createGain(); geloGain.gain.value = 0;
    geloGain.connect(master);
    const mar = ctx.createBufferSource(); mar.buffer = noiseBuf; mar.loop = true;
    const marFiltro = ctx.createBiquadFilter(); marFiltro.type = 'lowpass'; marFiltro.frequency.value = 190;
    mar.connect(marFiltro).connect(geloGain);
    mar.start();
    for (const freq of [71, 76]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq; g.gain.value = 0.22;
      o.connect(g).connect(geloGain);
      o.start();
    }

    // Zumbido baixo da cabine (ventilação e equipamentos): dá vida ao silêncio da órbita.
    for (const [freq, vol] of [[58, 0.025], [87, 0.012]]) {
      const h = ctx.createOscillator(), hg = ctx.createGain();
      h.type = 'sine'; h.frequency.value = freq; hg.gain.value = vol;
      h.connect(hg).connect(master);
      h.start();
    }
    return ctx;
  }

  const tone = (freq, dur, vol, type = 'sine', delay = 0, toFreq = null) => {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  };

  const noiseBurst = (dur, vol, f0, f1) => {
    if (!ctx) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + dur + 0.05);
  };

  return {
    get muted() { return muted; },
    get ready() { return !!ctx; },

    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },

    // Ronco proporcional ao empuxo (0..1).
    setThrottle(t) {
      if (!ctx) return;
      const now = ctx.currentTime;
      engineGain.gain.setTargetAtTime(t * 0.55, now, 0.05);
      engineFilter.frequency.setTargetAtTime(150 + t * 900, now, 0.05);
      osc.frequency.setTargetAtTime(48 + t * 40, now, 0.05);
      oscGain.gain.setTargetAtTime(t * 0.07, now, 0.05);
    },

    // Chiado dos jatos de giro (0..1).
    setRcs(level) {
      if (!ctx) return;
      rcsGain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.02);
    },

    // Ronco sísmico (0..1), estalo do gelo (força 0..1) e o estrondo de quando ele acorda.
    setGelo(nivel) { if (ctx) geloGain.gain.setTargetAtTime(nivel * 0.7, ctx.currentTime, 0.15); },
    estalo(forca) {
      noiseBurst(0.3, 0.6 * forca, 2400, 150);
      tone(210, 0.28, 0.35 * forca, 'triangle', 0, 70);
    },
    estrondo() {
      noiseBurst(2.6, 1.0, 1100, 60);
      tone(120, 1.8, 0.7, 'sine', 0, 45);
      tone(260, 0.5, 0.35, 'sawtooth', 0.05, 80);
    },

    // Bipe curto dos avisos de altitude.
    ping() { tone(1175, 0.1, 0.12, 'sine'); },

    setLowFuel(on) { lowFuel = on; if (!on) beepIn = 0; },

    // Chamar a cada quadro: toca o bipe de combustível baixo a cada 0,7 s.
    update(dt) {
      if (!lowFuel || !ctx) return;
      beepIn -= dt;
      if (beepIn <= 0) { tone(1000, 0.12, 0.25, 'square'); beepIn = 0.7; }
    },

    silence() { lowFuel = false; this.setThrottle(0); this.setRcs(0); this.setGelo(0); },

    explosion() {
      noiseBurst(1.8, 1.0, 2800, 60);
      tone(80, 0.7, 0.9, 'sine', 0, 28);
    },

    landing(outcome) {
      tone(130, 0.28, outcome === 'hard' ? 1 : 0.7, 'sine', 0, 42); // baque do primeiro pé
      tone(150, 0.2, outcome === 'hard' ? 0.7 : 0.4, 'sine', 0.13, 55); // segundo pé
      noiseBurst(outcome === 'hard' ? 0.3 : 0.2, outcome === 'hard' ? 0.5 : 0.22, 900, 120); // poeira e ranger da perna
      if (outcome === 'perfect') { tone(660, 0.5, 0.22, 'sine', 0.2); tone(990, 0.7, 0.2, 'sine', 0.38); }
    },

    setMuted(m) {
      muted = m;
      try { storage?.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* sem salvar */ }
      if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.02);
    },
  };
}
