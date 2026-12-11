(() => {
  "use strict";

  // =========================================================
  // 1. URL PERSONALIZATION (?name=...)
  // =========================================================
  const DEFAULT_GUEST = "Đỗ Anh Tú";
  const guestNameEl = document.getElementById("guest-name");
  const envGuestEl = document.getElementById("envelope-guest-name");
  const envTagEl = document.getElementById("envelope-tag-name");

  function getInitialGuestName() {
    const params = new URLSearchParams(window.location.search);
    const name = params.get("name");
    return name && name.trim() ? name.trim() : DEFAULT_GUEST;
  }

  let currentGuestName = getInitialGuestName();

  function applyGuestName(name) {
    currentGuestName = name.trim() || DEFAULT_GUEST;
    guestNameEl.textContent = currentGuestName;
    envGuestEl.textContent = currentGuestName;
    envTagEl.textContent = currentGuestName;
    document.title = `Thiệp Mời Kỷ Yếu — ${currentGuestName}`;
  }

  applyGuestName(currentGuestName);

  // =========================================================
  // 2. WEB AUDIO SYNTHESIZER (No external audio files needed)
  // =========================================================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone(freq, delay = 0, duration = 0.25, type = "sine", volume = 0.08) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playOpenChime() {
      // Sparkling major pentatonic arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((n, idx) => this.playTone(n, idx * 0.075, 0.42, "triangle", 0.09));
    }

    playPop(pitchIndex = 0) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
      const freq = pentatonic[pitchIndex % pentatonic.length];
      this.playTone(freq, 0, 0.22, "sine", 0.08);
    }

    playCelebrate() {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((n, idx) => this.playTone(n, idx * 0.06, 0.35, "triangle", 0.085));
    }
  }

  const sfx = new SoundFX();
  const soundToggleBtn = document.getElementById("sound-toggle");
  const soundIconEl = document.getElementById("sound-icon");
  const soundLabelEl = document.getElementById("sound-label");

  // =========================================================
  // 2B. LOCAL BACKGROUND MUSIC PLAYER
  // =========================================================
  const bgmAudio = document.getElementById("bgm-audio");
  let musicPlaying = false;
  let fadeRafId = null;

  function cancelFade() {
    if (fadeRafId !== null) {
      cancelAnimationFrame(fadeRafId);
      fadeRafId = null;
    }
  }

  function fadeInVolume(audioEl, targetVol = 0.72, durationMs = 900) {
    cancelFade();
    const startVol = audioEl.volume || 0.05;
    const startTime = performance.now();

    function step(now) {
      if (sfx.muted || audioEl.paused) {
        fadeRafId = null;
        return;
      }
      const progress = Math.min(1, (now - startTime) / durationMs);
      audioEl.volume = startVol + (targetVol - startVol) * progress;
      if (progress < 1) {
        fadeRafId = requestAnimationFrame(step);
      } else {
        fadeRafId = null;
      }
    }

    fadeRafId = requestAnimationFrame(step);
  }

  function updateSoundUI() {
    soundToggleBtn.classList.toggle("is-muted", sfx.muted);
    soundToggleBtn.classList.toggle("is-playing", !sfx.muted && musicPlaying);
    if (sfx.muted) {
      soundIconEl.textContent = "🔇";
      if (soundLabelEl) soundLabelEl.textContent = "Đã tắt";
    } else if (musicPlaying) {
      soundIconEl.textContent = "🎵";
      if (soundLabelEl) soundLabelEl.textContent = "Đang phát";
    } else {
      soundIconEl.textContent = "🔊";
      if (soundLabelEl) soundLabelEl.textContent = "Nhạc nền";
    }
  }

  function startBackgroundMusic() {
    if (sfx.muted || !bgmAudio) return;
    bgmAudio.muted = false;
    bgmAudio.volume = 0.05;
    const playPromise = bgmAudio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          fadeInVolume(bgmAudio, 0.72, 900);
        })
        .catch((err) => {
          console.warn("Audio play warning:", err);
        });
    } else {
      fadeInVolume(bgmAudio, 0.72, 900);
    }
  }

  if (bgmAudio) {
    bgmAudio.addEventListener("play", () => {
      musicPlaying = true;
      updateSoundUI();
    });
    bgmAudio.addEventListener("pause", () => {
      musicPlaying = false;
      updateSoundUI();
    });
    bgmAudio.addEventListener("ended", () => {
      musicPlaying = false;
      updateSoundUI();
    });
  }

  updateSoundUI();

  soundToggleBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    if (sfx.muted) {
      cancelFade();
      musicPlaying = false;
      if (bgmAudio) {
        bgmAudio.muted = true;
        bgmAudio.pause();
      }
    } else {
      sfx.playPop(4);
      if (bgmAudio) {
        bgmAudio.muted = false;
      }
      if (isOpened) {
        startBackgroundMusic();
      }
    }
    updateSoundUI();
  });

  // =========================================================
  // 3. CANVAS ENGINE: AMBIENT SPARKLES, CURSOR TRAIL, CONFETTI
  // =========================================================
  const canvas = document.getElementById("fx-canvas");
  const ctx = canvas.getContext("2d");
  const PALETTE = ["#1F33B5", "#FDE058", "#FF6B9D", "#60A5FA", "#FFFFFF", "#F59E0B"];

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = vw * dpr;
    canvas.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  const ambientParticles = [];
  const confettiParticles = [];
  const sparkleTrail = [];

  function initAmbient() {
    ambientParticles.length = 0;
    const count = Math.min(34, Math.max(16, Math.floor((vw * vh) / 38000)));
    for (let i = 0; i < count; i++) {
      ambientParticles.push({
        x: Math.random() * vw,
        y: Math.random() * vh,
        r: 2 + Math.random() * 4,
        vy: -0.18 - Math.random() * 0.32,
        vx: (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.45 ? "rgba(31, 51, 181, 0.24)" : "rgba(250, 204, 21, 0.42)",
        isStar: Math.random() > 0.55
      });
    }
  }
  initAmbient();

  function drawFourPointStar(x, y, radius, rotation, color, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = radius * 0.34;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const aMid = a + Math.PI / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      else ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.lineTo(Math.cos(aMid) * inner, Math.sin(aMid) * inner);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function burstAt(x, y, count = 48, spread = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (2.8 + Math.random() * 7.2) * spread;
      const shapes = ["rect", "circle", "star"];
      confettiParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5 * spread,
        size: 5 + Math.random() * 6,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.24,
        tilt: Math.random() * Math.PI,
        vTilt: 0.08 + Math.random() * 0.12,
        alpha: 1,
        life: 0,
        maxLife: 95 + Math.random() * 55
      });
    }
  }

  function fireConfettiCannon() {
    const yBase = vh * 0.65;
    burstAt(vw * 0.18, yBase, 42, 1.25);
    burstAt(vw * 0.82, yBase, 42, 1.25);
    setTimeout(() => burstAt(vw * 0.5, vh * 0.38, 52, 1.15), 140);
  }

  let lastTrailAt = 0;
  function spawnTrail(x, y) {
    const now = performance.now();
    if (now - lastTrailAt < 28) return;
    lastTrailAt = now;
    sparkleTrail.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 0.8,
      vy: -0.5 - Math.random() * 0.7,
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      color: Math.random() > 0.5 ? "#1F33B5" : "#FACC15",
      alpha: 0.9
    });
  }

  window.addEventListener("mousemove", (e) => spawnTrail(e.clientX, e.clientY), { passive: true });
  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches[0]) spawnTrail(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );

  function animateCanvas() {
    ctx.clearRect(0, 0, vw, vh);

    // Ambient background sparkles
    for (const p of ambientParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.phase += 0.03;
      if (p.y < -12) p.y = vh + 12;
      if (p.x < -12) p.x = vw + 12;
      if (p.x > vw + 12) p.x = -12;
      const alpha = 0.45 + 0.55 * Math.sin(p.phase);
      if (p.isStar) {
        drawFourPointStar(p.x, p.y, p.r * 1.5, p.phase * 0.5, p.color, alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Cursor sparkle trail
    for (let i = sparkleTrail.length - 1; i >= 0; i--) {
      const s = sparkleTrail[i];
      s.x += s.vx;
      s.y += s.vy;
      s.rot += 0.08;
      s.alpha -= 0.032;
      if (s.alpha <= 0) {
        sparkleTrail.splice(i, 1);
        continue;
      }
      drawFourPointStar(s.x, s.y, s.size, s.rot, s.color, s.alpha);
    }

    // Confetti physics
    for (let i = confettiParticles.length - 1; i >= 0; i--) {
      const c = confettiParticles[i];
      c.life += 1;
      c.vx *= 0.985;
      c.vy = c.vy * 0.985 + 0.18; // gravity + air drag
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.vRot;
      c.tilt += c.vTilt;

      if (c.life > c.maxLife * 0.68) {
        c.alpha = Math.max(0, 1 - (c.life - c.maxLife * 0.68) / (c.maxLife * 0.32));
      }
      if (c.life >= c.maxLife || c.y > vh + 30) {
        confettiParticles.splice(i, 1);
        continue;
      }

      if (c.shape === "star") {
        drawFourPointStar(c.x, c.y, c.size * 0.95, c.rot, c.color, c.alpha);
      } else {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.scale(1, Math.cos(c.tilt));
        ctx.globalAlpha = c.alpha;
        ctx.fillStyle = c.color;
        if (c.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, c.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-c.size * 0.55, -c.size * 0.32, c.size * 1.1, c.size * 0.64);
        }
        ctx.restore();
      }
    }

    requestAnimationFrame(animateCanvas);
  }
  requestAnimationFrame(animateCanvas);

  // =========================================================
  // 4. AUTO-FIT TO VIEWPORT (No scrolling needed)
  // =========================================================
  const fitScaler = document.getElementById("fit-scaler");
  const cardStage = document.getElementById("card-stage");

  function fitToViewport() {
    if (!fitScaler || !cardStage) return;
    const stageW = cardStage.offsetWidth;
    const stageH = cardStage.offsetHeight;
    if (!stageW || !stageH) return;
    const availW = Math.max(240, window.innerWidth - 24);
    const availH = Math.max(280, window.innerHeight - 24);
    const scale = Math.min(1, availW / stageW, availH / stageH);
    fitScaler.style.setProperty("--fit-scale", scale.toFixed(4));
  }

  function revealAfterFonts() {
    document.body.classList.remove("fonts-loading");
    fitToViewport();
  }

  fitToViewport();
  window.addEventListener("resize", fitToViewport);
  const fontFallbackTimer = setTimeout(revealAfterFonts, 1200);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      clearTimeout(fontFallbackTimer);
      revealAfterFonts();
    });
  } else {
    clearTimeout(fontFallbackTimer);
    revealAfterFonts();
  }

  // =========================================================
  // 5. ENVELOPE INTRO SEQUENCE
  // =========================================================
  const envelopeOverlay = document.getElementById("envelope-overlay");
  const envelopeBox = document.getElementById("envelope-box");
  const openCardBtn = document.getElementById("open-card-btn");
  let isOpened = false;

  function openInvitation() {
    if (isOpened) return;
    isOpened = true;

    envelopeOverlay.classList.add("is-opening");
    envelopeBox.classList.add("is-open");
    sfx.playOpenChime();
    startBackgroundMusic();

    setTimeout(() => {
      const rect = envelopeBox.getBoundingClientRect();
      burstAt(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 48, 1.1);
    }, 500);

    setTimeout(() => {
      envelopeOverlay.classList.add("is-leaving");
      cardStage.classList.remove("is-hidden");
      fitToViewport();
      requestAnimationFrame(() => {
        cardStage.classList.add("is-revealed");
        fitToViewport();
      });
      setTimeout(() => {
        fireConfettiCannon();
      }, 260);
    }, 1350);
  }

  envelopeBox.addEventListener("click", openInvitation);
  openCardBtn.addEventListener("click", openInvitation);
  envelopeBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openInvitation();
    }
  });

  // =========================================================
  // 5. 3D CARD TILT & DYNAMIC SHEEN
  // =========================================================
  const invitationCard = document.getElementById("invitation-card");
  let targetRx = 0;
  let targetRy = 0;
  let currentRx = 0;
  let currentRy = 0;

  function updateTilt() {
    currentRx += (targetRx - currentRx) * 0.1;
    currentRy += (targetRy - currentRy) * 0.1;
    invitationCard.style.transform = `rotateX(${currentRx.toFixed(2)}deg) rotateY(${currentRy.toFixed(2)}deg)`;
    requestAnimationFrame(updateTilt);
  }
  requestAnimationFrame(updateTilt);

  invitationCard.addEventListener("mousemove", (e) => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const rect = invitationCard.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    targetRy = (px - 0.5) * 12; // max ±6deg
    targetRx = (0.5 - py) * 10; // max ±5deg
    invitationCard.style.setProperty("--sheen-x", `${(px * 100).toFixed(1)}%`);
    invitationCard.style.setProperty("--sheen-y", `${(py * 100).toFixed(1)}%`);
    invitationCard.style.setProperty("--sheen-opacity", "1");
  });

  invitationCard.addEventListener("mouseleave", () => {
    targetRx = 0;
    targetRy = 0;
    invitationCard.style.setProperty("--sheen-opacity", "0");
  });

  // =========================================================
  // 6. INTERACTIVE STICKERS & GRADUATE TILES
  // =========================================================
  document.querySelectorAll(".photo-sticker").forEach((btn, idx) => {
    btn.addEventListener("click", (e) => {
      btn.classList.remove("is-boing");
      void btn.offsetWidth;
      btn.classList.add("is-boing");
      sfx.playPop(idx * 3 + 2);
      const rect = btn.getBoundingClientRect();
      burstAt(rect.left + rect.width / 2, rect.top + rect.height * 0.45, 24, 0.8);
      e.stopPropagation();
    });
  });

  document.querySelectorAll(".grad-tile").forEach((tile, idx) => {
    tile.addEventListener("click", (e) => {
      tile.classList.remove("is-wiggle");
      void tile.offsetWidth;
      tile.classList.add("is-wiggle");
      sfx.playPop(idx);
      const rect = tile.getBoundingClientRect();
      burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 16, 0.65);
      e.stopPropagation();
    });
  });

  // Click anywhere on paper surface (outside stickers/tiles) for confetti
  const paperSurface = document.querySelector(".paper-surface");
  if (paperSurface) {
    paperSurface.addEventListener("click", () => {
      sfx.playCelebrate();
      fireConfettiCannon();
    });
  }

  // =========================================================
  // 7. LIVE COUNTDOWN TIMER (Next upcoming 09/01 10:00)
  // =========================================================
  const cdDays = document.getElementById("cd-days");
  const cdHours = document.getElementById("cd-hours");
  const cdMins = document.getElementById("cd-mins");
  const cdSecs = document.getElementById("cd-secs");

  function getNextEventDate() {
    const now = new Date();
    let year = now.getFullYear();
    let target = new Date(year, 0, 9, 10, 0, 0); // Jan 9, 10:00 AM
    if (now.getTime() > target.getTime()) {
      target = new Date(year + 1, 0, 9, 10, 0, 0);
    }
    return target;
  }

  const eventDate = getNextEventDate();

  function tickCountdown() {
    const diff = Math.max(0, eventDate.getTime() - Date.now());
    const totalSecs = Math.floor(diff / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    cdDays.textContent = String(days).padStart(2, "0");
    cdHours.textContent = String(hours).padStart(2, "0");
    cdMins.textContent = String(mins).padStart(2, "0");
    cdSecs.textContent = String(secs).padStart(2, "0");
  }

  tickCountdown();
  setInterval(tickCountdown, 1000);
})();
