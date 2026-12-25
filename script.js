const video = document.getElementById('video');
const arCanvas = document.getElementById('arCanvas');
const arCtx = arCanvas.getContext('2d');
const arBadge = document.getElementById('arBadge');
const canvas = document.getElementById('posterCanvas');
const ctx = canvas.getContext('2d');
const countdownEl = document.getElementById('countdown');
const flashEl = document.getElementById('flash');
const filterTintEl = document.getElementById('filterTint');
const vignetteEl = document.getElementById('vignette');
const stageHint = document.getElementById('stageHint');

const state = {
  mode: 'classic',
  photos: [],
  layout: 'strip4',
  theme: 'strawberry',
  posterFont: 'Fredoka',
  customBg: null,
  filter: 'none',
  arProp: 'none', // 'none', 'glasses', 'blush', 'crown'
  latestLandmarks: null,
  mirrored: true,
  isCapturing: false,
  brightness: 105,
  contrast: 102,
  warmth: 10,
  saturate: 110,
  vignette: 15,
  caption: 'MOCHI STUDIO',
  subtitle: 'LIMITED EDITION • DEC 2026',
  stickers: [],
  selectedStickerIndex: -1,
  draggingSticker: null,
  slotRects: []
};

const themes = {
  strawberry: { bg: '#ffd6e7', border: '#ff8fab', text: '#be185d', sub: '#db2777', accent: '🍓 💖 ✨' },
  lavender:   { bg: '#ede9fe', border: '#c084fc', text: '#581c87', sub: '#7e22ce', accent: '🦄 💜 ☁️' },
  cream:      { bg: '#fef3c7', border: '#d97706', text: '#78350f', sub: '#b45309', accent: '🧸 🍯 🌼' },
  y2k:        { bg: '#e0f2fe', border: '#0284c7', text: '#0c4a6e', sub: '#ec4899', accent: '🦋 💿 ⚡' },
  midnight:   { bg: '#1e1b4b', border: '#818cf8', text: '#f8fafc', sub: '#c7d2fe', accent: '🌙 ⭐ 🪐' },
  minimal:    { bg: '#ffffff', border: '#18181b', text: '#18181b', sub: '#52525b', accent: 'ISSUE NO. 01 • ARCHIVE' },
  pirate:     { bg: '#ecd8b1', border: '#4a2e16', text: '#361f0d', sub: '#5c3818', accent: 'MARINE • GRAND LINE' }
};

const filterPresets = {
  none:     { css: '', tint: 'transparent', blend: 'soft-light', opacity: 0 },
  sakura:   { css: 'contrast(96%) brightness(108%) saturate(118%)', tint: 'linear-gradient(160deg, rgba(255,143,196,0.34), rgba(255,228,242,0.12))', blend: 'screen', opacity: 0.72 },
  peach:    { css: 'hue-rotate(-10deg) brightness(106%) saturate(114%)', tint: 'rgba(255, 178, 138, 0.28)', blend: 'soft-light', opacity: 0.7 },
  honey:    { css: 'sepia(22%) contrast(104%) brightness(105%) saturate(122%)', tint: 'radial-gradient(circle at 30% 20%, rgba(255,225,130,0.35), rgba(217,119,6,0.14))', blend: 'soft-light', opacity: 0.75 },
  matcha:   { css: 'hue-rotate(24deg) brightness(103%) contrast(98%) saturate(108%)', tint: 'rgba(167, 243, 208, 0.24)', blend: 'soft-light', opacity: 0.65 },
  lavender: { css: 'hue-rotate(18deg) saturate(118%) brightness(104%)', tint: 'linear-gradient(145deg, rgba(192,132,252,0.26), rgba(244,114,182,0.16))', blend: 'screen', opacity: 0.68 },
  seoul:    { css: 'contrast(108%) saturate(125%) sepia(14%)', tint: 'linear-gradient(180deg, rgba(251,113,133,0.28), rgba(251,191,36,0.22) 60%, rgba(129,140,248,0.18))', blend: 'overlay', opacity: 0.72 },
  y2k:      { css: 'contrast(112%) saturate(135%) brightness(106%)', tint: 'linear-gradient(135deg, rgba(56,189,248,0.24), rgba(244,114,182,0.24))', blend: 'screen', opacity: 0.65 },
  cyber:    { css: 'hue-rotate(-18deg) contrast(109%) saturate(128%)', tint: 'linear-gradient(180deg, rgba(34,211,238,0.22), rgba(168,85,247,0.22))', blend: 'screen', opacity: 0.62 },
  vintage:  { css: 'sepia(38%) contrast(92%) brightness(96%) saturate(90%)', tint: 'rgba(120, 82, 54, 0.22)', blend: 'multiply', opacity: 0.65 },
  cinema:   { css: 'contrast(114%) saturate(92%) brightness(98%)', tint: 'linear-gradient(180deg, rgba(15,23,42,0.16), rgba(245,158,11,0.12))', blend: 'soft-light', opacity: 0.75 },
  bw:       { css: 'grayscale(100%) contrast(124%) brightness(102%)', tint: 'rgba(24, 24, 27, 0.14)', blend: 'multiply', opacity: 0.5 }
};

let faceLandmarker = null;
let arReady = false;
let lastVideoTime = -1;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadMediaPipe() {
  try {
    return await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
  } catch (err) {
    console.warn('MediaPipe import failed:', err);
    return null;
  }
}

async function initFaceTracker() {
  if (window.location.protocol === 'file:') {
    arBadge.textContent = '📷 Use Live Server for AR tracking';
    return;
  }

  const mod = await loadMediaPipe();
  if (!mod?.FaceLandmarker || !mod?.FilesetResolver) {
    arBadge.textContent = '📷 Camera Ready (AR fallback mode)';
    return;
  }

  try {
    const vision = await mod.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );
    faceLandmarker = await mod.FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'CPU'
      },
      runningMode: 'VIDEO',
      numFaces: 2
    });
    arReady = true;
    arBadge.textContent = '✨ AR Face Tracking Ready';
  } catch (err) {
    console.warn('AR Face Tracker failed to init:', err);
    arBadge.textContent = '📷 Camera Ready (AR fallback mode)';
  }
}

async function initCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    stageHint.textContent = 'Webcam API unavailable in this browser context.';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' },
      audio: false
    });
    video.srcObject = stream;
    video.onloadedmetadata = () => {
      arCanvas.width = video.videoWidth || 1280;
      arCanvas.height = video.videoHeight || 960;
      requestAnimationFrame(arRenderLoop);
    };
  } catch (err) {
    stageHint.textContent = 'Camera blocked. Allow webcam access to capture photos.';
  }
}

function drawFallbackArProp(targetCtx, width, height, propType) {
  const cx = width * 0.5;
  const cy = height * 0.48;
  const faceWidth = width * 0.28;

  targetCtx.save();
  if (propType === 'glasses') {
    const lensRadius = faceWidth * 0.22;
    const gap = faceWidth * 0.24;
    targetCtx.strokeStyle = '#ff4d94';
    targetCtx.lineWidth = 6;
    targetCtx.beginPath();
    targetCtx.moveTo(cx - gap + lensRadius * 0.5, cy - 10);
    targetCtx.lineTo(cx + gap - lensRadius * 0.5, cy - 10);
    targetCtx.stroke();
    [-gap, gap].forEach((ox) => {
      drawHeartShape(targetCtx, cx + ox, cy - lensRadius * 0.85, lensRadius * 1.4, 'rgba(255, 77, 148, 0.55)', '#ffffff');
    });
  } else if (propType === 'blush') {
    [-0.24, 0.24].forEach((offset) => {
      const bx = cx + faceWidth * offset;
      const by = cy + faceWidth * 0.14;
      const r = faceWidth * 0.16;
      const grad = targetCtx.createRadialGradient(bx, by, r * 0.1, bx, by, r);
      grad.addColorStop(0, 'rgba(255, 105, 155, 0.65)');
      grad.addColorStop(1, 'rgba(255, 105, 155, 0)');
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(bx, by, r, 0, Math.PI * 2);
      targetCtx.fill();
    });
  } else if (propType === 'crown') {
    const cw = faceWidth * 0.62;
    const ch = faceWidth * 0.36;
    const baseY = cy - faceWidth * 0.52;
    targetCtx.fillStyle = '#ffd166';
    targetCtx.strokeStyle = '#f59e0b';
    targetCtx.lineWidth = 4;
    targetCtx.beginPath();
    targetCtx.moveTo(cx - cw / 2, baseY);
    targetCtx.lineTo(cx - cw / 2, baseY - ch * 0.75);
    targetCtx.lineTo(cx - cw / 4, baseY - ch * 0.35);
    targetCtx.lineTo(cx, baseY - ch);
    targetCtx.lineTo(cx + cw / 4, baseY - ch * 0.35);
    targetCtx.lineTo(cx + cw / 2, baseY - ch * 0.75);
    targetCtx.lineTo(cx + cw / 2, baseY);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
  }
  targetCtx.restore();
}

function drawArLayer(targetCtx, width, height) {
  if (state.arProp === 'none') return;

  if (state.latestLandmarks?.length) {
    state.latestLandmarks.forEach((landmarks) => {
      drawArPropOnContext(targetCtx, landmarks, width, height, state.arProp);
    });
  } else if (!arReady) {
    drawFallbackArProp(targetCtx, width, height, state.arProp);
  }
}

function arRenderLoop() {
  if (video.readyState >= 2) {
    if (arCanvas.width !== video.videoWidth || arCanvas.height !== video.videoHeight) {
      arCanvas.width = video.videoWidth;
      arCanvas.height = video.videoHeight;
    }

    if (faceLandmarker && state.arProp !== 'none' && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      try {
        const results = faceLandmarker.detectForVideo(video, performance.now());
        state.latestLandmarks = results.faceLandmarks || [];
      } catch (err) {
        state.latestLandmarks = null;
      }
    }

    arCtx.clearRect(0, 0, arCanvas.width, arCanvas.height);
    drawArLayer(arCtx, arCanvas.width, arCanvas.height);
  }
  requestAnimationFrame(arRenderLoop);
}

function drawArPropOnContext(targetCtx, landmarks, width, height, propType) {
  const leftTemple = landmarks[234];
  const rightTemple = landmarks[454];
  const forehead = landmarks[10];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const leftCheek = landmarks[116];
  const rightCheek = landmarks[345];

  if (!leftTemple || !rightTemple || !forehead) return;

  const lx = leftTemple.x * width;
  const ly = leftTemple.y * height;
  const rx = rightTemple.x * width;
  const ry = rightTemple.y * height;

  const faceWidth = Math.hypot(rx - lx, ry - ly);
  const angle = Math.atan2(ry - ly, rx - lx);
  const fx = forehead.x * width;
  const fy = forehead.y * height;

  targetCtx.save();

  if (propType === 'glasses') {
    const ex = ((leftEye.x + rightEye.x) / 2) * width;
    const ey = ((leftEye.y + rightEye.y) / 2) * height;
    targetCtx.translate(ex, ey);
    targetCtx.rotate(angle);
    const lensRadius = faceWidth * 0.22;
    const gap = faceWidth * 0.24;
    targetCtx.strokeStyle = '#ff4d94';
    targetCtx.lineWidth = Math.max(4, faceWidth * 0.03);
    targetCtx.beginPath();
    targetCtx.moveTo(-gap + lensRadius * 0.5, 0);
    targetCtx.lineTo(gap - lensRadius * 0.5, 0);
    targetCtx.stroke();
    [-gap, gap].forEach((ox) => {
      drawHeartShape(targetCtx, ox, -lensRadius * 0.45, lensRadius * 1.4, 'rgba(255, 77, 148, 0.55)', '#ffffff');
    });
  } else if (propType === 'blush') {
    [leftCheek, rightCheek].forEach((cheek) => {
      const cx = cheek.x * width;
      const cy = cheek.y * height;
      const r = faceWidth * 0.16;
      const grad = targetCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      grad.addColorStop(0, 'rgba(255, 105, 155, 0.65)');
      grad.addColorStop(1, 'rgba(255, 105, 155, 0)');
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
      targetCtx.fill();
    });
  } else if (propType === 'crown') {
    targetCtx.translate(fx, fy);
    targetCtx.rotate(angle);
    const cw = faceWidth * 0.62;
    const ch = faceWidth * 0.36;
    const baseY = -faceWidth * 0.14;
    targetCtx.fillStyle = '#ffd166';
    targetCtx.strokeStyle = '#f59e0b';
    targetCtx.lineWidth = 3;
    targetCtx.beginPath();
    targetCtx.moveTo(-cw / 2, baseY);
    targetCtx.lineTo(-cw / 2, baseY - ch * 0.75);
    targetCtx.lineTo(-cw / 4, baseY - ch * 0.35);
    targetCtx.lineTo(0, baseY - ch);
    targetCtx.lineTo(cw / 4, baseY - ch * 0.35);
    targetCtx.lineTo(cw / 2, baseY - ch * 0.75);
    targetCtx.lineTo(cw / 2, baseY);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
  }

  targetCtx.restore();
}

function drawHeartShape(c, x, y, size, fill, stroke) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  const topCurveHeight = size * 0.3;
  c.moveTo(0, topCurveHeight);
  c.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
  c.bezierCurveTo(-size / 2, (size + topCurveHeight) / 2, 0, (size + topCurveHeight) / 1.35, 0, size);
  c.bezierCurveTo(0, (size + topCurveHeight) / 1.35, size / 2, (size + topCurveHeight) / 2, size / 2, topCurveHeight);
  c.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = stroke;
  c.lineWidth = 3;
  c.stroke();
  c.restore();
}

function getFilterString() {
  const preset = filterPresets[state.filter] || filterPresets.none;
  const base = `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturate}%) sepia(${state.warmth}%)`;
  return preset.css ? `${base} ${preset.css}` : base;
}

function updateLiveVideoFilter() {
  const preset = filterPresets[state.filter] || filterPresets.none;
  video.style.filter = getFilterString();
  video.classList.toggle('mirrored', state.mirrored);
  arCanvas.classList.toggle('mirrored', state.mirrored);

  if (filterTintEl) {
    filterTintEl.style.setProperty('--filter-tint', preset.tint);
    filterTintEl.style.setProperty('--filter-blend', preset.blend);
    filterTintEl.style.setProperty('--filter-tint-opacity', String(preset.opacity));
  }

  vignetteEl.style.setProperty('--vignette-opacity', (state.vignette / 100).toFixed(2));
}

function setActivePill(containerSelector, attr, value) {
  document.querySelectorAll(`${containerSelector} .pill`).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset[attr] === value);
  });
}

function setActiveThemeCard(themeKey) {
  document.querySelectorAll('.poster-card').forEach((card) => {
    card.classList.toggle('active', card.dataset.theme === themeKey);
  });
}

document.getElementById('arPropPills')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.pill[data-ar]');
  if (!btn) return;
  state.arProp = btn.dataset.ar;
  setActivePill('#arPropPills', 'ar', state.arProp);
  arCtx.clearRect(0, 0, arCanvas.width, arCanvas.height);
  drawArLayer(arCtx, arCanvas.width, arCanvas.height);
});

document.querySelectorAll('#modeBar .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    setActivePill('#modeBar', 'mode', state.mode);

    if (state.mode === 'classic') {
      state.layout = 'strip4';
      state.posterFont = 'Fredoka';
      state.vignette = 15;
    } else if (state.mode === 'poster') {
      state.layout = 'magazine';
      state.theme = 'minimal';
      state.posterFont = 'Playfair Display';
      state.caption = 'MOCHI VOGUE';
      state.subtitle = 'WINTER EDITION • VOL. 26';
      state.vignette = 24;
    } else if (state.mode === 'cute') {
      state.layout = 'polaroid';
      state.theme = 'strawberry';
      state.posterFont = 'Fredoka';
      state.arProp = 'glasses';
      state.saturate = 122;
      setActivePill('#arPropPills', 'ar', 'glasses');
    }

    document.getElementById('posterFontSelect').value = state.posterFont;
    document.getElementById('captionInput').value = state.caption;
    document.getElementById('subtitleInput').value = state.subtitle;
    syncSliderInputs();
    setActivePill('#layoutPills', 'layout', state.layout);
    setActiveThemeCard(state.theme);
    updateLiveVideoFilter();
    renderPoster();
  });
});

function syncSliderInputs() {
  ['brightness', 'contrast', 'warmth', 'saturate'].forEach((id) => {
    document.getElementById(id).value = state[id];
    document.getElementById(`val-${id}`).textContent = `${state[id]}%`;
  });
  document.getElementById('vignetteRange').value = state.vignette;
  document.getElementById('val-vignette').textContent = `${state.vignette}%`;
}

['brightness', 'contrast', 'warmth', 'saturate'].forEach((id) => {
  const input = document.getElementById(id);
  input.addEventListener('input', (e) => {
    state[id] = Number(e.target.value);
    document.getElementById(`val-${id}`).textContent = `${state[id]}%`;
    updateLiveVideoFilter();
  });
});

document.getElementById('vignetteRange').addEventListener('input', (e) => {
  state.vignette = Number(e.target.value);
  document.getElementById('val-vignette').textContent = `${state.vignette}%`;
  updateLiveVideoFilter();
  renderPoster();
});

const mirrorBtn = document.getElementById('mirrorBtn');
mirrorBtn.addEventListener('click', () => {
  state.mirrored = !state.mirrored;
  mirrorBtn.textContent = `🪞 Mirror: ${state.mirrored ? 'On' : 'Off'}`;
  updateLiveVideoFilter();
});

document.querySelectorAll('#filterPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.filter = btn.dataset.filter;
    setActivePill('#filterPills', 'filter', state.filter);
    updateLiveVideoFilter();
    renderPoster();
  });
});

document.querySelectorAll('#layoutPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.layout = btn.dataset.layout;
    setActivePill('#layoutPills', 'layout', state.layout);

    if (state.layout === 'wanted') {
      state.theme = 'pirate';
      state.posterFont = 'Playfair Display';
      if (state.caption === 'MOCHI STUDIO') state.caption = 'MONKEY D. MOCHI';
      if (state.subtitle === 'LIMITED EDITION • DEC 2026') state.subtitle = '3,000,000,000';
      document.getElementById('posterFontSelect').value = state.posterFont;
      document.getElementById('captionInput').value = state.caption;
      document.getElementById('subtitleInput').value = state.subtitle;
      setActiveThemeCard(state.theme);
    }

    renderPoster();
  });
});

document.querySelectorAll('.poster-card').forEach((card) => {
  card.addEventListener('click', () => {
    state.theme = card.dataset.theme;
    setActiveThemeCard(state.theme);
    renderPoster();
  });
});

document.getElementById('posterFontSelect').addEventListener('change', (e) => {
  state.posterFont = e.target.value;
  renderPoster();
});

document.getElementById('posterBgInput').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      state.customBg = img;
      renderPoster();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById('clearBgBtn').addEventListener('click', () => {
  state.customBg = null;
  document.getElementById('posterBgInput').value = '';
  renderPoster();
});

document.getElementById('captionInput').addEventListener('input', (e) => {
  state.caption = e.target.value;
  renderPoster();
});

document.getElementById('subtitleInput').addEventListener('input', (e) => {
  state.subtitle = e.target.value;
  renderPoster();
});

function getRequiredShotCount() {
  if (state.layout === 'magazine' || state.layout === 'wanted') return 1;
  if (state.layout === 'ticket') return 2;
  return 4;
}

function snapPhoto(targetSlot = null) {
  flashEl.classList.add('flash');
  setTimeout(() => flashEl.classList.remove('flash'), 140);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = video.videoWidth || 800;
  tempCanvas.height = video.videoHeight || 600;
  const tCtx = tempCanvas.getContext('2d');

  tCtx.save();
  if (state.mirrored) {
    tCtx.translate(tempCanvas.width, 0);
    tCtx.scale(-1, 1);
  }
  tCtx.filter = getFilterString();
  tCtx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);
  tCtx.filter = 'none';
  drawArLayer(tCtx, tempCanvas.width, tempCanvas.height);
  tCtx.restore();

  const preset = filterPresets[state.filter] || filterPresets.none;
  if (preset.opacity > 0 && preset.tint !== 'transparent') {
    tCtx.save();
    tCtx.globalAlpha = preset.opacity;
    tCtx.globalCompositeOperation = preset.blend;
    if (preset.tint.startsWith('linear-gradient') || preset.tint.startsWith('radial-gradient')) {
      const grad = tCtx.createLinearGradient(0, 0, tempCanvas.width, tempCanvas.height);
      grad.addColorStop(0, 'rgba(255, 143, 196, 0.35)');
      grad.addColorStop(1, 'rgba(168, 85, 247, 0.25)');
      tCtx.fillStyle = grad;
    } else {
      tCtx.fillStyle = preset.tint;
    }
    tCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
    tCtx.restore();
  }

  if (state.vignette > 0) {
    const grad = tCtx.createRadialGradient(
      tempCanvas.width / 2,
      tempCanvas.height / 2,
      tempCanvas.width * 0.25,
      tempCanvas.width / 2,
      tempCanvas.height / 2,
      tempCanvas.width * 0.65
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(28,16,26,${(state.vignette / 100).toFixed(2)})`);
    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
  }

  const img = new Image();
  img.onload = () => {
    if (targetSlot !== null) {
      state.photos[targetSlot] = img;
    } else {
      state.photos.push(img);
    }
    renderPoster();
  };
  img.src = tempCanvas.toDataURL('image/png');
}

async function runCountdown(delaySec) {
  if (delaySec <= 0) return;
  countdownEl.classList.add('active');
  for (let s = delaySec; s > 0; s--) {
    countdownEl.textContent = s;
    await wait(1000);
  }
  countdownEl.classList.remove('active');
}

async function startSession() {
  if (state.isCapturing) return;
  state.isCapturing = true;
  document.getElementById('startBoothBtn').disabled = true;

  const needed = getRequiredShotCount();
  state.photos = [];
  renderPoster();

  const delaySec = parseInt(document.getElementById('timerSelect').value, 10);
  for (let i = 0; i < needed; i++) {
    await runCountdown(delaySec);
    snapPhoto();
    await wait(450);
  }

  state.isCapturing = false;
  document.getElementById('startBoothBtn').disabled = false;
}

async function retakeSlot(slotIndex) {
  if (state.isCapturing) return;
  state.isCapturing = true;
  const delaySec = parseInt(document.getElementById('timerSelect').value, 10);
  await runCountdown(delaySec);
  snapPhoto(slotIndex);
  state.isCapturing = false;
}

document.getElementById('startBoothBtn').addEventListener('click', startSession);
document.getElementById('retakeBtn').addEventListener('click', () => {
  state.photos = [];
  renderPoster();
});

document.getElementById('surpriseBtn').addEventListener('click', () => {
  const themeKeys = Object.keys(themes);
  const layoutKeys = ['strip4', 'grid4', 'magazine', 'polaroid', 'ticket', 'wanted'];
  const filterKeys = Object.keys(filterPresets);
  const arKeys = ['none', 'glasses', 'blush', 'crown'];

  state.theme = themeKeys[Math.floor(Math.random() * themeKeys.length)];
  state.layout = layoutKeys[Math.floor(Math.random() * layoutKeys.length)];
  state.filter = filterKeys[Math.floor(Math.random() * filterKeys.length)];
  state.arProp = arKeys[Math.floor(Math.random() * arKeys.length)];
  state.customBg = null;

  setActiveThemeCard(state.theme);
  setActivePill('#layoutPills', 'layout', state.layout);
  setActivePill('#filterPills', 'filter', state.filter);
  setActivePill('#arPropPills', 'ar', state.arProp);
  updateLiveVideoFilter();
  renderPoster();
});

function addSticker(emoji) {
  state.stickers.push({
    emoji,
    x: canvas.width / 2 + (Math.random() * 80 - 40),
    y: canvas.height / 2 + (Math.random() * 80 - 40),
    size: 56,
    rotation: 0
  });
  state.selectedStickerIndex = state.stickers.length - 1;
  renderPoster();
}

document.querySelectorAll('#stickerTray .sticker-btn').forEach((btn) => {
  btn.addEventListener('click', () => addSticker(btn.textContent));
});

document.getElementById('stickerSmallerBtn').addEventListener('click', () => {
  const s = state.stickers[state.selectedStickerIndex];
  if (!s) return;
  s.size = Math.max(24, s.size - 10);
  renderPoster();
});

document.getElementById('stickerBiggerBtn').addEventListener('click', () => {
  const s = state.stickers[state.selectedStickerIndex];
  if (!s) return;
  s.size = Math.min(140, s.size + 10);
  renderPoster();
});

document.getElementById('stickerRotateBtn').addEventListener('click', () => {
  const s = state.stickers[state.selectedStickerIndex];
  if (!s) return;
  s.rotation = (s.rotation + 15) % 360;
  renderPoster();
});

document.getElementById('deleteStickerBtn').addEventListener('click', () => {
  if (state.selectedStickerIndex < 0) return;
  state.stickers.splice(state.selectedStickerIndex, 1);
  state.selectedStickerIndex = state.stickers.length - 1;
  renderPoster();
});

document.getElementById('clearStickersBtn').addEventListener('click', () => {
  state.stickers = [];
  state.selectedStickerIndex = -1;
  renderPoster();
});

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
}

canvas.addEventListener('pointerdown', (e) => {
  const pt = getCanvasCoords(e);
  for (let i = state.stickers.length - 1; i >= 0; i--) {
    const s = state.stickers[i];
    if (Math.hypot(pt.x - s.x, pt.y - s.y) < s.size * 0.75) {
      state.selectedStickerIndex = i;
      state.draggingSticker = s;
      canvas.setPointerCapture(e.pointerId);
      renderPoster();
      return;
    }
  }
  state.selectedStickerIndex = -1;
  const slotIdx = state.slotRects.findIndex(
    (r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h
  );
  if (slotIdx !== -1 && state.photos[slotIdx]) {
    retakeSlot(slotIdx);
  } else {
    renderPoster();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.draggingSticker) return;
  const pt = getCanvasCoords(e);
  state.draggingSticker.x = pt.x;
  state.draggingSticker.y = pt.y;
  renderPoster();
});

canvas.addEventListener('pointerup', () => {
  state.draggingSticker = null;
});

function drawCoverImage(img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawSlotContent(slot, idx, theme) {
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

  if (state.photos[idx]) {
    drawCoverImage(state.photos[idx], slot.x, slot.y, slot.w, slot.h);
  } else {
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.45;
    ctx.font = `600 20px "${state.posterFont}", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`Photo ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2 + 6);
    ctx.globalAlpha = 1;
  }
}

function drawBarcode(x, y, w, h, color) {
  ctx.fillStyle = color;
  let cursor = x;
  const pattern = [3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2];
  let idx = 0;
  while (cursor < x + w) {
    const barW = pattern[idx % pattern.length] * 2;
    if (idx % 2 === 0 && cursor + barW <= x + w) {
      ctx.fillRect(cursor, y, barW, h);
    }
    cursor += barW + 2;
    idx++;
  }
}

function renderPoster() {
  const t = themes[state.theme];
  const font = state.posterFont;
  const titleText = (state.caption || 'MOCHI STUDIO').toUpperCase();
  const subText = state.subtitle || 'LIMITED EDITION • 2026';

  if (state.layout === 'strip4') {
    const pad = 32;
    const gap = 20;
    const footerH = 110;
    canvas.width = 360 + pad * 2;
    canvas.height = pad + (270 + gap) * 4 + footerH;
    paintBackground(t);
    const slots = [];
    for (let i = 0; i < 4; i++) slots.push({ x: pad, y: pad + i * (270 + gap), w: 360, h: 270 });
    state.slotRects = slots;
    slots.forEach((s, idx) => drawSlotContent(s, idx, t));
    ctx.fillStyle = t.text;
    ctx.textAlign = 'center';
    ctx.font = `700 24px "${font}", sans-serif`;
    ctx.fillText(titleText, canvas.width / 2, canvas.height - 62);
    ctx.fillStyle = t.sub;
    ctx.font = `600 14px Quicksand, sans-serif`;
    ctx.fillText(subText, canvas.width / 2, canvas.height - 34);
  } else if (state.layout === 'grid4') {
    const pad = 32;
    const gap = 20;
    const footerH = 110;
    canvas.width = pad * 2 + 320 * 2 + gap;
    canvas.height = pad + (240 + gap) * 2 + footerH;
    paintBackground(t);
    const slots = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        slots.push({ x: pad + c * (320 + gap), y: pad + r * (240 + gap), w: 320, h: 240 });
      }
    }
    state.slotRects = slots;
    slots.forEach((s, idx) => drawSlotContent(s, idx, t));
    ctx.fillStyle = t.text;
    ctx.textAlign = 'center';
    ctx.font = `700 26px "${font}", sans-serif`;
    ctx.fillText(titleText, canvas.width / 2, canvas.height - 62);
    ctx.fillStyle = t.sub;
    ctx.font = `600 15px Quicksand, sans-serif`;
    ctx.fillText(subText, canvas.width / 2, canvas.height - 34);
  } else if (state.layout === 'magazine') {
    canvas.width = 640;
    canvas.height = 860;
    paintBackground(t);
    const photoSlot = { x: 36, y: 140, w: 568, h: 610 };
    state.slotRects = [photoSlot];
    drawSlotContent(photoSlot, 0, t);
    ctx.fillStyle = t.text;
    ctx.textAlign = 'center';
    ctx.font = `900 58px "${font}", serif`;
    ctx.fillText(titleText, canvas.width / 2, 92);
    ctx.fillStyle = t.sub;
    ctx.font = `700 15px "Space Mono", monospace`;
    ctx.fillText(subText, canvas.width / 2, 122);
    ctx.fillStyle = t.text;
    ctx.textAlign = 'left';
    ctx.font = `700 20px "${font}", sans-serif`;
    ctx.fillText('EXCLUSIVE STUDIO PORTRAIT', 40, 795);
    ctx.font = `600 14px Quicksand, sans-serif`;
    ctx.fillText(t.accent, 40, 822);
    drawBarcode(canvas.width - 140, 775, 100, 46, t.text);
  } else if (state.layout === 'polaroid') {
    canvas.width = 680;
    canvas.height = 860;
    paintBackground(t);
    ctx.fillStyle = t.text;
    ctx.textAlign = 'center';
    ctx.font = `700 32px "${font}", sans-serif`;
    ctx.fillText(titleText, canvas.width / 2, 64);
    const centers = [
      { cx: 195, cy: 255, angle: -0.06 },
      { cx: 485, cy: 265, angle: 0.05 },
      { cx: 195, cy: 555, angle: 0.04 },
      { cx: 485, cy: 565, angle: -0.05 }
    ];
    const slots = [];
    centers.forEach((item, idx) => {
      const cardW = 245;
      const cardH = 265;
      const photoW = 215;
      const photoH = 195;
      ctx.save();
      ctx.translate(item.cx, item.cy);
      ctx.rotate(item.angle);
      ctx.shadowColor = 'rgba(0,0,0,0.16)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
      ctx.shadowBlur = 0;
      const localSlot = { x: -photoW / 2, y: -cardH / 2 + 16, w: photoW, h: photoH };
      drawSlotContent(localSlot, idx, t);
      ctx.fillStyle = t.border;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(-34, -cardH / 2 - 10, 68, 20);
      ctx.globalAlpha = 1;
      ctx.restore();
      slots.push({ x: item.cx - photoW / 2, y: item.cy - cardH / 2 + 16, w: photoW, h: photoH });
    });
    state.slotRects = slots;
    ctx.fillStyle = t.sub;
    ctx.textAlign = 'center';
    ctx.font = `700 18px Quicksand, sans-serif`;
    ctx.fillText(subText, canvas.width / 2, 790);
    ctx.fillText(t.accent, canvas.width / 2, 822);
  } else if (state.layout === 'ticket') {
    canvas.width = 620;
    canvas.height = 840;
    paintBackground(t);
    ctx.fillStyle = t.border;
    ctx.fillRect(32, 32, canvas.width - 64, 96);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `700 32px "${font}", sans-serif`;
    ctx.fillText(titleText, canvas.width / 2, 88);
    const slots = [
      { x: 48, y: 152, w: 524, h: 245 },
      { x: 48, y: 415, w: 524, h: 245 }
    ];
    state.slotRects = slots;
    slots.forEach((s, idx) => drawSlotContent(s, idx, t));
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(32, 686);
    ctx.lineTo(canvas.width - 32, 686);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = t.text;
    ctx.textAlign = 'left';
    ctx.font = `700 16px "Space Mono", monospace`;
    ctx.fillText('ADMIT ONE • VIP BOOTH', 48, 728);
    ctx.fillStyle = t.sub;
    ctx.font = `600 14px Quicksand, sans-serif`;
    ctx.fillText(subText, 48, 758);
    ctx.fillText(t.accent, 48, 786);
    drawBarcode(canvas.width - 170, 712, 122, 68, t.text);
  } else if (state.layout === 'wanted') {
    canvas.width = 640;
    canvas.height = 900;
    paintBackground(t);
    if (!state.customBg) drawParchmentTexture();

    // Outer & inner weathered poster borders
    ctx.strokeStyle = t.text;
    ctx.lineWidth = 5;
    ctx.strokeRect(26, 26, canvas.width - 52, canvas.height - 52);
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    // "WANTED" Header
    ctx.fillStyle = t.text;
    ctx.textAlign = 'center';
    ctx.font = `900 84px "Playfair Display", Georgia, serif`;
    ctx.fillText('WANTED', canvas.width / 2, 118);

    // Photo Frame
    const photoSlot = { x: 64, y: 146, w: 512, h: 420 };
    state.slotRects = [photoSlot];
    drawSlotContent(photoSlot, 0, t);
    ctx.strokeStyle = t.text;
    ctx.lineWidth = 4;
    ctx.strokeRect(photoSlot.x, photoSlot.y, photoSlot.w, photoSlot.h);

    // "DEAD OR ALIVE" Banner
    ctx.fillStyle = t.text;
    ctx.font = `900 40px "Playfair Display", Georgia, serif`;
    ctx.fillText('DEAD OR ALIVE', canvas.width / 2, 622);

    // Pirate Name (auto-scales if long)
    const pirateName = (state.caption || 'MONKEY D. MOCHI').toUpperCase();
    let nameSize = 54;
    ctx.font = `900 ${nameSize}px "Playfair Display", Georgia, serif`;
    while (ctx.measureText(pirateName).width > canvas.width - 110 && nameSize > 28) {
      nameSize -= 2;
      ctx.font = `900 ${nameSize}px "Playfair Display", Georgia, serif`;
    }
    ctx.fillText(pirateName, canvas.width / 2, 692);

    // Berry Symbol + Bounty Amount
    const rawBounty = (state.subtitle || '3,000,000,000').replace(/^฿\s*/i, '').trim();
    const bountyDisplay = `฿ ${rawBounty} -`;
    ctx.font = `700 38px "Space Mono", monospace`;
    ctx.fillText(bountyDisplay, canvas.width / 2, 760);

    // Bottom Marine Fine Print & Stamp
    ctx.strokeStyle = t.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 792);
    ctx.lineTo(canvas.width - 64, 792);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `700 10px "Space Mono", monospace`;
    ctx.fillText('KONO SAKUHIN WA FICTION DETHUNODE JITSUZAISURU', 64, 816);
    ctx.fillText('JINBUTSU DANTAI SONOTA NO SOSHIKI TO DOITSU NO', 64, 832);
    ctx.fillText('MEISHOU GA GEKICHU NI TOUJYOU SHITATOSHITEMO.', 64, 848);

    ctx.textAlign = 'right';
    ctx.font = `900 30px "Playfair Display", Georgia, serif`;
    ctx.fillText('MARINE', canvas.width - 64, 842);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  state.stickers.forEach((s, idx) => {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((s.rotation * Math.PI) / 180);
    ctx.font = `${s.size}px serif`;
    ctx.fillText(s.emoji, 0, 0);
    if (idx === state.selectedStickerIndex) {
      ctx.strokeStyle = '#ff7eb3';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-s.size * 0.55, -s.size * 0.55, s.size * 1.1, s.size * 1.1);
    }
    ctx.restore();
  });
}

function drawParchmentTexture() {
  ctx.save();
  const grad = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.28,
    canvas.width / 2,
    canvas.height / 2,
    canvas.height * 0.72
  );
  grad.addColorStop(0, 'rgba(255, 248, 231, 0.22)');
  grad.addColorStop(1, 'rgba(139, 94, 43, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(74, 46, 22, 0.06)';
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % canvas.width;
    const y = (i * 137) % canvas.height;
    const r = (i % 3) + 1;
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();
}

function paintBackground(t) {
  if (state.customBg) {
    drawCoverImage(state.customBg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
}

document.getElementById('downloadBtn').addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `mochi-poster-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
});

const qrModal = document.getElementById('qrModal');
const qrContainer = document.getElementById('qrcode');
const qrStatus = document.getElementById('qrStatus');
const shareUrlLink = document.getElementById('shareUrlLink');

function renderQrCode(url) {
  qrContainer.innerHTML = '';
  new QRCode(qrContainer, {
    text: url,
    width: 180,
    height: 180,
    colorDark: '#4a3b47',
    colorLight: '#fff5f8'
  });
  shareUrlLink.href = url;
  shareUrlLink.textContent = url;
}

document.getElementById('qrBtn').addEventListener('click', () => {
  const shareUrl = window.location.href.startsWith('http')
    ? window.location.href
    : 'https://github.com';
  qrStatus.textContent = 'Scan this QR code to open Mochi Booth on your phone.';
  renderQrCode(shareUrl);
  qrModal.classList.add('open');
});

document.getElementById('closeQrBtn').addEventListener('click', () => {
  qrModal.classList.remove('open');
});

// Boot
syncSliderInputs();
updateLiveVideoFilter();
renderPoster();
initCamera();
initFaceTracker();