const video = document.getElementById('video');
const canvas = document.getElementById('posterCanvas');
const ctx = canvas.getContext('2d');
const countdownEl = document.getElementById('countdown');
const flashEl = document.getElementById('flash');
const vignetteEl = document.getElementById('vignette');
const stageHint = document.getElementById('stageHint');

const state = {
  mode: 'classic', // 'classic', 'studio', 'cute'
  photos: [],
  layout: 'strip4', // 'strip4', 'grid4', 'single'
  theme: 'strawberry',
  customBg: null,
  filter: 'none',
  mirrored: true,
  isCapturing: false,
  brightness: 105,
  contrast: 102,
  warmth: 10,
  saturate: 110,
  vignette: 15,
  caption: 'MOCHI BOOTH • 2026',
  stickers: [], // { emoji, x, y, size, rotation }
  selectedStickerIndex: -1,
  draggingSticker: null,
  slotRects: []
};

const themes = {
  strawberry: { bg: '#ffd6e7', border: '#ff8fab', text: '#be185d', accent: '🍓 💖 ✨' },
  lavender:   { bg: '#ede9fe', border: '#c084fc', text: '#6b21a8', accent: '🦄 💜 ☁️' },
  cream:      { bg: '#fef3c7', border: '#fbbf24', text: '#92400e', accent: '🧸 🍯 🌼' },
  y2k:        { bg: '#e0f2fe', border: '#38bdf8', text: '#0369a1', accent: '🦋 💿 ⚡' },
  midnight:   { bg: '#1e1b4b', border: '#818cf8', text: '#e0e7ff', accent: '🌙 ⭐ 🪐' },
  minimal:    { bg: '#ffffff', border: '#e5e7eb', text: '#374151', accent: '📸 • STUDIO' }
};

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function initCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    stageHint.textContent = 'Webcam API unavailable in this browser context.';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' },
      audio: false
    });
    video.srcObject = stream;
  } catch (err) {
    stageHint.textContent = 'Camera blocked. Allow webcam access to capture photos.';
  }
}

function getFilterString() {
  let base = `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturate}%) sepia(${state.warmth}%)`;
  if (state.filter === 'peach') base += ' hue-rotate(-10deg) brightness(106%)';
  if (state.filter === 'lavender') base += ' hue-rotate(18deg) saturate(115%)';
  if (state.filter === 'vintage') base += ' sepia(35%) contrast(92%) brightness(96%)';
  if (state.filter === 'bw') base += ' grayscale(100%) contrast(120%)';
  return base;
}

function updateLiveVideoFilter() {
  video.style.filter = getFilterString();
  video.classList.toggle('mirrored', state.mirrored);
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

// Booth Mode Presets
document.querySelectorAll('#modeBar .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mode = btn.dataset.mode;
    setActivePill('#modeBar', 'mode', state.mode);

    if (state.mode === 'classic') {
      state.layout = 'strip4';
      state.vignette = 15;
    } else if (state.mode === 'studio') {
      state.layout = 'single';
      state.brightness = 112;
      state.contrast = 108;
      state.vignette = 32;
    } else if (state.mode === 'cute') {
      state.layout = 'grid4';
      state.saturate = 122;
      state.vignette = 10;
      if (state.stickers.length === 0) {
        addSticker('🎀');
        addSticker('💖');
      }
    }

    syncSliderInputs();
    setActivePill('#layoutPills', 'layout', state.layout);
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

// Lighting & Vignette Sliders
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

// Mirror Toggle
const mirrorBtn = document.getElementById('mirrorBtn');
mirrorBtn.addEventListener('click', () => {
  state.mirrored = !state.mirrored;
  mirrorBtn.textContent = `🪞 Mirror: ${state.mirrored ? 'On' : 'Off'}`;
  updateLiveVideoFilter();
});

// Filter Pills
document.querySelectorAll('#filterPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.filter = btn.dataset.filter;
    setActivePill('#filterPills', 'filter', state.filter);
    updateLiveVideoFilter();
    renderPoster();
  });
});

// Layout Pills
document.querySelectorAll('#layoutPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.layout = btn.dataset.layout;
    setActivePill('#layoutPills', 'layout', state.layout);
    renderPoster();
  });
});

// Theme Cards
document.querySelectorAll('.poster-card').forEach((card) => {
  card.addEventListener('click', () => {
    state.theme = card.dataset.theme;
    setActiveThemeCard(state.theme);
    renderPoster();
  });
});

// Custom Poster Background Upload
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

// Caption Input
document.getElementById('captionInput').addEventListener('input', (e) => {
  state.caption = e.target.value;
  renderPoster();
});

// Capture Frame into Slot
function snapPhoto(targetSlot = null) {
  flashEl.classList.add('flash');
  setTimeout(() => flashEl.classList.remove('flash'), 140);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = video.videoWidth || 800;
  tempCanvas.height = video.videoHeight || 600;
  const tCtx = tempCanvas.getContext('2d');

  tCtx.filter = getFilterString();
  if (state.mirrored) {
    tCtx.translate(tempCanvas.width, 0);
    tCtx.scale(-1, 1);
  }
  tCtx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);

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

  const needed = state.layout === 'single' ? 1 : 4;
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

// Surprise Me
document.getElementById('surpriseBtn').addEventListener('click', () => {
  const themeKeys = Object.keys(themes);
  const filterKeys = ['none', 'peach', 'lavender', 'vintage', 'bw'];
  state.theme = themeKeys[Math.floor(Math.random() * themeKeys.length)];
  state.filter = filterKeys[Math.floor(Math.random() * filterKeys.length)];
  state.customBg = null;

  setActiveThemeCard(state.theme);
  setActivePill('#filterPills', 'filter', state.filter);
  updateLiveVideoFilter();
  renderPoster();
});

// Stickers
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

// Pointer Dragging (Mouse + Touch) & Slot Retake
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

function renderPoster() {
  const t = themes[state.theme];
  const pad = 32;
  const gap = 20;
  const footerH = 100;

  if (state.layout === 'strip4') {
    canvas.width = 360 + pad * 2;
    canvas.height = pad + (270 + gap) * 4 + footerH;
  } else if (state.layout === 'grid4') {
    canvas.width = pad * 2 + 320 * 2 + gap;
    canvas.height = pad + (240 + gap) * 2 + footerH;
  } else {
    canvas.width = 540 + pad * 2;
    canvas.height = pad + 405 + gap + footerH;
  }

  if (state.customBg) {
    drawCoverImage(state.customBg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.strokeStyle = t.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  const slots = [];
  if (state.layout === 'strip4') {
    for (let i = 0; i < 4; i++) slots.push({ x: pad, y: pad + i * (270 + gap), w: 360, h: 270 });
  } else if (state.layout === 'grid4') {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        slots.push({ x: pad + c * (320 + gap), y: pad + r * (240 + gap), w: 320, h: 240 });
      }
    }
  } else {
    slots.push({ x: pad, y: pad, w: 540, h: 405 });
  }
  state.slotRects = slots;

  slots.forEach((slot, idx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

    if (state.photos[idx]) {
      drawCoverImage(state.photos[idx], slot.x, slot.y, slot.w, slot.h);
    } else {
      ctx.fillStyle = t.text;
      ctx.globalAlpha = 0.5;
      ctx.font = '600 20px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Photo ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2 + 6);
      ctx.globalAlpha = 1;
    }
  });

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(pad, canvas.height - footerH - 8, canvas.width - pad * 2, footerH - 4);

  ctx.fillStyle = t.text;
  ctx.textAlign = 'center';
  ctx.font = '700 24px Fredoka, sans-serif';
  ctx.fillText(state.caption || 'MOCHI BOOTH', canvas.width / 2, canvas.height - 54);

  ctx.font = '600 16px Quicksand, sans-serif';
  ctx.fillText(t.accent, canvas.width / 2, canvas.height - 26);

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

// Download HD PNG
document.getElementById('downloadBtn').addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `mochi-booth-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
});

// QR Sharing (Fallback link + Optional Cloudinary / ImgBB upload)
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
  const fallbackUrl = window.location.href.startsWith('http')
    ? window.location.href
    : 'https://github.com';
  qrStatus.textContent = 'Showing booth link. Upload below to encode the actual PNG into the QR.';
  renderQrCode(fallbackUrl);
  qrModal.classList.add('open');
});

document.getElementById('uploadPhotoBtn').addEventListener('click', async () => {
  const provider = document.getElementById('uploadProvider').value;
  const endpoint = document.getElementById('uploadEndpoint').value.trim();
  const key = document.getElementById('uploadKey').value.trim();

  if (provider === 'none') {
    const fallbackUrl = window.location.href.startsWith('http')
      ? window.location.href
      : 'https://github.com';
    renderQrCode(fallbackUrl);
    return;
  }

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  qrStatus.textContent = 'Uploading poster...';

  try {
    let imageUrl = '';
    if (provider === 'cloudinary') {
      if (!endpoint || !key) throw new Error('Enter Cloudinary cloud name and unsigned preset.');
      const form = new FormData();
      form.append('file', dataUrl);
      form.append('upload_preset', key);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(endpoint)}/image/upload`, {
        method: 'POST',
        body: form
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Cloudinary upload failed.');
      imageUrl = json.secure_url;
    } else if (provider === 'imgbb') {
      if (!key) throw new Error('Enter an ImgBB API key.');
      const base64 = dataUrl.split(',')[1];
      const form = new FormData();
      form.append('image', base64);
      const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        body: form
      });
      const json = await res.json();
      if (!res.ok || !json.data?.url) throw new Error(json.error?.message || 'ImgBB upload failed.');
      imageUrl = json.data.url;
    }

    renderQrCode(imageUrl);
    qrStatus.textContent = 'Uploaded. Scan the QR code to download the poster.';
  } catch (err) {
    qrStatus.textContent = err.message;
  }
});

document.getElementById('closeQrBtn').addEventListener('click', () => {
  qrModal.classList.remove('open');
});

// Boot
initCamera();
syncSliderInputs();
updateLiveVideoFilter();
renderPoster();