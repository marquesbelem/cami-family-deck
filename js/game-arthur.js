/* Minigame 3 — ARTHUR: estilo .io — colete bolas de futebol, fuja das inimigas */
(function () {
  const { clamp, lerp, rand, Parts, Sprites, Audio, drawStar } = DK;

  DK.Games.arthur = function (env) {
    const { canvas, cfg } = env;
    const c = canvas.getContext('2d');
    const WS = cfg.worldSize;
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, alive = true, t = 0;
    let mass = cfg.startMass, lastLevel = 1, maxLevel = 1, zoom = 1;
    const me = { x: WS / 2, y: WS / 2, vx: 0, vy: 0 };
    const balls = [], enemies = [];
    const parts = new Parts();
    const dir = { x: 0, y: 0 }, keys = {};
    let joy = null, mouse = null, arthurSpr;
    const radius = (m) => 16 * Math.sqrt(m / cfg.startMass);
    const level = () => Math.floor(mass / cfg.massPerLevel) + 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      arthurSpr = Sprites.arthur(6);
    }
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);

    function farPos(minD) {
      for (let i = 0; i < 20; i++) {
        const p = { x: rand(60, WS - 60), y: rand(60, WS - 60) };
        if (Math.hypot(p.x - me.x, p.y - me.y) > minD) return p;
      }
      return { x: rand(60, WS - 60), y: rand(60, WS - 60) };
    }
    function newBall(p) {
      const golden = Math.random() < cfg.goldenChance;
      const pos = p || { x: rand(40, WS - 40), y: rand(40, WS - 40) };
      return { x: pos.x, y: pos.y, r: golden ? 17 : 11, golden, rot: rand(0, 6), v: golden ? cfg.goldenValue : cfg.ballValue };
    }
    function newEnemy() {
      const p = farPos(cfg.safeSpawnRadius), a = rand(0, 6.28);
      return { x: p.x, y: p.y, r: 20, a, spin: 0, wander: rand(0, 6) };
    }
    for (let i = 0; i < cfg.goodBalls; i++) balls.push(newBall());
    for (let i = 0; i < cfg.enemyBalls; i++) enemies.push(newEnemy());

    /* ---- entrada: joystick (toque), mouse relativo ao centro, WASD/setas ---- */
    const rel = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId); const p = rel(e);
      if (e.pointerType === 'mouse') mouse = p; else joy = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: e.pointerId };
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = rel(e);
      if (e.pointerType === 'mouse') mouse = p; else if (joy && joy.id === e.pointerId) { joy.x = p.x; joy.y = p.y; }
    });
    const end = (e) => { if (joy && joy.id === e.pointerId) joy = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    const kd = (e) => { keys[e.key.toLowerCase()] = true; }, ku = (e) => { keys[e.key.toLowerCase()] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);

    function readDir() {
      let x = 0, y = 0;
      if (joy) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy); if (d > 6) { const m = Math.min(1, d / 60); x = dx / d * m; y = dy / d * m; } }
      else if (keys.arrowleft || keys.arrowright || keys.arrowup || keys.arrowdown || keys.a || keys.d || keys.w || keys.s) {
        x = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
        y = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
        const l = Math.hypot(x, y) || 1; x /= l; y /= l;
      } else if (mouse) {
        const dx = mouse.x - W / 2, dy = mouse.y - H / 2, d = Math.hypot(dx, dy);
        if (d > 14) { const m = Math.min(1, d / (Math.min(W, H) * 0.25)); x = dx / d * m; y = dy / d * m; }
      }
      dir.x = x; dir.y = y;
    }

    function hudUpdate() {
      const lv = level(), frac = (mass % cfg.massPerLevel) / cfg.massPerLevel;
      env.hud.progress(clamp((lv - 1 + frac) / (cfg.targetLevel - 1 || 1), 0, 1), `NÍVEL ${lv} / ${cfg.targetLevel}`);
    }
    hudUpdate(); env.hud.lives(0, 0);

    function update(dt) {
      t += dt; readDir();
      const r = radius(mass);
      const spd = cfg.baseSpeed * Math.pow(cfg.startMass / mass, 0.18);
      me.vx += (dir.x * spd - me.vx) * Math.min(1, dt * 8); me.vy += (dir.y * spd - me.vy) * Math.min(1, dt * 8);
      me.x = clamp(me.x + me.vx * dt, r, WS - r); me.y = clamp(me.y + me.vy * dt, r, WS - r);
      mass -= cfg.massDecayPerSec * dt * (mass > cfg.startMass ? 1 : 0.3);

      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (Math.hypot(b.x - me.x, b.y - me.y) < r + b.r * 0.6) {
          mass += b.v; Audio.sfx('eat'); parts.burst(b.x, b.y, b.golden ? '#fde047' : '#ffffff', b.golden ? 18 : 6, 140);
          balls[i] = newBall(farPos(r * 3));
        }
      }
      const wantEnemies = cfg.enemyBalls + (level() - 1) * cfg.enemyPerLevel;
      while (enemies.length < wantEnemies) enemies.push(newEnemy());
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        e.wander += dt * 0.7; e.spin += dt * 4;
        let ax = Math.cos(e.a + Math.sin(e.wander) * 1.2), ay = Math.sin(e.a + Math.sin(e.wander) * 1.2);
        const dm = Math.hypot(me.x - e.x, me.y - e.y);
        if (cfg.enemyChaseRange > 0 && dm < cfg.enemyChaseRange + r) { ax = (me.x - e.x) / dm; ay = (me.y - e.y) / dm; }
        e.x += ax * cfg.enemySpeed * dt; e.y += ay * cfg.enemySpeed * dt;
        if (e.x < 30 || e.x > WS - 30) { e.a = Math.PI - e.a; e.x = clamp(e.x, 30, WS - 30); }
        if (e.y < 30 || e.y > WS - 30) { e.a = -e.a; e.y = clamp(e.y, 30, WS - 30); }
        if (dm < r + e.r * 0.7) {
          mass *= 1 - cfg.enemyShrink; Audio.sfx('hurt');
          parts.burst(e.x, e.y, '#ef4444', 24, 260); parts.text(me.x, me.y - r - 10, '-' + Math.round(cfg.enemyShrink * 100) + '%', '#f87171', 14);
          const np = farPos(cfg.safeSpawnRadius); e.x = np.x; e.y = np.y;
          shake = 0.4;
        }
      }
      const lv = level();
      if (lv > lastLevel) { Audio.sfx('levelup'); parts.text(me.x, me.y - r - 20, 'NÍVEL ' + lv, '#fde047', 14); parts.burst(me.x, me.y, '#fde047', 30, 300); }
      lastLevel = lv; maxLevel = Math.max(maxLevel, lv);
      hudUpdate();
      if (mass < cfg.minMass) { env.lose('Arthur encolheu demais!', maxLevel); return; }
      if (lv >= cfg.targetLevel) { env.win(lv, { finalLevel: lv }); return; }
      parts.update(dt); shake = Math.max(0, shake - dt);
      zoom += (clamp(1.25 * Math.pow(cfg.startMass / mass, 0.32), 0.35, 1.3) - zoom) * Math.min(1, dt * 3);
    }
    let shake = 0;

    function drawBall(x, y, rr, rot) {
      c.save(); c.translate(x, y); c.rotate(rot);
      c.fillStyle = '#f8fafc'; c.beginPath(); c.arc(0, 0, rr, 0, 7); c.fill();
      c.strokeStyle = '#94a3b8'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#111827';
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; c.beginPath(); c.arc(Math.cos(a) * rr * 0.62, Math.sin(a) * rr * 0.62, rr * 0.2, 0, 7); c.fill(); }
      c.beginPath(); c.arc(0, 0, rr * 0.3, 0, 7); c.fill(); c.restore();
    }

    function draw() {
      const r = radius(mass);
      c.fillStyle = '#0b3b1d'; c.fillRect(0, 0, W, H);
      c.save();
      const sx = shake > 0 ? rand(-5, 5) * shake : 0, sy = shake > 0 ? rand(-5, 5) * shake : 0;
      c.translate(W / 2 + sx, H / 2 + sy); c.scale(zoom, zoom); c.translate(-me.x, -me.y);
      // gramado listrado
      const vx0 = me.x - W / 2 / zoom - 20, vx1 = me.x + W / 2 / zoom + 20, vy0 = me.y - H / 2 / zoom - 20, vy1 = me.y + H / 2 / zoom + 20;
      c.fillStyle = '#14532d'; c.fillRect(0, 0, WS, WS);
      const stripe = 160;
      c.fillStyle = '#166534';
      for (let x = Math.floor(vx0 / stripe) * stripe; x < vx1; x += stripe) if ((x / stripe) % 2 === 0 && x >= 0 && x < WS) c.fillRect(x, Math.max(0, vy0), stripe, Math.min(WS, vy1) - Math.max(0, vy0));
      // linhas do campo
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 6; c.strokeRect(0, 0, WS, WS);
      c.beginPath(); c.moveTo(0, WS / 2); c.lineTo(WS, WS / 2); c.stroke();
      c.beginPath(); c.arc(WS / 2, WS / 2, 260, 0, 7); c.stroke();
      // bolas boas
      balls.forEach((b) => {
        if (b.x < vx0 || b.x > vx1 || b.y < vy0 || b.y > vy1) return;
        if (b.golden) { c.save(); c.shadowColor = '#fde047'; c.shadowBlur = 24; c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(b.x, b.y, b.r + Math.sin(t * 6) * 1.5, 0, 7); c.fill(); c.restore(); c.fillStyle = '#92400e'; c.beginPath(); c.arc(b.x, b.y, b.r * 0.35, 0, 7); c.fill(); }
        else drawBall(b.x, b.y, b.r, b.rot);
      });
      // inimigas
      enemies.forEach((e) => {
        if (e.x < vx0 - 40 || e.x > vx1 + 40 || e.y < vy0 - 40 || e.y > vy1 + 40) return;
        c.save(); c.translate(e.x, e.y); c.rotate(e.spin);
        c.shadowColor = '#ef4444'; c.shadowBlur = 16;
        c.fillStyle = '#7f1d1d'; c.beginPath();
        for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? e.r * 0.78 : e.r * 1.2; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        c.closePath(); c.fill(); c.shadowBlur = 0;
        c.fillStyle = '#18181b'; c.beginPath(); c.arc(0, 0, e.r * 0.75, 0, 7); c.fill();
        c.restore();
        c.fillStyle = '#fca5a5'; c.beginPath(); c.arc(e.x - 6, e.y - 3, 3.5, 0, 7); c.arc(e.x + 6, e.y - 3, 3.5, 0, 7); c.fill();
        c.strokeStyle = '#fca5a5'; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x - 10, e.y - 9); c.lineTo(e.x - 3, e.y - 5); c.moveTo(e.x + 10, e.y - 9); c.lineTo(e.x + 3, e.y - 5); c.stroke();
      });
      // Arthur
      c.save(); c.translate(me.x, me.y);
      c.shadowColor = '#fbbf24'; c.shadowBlur = 20 + Math.sin(t * 5) * 6;
      c.fillStyle = '#1e293b'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.lineWidth = Math.max(3, r * 0.09); c.strokeStyle = '#fbbf24'; c.stroke(); c.shadowBlur = 0;
      c.beginPath(); c.arc(0, 0, r - 2, 0, 7); c.clip();
      c.imageSmoothingEnabled = false;
      const sz = r * 1.7, sw = sz * arthurSpr.width / arthurSpr.height, bob = Math.sin(t * 10) * (Math.hypot(me.vx, me.vy) > 20 ? r * 0.04 : 0);
      c.drawImage(arthurSpr, -sw / 2, -sz / 2 + bob + r * 0.08, sw, sz);
      c.restore();
      parts.draw(c);
      c.restore();

      // joystick
      if (joy) {
        c.globalAlpha = 0.35; c.fillStyle = '#fff'; c.beginPath(); c.arc(joy.ox, joy.oy, 48, 0, 7); c.fill();
        c.globalAlpha = 0.7; c.fillStyle = '#fbbf24';
        const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.min(48, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
        c.beginPath(); c.arc(joy.ox + Math.cos(a) * d, joy.oy + Math.sin(a) * d, 22, 0, 7); c.fill(); c.globalAlpha = 1;
      }
      // minimapa
      const ms = 70, mx = W - ms - 10, my = H - ms - 10;
      c.globalAlpha = 0.65; c.fillStyle = '#052e16'; c.fillRect(mx, my, ms, ms); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(mx, my, ms, ms);
      c.fillStyle = '#ef4444'; enemies.forEach((e) => c.fillRect(mx + e.x / WS * ms - 1, my + e.y / WS * ms - 1, 3, 3));
      c.fillStyle = '#fbbf24'; c.fillRect(mx + me.x / WS * ms - 2, my + me.y / WS * ms - 2, 5, 5); c.globalAlpha = 1;
      if (t < 5) { c.fillStyle = '#fff'; c.font = '9px "Press Start 2P", monospace'; c.textAlign = 'center'; c.globalAlpha = 1 - t / 5; c.fillText('COLETE AS BOLAS · FUJA DAS VERMELHAS', W / 2, H - 22); c.globalAlpha = 1; }
    }

    function loop(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      update(dt); if (alive) { draw(); raf = requestAnimationFrame(loop); }
    }
    return {
      start() { last = performance.now(); raf = requestAnimationFrame(loop); },
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); }
    };
  };
})();
