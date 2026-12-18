/* Minigame 1 — SAMANTHA: gatinhos caindo do céu */
(function () {
  const { clamp, lerp, rand, Parts, Sprites, Audio, drawStar } = DK;

  DK.Games.samantha = function (env) {
    const { canvas, cfg } = env;
    const c = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, alive = true, t = 0;
    let score = 0, lives = cfg.lives, spawnT = 0.6;
    const parts = new Parts();
    const cats = [];
    const keys = { l: false, r: false };
    const P = { x: 0, tx: 0, w: 0, h: 0, y: 0, face: 1 };
    let samSprite, catSprites = [], goldSprite, scale = 4;
    const stars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random() * 0.7, p: rand(0, 6), s: rand(1, 2.5) }));

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = clamp(Math.round(W / 95), 3, 6);
      samSprite = Sprites.samantha(scale);
      const cs = Math.max(3, Math.round(scale * 0.8));
      catSprites = [
        Sprites.cat(cs, '#f59e0b', '#fde68a'),
        Sprites.cat(cs, '#1f2937', '#4b5563', '#facc15'),
        Sprites.cat(cs, '#f97316', '#ffffff'),
        Sprites.cat(cs, '#9ca3af', '#e5e7eb')
      ];
      goldSprite = Sprites.cat(cs + 1, '#fbbf24', '#fff7c2', '#7c2d12');
      P.w = samSprite.width; P.h = samSprite.height; P.y = H - P.h - 34;
      if (!P.x) { P.x = P.tx = W / 2; }
    }
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);

    const setPtr = (e) => { const r = canvas.getBoundingClientRect(); P.tx = clamp(e.clientX - r.left, P.w / 2, W - P.w / 2); };
    const onDown = (e) => { canvas.setPointerCapture?.(e.pointerId); setPtr(e); };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', setPtr);
    const kd = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = true; };
    const ku = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);

    env.hud.progress(0, `0 / ${cfg.targetScore}`);
    env.hud.lives(lives, cfg.lives);

    function spawn() {
      const d = clamp(score / cfg.targetScore, 0, 1);
      const golden = Math.random() < cfg.goldenChance;
      const sp = lerp(cfg.fallSpeedStart, cfg.fallSpeedEnd, d) * rand(0.9, 1.15);
      const spr = golden ? goldSprite : catSprites[(Math.random() * catSprites.length) | 0];
      cats.push({ x: rand(spr.width, W - spr.width), y: -spr.height, vy: sp, spr, golden, rot: rand(-0.4, 0.4), vr: rand(-1.5, 1.5), sway: rand(0, 6), amp: rand(0, 18) });
    }

    function update(dt) {
      t += dt;
      const d = clamp(score / cfg.targetScore, 0, 1);
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = lerp(cfg.spawnIntervalStart, cfg.spawnIntervalEnd, d) * rand(0.8, 1.2); }
      const kv = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      if (kv) P.tx = clamp(P.tx + kv * cfg.moveSpeed * dt, P.w / 2, W - P.w / 2);
      const dx = P.tx - P.x, step = cfg.moveSpeed * dt;
      if (Math.abs(dx) > 1) P.face = Math.sign(dx);
      P.x += clamp(dx, -step, step);

      const top = P.y, catchL = P.x - P.w / 2 - cfg.catchPadding, catchR = P.x + P.w / 2 + cfg.catchPadding;
      for (let i = cats.length - 1; i >= 0; i--) {
        const k = cats[i];
        k.y += k.vy * dt; k.rot += k.vr * dt; k.sway += dt * 3;
        const cx = k.x + Math.sin(k.sway) * k.amp * 0.3;
        const bottom = k.y + k.spr.height;
        if (bottom >= top + 6 && k.y < top + P.h * 0.6 && cx >= catchL && cx <= catchR) {
          const v = k.golden ? cfg.goldenValue : cfg.normalValue;
          score += v;
          parts.burst(cx, k.y + 10, k.golden ? '#fde047' : '#3ddc84', k.golden ? 22 : 12);
          parts.text(cx, k.y, '+' + v, k.golden ? '#fde047' : '#86efac', 14);
          Audio.sfx(k.golden ? 'gold' : 'catch');
          cats.splice(i, 1);
          env.hud.progress(score / cfg.targetScore, `${Math.min(score, cfg.targetScore)} / ${cfg.targetScore}`);
          if (score >= cfg.targetScore) { env.win(score); return; }
        } else if (k.y > H) {
          cats.splice(i, 1);
          if (!k.golden && cfg.lives > 0) {
            lives--; env.hud.lives(lives, cfg.lives); Audio.sfx('miss');
            parts.burst(k.x, H - 8, '#f87171', 10);
            if (lives <= 0) { env.lose('Os gatinhos escaparam!', score); return; }
          }
        }
      }
      parts.update(dt);
    }

    function draw() {
      // céu noturno
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#06130f'); g.addColorStop(0.6, '#0f2a24'); g.addColorStop(1, '#1b3d2c');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff';
      stars.forEach((s) => { c.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + s.p)); drawStar(c, s.x * W, s.y * H, s.s * 1.5, 0); });
      c.globalAlpha = 1;
      // lua
      c.fillStyle = '#d1fae5'; c.beginPath(); c.arc(W * 0.8, H * 0.14, 26, 0, 7); c.fill();
      c.fillStyle = '#0f2a24'; c.beginPath(); c.arc(W * 0.8 + 10, H * 0.14 - 4, 22, 0, 7); c.fill();
      // castelo
      c.fillStyle = '#0a1c17';
      const by = H - 60;
      [[0.05, 60, 70], [0.15, 30, 110], [0.22, 50, 80], [0.34, 26, 140], [0.42, 70, 70], [0.58, 34, 120], [0.68, 54, 90], [0.8, 28, 130], [0.88, 60, 75]].forEach(([x, w, h]) => {
        c.fillRect(W * x, by - h, w, h + 60);
        c.beginPath(); c.moveTo(W * x - 4, by - h); c.lineTo(W * x + w / 2, by - h - w * 0.8); c.lineTo(W * x + w + 4, by - h); c.fill();
      });
      c.fillStyle = '#fde68a';
      for (let i = 0; i < 14; i++) c.fillRect(W * (0.07 + i * 0.065), by - 20 - ((i * 37) % 60), 4, 6);
      // chão
      c.fillStyle = '#14532d'; c.fillRect(0, H - 34, W, 34);
      c.fillStyle = '#22c55e'; c.fillRect(0, H - 34, W, 4);

      // gatinhos
      cats.forEach((k) => {
        const cx = k.x + Math.sin(k.sway) * k.amp * 0.3;
        c.save(); c.translate(cx, k.y + k.spr.height / 2); c.rotate(k.rot);
        if (k.golden) { c.shadowColor = '#fde047'; c.shadowBlur = 18; }
        c.imageSmoothingEnabled = false;
        c.drawImage(k.spr, -k.spr.width / 2, -k.spr.height / 2); c.restore();
      });

      // aura de captura + Samantha
      const px = P.x, py = P.y;
      const glow = c.createRadialGradient(px, py + P.h * 0.4, 6, px, py + P.h * 0.4, P.w * 1.1);
      glow.addColorStop(0, 'rgba(61,220,132,0.35)'); glow.addColorStop(1, 'rgba(61,220,132,0)');
      c.fillStyle = glow; c.fillRect(px - P.w * 1.2, py - P.w * 0.6, P.w * 2.4, P.w * 2.4);
      c.save(); c.translate(px, py + P.h / 2 + Math.sin(t * 6) * 1.5); c.scale(P.face, 1); c.imageSmoothingEnabled = false;
      c.drawImage(samSprite, -P.w / 2, -P.h / 2); c.restore();
      // varinha
      const wx = px + P.face * (P.w / 2 + 6), wy = py + P.h * 0.35;
      c.strokeStyle = '#a16207'; c.lineWidth = 3; c.beginPath(); c.moveTo(wx - P.face * 8, wy + 10); c.lineTo(wx + P.face * 10, wy - 12); c.stroke();
      c.fillStyle = '#86efac'; c.shadowColor = '#3ddc84'; c.shadowBlur = 14;
      c.beginPath(); c.arc(wx + P.face * 11, wy - 13, 4 + Math.sin(t * 8), 0, 7); c.fill(); c.shadowBlur = 0;
      parts.draw(c);
    }

    function loop(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      update(dt); if (alive) { draw(); raf = requestAnimationFrame(loop); }
    }
    return {
      start() { last = performance.now(); raf = requestAnimationFrame(loop); },
      destroy() {
        alive = false; cancelAnimationFrame(raf); ro.disconnect();
        removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      }
    };
  };
})();
