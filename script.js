const video = document.getElementById('video');
const canvas = document.getElementById('posterCanvas');
const ctx = canvas.getContext('2d');
const countdownEl = document.getElementById('countdown');
const flashEl = document.getElementById('flash');

// App State
const state = {
  photos: [],
  layout: 'strip4', // 'strip4', 'grid4', 'single'
  theme: 'strawberry',
  filter: 'none',
  brightness: 105,
  contrast: 102,
  warmth: 10,
  saturate: 110,
  caption: 'MOCHI BOOTH • 2026',
  stickers: [], // { emoji, x, y, size }
  draggingSticker: null
};

const themes = {
  strawberry: { bg: '#ffd6e7', border: '#ff8fab', text: '#be185d', accent: '🍓 💖 ✨' },
  lavender:   { bg: '#ede9fe', border: '#c084fc', text: '#6b21a8', accent: '🦄 💜 ☁️' },
  cream:      { bg: '#fef3c7', border: '#fbbf24', text: '#92400e', accent: '🧸 🍯 🌼' },
  y2k:        { bg: '#e0f2fe', border: '#38bdf8', text: '#0369a1', accent: '🦋 💿 ⚡' },
  midnight:   { bg: '#1e1b4b', border: '#818cf8', text: '#e0e7ff', accent: '🌙 ⭐ 🪐' },
  minimal:    { bg: '#ffffff', border: '#e5e7eb', text: '#374151', accent: '📸 • STUDIO' }
};

// Initialize Webcam
async function initCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' },
      audio: false
    });
    video.srcObject = stream;
  } catch (err) {
    alert('Camera access is needed for Mochi Booth! Please allow webcam permissions and reload.');
  }
}

// Build CSS Filter String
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
}

// Lighting Sliders
['brightness', 'contrast', 'warmth', 'saturate'].forEach((id) => {
  const input = document.getElementById(id);
  input.addEventListener('input', (e) => {
    state[id] = e.target.value;
    document.getElementById(`val-${id}`).textContent = `${e.target.value}%`;
    updateLiveVideoFilter();
  });
});

// Filter Pills
document.querySelectorAll('#filterPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filterPills .pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.filter = btn.dataset.filter;
    updateLiveVideoFilter();
    renderPoster();
  });
});

// Layout Pills (Live Update!)
document.querySelectorAll('#layoutPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#layoutPills .pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.layout = btn.dataset.layout;
    renderPoster();
  });
});

// Poster Theme Selector (Live Update!)
document.querySelectorAll('.poster-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.poster-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    state.theme = card.dataset.theme;
    renderPoster();
  });
});

// Caption Input (Live Update!)
document.getElementById('captionInput').addEventListener('input', (e) => {
  state.caption = e.target.value;
  renderPoster();
});

// Capture Single Frame
function snapPhoto() {
  flashEl.classList.add('flash');
  setTimeout(() => flashEl.classList.remove('flash'), 120);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = video.videoWidth || 800;
  tempCanvas.height = video.videoHeight || 600;
  const tCtx = tempCanvas.getContext('2d');

  tCtx.filter = getFilterString();
  tCtx.translate(tempCanvas.width, 0);
  tCtx.scale(-1, 1);
  tCtx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);

  const img = new Image();
  img.src = tempCanvas.toDataURL('image/png');
  img.onload = () => {
    state.photos.push(img);
    renderPoster();
  };
}

// Run Countdown & Multi-Shot Sequence
async function startSession() {
  const needed = state.layout === 'single' ? 1 : 4;
  state.photos = [];
  renderPoster();

  const delaySec = parseInt(document.getElementById('timerSelect').value, 10);

  for (let i = 0; i < needed; i++) {
    if (delaySec > 0) {
      countdownEl.classList.add('active');
      for (let s = delaySec; s > 0; s--) {
        countdownEl.textContent = s;
        await new Promise((r) => setTimeout(r, 1000));
      }
      countdownEl.classList.remove('active');
    }
    snapPhoto();
    await new Promise((r) => setTimeout(r, 450));
  }
}

document.getElementById('startBoothBtn').addEventListener('click', startSession);
document.getElementById('retakeBtn').addEventListener('click', () => {
  state.photos = [];
  renderPoster();
});

// Surprise Me Button
document.getElementById('surpriseBtn').addEventListener('click', () => {
  const themeKeys = Object.keys(themes);
  const filterKeys = ['none', 'peach', 'lavender', 'vintage', 'bw'];
  const randomTheme = themeKeys[Math.floor(Math.random() * themeKeys.length)];
  const randomFilter = filterKeys[Math.floor(Math.random() * filterKeys.length)];

  state.theme = randomTheme;
  state.filter = randomFilter;

  document.querySelectorAll('.poster-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.theme === randomTheme);
  });
  document.querySelectorAll('#filterPills .pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.filter === randomFilter);
  });

  updateLiveVideoFilter();
  renderPoster();
});

// Stickers
document.querySelectorAll('#stickerTray .sticker-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.stickers.push({
      emoji: btn.textContent,
      x: canvas.width / 2 + (Math.random() * 60 - 30),
      y: canvas.height / 2 + (Math.random() * 60 - 30),
      size: 54
    });
    renderPoster();
  });
});

document.getElementById('clearStickersBtn').addEventListener('click', () => {
  state.stickers = [];
  renderPoster();
});

// Drag Stickers on Canvas
canvas.addEventListener('mousedown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mouseX = (e.clientX - rect.left) * scaleX;
  const mouseY = (e.clientY - rect.top) * scaleY;

  for (let i = state.stickers.length - 1; i >= 0; i--) {
    const s = state.stickers[i];
    if (Math.hypot(mouseX - s.x, mouseY - s.y) < s.size * 0.7) {
      state.draggingSticker = s;
      break;
    }
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (!state.draggingSticker) return;
  const rect = canvas.getBoundingClientRect();
  state.draggingSticker.x = (e.clientX - rect.left) * (canvas.width / rect.width);
  state.draggingSticker.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  renderPoster();
});

window.addEventListener('mouseup', () => {
  state.draggingSticker = null;
});

// Render High-Res Poster Canvas (Updates Live!)
function renderPoster() {
  const t = themes[state.theme];
  const pad = 32;
  const gap = 20;
  const footerH = 100;

  if (state.layout === 'strip4') {
    const slotW = 360;
    const slotH = 270;
    canvas.width = slotW + pad * 2;
    canvas.height = pad + (slotH + gap) * 4 + footerH;
  } else if (state.layout === 'grid4') {
    const slotW = 320;
    const slotH = 240;
    canvas.width = pad * 2 + slotW * 2 + gap;
    canvas.height = pad + (slotH + gap) * 2 + footerH;
  } else {
    const slotW = 540;
    const slotH = 405;
    canvas.width = slotW + pad * 2;
    canvas.height = pad + slotH + gap + footerH;
  }

  // Poster Background
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Decorative Inner Border
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // Draw Photo Slots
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

  slots.forEach((slot, idx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

    if (state.photos[idx]) {
      ctx.drawImage(state.photos[idx], slot.x, slot.y, slot.w, slot.h);
    } else {
      ctx.fillStyle = t.text;
      ctx.globalAlpha = 0.45;
      ctx.font = '600 20px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Photo ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2 + 6);
      ctx.globalAlpha = 1;
    }
  });

  // Footer Caption & Accents
  ctx.fillStyle = t.text;
  ctx.textAlign = 'center';
  ctx.font = '700 24px Fredoka, sans-serif';
  ctx.fillText(state.caption || 'MOCHI BOOTH', canvas.width / 2, canvas.height - 54);

  ctx.font = '600 16px Quicksand, sans-serif';
  ctx.fillText(t.accent, canvas.width / 2, canvas.height - 26);

  // Draw Stickers
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  state.stickers.forEach((s) => {
    ctx.font = `${s.size}px serif`;
    ctx.fillText(s.emoji, s.x, s.y);
  });
}

// Download HD PNG
document.getElementById('downloadBtn').addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `mochi-booth-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
});

// QR Code Modal
const qrModal = document.getElementById('qrModal');
const qrContainer = document.getElementById('qrcode');

document.getElementById('qrBtn').addEventListener('click', () => {
  qrContainer.innerHTML = '';
  const shareUrl = window.location.href.startsWith('http')
    ? window.location.href
    : 'https://github.com';
  new QRCode(qrContainer, {
    text: shareUrl,
    width: 180,
    height: 180,
    colorDark: '#4a3b47',
    colorLight: '#fff5f8'
  });
  qrModal.classList.add('open');
});

document.getElementById('closeQrBtn').addEventListener('click', () => {
  qrModal.classList.remove('open');
});

// Boot
initCamera();
updateLiveVideoFilter();
renderPoster();