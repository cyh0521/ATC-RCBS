// Procedural Web Audio engine synthesizer for RCBS.
// Physically-inspired synthesis for B737-800 (CFM56-7B), A321-200 (V2500/CFM56-5B),
// MD-82 (JT8D-217 low-bypass), and ATR 72-600 (PW127M 6-blade turboprop).
(() => {
 'use strict';
 let ctx = null, masterGain = null, sfxGain = null, compressor = null, noiseBuffer = null;
 let enabled = true, musicEnabled = true, paused = false, hidden = false, duckUntil = 0;
 let bgm = null, bgmFailed = false;
 let resumePending = false, lastResumeAttempt = -Infinity;
 const voices = new Map();
 const motionState = new Map();
 const shaperCurves = new Map();

 const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

 function resolveProfileKey(model) {
  const m = String(model || '');
  if (/ATR|DH8|Q400|SF34/i.test(m)) return 'atr72';
  if (/MD-?82/i.test(m)) return 'md82';
  if (/A321/i.test(m)) return 'a321';
  return 'b738';
 }

 // Asymmetric soft-clipping curve creates authentic high-SPL jet exhaust crackle
 // instead of a flat, linear filtered-noise hiss.
 function getExhaustCurve(drive) {
  const key = drive.toFixed(2);
  if (shaperCurves.has(key)) return shaperCurves.get(key);
  const n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
   const x = (i * 2) / (n - 1) - 1;
   curve[i] = Math.tanh(x * drive + 0.14 * x * x * drive);
  }
  shaperCurves.set(key, curve);
  return curve;
 }

 const PROFILES = {
  // B737-800 (CFM56-7B): moderate exhaust roar + rough N1 fan buzzsaw at high thrust
  b738: {
   kind: 'jet',
   drive: 1.85,
   fanType1: 'sawtooth', fanType2: 'triangle',
   fanDetune: 1.008, fanBase: 220, fanSpan: 720, fanQ: 3.4, fanFmDepth: 42,
   fanThreshold: 0.36, fanGainSpan: 0.14,
   jetCutoffBase: 180, jetCutoffSpan: 1500, jetQ: 1.3, jetGainBase: 0.25, jetGainSpan: 0.46,
   subCutoffBase: 75, subCutoffSpan: 95, subGainBase: 0.18, subGainSpan: 0.30,
   bypassFreq: 950, bypassGain: 0.08,
   revCutoffBoost: 900, revGainBoost: 0.38,
   voiceBase: 0.34, voiceSpan: 0.56, revVoiceBoost: 0.26
  },
  // A321-200 (V2500 / CFM56-5B): cleaner, airier high-bypass + higher turbofan whistle
  a321: {
   kind: 'jet',
   drive: 1.15,
   fanType1: 'triangle', fanType2: 'sine',
   fanDetune: 1.004, fanBase: 480, fanSpan: 1180, fanQ: 5.5, fanFmDepth: 22,
   fanThreshold: 0.22, fanGainSpan: 0.11,
   jetCutoffBase: 150, jetCutoffSpan: 1200, jetQ: 1.05, jetGainBase: 0.19, jetGainSpan: 0.36,
   subCutoffBase: 65, subCutoffSpan: 75, subGainBase: 0.14, subGainSpan: 0.22,
   bypassFreq: 1350, bypassGain: 0.14,
   revCutoffBoost: 780, revGainBoost: 0.30,
   voiceBase: 0.30, voiceSpan: 0.48, revVoiceBoost: 0.22
  },
  // MD-82 (JT8D-217 low-bypass): raw, thunderous low-mid exhaust crackle & deep chest punch
  md82: {
   kind: 'jet',
   drive: 3.85,
   fanType1: 'sawtooth', fanType2: 'sawtooth',
   fanDetune: 1.015, fanBase: 165, fanSpan: 340, fanQ: 2.0, fanFmDepth: 55,
   fanThreshold: 0.45, fanGainSpan: 0.055,
   jetCutoffBase: 260, jetCutoffSpan: 2250, jetQ: 1.85, jetGainBase: 0.38, jetGainSpan: 0.68,
   subCutoffBase: 92, subCutoffSpan: 145, subGainBase: 0.32, subGainSpan: 0.52,
   bypassFreq: 520, bypassGain: 0.04,
   revCutoffBoost: 1350, revGainBoost: 0.62,
   voiceBase: 0.44, voiceSpan: 0.72, revVoiceBoost: 0.40
  },
  // ATR 72-600 (PW127M 6-blade): 850..1220 RPM -> ~85..122 Hz BPF + twin-prop beat
  atr72: {
   kind: 'prop',
   bpfBase: 68, bpfSpan: 54, bpfDetune: 1.013,
   propCutoffBase: 190, propCutoffSpan: 480,
   propGainBase: 0.18, propGainSpan: 0.28,
   lfoBase: 8.5, lfoSpan: 8.5,
   turbCutoffBase: 680, turbCutoffSpan: 950,
   turbGainBase: 0.07, turbGainSpan: 0.15,
   voiceBase: 0.32, voiceSpan: 0.48, revVoiceBoost: 0.22
  }
 };

 function ensureNoiseBuffer(ac) {
  if (noiseBuffer) return noiseBuffer;
  const len = ac.sampleRate * 3;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  // Paul Kellet's pink noise filter for warm low-end jet & air roar.
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
   const white = Math.random() * 2 - 1;
   b0 = 0.99886 * b0 + white * 0.0555179;
   b1 = 0.99332 * b1 + white * 0.0750759;
   b2 = 0.96900 * b2 + white * 0.1538520;
   b3 = 0.86650 * b3 + white * 0.3104856;
   b4 = 0.55000 * b4 + white * 0.5329522;
   b5 = -0.7616 * b5 - white * 0.0168980;
   data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
   b6 = white * 0.115926;
  }
  noiseBuffer = buf;
  return buf;
 }

 function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 5.5;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.18;

  masterGain = ctx.createGain();
  masterGain.gain.value = 0;
  masterGain.connect(compressor);

  sfxGain = ctx.createGain();
  sfxGain.gain.value = enabled && !hidden ? 0.72 : 0;
  sfxGain.connect(compressor);

  compressor.connect(ctx.destination);
  ctx.addEventListener('statechange', () => {
   globalThis.ATCDiagnostics?.record('audio-context','event',ctx.state);
   if (ctx.state === 'running') syncMaster();
  });
  ensureNoiseBuffer(ctx);
  return ctx;
 }

 function unlock() {
  const ac = ensureContext();
  if (ac && enabled && !hidden && (!resumePending || performance.now()-lastResumeAttempt>1000) && (ac.state === 'suspended' || ac.state === 'interrupted')) {
   resumePending = true;
   lastResumeAttempt = performance.now();
   ac.resume().then(() => { if (ac === ctx) syncMaster(); }).catch(error => {
    globalThis.ATCDiagnostics?.record('audio-resume','unavailable',error.name);
   }).finally(() => { resumePending = false; });
  }
  if (musicEnabled) {
   ensureBgm();
   syncBgm();
  }
  return ac;
 }

 function createCommonRouting(ac) {
  const voiceGain = ac.createGain();
  voiceGain.gain.value = 0;

  const airFilter = ac.createBiquadFilter();
  airFilter.type = 'lowpass';
  airFilter.frequency.value = 8000;
  airFilter.Q.value = 0.6;

  const panner = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (panner) {
   airFilter.connect(panner);
   panner.connect(voiceGain);
  } else {
   airFilter.connect(voiceGain);
  }
  voiceGain.connect(masterGain);
  return { voiceGain, airFilter, panner, smoothedRpm: 0, lastAudioTime: ac.currentTime };
 }

 function createRollLayer(ac, noiseSrc, airFilter) {
  const rollFilter = ac.createBiquadFilter();
  rollFilter.type = 'bandpass';
  rollFilter.frequency.value = 120;
  rollFilter.Q.value = 1.0;

  const rollGain = ac.createGain();
  rollGain.gain.value = 0;
  noiseSrc.connect(rollFilter);
  rollFilter.connect(rollGain);
  rollGain.connect(airFilter);
  return { rollFilter, rollGain };
 }

 function createGearLayer(ac, noiseSrc, airFilter, t0) {
  const gearHydOsc = ac.createOscillator();
  gearHydOsc.type = 'sawtooth';
  gearHydOsc.frequency.value = 760;

  const gearHydFilter = ac.createBiquadFilter();
  gearHydFilter.type = 'bandpass';
  gearHydFilter.frequency.value = 840;
  gearHydFilter.Q.value = 2.6;

  const gearHydGain = ac.createGain();
  gearHydGain.gain.value = 0;

  gearHydOsc.connect(gearHydFilter);
  gearHydFilter.connect(gearHydGain);
  gearHydGain.connect(airFilter);
  gearHydOsc.start(t0);

  const gearMechFilter = ac.createBiquadFilter();
  gearMechFilter.type = 'bandpass';
  gearMechFilter.frequency.value = 320;
  gearMechFilter.Q.value = 0.9;

  const gearMechGain = ac.createGain();
  gearMechGain.gain.value = 0;

  noiseSrc.connect(gearMechFilter);
  gearMechFilter.connect(gearMechGain);
  gearMechGain.connect(airFilter);

  return { gearHydOsc, gearHydFilter, gearHydGain, gearMechFilter, gearMechGain };
 }

 function scheduleImpact(ac, dest, at, fStart, fEnd, dur, oscPeak, snapFreq, snapPeak, noiseFreq, noisePeak) {
  const osc = ac.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(fStart, at);
  osc.frequency.exponentialRampToValueAtTime(fEnd, at + dur);

  const oscGain = ac.createGain();
  oscGain.gain.setValueAtTime(0.0001, at);
  oscGain.gain.linearRampToValueAtTime(oscPeak, at + 0.004);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  osc.connect(oscGain);
  oscGain.connect(dest);
  osc.start(at);
  osc.stop(at + dur + 0.02);
  osc.onended = () => {
   try { osc.disconnect(); oscGain.disconnect(); } catch {}
  };

  if (snapFreq > 0 && snapPeak > 0) {
   const snap = ac.createOscillator();
   snap.type = 'square';
   snap.frequency.setValueAtTime(snapFreq, at);
   snap.frequency.exponentialRampToValueAtTime(snapFreq * 0.42, at + 0.032);
   const snapGain = ac.createGain();
   snapGain.gain.setValueAtTime(0.0001, at);
   snapGain.gain.linearRampToValueAtTime(snapPeak, at + 0.002);
   snapGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
   snap.connect(snapGain);
   snapGain.connect(dest);
   snap.start(at);
   snap.stop(at + 0.045);
   snap.onended = () => {
    try { snap.disconnect(); snapGain.disconnect(); } catch {}
   };
  }

  if (noiseBuffer && noisePeak > 0) {
   const nSrc = ac.createBufferSource();
   nSrc.buffer = noiseBuffer;
   const nFilter = ac.createBiquadFilter();
   nFilter.type = 'bandpass';
   nFilter.frequency.value = noiseFreq;
   nFilter.Q.value = 1.1;
   const nGain = ac.createGain();
   nGain.gain.setValueAtTime(0.0001, at);
   nGain.gain.linearRampToValueAtTime(noisePeak, at + 0.003);
   nGain.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.75);
   nSrc.connect(nFilter);
   nFilter.connect(nGain);
   nGain.connect(dest);
   nSrc.start(at, Math.random() * 1.5, dur);
   nSrc.onended = () => {
    try { nSrc.disconnect(); nFilter.disconnect(); nGain.disconnect(); } catch {}
   };
  }
 }

 function triggerGearClunk(ac, v, kind, now) {
  if (!v || !v.airFilter) return;
  const dest = v.airFilter;
  if (kind === 'start') {
   // Door unlatch click + light bay-door open thump
   scheduleImpact(ac, dest, now, 165, 68, 0.065, 0.42, 760, 0.14, 460, 0.75);
  } else if (kind === 'downlock') {
   // Staggered heavy strut down-and-locked "KER-THUNK" (main gear + nose gear)
   scheduleImpact(ac, dest, now, 128, 36, 0.155, 1.15, 1180, 0.28, 320, 1.6);
   scheduleImpact(ac, dest, now + 0.058, 112, 32, 0.17, 1.30, 960, 0.24, 260, 1.4);
  } else {
   // Retract uplock snap, followed 80ms later by hollow bay-door slam shut
   scheduleImpact(ac, dest, now, 195, 76, 0.075, 0.65, 1280, 0.30, 540, 0.9);
   scheduleImpact(ac, dest, now + 0.08, 235, 82, 0.105, 0.95, 620, 0.20, 440, 1.5);
  }
 }

 function createJetVoice(ac, profileKey, idx) {
  const p = PROFILES[profileKey];
  const { voiceGain, airFilter, panner } = createCommonRouting(ac);

  const noiseSrc = ac.createBufferSource();
  noiseSrc.buffer = ensureNoiseBuffer(ac);
  noiseSrc.loop = true;
  noiseSrc.playbackRate.value = 0.94 + ((idx % 5) * 0.03);

  // 1) Main exhaust roar with non-linear WaveShaper crackle
  const jetFilter = ac.createBiquadFilter();
  jetFilter.type = 'lowpass';
  jetFilter.frequency.value = p.jetCutoffBase;
  jetFilter.Q.value = p.jetQ;

  const exhaustShaper = ac.createWaveShaper();
  exhaustShaper.curve = getExhaustCurve(p.drive);
  exhaustShaper.oversample = '2x';

  const jetGain = ac.createGain();
  jetGain.gain.value = p.jetGainBase;
  noiseSrc.connect(jetFilter);
  jetFilter.connect(exhaustShaper);
  exhaustShaper.connect(jetGain);
  jetGain.connect(airFilter);

  // 2) Turbulent sub-bass combustion rumble (replaces pure sine hum)
  const subFilter = ac.createBiquadFilter();
  subFilter.type = 'lowpass';
  subFilter.frequency.value = p.subCutoffBase;
  subFilter.Q.value = 2.1;

  const subGain = ac.createGain();
  subGain.gain.value = p.subGainBase;
  noiseSrc.connect(subFilter);
  subFilter.connect(subGain);
  subGain.connect(airFilter);

  // 3) Bypass air whoosh (gives A321/B738 modern high-bypass airiness)
  const bypassFilter = ac.createBiquadFilter();
  bypassFilter.type = 'bandpass';
  bypassFilter.frequency.value = p.bypassFreq;
  bypassFilter.Q.value = 0.9;

  const bypassGain = ac.createGain();
  bypassGain.gain.value = p.bypassGain;
  noiseSrc.connect(bypassFilter);
  bypassFilter.connect(bypassGain);
  bypassGain.connect(airFilter);

  // 4) Noise-FM modulated fan buzzsaw/whine (gated by thrust threshold)
  const fmFilter = ac.createBiquadFilter();
  fmFilter.type = 'lowpass';
  fmFilter.frequency.value = 160;
  const fmGain = ac.createGain();
  fmGain.gain.value = p.fanFmDepth;
  noiseSrc.connect(fmFilter);
  fmFilter.connect(fmGain);

  const fanOsc1 = ac.createOscillator();
  const fanOsc2 = ac.createOscillator();
  fanOsc1.type = p.fanType1;
  fanOsc2.type = p.fanType2;
  fanOsc1.frequency.value = p.fanBase;
  fanOsc2.frequency.value = p.fanBase * p.fanDetune;
  fmGain.connect(fanOsc1.frequency);
  fmGain.connect(fanOsc2.frequency);

  const fanFilter = ac.createBiquadFilter();
  fanFilter.type = 'bandpass';
  fanFilter.frequency.value = p.fanBase * 1.3;
  fanFilter.Q.value = p.fanQ;

  const fanGain = ac.createGain();
  fanGain.gain.value = 0;
  fanOsc1.connect(fanFilter);
  fanOsc2.connect(fanFilter);
  fanFilter.connect(fanGain);
  fanGain.connect(airFilter);

  const { rollFilter, rollGain } = createRollLayer(ac, noiseSrc, airFilter);

  const t0 = ac.currentTime;
  const gearLayer = createGearLayer(ac, noiseSrc, airFilter, t0);
  noiseSrc.start(t0);
  fanOsc1.start(t0);
  fanOsc2.start(t0);

  return {
   profileKey,
   kind: 'jet',
   voiceGain, airFilter, panner,
   smoothedRpm: 0, lastAudioTime: ac.currentTime,
   jetFilter, jetGain,
   subFilter, subGain,
   bypassFilter, bypassGain,
   fanOsc1, fanOsc2, fanFilter, fanGain,
   rollFilter, rollGain,
   ...gearLayer,
   nodes: [noiseSrc, fanOsc1, fanOsc2, gearLayer.gearHydOsc]
  };
 }

 function createPropVoice(ac, profileKey, idx) {
  const p = PROFILES[profileKey];
  const { voiceGain, airFilter, panner } = createCommonRouting(ac);

  const noiseSrc = ac.createBufferSource();
  noiseSrc.buffer = ensureNoiseBuffer(ac);
  noiseSrc.loop = true;
  noiseSrc.playbackRate.value = 0.96 + ((idx % 3) * 0.03);

  // Slight aerodynamic pitch jitter on propeller blades
  const fmFilter = ac.createBiquadFilter();
  fmFilter.type = 'lowpass';
  fmFilter.frequency.value = 45;
  const fmGain = ac.createGain();
  fmGain.gain.value = 3.2;
  noiseSrc.connect(fmFilter);
  fmFilter.connect(fmGain);

  const propOsc1 = ac.createOscillator();
  const propOsc2 = ac.createOscillator();
  const propSub = ac.createOscillator();
  propOsc1.type = 'sawtooth';
  propOsc2.type = 'sawtooth';
  propSub.type = 'triangle';
  propOsc1.frequency.value = p.bpfBase;
  propOsc2.frequency.value = p.bpfBase * p.bpfDetune;
  propSub.frequency.value = p.bpfBase * 0.5;
  fmGain.connect(propOsc1.frequency);
  fmGain.connect(propOsc2.frequency);

  const propFilter = ac.createBiquadFilter();
  propFilter.type = 'lowpass';
  propFilter.frequency.value = p.propCutoffBase;
  propFilter.Q.value = 1.8;

  const propGain = ac.createGain();
  propGain.gain.value = p.propGainBase;

  const lfo = ac.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = p.lfoBase + (idx % 3) * 0.6;
  const lfoDepth = ac.createGain();
  lfoDepth.gain.value = 0.045;
  lfo.connect(lfoDepth);
  lfoDepth.connect(propGain.gain);

  propOsc1.connect(propFilter);
  propOsc2.connect(propFilter);
  propSub.connect(propFilter);
  propFilter.connect(propGain);
  propGain.connect(airFilter);

  const turbFilter = ac.createBiquadFilter();
  turbFilter.type = 'bandpass';
  turbFilter.frequency.value = p.turbCutoffBase;
  turbFilter.Q.value = 1.1;
  const turbGain = ac.createGain();
  turbGain.gain.value = p.turbGainBase;
  noiseSrc.connect(turbFilter);
  turbFilter.connect(turbGain);
  turbGain.connect(airFilter);

  const { rollFilter, rollGain } = createRollLayer(ac, noiseSrc, airFilter);

  const t0 = ac.currentTime;
  const gearLayer = createGearLayer(ac, noiseSrc, airFilter, t0);
  propOsc1.start(t0);
  propOsc2.start(t0);
  propSub.start(t0);
  lfo.start(t0);
  noiseSrc.start(t0);

  return {
   profileKey,
   kind: 'prop',
   voiceGain, airFilter, panner,
   smoothedRpm: 0, lastAudioTime: ac.currentTime,
   propOsc1, propOsc2, propSub, propFilter, propGain,
   lfo, turbFilter, turbGain,
   rollFilter, rollGain,
   ...gearLayer,
   nodes: [propOsc1, propOsc2, propSub, lfo, noiseSrc, gearLayer.gearHydOsc]
  };
 }

 function disposeVoice(id) {
  const v = voices.get(id);
  if (!v) return;
  voices.delete(id);
  try {
   v.nodes.forEach(n => { try { n.stop(); } catch {} });
   v.voiceGain.disconnect();
  } catch {}
 }

 function computeVelocity(key, x, y, z, gear, simTime) {
  const gVal = typeof gear === 'number' ? gear : 1;
  const prev = motionState.get(key);
  if (!prev || typeof simTime !== 'number') {
   motionState.set(key, { x, y, z, t: simTime || 0, vx: 0, vy: 0, vz: 0, gear: gVal, gearMoving: false });
   return { vx: 0, vy: 0, vz: 0, speed: 0, gearMoving: false, gearStarted: false, gearEnded: false, gearDir: 0 };
  }
  const dt = simTime - prev.t;
  let gearMoving = prev.gearMoving, gearStarted = false, gearEnded = false, gearDir = 0;
  if (dt > 0.002 && dt < 2.5) {
   const alpha = clamp(dt * 8, 0.12, 0.65);
   prev.vx += ((x - prev.x) / dt - prev.vx) * alpha;
   prev.vy += ((y - prev.y) / dt - prev.vy) * alpha;
   prev.vz += ((z - prev.z) / dt - prev.vz) * alpha;
   const dg = gVal - prev.gear;
   gearMoving = Math.abs(dg) > 1e-4 && gVal > 0.001 && gVal < 0.999;
   gearStarted = !prev.gearMoving && gearMoving;
   gearEnded = prev.gearMoving && ((prev.gear < 0.999 && gVal >= 0.999) || (prev.gear > 0.001 && gVal <= 0.001));
   gearDir = dg < 0 ? -1 : (dg > 0 ? 1 : 0);
  } else if (dt >= 2.5) {
   prev.vx = 0; prev.vy = 0; prev.vz = 0;
   gearMoving = false;
  }
  prev.x = x; prev.y = y; prev.z = z; prev.t = simTime;
  prev.gear = gVal;
  prev.gearMoving = gearMoving;
  return { vx: prev.vx, vy: prev.vy, vz: prev.vz, speed: Math.hypot(prev.vx, prev.vy, prev.vz), gearMoving, gearStarted, gearEnded, gearDir };
 }

 function update(sources, camera, w, h, scale, isPaused, simTime) {
  paused = !!isPaused;
  const ac = ctx;
  if (!ac || ac.state !== 'running' || !masterGain) return;

  const now = ac.currentTime;
  const active = enabled && !paused && !hidden;
  const targetMaster = active ? (now < duckUntil ? 0.32 : 0.46) : 0;
  masterGain.gain.setTargetAtTime(targetMaster, now, 0.06);
  if (sfxGain) sfxGain.gain.setTargetAtTime(enabled && !hidden ? 0.72 : 0, now, 0.04);
  syncBgm();

  if (!active || !sources || !sources.length) {
   for (const v of voices.values()) {
    v.voiceGain.gain.setTargetAtTime(0, now, 0.06);
   }
   return;
  }

  const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
  const eyeDist = (h * 1.02) / Math.max(1e-3, scale);
  const eyeX = camera.x - eyeDist * sy * cp;
  const eyeY = (camera.y || 0) - eyeDist * sp;
  const eyeZ = camera.z - eyeDist * cy * cp;
  const seen = new Set();

  for (let i = 0; i < sources.length; i++) {
   const s = sources[i];
   if (!s) continue;

   const key = s.id || String(i);
   const profileKey = resolveProfileKey(s.model);
   const p = PROFILES[profileKey];

   let v = voices.get(key);
   if (v && v.profileKey !== profileKey) {
    disposeVoice(key);
    v = null;
   }
   if (!v && s.rpm <= 0.1) continue;

   const vel = computeVelocity(key, s.x, s.y, s.z, s.gear, simTime);

   const dx = s.x - camera.x;
   const dy = s.y - (camera.y || 0);
   const dz = s.z - camera.z;
   const depth = dz * cy + dx * sy;
   const right = dx * cy - dz * sy;
   const up = dy * cp - depth * sp;
   const forward = depth * cp + dy * sp;
   const dist = Math.hypot(right, up, eyeDist - forward);

   const att = 1 / (1 + Math.pow(dist / 24, 1.55));
   if (att < 0.004) continue;

   if (!v) {
    v = p.kind === 'prop' ? createPropVoice(ac, profileKey, i) : createJetVoice(ac, profileKey, i);
    v.smoothedRpm = s.phase === 'pushback' ? 0 : s.rpm;
    voices.set(key, v);
   }

   const dtAudio = clamp(now - v.lastAudioTime, 0, 0.25);
   v.lastAudioTime = now;
   const targetRpm = Math.max(0, s.rpm || 0);
   const tau = targetRpm <= 0.1 ? 1.25 : (v.smoothedRpm < 5.0 && targetRpm > v.smoothedRpm ? 0.75 : 0.18);
   v.smoothedRpm += (targetRpm - v.smoothedRpm) * (1 - Math.exp(-dtAudio / tau));
   if (targetRpm <= 0.1 && v.smoothedRpm <= 0.12) {
    v.smoothedRpm = 0;
    v.voiceGain.gain.setTargetAtTime(0, now, 0.06);
    continue;
   }

   const ex = eyeX - s.x, ey = eyeY - s.y, ez = eyeZ - s.z;
   const eLen = Math.max(1e-3, Math.hypot(ex, ey, ez));
   const vRadial = (vel.vx * ex + vel.vy * ey + vel.vz * ez) / eLen;
   const doppler = clamp(1 / (1 - clamp(vRadial / 42, -0.35, 0.35)), 0.78, 1.28);

   seen.add(key);

   const rpm = v.smoothedRpm;
   const spool = clamp(rpm / 5.5, 0, 1);
   const spoolPitch = 0.32 + 0.68 * spool;
   const thrust = clamp((rpm - 5.5) / 8.0, 0, 1.15);
   const togaBoost = s.phase === 'missed' ? clamp((rpm - 11.5) / 2.6, 0, 1) * 0.25 : 0;
   const reverse = s.phase === 'roll' && (s.legT || 0) < 0.72 ? (1 - (s.legT || 0) / 0.72) : 0;
   const speedNorm = clamp(vel.speed / 18, 0, 1.2);
   const pan = clamp(right / Math.max(16, dist * 0.68), -0.85, 0.85);
   const airCutoff = clamp(15000 / (1 + dist * 0.09), 380, 15000);

   v.airFilter.frequency.setTargetAtTime(airCutoff, now, 0.08);
   if (v.panner) v.panner.pan.setTargetAtTime(pan, now, 0.06);

   if (s.groundContact) {
    v.rollFilter.frequency.setTargetAtTime(75 + speedNorm * 115, now, 0.08);
    v.rollGain.gain.setTargetAtTime(clamp((vel.speed - 0.8) / 10, 0, 1) * 0.13 * spool, now, 0.08);
   } else {
    v.rollFilter.frequency.setTargetAtTime((620 + speedNorm * 1200) * doppler, now, 0.08);
    v.rollGain.gain.setTargetAtTime(speedNorm * 0.11 * spool, now, 0.08);
   }

   if (vel.gearStarted) triggerGearClunk(ac, v, 'start', now);
   if (vel.gearEnded) triggerGearClunk(ac, v, (s.gear ?? 1) >= 0.999 ? 'downlock' : 'uplock', now);
   if (vel.gearMoving) {
    const isRetract = vel.gearDir < 0;
    const hydFreq = (isRetract ? 840 : 620) * doppler;
    v.gearHydOsc.frequency.setTargetAtTime(hydFreq, now, 0.06);
    v.gearHydFilter.frequency.setTargetAtTime(hydFreq * 1.1, now, 0.06);
    v.gearHydGain.gain.setTargetAtTime(isRetract ? 0.21 : 0.16, now, 0.05);
    v.gearMechFilter.frequency.setTargetAtTime((240 + speedNorm * 180) * doppler, now, 0.06);
    v.gearMechGain.gain.setTargetAtTime(0.55 + speedNorm * 0.25, now, 0.05);
   } else {
    v.gearHydGain.gain.setTargetAtTime(0, now, 0.05);
    v.gearMechGain.gain.setTargetAtTime(0, now, 0.05);
   }

   if (v.kind === 'jet') {
    const jetCutoff = (p.jetCutoffBase + thrust * p.jetCutoffSpan + reverse * p.revCutoffBoost) * spoolPitch * (0.9 + 0.1 * doppler);
    v.jetFilter.frequency.setTargetAtTime(jetCutoff, now, 0.08);
    v.jetGain.gain.setTargetAtTime((p.jetGainBase + thrust * p.jetGainSpan + reverse * p.revGainBoost + togaBoost * 0.40) * spool, now, 0.08);

    v.subFilter.frequency.setTargetAtTime((p.subCutoffBase + thrust * p.subCutoffSpan + reverse * 55) * spoolPitch, now, 0.08);
    v.subGain.gain.setTargetAtTime((p.subGainBase + thrust * p.subGainSpan + reverse * 0.28 + togaBoost * 0.24) * spool, now, 0.08);

    v.bypassFilter.frequency.setTargetAtTime(p.bypassFreq * (0.85 + 0.3 * thrust) * spoolPitch * doppler, now, 0.08);
    v.bypassGain.gain.setTargetAtTime(p.bypassGain * (0.4 + 0.8 * thrust) * spool, now, 0.08);

    const fanBase = (p.fanBase + thrust * p.fanSpan + reverse * 110) * spoolPitch * doppler;
    const fanActive = clamp((thrust - p.fanThreshold) / (1 - p.fanThreshold), 0, 1.2);
    v.fanOsc1.frequency.setTargetAtTime(fanBase, now, 0.08);
    v.fanOsc2.frequency.setTargetAtTime(fanBase * p.fanDetune, now, 0.08);
    v.fanFilter.frequency.setTargetAtTime(fanBase * 1.25, now, 0.08);
    v.fanGain.gain.setTargetAtTime((Math.pow(fanActive, 1.25) * p.fanGainSpan + reverse * 0.02 + togaBoost * 0.07) * spool, now, 0.08);

    v.voiceGain.gain.setTargetAtTime(att * spool * (p.voiceBase + thrust * p.voiceSpan + reverse * p.revVoiceBoost + togaBoost), now, 0.07);
   } else {
    const bpf = (p.bpfBase + thrust * p.bpfSpan + reverse * 12) * spoolPitch * doppler;
    v.propOsc1.frequency.setTargetAtTime(bpf, now, 0.08);
    v.propOsc2.frequency.setTargetAtTime(bpf * p.bpfDetune, now, 0.08);
    v.propSub.frequency.setTargetAtTime(bpf * 0.5, now, 0.08);
    v.propFilter.frequency.setTargetAtTime((p.propCutoffBase + thrust * p.propCutoffSpan + reverse * 220) * spoolPitch * (0.9 + 0.1 * doppler), now, 0.08);
    v.propGain.gain.setTargetAtTime((p.propGainBase + thrust * p.propGainSpan + reverse * 0.16 + togaBoost * 0.22) * spool, now, 0.08);
    v.lfo.frequency.setTargetAtTime((p.lfoBase + thrust * p.lfoSpan + togaBoost * 3.5) * spoolPitch, now, 0.08);
    v.turbFilter.frequency.setTargetAtTime((p.turbCutoffBase + thrust * p.turbCutoffSpan) * spoolPitch * doppler, now, 0.08);
    v.turbGain.gain.setTargetAtTime((p.turbGainBase + thrust * p.turbGainSpan + reverse * 0.12 + togaBoost * 0.10) * spool, now, 0.08);
    v.voiceGain.gain.setTargetAtTime(att * spool * (p.voiceBase + thrust * p.voiceSpan + reverse * p.revVoiceBoost + togaBoost), now, 0.07);
   }
  }

  for (const [key, v] of voices.entries()) {
   if (!seen.has(key)) {
    v.voiceGain.gain.setTargetAtTime(0, now, 0.06);
   }
  }
 }

 function syncMaster() {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (masterGain) {
   const active = enabled && !paused && !hidden;
   masterGain.gain.setTargetAtTime(active ? (now < duckUntil ? 0.32 : 0.46) : 0, now, 0.05);
  }
  if (sfxGain) {
   sfxGain.gain.setTargetAtTime(enabled && !hidden ? 0.72 : 0, now, 0.04);
  }
  syncBgm();
 }

 function ensureSfx() {
  if (!enabled || hidden) return null;
  const ac = unlock();
  if (!ac || !sfxGain) return null;
  return ac;
 }

 function playNoiseBurst(ac, t, dur, freq, q, vol, type = 'bandpass') {
  const src = ac.createBufferSource();
  src.buffer = ensureNoiseBuffer(ac);
  src.loop = true;
  const flt = ac.createBiquadFilter();
  flt.type = type;
  flt.frequency.value = freq;
  flt.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.006, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(sfxGain);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.01);
 }

 function playTone(ac, t, dur, f0, f1, vol, type = 'sine') {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.008, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(sfxGain);
  o.start(t);
  o.stop(t + dur + 0.01);
 }

 // Controller PTT transmit click + brief VHF carrier + squelch tail.
 function playPttTx() {
  const ac = ensureSfx();
  if (!ac) return;
  const t = ac.currentTime;
  duckUntil = t + 0.35;
  syncMaster();
  playNoiseBurst(ac, t, 0.015, 2400, 1.8, 0.22, 'highpass');
  playTone(ac, t, 0.018, 1280, 740, 0.055, 'triangle');
  playNoiseBurst(ac, t + 0.012, 0.065, 1550, 1.2, 0.095, 'bandpass');
  playNoiseBurst(ac, t + 0.075, 0.05, 2100, 2.0, 0.12, 'bandpass');
 }

 // Incoming aircraft VHF squelch break + seat-coded notification chime.
 function playRadioRx(channel, isCheckIn = false) {
  const ac = ensureSfx();
  if (!ac) return;
  const t = ac.currentTime;
  duckUntil = t + 0.42;
  syncMaster();
  playNoiseBurst(ac, t, 0.042, 1600, 1.5, 0.11, 'bandpass');
  const tones = {
   GND: [523.25, 659.25],
   TWR: [659.25, 880.0],
   APP: [783.99, 1046.5]
  }[channel] || [659.25, 880.0];
  playTone(ac, t + 0.018, 0.065, tones[0], tones[0], 0.055, 'sine');
  playTone(ac, t + 0.075, 0.085, tones[1], tones[1], 0.065, 'sine');
  if (isCheckIn) {
   playTone(ac, t + 0.145, 0.095, tones[1] * 1.18, tones[1] * 1.18, 0.05, 'sine');
  }
 }

 // Subtle VHF squelch tail when a radio transmission finishes scrolling.
 function playSquelchTail() {
  const ac = ensureSfx();
  if (!ac) return;
  const t = ac.currentTime;
  playNoiseBurst(ac, t, 0.05, 1950, 1.7, 0.10, 'bandpass');
 }

 // Tower / radar conflict alert (two-tone triple pulse).
 function playAlert() {
  const ac = ensureSfx();
  if (!ac) return;
  const t = ac.currentTime;
  for (let i = 0; i < 3; i++) {
   const st = t + i * 0.14;
   playTone(ac, st, 0.065, 880, 880, 0.085, 'triangle');
   playTone(ac, st + 0.065, 0.065, 622.25, 622.25, 0.08, 'triangle');
  }
 }

 // Score toast feedback (subtle positive confirmation or low negative nudge).
 function playScore(delta) {
  const ac = ensureSfx();
  if (!ac) return;
  const t = ac.currentTime;
  if (delta >= 0) {
   playTone(ac, t, 0.055, 698.46, 698.46, 0.035, 'sine');
   playTone(ac, t + 0.05, 0.08, 932.33, 932.33, 0.04, 'sine');
  } else {
   playTone(ac, t, 0.075, 349.23, 311.13, 0.05, 'triangle');
   playTone(ac, t + 0.075, 0.11, 277.18, 233.08, 0.05, 'triangle');
  }
 }

 // Soft mechanical console click for seat/lang/ATIS/start buttons.
 function playUiClick(kind = 'ui') {
  const ac = ensureSfx();
  if (!ac) return;
  const t = ac.currentTime;
  if (kind === 'start') {
   playTone(ac, t, 0.06, 523.25, 523.25, 0.05, 'sine');
   playTone(ac, t + 0.055, 0.09, 783.99, 783.99, 0.06, 'sine');
   return;
  }
  const f = kind === 'atis' ? 740 : kind === 'lang' ? 680 : 610;
  playNoiseBurst(ac, t, 0.01, 2200, 1.5, 0.05, 'highpass');
  playTone(ac, t, 0.04, f, f * 0.96, 0.035, 'sine');
 }

 // --- External BGM player (place file at assets/audio/bgm.mp3) ---
 function ensureBgm() {
  if (bgm || bgmFailed || typeof Audio === 'undefined') return bgm;
  bgm = new Audio('assets/audio/bgm.mp3');
  bgm.loop = true;
  bgm.preload = 'none';
  bgm.volume = 0.28;
  bgm.addEventListener('error', () => { bgmFailed = true; });
  return bgm;
 }

 function syncBgm() {
  if (!bgm || bgmFailed) return;
  const active = enabled && musicEnabled && !hidden;
  if (!active) {
   if (!bgm.paused) bgm.pause();
   return;
  }
  const now = ctx ? ctx.currentTime : 0;
  bgm.volume = now < duckUntil ? 0.14 : (paused ? 0.18 : 0.28);
  if (bgm.paused) bgm.play().catch(() => {});
 }

 function setMusicEnabled(on) {
  musicEnabled = !!on;
  if (musicEnabled) {
   ensureBgm();
   unlock();
  }
  syncBgm();
 }

 function setMusicWeather() {}

 function setEnabled(on) {
  enabled = !!on;
  if (enabled) { resumePending = false; unlock(); }
  syncMaster();
 }

 function reset() {
  for (const key of [...voices.keys()]) disposeVoice(key);
  motionState.clear();
  duckUntil = 0;
 }

 document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  if (!hidden && enabled && ctx) unlock();
  syncMaster();
 });

 window.addEventListener('pageshow', () => {
  hidden = document.hidden;
  if (!hidden && enabled && ctx) unlock();
  syncMaster();
 });
 ['pointerdown', 'touchend', 'keydown'].forEach(ev => {
  window.addEventListener(ev, event => {
   hidden = document.hidden;
   if (enabled && !document.hidden) {
    if (event.isTrusted) resumePending = false;
    unlock();
   }
  }, { passive: true, capture: true });
 });

 const api = {
  update,
  setEnabled,
  isEnabled: () => enabled,
  setMusicEnabled,
  isMusicEnabled: () => musicEnabled,
  setMusicWeather,
  unlock,
  reset,
  playPttTx,
  playRadioRx,
  playSquelchTail,
  playAlert,
  playScore,
  playUiClick,
  getContext: () => unlock()
 };
 globalThis.AirportAudio = api;
})();
