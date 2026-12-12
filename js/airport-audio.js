// Procedural Web Audio engine synthesizer for RCBS.
// Physically-inspired synthesis for B737-800 (CFM56-7B), A321-200 (V2500/CFM56-5B),
// MD-82 (JT8D-217 low-bypass), and ATR 72-600 (PW127M 6-blade turboprop).
(() => {
 'use strict';
 let ctx = null, masterGain = null, compressor = null, noiseBuffer = null;
 let enabled = true, paused = false, hidden = false;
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
  compressor.connect(ctx.destination);
  ensureNoiseBuffer(ctx);
  return ctx;
 }

 function unlock() {
  const ac = ensureContext();
  if (ac && ac.state === 'suspended') {
   ac.resume().catch(() => {});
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
   nodes: [noiseSrc, fanOsc1, fanOsc2]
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
   nodes: [propOsc1, propOsc2, propSub, lfo, noiseSrc]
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

 function computeVelocity(key, x, y, z, simTime) {
  const prev = motionState.get(key);
  if (!prev || typeof simTime !== 'number') {
   motionState.set(key, { x, y, z, t: simTime || 0, vx: 0, vy: 0, vz: 0 });
   return { vx: 0, vy: 0, vz: 0, speed: 0 };
  }
  const dt = simTime - prev.t;
  if (dt > 0.002 && dt < 2.5) {
   const alpha = clamp(dt * 8, 0.12, 0.65);
   prev.vx += ((x - prev.x) / dt - prev.vx) * alpha;
   prev.vy += ((y - prev.y) / dt - prev.vy) * alpha;
   prev.vz += ((z - prev.z) / dt - prev.vz) * alpha;
  } else if (dt >= 2.5) {
   prev.vx = 0; prev.vy = 0; prev.vz = 0;
  }
  prev.x = x; prev.y = y; prev.z = z; prev.t = simTime;
  return { vx: prev.vx, vy: prev.vy, vz: prev.vz, speed: Math.hypot(prev.vx, prev.vy, prev.vz) };
 }

 function update(sources, camera, w, h, scale, isPaused, simTime) {
  paused = !!isPaused;
  const ac = ctx;
  if (!ac || ac.state !== 'running' || !masterGain) return;

  const now = ac.currentTime;
  const active = enabled && !paused && !hidden;
  masterGain.gain.setTargetAtTime(active ? 0.46 : 0, now, 0.06);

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

   const vel = computeVelocity(key, s.x, s.y, s.z, simTime);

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

 function setEnabled(on) {
  enabled = !!on;
  if (enabled) unlock();
  if (ctx && masterGain) {
   const active = enabled && !paused && !hidden;
   masterGain.gain.setTargetAtTime(active ? 0.46 : 0, ctx.currentTime, 0.05);
  }
 }

 function reset() {
  for (const key of [...voices.keys()]) disposeVoice(key);
  motionState.clear();
 }

 document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  if (ctx && masterGain) {
   const active = enabled && !paused && !hidden;
   masterGain.gain.setTargetAtTime(active ? 0.46 : 0, ctx.currentTime, 0.05);
  }
 });

 ['pointerdown', 'keydown'].forEach(ev => {
  window.addEventListener(ev, () => {
   if (enabled) unlock();
  }, { passive: true });
 });

 const api = {
  update,
  setEnabled,
  isEnabled: () => enabled,
  unlock,
  reset,
  getContext: () => unlock()
 };
 globalThis.AirportAudio = api;
})();
