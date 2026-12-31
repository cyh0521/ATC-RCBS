(() => {
  const canvas = document.getElementById('lit-scene');
  const statusEl = document.getElementById('load-status');
  const errorEl = document.getElementById('error');
  if (typeof THREE === 'undefined' || typeof createAirportRenderer !== 'function') {
    if (errorEl) errorEl.hidden = false;
    if (statusEl) statusEl.textContent = '無法載入機場 3D 元件';
    return;
  }

  let renderer;
  try {
    renderer = createAirportRenderer(canvas);
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
  }
  if (!renderer) {
    if (errorEl) errorEl.hidden = false;
    if (statusEl) statusEl.textContent = 'WebGL 無法啟動';
    return;
  }

  const presets = {
    '機場全景': { x: siteX(950), y: 0.2, z: siteZ(460), yaw: 0.22, pitch: 0.56, scale: 3.2 },
    '航站與機坪': { x: siteX(1506), y: 1.2, z: siteZ(395), yaw: -0.45, pitch: 0.34, scale: 18 },
    '06 跑道端': { x: siteX(180), y: 0.2, z: siteZ(544), yaw: -1.35, pitch: 0.24, scale: 14 },
    '24 跑道端': { x: siteX(1560), y: 0.2, z: siteZ(536), yaw: 1.42, pitch: 0.22, scale: 14 },
    '終端雷達塔': { x: siteX(815), y: 1.0, z: siteZ(360), yaw: 0.4, pitch: 0.32, scale: 42 },
    '軍用與 7-9 坪': { x: siteX(1210), y: 0.6, z: siteZ(405), yaw: -0.2, pitch: 0.38, scale: 16 },
    '海岸圍籬與 GP': { x: siteX(1465), y: 0.4, z: siteZ(595), yaw: -0.3, pitch: 0.20, scale: 28 },
    '金門本島鳥瞰': { x: siteX(960), y: 0, z: siteZ(470), yaw: 0, pitch: 1.38, scale: 1.15 }
  };

  const cam = { x: 0, y: 0, z: 0, yaw: 0.22, pitch: 0.56, perspective: true };
  let scale = 3.2;
  let weather = 'morning';
  let simTime = 0;

  const presetsEl = document.getElementById('presets');
  function applyPreset(name) {
    const p = presets[name];
    if (!p) return;
    cam.x = p.x;
    cam.y = p.y;
    cam.z = p.z;
    cam.yaw = p.yaw;
    cam.pitch = p.pitch;
    scale = p.scale;
    for (const btn of presetsEl.children) {
      btn.classList.toggle('active', btn.dataset.name === name);
    }
  }

  for (const name of Object.keys(presets)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = name;
    btn.dataset.name = name;
    btn.onclick = () => applyPreset(name);
    presetsEl.append(btn);
  }
  applyPreset('機場全景');

  const weatherEl = document.getElementById('weather');
  const leavesEl = document.getElementById('leaves');
  const grassEl = document.getElementById('grass');
  const shadowEl = document.getElementById('shadow');

  if (weatherEl) {
    weatherEl.onchange = () => {
      weather = weatherEl.value;
      simTime = weather === 'dusk' ? 120 : weather === 'night' ? 300 : 0;
    };
  }
  function syncQuality() {
    const q = globalThis.RCBSQuality.current;
    if (leavesEl) q.leaves = Number(leavesEl.value);
    if (grassEl) q.grass = Number(grassEl.value);
    if (shadowEl) q.shadow = Number(shadowEl.value);
  }
  for (const el of [leavesEl, grassEl, shadowEl]) {
    if (el) el.onchange = syncQuality;
  }

  let drag = null;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, buttons: e.buttons, shift: e.shiftKey };
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointerup = () => { drag = null; };
  canvas.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (e.shiftKey || (e.buttons & 2) || (e.buttons & 4)) {
      const panSpeed = 1 / Math.max(0.5, scale);
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      cam.x -= (dx * cy + dy * sy) * panSpeed;
      cam.z += (dx * sy - dy * cy) * panSpeed;
    } else {
      cam.yaw -= dx * 0.0055;
      cam.pitch = Math.max(0.06, Math.min(1.52, cam.pitch + dy * 0.0055));
    }
  };
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onwheel = e => {
    e.preventDefault();
    scale = Math.max(0.45, Math.min(120, scale * Math.exp(-0.0011 * e.deltaY)));
  };

  document.getElementById('plus').onclick = () => { scale = Math.min(120, scale * 1.32); };
  document.getElementById('minus').onclick = () => { scale = Math.max(0.45, scale / 1.32); };
  document.getElementById('home').onclick = () => applyPreset('機場全景');

  const keys = new Set();
  window.addEventListener('keydown', e => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      keys.add(e.code);
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));

  const items = typeof siteGroups !== 'undefined' ? [...siteGroups] : [];
  let running = false;

  function step(dt) {
    if (!keys.size) return;
    const moveSpeed = (90 / Math.max(0.6, scale)) * dt;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    let fwd = 0, right = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) right += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) right -= 1;
    cam.x += (right * cy - fwd * sy) * moveSpeed;
    cam.z += (-right * sy - fwd * cy) * moveSpeed;
  }

  let lastTs = null;
  function frame(ts) {
    const dt = lastTs === null ? 0.016 : Math.min(0.05, (ts - lastTs) * 0.001);
    lastTs = ts;
    if (running) {
      step(dt);
      const w = canvas.clientWidth || 1280;
      const h = canvas.clientHeight || 720;
      renderer(items, cam, w, h, scale, Math.min(devicePixelRatio || 1, 2), simTime, weather, false);
    }
    requestAnimationFrame(frame);
  }

  Promise.resolve(renderer.prepare ? renderer.prepare(items) : null).then(() => {
    running = true;
    if (statusEl) statusEl.textContent = '';
    requestAnimationFrame(frame);
  }).catch(err => {
    console.error(err);
    if (errorEl) errorEl.hidden = false;
    if (statusEl) statusEl.textContent = '場景初始化失敗';
  });
})();
