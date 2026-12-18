/* Núcleo: armazenamento local, áudio, partículas, sprites e carta holográfica */
(function () {
  const CFG = window.DECK_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ------------------------------ Store ------------------------------ */
  const DEFAULT = () => ({
    unlocked: false,       // 3 cartas escaneadas
    revealDone: false,     // animação da Camila/Diana concluída
    levels: 0,
    stage: 0,              // 0 Samantha, 1 Alice, 2 Arthur (progresso salvo)
    cycle: 0,
    revealed: [],          // cartas cuja animação de liberação já foi vista
    best: { samantha: 0, alice: 0, arthur: 0 },
    sound: true
  });
  const Store = {
    state: DEFAULT(),
    load() {
      try {
        const raw = localStorage.getItem(CFG.storageKey);
        if (raw) this.state = Object.assign(DEFAULT(), JSON.parse(raw));
      } catch (e) { /* ignore */ }
    },
    save() {
      try { localStorage.setItem(CFG.storageKey, JSON.stringify(this.state)); } catch (e) { /* ignore */ }
    },
    reset() { this.state = DEFAULT(); this.save(); }
  };

  /* ------------------------ Deck helpers ------------------------ */
  const Deck = {
    all: CFG.cards,
    get(id) { return CFG.cards.find((c) => c.id === id); },
    isUnlocked(card, st = Store.state) {
      if (!st.revealDone) return false;
      return !card.level || st.levels >= card.level;
    },
    unlockedList() { return CFG.cards.filter((c) => Deck.isUnlocked(c)); },
    pending() { return Deck.unlockedList().filter((c) => !Store.state.revealed.includes(c.id)); },
    nextLocked() {
      return CFG.cards.filter((c) => c.level && !Deck.isUnlocked(c)).sort((a, b) => a.level - b.level)[0];
    }
  };

  /* ------------------------------ Áudio ------------------------------ */
  const Audio_ = {
    ctx: null, master: null, beatTimer: null,
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    },
    tone(freq, dur = 0.12, type = 'square', vol = 0.15, when = 0, slideTo = null) {
      if (!Store.state.sound || !this.init()) return;
      const t = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur = 0.05, vol = 0.08, when = 0, hp = 6000) {
      if (!Store.state.sound || !this.init()) return;
      const t = this.ctx.currentTime + when;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = this.ctx.createBufferSource(); s.buffer = buf;
      const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
      const g = this.ctx.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
    },
    sfx(name) {
      switch (name) {
        case 'scan': this.tone(988, 0.08, 'square', 0.12); this.tone(1319, 0.14, 'square', 0.12, 0.08); break;
        case 'catch': this.tone(660, 0.08, 'square', 0.12); this.tone(990, 0.1, 'square', 0.12, 0.06); break;
        case 'gold': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.12, 'square', 0.12, i * 0.06)); break;
        case 'miss': this.tone(220, 0.25, 'sawtooth', 0.12, 0, 90); break;
        case 'perfect': this.tone(1046, 0.08, 'triangle', 0.2); this.tone(1568, 0.14, 'triangle', 0.18, 0.05); break;
        case 'hit': this.tone(784, 0.1, 'triangle', 0.18); break;
        case 'eat': this.tone(440 + Math.random() * 200, 0.06, 'square', 0.08, 0, 880); break;
        case 'hurt': this.tone(300, 0.3, 'sawtooth', 0.16, 0, 70); this.noise(0.2, 0.12, 0, 800); break;
        case 'levelup': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'square', 0.12, i * 0.07)); break;
        case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.16, 'square', 0.13, i * 0.1)); break;
        case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.13, i * 0.16)); break;
        case 'snap': this.tone(120, 0.2, 'square', 0.25, 0, 50); this.noise(0.15, 0.2, 0, 1500); break;
        case 'whoosh': this.tone(200, 0.6, 'sawtooth', 0.06, 0, 1200); break;
        case 'unlock': [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.16, i * 0.09)); break;
        case 'tap': this.tone(520, 0.05, 'square', 0.08); break;
      }
    },
    /* batida procedural para o minigame da Alice */
    startBeat(bpm) {
      this.stopBeat();
      if (!Store.state.sound || !this.init()) return null;
      const spb = 60 / bpm;
      const start = this.ctx.currentTime + 0.1;
      let n = 0;
      const bass = [110, 110, 146.8, 130.8];
      const sched = () => {
        while (start + n * spb / 2 < this.ctx.currentTime + 0.3) {
          const t = start + n * spb / 2 - this.ctx.currentTime;
          if (n % 2 === 0) { // batida
            this.tone(150, 0.14, 'sine', 0.35, t, 45);
            this.tone(bass[Math.floor(n / 2) % 4], 0.3, 'triangle', 0.1, t);
          } else {
            this.noise(0.04, 0.05, t);
            if (Math.floor(n / 2) % 2 === 1) this.noise(0.09, 0.07, t, 2500);
          }
          if (n % 4 === 2) this.tone([440, 523, 659, 587][Math.floor(n / 4) % 4], 0.12, 'square', 0.04, t);
          n++;
        }
      };
      sched();
      this.beatTimer = setInterval(sched, 80);
      return start - this.ctx.currentTime; // offset da primeira batida (s)
    },
    stopBeat() { clearInterval(this.beatTimer); this.beatTimer = null; }
  };

  /* ------------------------- Partículas globais ------------------------- */
  const Fx = {
    canvas: null, c: null, parts: [], running: false, W: 0, H: 0,
    init() {
      this.canvas = $('#fx'); this.c = this.canvas.getContext('2d');
      const rs = () => {
        const d = Math.min(window.devicePixelRatio || 1, 2);
        this.W = innerWidth; this.H = innerHeight;
        this.canvas.width = this.W * d; this.canvas.height = this.H * d;
        this.c.setTransform(d, 0, 0, d, 0, 0);
      };
      rs(); addEventListener('resize', rs);
    },
    add(p) { this.parts.push(p); if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); } },
    burst(x, y, n = 40, o = {}) {
      const colors = o.colors || ['#fde68a', '#fbbf24', '#38bdf8', '#e879f9', '#ffffff'];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = rand(o.minSpeed || 80, o.maxSpeed || 380);
        this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0), g: o.g ?? 260, life: rand(0.6, 1.4), t: 0,
          size: rand(2, o.size || 6), color: colors[(Math.random() * colors.length) | 0], shape: Math.random() < 0.4 ? 'star' : 'glow', rot: rand(0, 6) });
      }
    },
    confetti(n = 120) {
      const colors = ['#fbbf24', '#38bdf8', '#e879f9', '#34d399', '#f472b6', '#ffffff'];
      for (let i = 0; i < n; i++) {
        this.add({ x: rand(0, this.W), y: rand(-80, -10), vx: rand(-60, 60), vy: rand(120, 340), g: 40, life: rand(2.5, 4.5), t: 0,
          size: rand(4, 9), color: colors[(Math.random() * colors.length) | 0], shape: 'rect', rot: rand(0, 6), vr: rand(-6, 6) });
      }
    },
    loop(now) {
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      const c = this.c; c.clearRect(0, 0, this.W, this.H);
      c.globalCompositeOperation = 'lighter';
      this.parts = this.parts.filter((p) => {
        p.t += dt; if (p.t > p.life) return false;
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 2) * dt;
        const a = 1 - p.t / p.life;
        c.globalAlpha = Math.max(0, a); c.fillStyle = p.color;
        if (p.shape === 'rect') {
          c.globalCompositeOperation = 'source-over';
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore();
          c.globalCompositeOperation = 'lighter';
        } else if (p.shape === 'star') {
          drawStar(c, p.x, p.y, p.size * 1.6, p.rot);
        } else {
          c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill();
        }
        return true;
      });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (this.parts.length) requestAnimationFrame((t) => this.loop(t)); else this.running = false;
    },
    /* raios de luz giratórios + brilho pulsante (carta lendária) */
    startRays(canvas, hue = 45) {
      const c = canvas.getContext('2d'); let raf, stop = false;
      const rs = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
      rs(); addEventListener('resize', rs);
      const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0.5, 2), p: rand(0, 6) }));
      const draw = (ms) => {
        if (stop) return;
        const t = ms / 1000, W = canvas.width, H = canvas.height, cx = W / 2, cy = H * 0.46, R = Math.hypot(W, H);
        c.clearRect(0, 0, W, H);
        c.globalCompositeOperation = 'lighter';
        const n = 14;
        for (let i = 0; i < n; i++) {
          const a = t * 0.15 + (i / n) * Math.PI * 2, w = 0.07 + 0.03 * Math.sin(t * 1.3 + i * 2);
          const g = c.createRadialGradient(cx, cy, 10, cx, cy, R * 0.6);
          g.addColorStop(0, `hsla(${hue + i * 12},100%,70%,0.32)`); g.addColorStop(1, 'hsla(0,0%,0%,0)');
          c.fillStyle = g; c.beginPath(); c.moveTo(cx, cy);
          c.arc(cx, cy, R * 0.6, a - w, a + w); c.closePath(); c.fill();
        }
        const pulse = 1 + 0.08 * Math.sin(t * 2.2);
        const g2 = c.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.62 * pulse);
        g2.addColorStop(0, `hsla(${hue},100%,65%,0.45)`); g2.addColorStop(0.5, `hsla(${hue + 160},100%,60%,0.12)`); g2.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g2; c.fillRect(0, 0, W, H);
        stars.forEach((s) => {
          c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + s.p)); c.fillStyle = '#fff';
          drawStar(c, s.x * W, ((s.y * H) + t * 6 * s.s) % H, s.s * 2.4, t * s.s);
        });
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
      return () => { stop = true; cancelAnimationFrame(raf); removeEventListener('resize', rs); c.clearRect(0, 0, canvas.width, canvas.height); };
    }
  };
  function drawStar(c, x, y, r, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot); c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      c.lineTo(Math.cos(a + Math.PI / 4) * r * 0.25, Math.sin(a + Math.PI / 4) * r * 0.25);
    }
    c.closePath(); c.fill(); c.restore();
  }

  /* Partículas locais para os minigames */
  class Parts {
    constructor() { this.list = []; }
    burst(x, y, color, n = 12, speed = 160) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, s = rand(speed * 0.3, speed);
        this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: rand(0.35, 0.8), color, size: rand(2, 5) });
      }
    }
    text(x, y, str, color = '#fff', size = 16) { this.list.push({ x, y, vx: 0, vy: -50, t: 0, life: 0.8, color, str, size }); }
    update(dt) { this.list = this.list.filter((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.str) p.vy += 200 * dt; return p.t < p.life; }); }
    draw(c) {
      this.list.forEach((p) => {
        c.globalAlpha = Math.max(0, 1 - p.t / p.life); c.fillStyle = p.color;
        if (p.str) { c.font = `${p.size}px "Press Start 2P", monospace`; c.textAlign = 'center'; c.fillText(p.str, p.x, p.y); }
        else c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      });
      c.globalAlpha = 1;
    }
  }

  /* ------------------------------ Sprites pixel-art ------------------------------ */
  const Sprites = {
    make(rows, pal, scale) {
      const h = rows.length, w = rows[0].length;
      const cv = document.createElement('canvas'); cv.width = w * scale; cv.height = h * scale;
      const c = cv.getContext('2d');
      rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x * scale, y * scale, scale, scale); }
      }));
      return cv;
    },
    samantha(scale) {
      return this.make([
        '...hhhhhhhh...',
        '..hhhhhhhhhh..',
        '.hhhhhhhhhhhh.',
        '.hhssssssssshh',
        '.hkkkkssskkkkh',
        '.hhkkksskkkhh.',
        '..hhssssssh...',
        '...ssmmmss....',
        '..GGGGGGGGGG..',
        '.kGgGGGGGgGGk.',
        '.kkGGGyGGGGkk.',
        'kkkkGGGGGGkkkk',
        'kkkkkkkkkkkkkk',
        'kkkkkkkkkkkkkk',
        '.kkkkkkkkkkkk.',
        '..kkkk..kkkk..',
        '..kkkk..kkkk..',
        '..bbbb..bbbb..'
      ], { h: '#6b3a2a', s: '#f2b98f', k: '#161a24', m: '#c0504d', G: '#1f7a4a', g: '#3ddc84', y: '#fbbf24', b: '#3b2a20' }, scale);
    },
    arthur(scale) {
      return this.make([
        '...hhhhhh...',
        '..hhhhhhhh..',
        '..hsssssshh.',
        '..sesssses..',
        '..ssssssss..',
        '...ssmmss...',
        '..wwwwwwww..',
        '.swwwwwwwws.',
        '.swwwkkwwws.',
        '.swwwkwwwws.',
        '..wwwwwwww..',
        '..bbbbbbbb..',
        '..bbb..bbb..',
        '..sss..sss..',
        '..www..www..',
        '.yyyy..yyyy.'
      ], { h: '#5a3418', s: '#f2b98f', e: '#1b1b1b', m: '#c0504d', w: '#f8fafc', k: '#1f2937', b: '#111827', y: '#fbbf24' }, scale);
    },
    alice(scale) {
      return this.make([
        '..hhhhhhhh..',
        '.hhhhhhhhhh.',
        '.hhsssssshh.',
        'hhsesssseshh',
        'hhssssssshh.',
        'hh.ssmmss.hh',
        'hhpppppppphh',
        '.pppppppppp.',
        'spppppppppps',
        '.pppllllppp.',
        '..llllllll..',
        '..ll....ll..',
        '..ss....ss..',
        '.wwww..wwww.'
      ], { h: '#2a1710', s: '#f2b98f', e: '#1b1b1b', m: '#e11d48', p: '#c4b5fd', l: '#8b5cf6', w: '#f8fafc' }, scale);
    },
    cat(scale, base, light, eye = '#111') {
      return this.make([
        'oo......oo',
        'ooo....ooo',
        'oooooooooo',
        'oeooooooeo',
        'ooooppoooo',
        'ooowwwwooo',
        '.owwwwwwo.',
        '..oooooo..',
        '...o..o...'
      ], { o: base, w: light, e: eye, p: '#f9a8d4' }, scale);
    }
  };

  /* ------------------------------ Carta holográfica ------------------------------ */
  const holoSet = new Set();
  let holoRaf = null;
  function holoLoop(t) {
    holoSet.forEach((h) => {
      if (!h.el.isConnected) { holoSet.delete(h); return; }
      if (!h.active) {
        const s = t / 1000 * h.speed;
        h.target.x = 0.5 + Math.sin(s) * 0.32; h.target.y = 0.5 + Math.cos(s * 0.8) * 0.28;
      }
      h.cur.x += (h.target.x - h.cur.x) * 0.12; h.cur.y += (h.target.y - h.cur.y) * 0.12;
      const rx = (0.5 - h.cur.y) * h.tilt, ry = (h.cur.x - 0.5) * h.tilt;
      const st = h.el.style;
      st.setProperty('--rx', rx.toFixed(2) + 'deg'); st.setProperty('--ry', ry.toFixed(2) + 'deg');
      st.setProperty('--mx', (h.cur.x * 100).toFixed(1) + '%'); st.setProperty('--my', (h.cur.y * 100).toFixed(1) + '%');
      st.setProperty('--bg', (h.cur.x * 100).toFixed(1) + '%'); st.setProperty('--bgy', (h.cur.y * 100).toFixed(1) + '%');
    });
    holoRaf = holoSet.size ? requestAnimationFrame(holoLoop) : null;
  }
  function createHoloCard(card, opts = {}) {
    const el = document.createElement('div');
    el.className = 'holo' + (card.legendary ? ' legendary' : '') + (opts.className ? ' ' + opts.className : '');
    if (card.theme) el.style.setProperty('--theme', card.theme);
    el.innerHTML = '<div class="holo-inner"><img class="holo-img" alt=""><div class="holo-foil"></div><div class="holo-light"></div><div class="holo-sparkle"></div><div class="holo-edge"></div></div>';
    const img = el.querySelector('.holo-img');
    let side = opts.side || 'front';
    img.src = side === 'front' ? card.img : card.back;
    img.alt = card.name;
    const h = { el, active: false, cur: { x: 0.5, y: 0.5 }, target: { x: 0.5, y: 0.5 }, speed: card.legendary ? 1.1 : 0.8, tilt: opts.tilt || 16 };
    const move = (e) => {
      const r = el.getBoundingClientRect();
      h.target.x = clamp((e.clientX - r.left) / r.width, 0, 1); h.target.y = clamp((e.clientY - r.top) / r.height, 0, 1); h.active = true;
    };
    el.addEventListener('pointerdown', move); el.addEventListener('pointermove', move);
    const off = () => { h.active = false; };
    el.addEventListener('pointerleave', off); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off);
    holoSet.add(h);
    if (!holoRaf) holoRaf = requestAnimationFrame(holoLoop);
    el.flip = async (to) => {
      side = to || (side === 'front' ? 'back' : 'front');
      el.classList.add('flipping'); await sleep(260);
      img.src = side === 'front' ? card.img : card.back;
      el.classList.remove('flipping'); el.classList.add('flipping-in'); await sleep(260); el.classList.remove('flipping-in');
      return side;
    };
    el.getSide = () => side;
    return el;
  }
  // giroscópio (quando disponível) controla a luz das cartas
  function bindGyro() {
    const on = (e) => {
      if (e.gamma == null) return;
      const x = clamp(0.5 + e.gamma / 60, 0, 1), y = clamp(0.5 + (e.beta - 45) / 60, 0, 1);
      holoSet.forEach((h) => { h.target.x = x; h.target.y = y; h.active = true; });
    };
    const start = () => addEventListener('deviceorientation', on);
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      addEventListener('click', function once() {
        removeEventListener('click', once);
        DeviceOrientationEvent.requestPermission().then((r) => r === 'granted' && start()).catch(() => {});
      });
    } else if (window.DeviceOrientationEvent) start();
  }

  window.DK = { CFG, $, sleep, clamp, lerp, rand, Store, Deck, Audio: Audio_, Fx, Parts, Sprites, createHoloCard, bindGyro, drawStar, Games: {} };
})();
