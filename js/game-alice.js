/* Minigame 2 — ALICE: ritmo estilo Pump It Up com formas geométricas */
(function () {
  const { clamp, rand, Parts, Sprites, Audio, drawStar } = DK;
  const SHAPES = ['triangle', 'square', 'circle', 'star'];
  const COLORS = ['#f472b6', '#a78bfa', '#facc15', '#22d3ee'];
  const KEYS = { d: 0, f: 1, j: 2, k: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

  function shapePath(c, shape, x, y, r) {
    c.beginPath();
    if (shape === 'triangle') { c.moveTo(x, y - r); c.lineTo(x + r * 0.95, y + r * 0.8); c.lineTo(x - r * 0.95, y + r * 0.8); c.closePath(); }
    else if (shape === 'square') { c.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); }
    else if (shape === 'circle') { c.arc(x, y, r * 0.9, 0, 7); }
    else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r * 1.05; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
  }

  DK.Games.alice = function (env) {
    const { canvas, cfg } = env;
    const c = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, alive = true;
    let score = 0, combo = 0, maxCombo = 0, health = cfg.health;
    let clock = 0, beatOffset = 0, nextNote = 0, lastLane = -1, sameCount = 0, beatPulse = 0, lastBeat = -1;
    const notes = [], flash = [0, 0, 0, 0], pops = [], deco = [];
    const parts = new Parts();
    const spb = 60 / cfg.bpm;
    let hitY = 0, btnH = 0, speed = 0, aliceSpr;
    for (let i = 0; i < 14; i++) deco.push({ x: Math.random(), y: Math.random(), s: rand(14, 44), sh: SHAPES[i % 4], v: rand(8, 24), r: rand(0, 6), col: COLORS[i % 4] });

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      btnH = clamp(H * 0.17, 84, 130); hitY = H - btnH - 26; speed = (hitY + 40) / cfg.approachTime;
      aliceSpr = Sprites.alice(clamp(Math.round(W / 110), 3, 5));
    }
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    env.hud.progress(0, `0 / ${cfg.targetScore}`);
    env.hud.lives(0, 0);

    const mult = () => 1 + Math.min(3, Math.floor(combo / cfg.comboStep));
    function pop(text, col, lane) { pops.push({ text, col, x: (lane + 0.5) * W / 4, y: hitY - 50, t: 0 }); }

    function judge(lane) {
      flash[lane] = 1;
      let best = null, bd = 9;
      for (const n of notes) {
        if (n.lane !== lane || n.done) continue;
        const d = Math.abs(n.time - clock);
        if (d < bd) { bd = d; best = n; }
      }
      if (!best || bd > cfg.windowGood) {
        if (cfg.penalizeEmptyPress) { combo = 0; health -= cfg.missDamage / 3; }
        Audio.sfx('tap'); return;
      }
      best.done = true; best.hit = true;
      let pts, label, col;
      if (bd <= cfg.windowPerfect) { pts = cfg.pointsPerfect; label = 'PERFEITO'; col = '#fde047'; Audio.sfx('perfect'); }
      else if (bd <= cfg.windowGreat) { pts = cfg.pointsGreat; label = 'ÓTIMO'; col = '#86efac'; Audio.sfx('hit'); }
      else { pts = cfg.pointsGood; label = 'BOM'; col = '#93c5fd'; Audio.sfx('hit'); }
      combo++; maxCombo = Math.max(maxCombo, combo);
      score += pts * mult(); health = Math.min(cfg.health, health + cfg.healOnHit);
      pop(label, col, lane);
      parts.burst((lane + 0.5) * W / 4, hitY, COLORS[lane], 16, 220);
      env.hud.progress(score / cfg.targetScore, `${Math.min(score, cfg.targetScore)} / ${cfg.targetScore}`);
      if (score >= cfg.targetScore) env.win(score, { maxCombo });
    }

    const laneAt = (e) => { const r = canvas.getBoundingClientRect(); return clamp(Math.floor((e.clientX - r.left) / r.width * 4), 0, 3); };
    const onDown = (e) => { e.preventDefault(); judge(laneAt(e)); };
    canvas.addEventListener('pointerdown', onDown);
    const kd = (e) => { if (e.repeat) return; const l = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (l !== undefined) judge(l); };
    addEventListener('keydown', kd);

    function spawnNotes() {
      const horizon = clock + cfg.approachTime + 0.2;
      const step = spb / cfg.subdivision;
      while (nextNote < horizon) {
        if (Math.random() < cfg.noteChance) {
          let lane = (Math.random() * 4) | 0;
          if (lane === lastLane && ++sameCount >= 2) { lane = (lane + 1 + ((Math.random() * 3) | 0)) % 4; sameCount = 0; }
          if (lane !== lastLane) sameCount = 0;
          lastLane = lane;
          notes.push({ lane, time: nextNote, done: false });
          if (Math.random() < cfg.doubleChance) notes.push({ lane: (lane + 1 + ((Math.random() * 3) | 0)) % 4, time: nextNote, done: false });
        }
        nextNote += step;
      }
    }

    function update(dt) {
      clock += dt;
      spawnNotes();
      const beat = Math.floor((clock - beatOffset) / spb);
      if (beat !== lastBeat && clock > beatOffset) { lastBeat = beat; beatPulse = 1; }
      beatPulse = Math.max(0, beatPulse - dt * 3);
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        if (!n.done && clock - n.time > cfg.windowGood) {
          n.done = true; combo = 0; health -= cfg.missDamage; Audio.sfx('miss'); pop('ERROU', '#f87171', n.lane);
          if (health <= 0) { env.lose('Acabou a energia!', score); return; }
        }
        if (n.done && clock - n.time > 0.5) notes.splice(i, 1);
      }
      for (let i = 0; i < 4; i++) flash[i] = Math.max(0, flash[i] - dt * 4);
      pops.forEach((p) => { p.t += dt; p.y -= 30 * dt; });
      while (pops.length && pops[0].t > 0.7) pops.shift();
      deco.forEach((d) => { d.y += d.v * dt / H; d.r += dt * 0.5; if (d.y > 1.1) { d.y = -0.1; d.x = Math.random(); } });
      parts.update(dt);
    }

    function draw() {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1e1042'); g.addColorStop(1, '#3b1672');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // formas decorativas flutuando
      c.lineWidth = 2;
      deco.forEach((d) => {
        c.globalAlpha = 0.14 + beatPulse * 0.1; c.strokeStyle = d.col;
        c.save(); c.translate(d.x * W, d.y * H); c.rotate(d.r); shapePath(c, d.sh, 0, 0, d.s); c.stroke(); c.restore();
      });
      c.globalAlpha = 1;
      // pistas
      const lw = W / 4;
      for (let i = 0; i < 4; i++) {
        const lg = c.createLinearGradient(0, 0, 0, hitY);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, COLORS[i] + '30');
        c.fillStyle = lg; c.fillRect(i * lw + 3, 0, lw - 6, hitY + 30);
        if (flash[i] > 0) { c.fillStyle = COLORS[i] + Math.floor(flash[i] * 70).toString(16).padStart(2, '0'); c.fillRect(i * lw + 3, 0, lw - 6, hitY + 30); }
      }
      // linha de acerto
      c.fillStyle = `rgba(255,255,255,${0.5 + beatPulse * 0.5})`; c.fillRect(0, hitY - 2, W, 4);
      const r = Math.min(lw * 0.33, 34);
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = COLORS[i]; c.lineWidth = 3; c.globalAlpha = 0.55;
        shapePath(c, SHAPES[i], (i + 0.5) * lw, hitY, r); c.stroke();
      }
      c.globalAlpha = 1;
      // notas
      notes.forEach((n) => {
        if (n.done) return;
        const y = hitY - (n.time - clock) * speed, x = (n.lane + 0.5) * lw;
        c.shadowColor = COLORS[n.lane]; c.shadowBlur = 14;
        shapePath(c, SHAPES[n.lane], x, y, r); c.fillStyle = COLORS[n.lane]; c.fill();
        c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.shadowBlur = 0;
      });
      // botões
      for (let i = 0; i < 4; i++) {
        const bx = i * lw + 6, by = H - btnH + 4, bw = lw - 12, bh = btnH - 12;
        const f = flash[i];
        c.fillStyle = f > 0 ? COLORS[i] : '#241250'; c.globalAlpha = f > 0 ? 0.6 + f * 0.4 : 1;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 14); c.fill(); c.globalAlpha = 1;
        c.lineWidth = 3; c.strokeStyle = COLORS[i]; c.stroke();
        c.fillStyle = f > 0 ? '#fff' : COLORS[i]; shapePath(c, SHAPES[i], bx + bw / 2, by + bh / 2, Math.min(bw, bh) * 0.28); c.fill();
      }
      // Alice dançando
      const bob = Math.sin(clock * (cfg.bpm / 60) * Math.PI) * 4 * (0.5 + beatPulse);
      c.imageSmoothingEnabled = false;
      c.save(); c.translate(W - aliceSpr.width - 10, 10 + bob); c.drawImage(aliceSpr, 0, 0); c.restore();
      // combo / energia
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '12px "Press Start 2P", monospace';
      c.fillText(combo > 1 ? `COMBO ${combo}  x${mult()}` : '', 12, 28);
      c.fillStyle = '#00000088'; c.fillRect(12, 40, 120, 10);
      c.fillStyle = health > 35 ? '#34d399' : '#f87171'; c.fillRect(12, 40, 120 * clamp(health / cfg.health, 0, 1), 10);
      c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(12, 40, 120, 10);
      pops.forEach((p) => { c.globalAlpha = 1 - p.t / 0.7; c.fillStyle = p.col; c.font = '11px "Press Start 2P", monospace'; c.textAlign = 'center'; c.fillText(p.text, p.x, p.y); });
      c.globalAlpha = 1;
      parts.draw(c);
    }

    function loop(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      update(dt); if (alive) { draw(); raf = requestAnimationFrame(loop); }
    }
    return {
      start() {
        const off = Audio.startBeat(cfg.bpm);
        // relógio inicia 1 batida antes da primeira nota
        beatOffset = (off || 0.1) - 0; clock = 0; nextNote = beatOffset + spb * 2;
        last = performance.now(); raf = requestAnimationFrame(loop);
      },
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); Audio.stopBeat(); removeEventListener('keydown', kd); }
    };
  };
})();
