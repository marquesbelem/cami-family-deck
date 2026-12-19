/* App: telas, scanner, revelação, deck e fluxo dos minigames */
(function () {
  const { $, sleep, clamp, Store, Deck, Audio, Fx, CFG, createHoloCard } = DK;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const STAGES = ['samantha', 'alice', 'arthur'];
  const META = {
    samantha: { name: 'SAMANTHA', color: '#34d399', title: 'Chuva de Gatinhos', face: 'cards/samantha-frente.jpg',
      how: 'Arraste o dedo para mover a Samantha e recolha os gatinhos que caem do céu. Os dourados valem mais!' },
    alice: { name: 'ALICE', color: '#c084fc', title: 'Ritmo Geométrico', face: 'cards/alice-frente.jpg',
      how: 'Quando a forma chegar na linha branca, toque no botão da mesma forma. No teclado: D F J K.' },
    arthur: { name: 'ARTHUR', color: '#fbbf24', title: 'Craque Gigante', face: 'cards/arthur-frente.jpg',
      how: 'Arraste para guiar o Arthur. Coletar bolas de futebol faz ele crescer; as bolas vermelhas o encolhem. Se ficar pequeno demais, ele cai!' }
  };

  /* ------------------------------ Título ------------------------------ */
  const titleHTML = () => '<span class="tw">DECK</span><span class="tw">FAMÍLIA</span><span class="mq-wrap"><span class="mq"><b>MARQUES</b></span></span><span class="tw">DE LIMA</span>';
  function renderTitle() {
    const t = $('#title');
    t.innerHTML = titleHTML();
    const on = Store.state.revealDone;
    t.classList.toggle('unlocked', on); t.classList.remove('snap');
    t.setAttribute('aria-label', on ? 'Deck Família Marques De Lima' : 'Deck Família De Lima');
  }

  /* ------------------------------ Navegação ------------------------------ */
  function showView(v) {
    $$('.view').forEach((e) => e.classList.toggle('active', e.id === 'view-' + v));
    $$('.tab').forEach((e) => e.classList.toggle('active', e.dataset.view === v));
    if (v === 'deck') { renderDeck(); }
    if (v === 'play') renderPlay();
    if (v !== 'scan' && DK.Scanner.active) stopCamera();
    Audio.sfx('tap');
  }
  $$('.tab').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));

  function refreshChrome() {
    $('#levelChip').textContent = 'NV ' + Store.state.levels;
    $('#soundBtn').textContent = Store.state.sound ? '🔊' : '🔇';
    $('#deckDot').classList.toggle('hidden', Deck.pending().length === 0);
    const done = Store.state.revealDone;
    $('#scanDone').classList.toggle('hidden', !done);
  }
  $('#soundBtn').addEventListener('click', () => { Store.state.sound = !Store.state.sound; Store.save(); if (!Store.state.sound) Audio.stopBeat(); refreshChrome(); });

  /* ------------------------------ Scanner ------------------------------ */
  const lit = { samantha: -1e9, alice: -1e9, arthur: -1e9 };
  const camPresent = { samantha: false, alice: false, arthur: false };
  let busy = false, holdStart = 0;

  function paintSlots() {
    const now = performance.now();
    STAGES.forEach((id) => {
      const on = now - lit[id] < CFG.scan.togetherWindowMs || camPresent[id];
      $(`.slot[data-id="${id}"]`).classList.toggle('on', on);
    });
  }
  setInterval(paintSlots, 200);

  function say(msg, kind = '') {
    const m = $('#codeMsg'); m.textContent = msg; m.className = 'msg ' + kind;
  }

  function register(ids) {
    const now = performance.now();
    ids.forEach((id) => { lit[id] = now; });
    Audio.sfx('scan'); paintSlots();
    const all = STAGES.every((id) => now - lit[id] < CFG.scan.togetherWindowMs);
    if (!all) {
      const missing = STAGES.filter((id) => now - lit[id] >= CFG.scan.togetherWindowMs).map((id) => META[id].name);
      say(`Lida! Faltam: ${missing.join(', ')}. Elas precisam ser lidas juntas.`, 'ok');
      return;
    }
    STAGES.forEach((id) => { lit[id] = -1e9; });
    if (Store.state.revealDone) { say('Deck já liberado! Veja a revelação de novo se quiser.', 'ok'); return; }
    say('');
    startUnlock();
  }

  function handleCode(raw) {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    if (code === 'RESET') { Store.reset(); location.reload(); return; }
    const lv = code.match(/^NIVEL\s*\+?(\d+)$/);
    if (lv) {
      if (!Store.state.revealDone) return say('Libere o deck primeiro.', 'err');
      Store.state.levels += +lv[1]; Store.save(); refreshChrome(); say(`+${lv[1]} níveis (teste).`, 'ok');
      return;
    }
    const codes = CFG.scan.codes, ids = [];
    code.split(/[\s,+;]+/).forEach((tok) => {
      if (tok === CFG.scan.masterCode.toUpperCase()) STAGES.forEach((i) => ids.push(i));
      else for (const id in codes) if (codes[id].toUpperCase() === tok) ids.push(id);
    });
    if (!ids.length) { say('Código inválido.', 'err'); $('#codeInput').classList.add('shake'); setTimeout(() => $('#codeInput').classList.remove('shake'), 500); return; }
    register([...new Set(ids)]);
  }
  $('#codeForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#codeInput'); handleCode(i.value); i.value = ''; });
  $('#codeHint').textContent = CFG.scan.showTestHint
    ? `Teste: ${STAGES.map((i) => CFG.scan.codes[i]).join(' ')} (juntos) ou ${CFG.scan.masterCode}. Códigos extras: NIVEL+3 · RESET`
    : '';

  async function startCamera() {
    if (!CFG.scan.camera.enabled) return;
    const err = $('#camErr');
    try {
      await DK.Scanner.start($('#cam'), (present) => {
        const now = performance.now();
        STAGES.forEach((id) => {
          camPresent[id] = present[id];
          if (present[id]) {
            if (now - lit[id] >= CFG.scan.togetherWindowMs) Audio.sfx('scan');
            lit[id] = now;
          }
        });
        paintSlots();
        const all = STAGES.every((id) => now - lit[id] < CFG.scan.togetherWindowMs);
        const bar = $('#holdBar');
        if (all && !busy && !Store.state.revealDone) {
          if (!holdStart) holdStart = now;
          const f = clamp((now - holdStart) / CFG.scan.camera.holdMs, 0, 1);
          bar.classList.remove('hidden'); bar.firstElementChild.style.width = f * 100 + '%';
          if (f >= 1) { holdStart = 0; bar.classList.add('hidden'); register(STAGES); }
        } else { holdStart = 0; bar.classList.add('hidden'); }
      });
      $('#cam').classList.remove('hidden'); $('#camPlaceholder').classList.add('hidden'); $('#laser').classList.remove('hidden');
    } catch (e) {
      err.textContent = 'Não foi possível acessar a câmera (use HTTPS/localhost e permita o acesso). Use o código de teste abaixo.';
      err.classList.remove('hidden');
    }
  }
  function stopCamera() {
    DK.Scanner.stop(); $('#cam').classList.add('hidden'); $('#camPlaceholder').classList.remove('hidden'); $('#laser').classList.add('hidden');
    STAGES.forEach((id) => { camPresent[id] = false; }); holdStart = 0; $('#holdBar').classList.add('hidden');
  }
  $('#camBtn').addEventListener('click', startCamera);

  /* ------------------------------ Revelação ------------------------------ */
  const waitClick = (btn) => new Promise((res) => { btn.onclick = () => { btn.onclick = null; res(); }; });
  async function typeText(el, text, speed = 32) {
    el.textContent = '';
    for (const ch of text) { el.textContent += ch; if (ch.trim()) await sleep(speed); }
  }
  function openOverlay(html) {
    const ov = $('#reveal'); ov.innerHTML = html; ov.classList.remove('hidden');
    const stop = Fx.startRays($('.rv-rays', ov), 45);
    return { ov, close() { stop(); ov.classList.add('hidden'); ov.innerHTML = ''; } };
  }
  const flash = (ov) => { const f = $('.rv-flash', ov); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };
  const centerOf = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  async function startUnlock() {
    if (busy) return; busy = true;
    if (DK.Scanner.active) stopCamera();
    Store.state.unlocked = true; Store.save();
    Audio.init();
    await playReveal();
    busy = false;
  }

  async function playReveal() {
    const { ov, close } = openOverlay(`
      <canvas class="rv-rays"></canvas><div class="rv-flash"></div>
      <div class="rv-top"><h2 class="title big" id="rvTitle">${titleHTML()}</h2></div>
      <div class="rv-stage" id="rvStage"></div>
      <p class="rv-msg" id="rvMsg"></p>
      <div class="rv-actions"><button class="btn big hidden" id="rvBtn"></button></div>`);
    const stage = $('#rvStage', ov), msg = $('#rvMsg', ov), btn = $('#rvBtn', ov), title = $('#rvTitle', ov);

    // 1) as três cartas se unem
    stage.innerHTML = ['samantha', 'alice', 'arthur'].map((id, i) =>
      `<img class="merge" style="--i:${i - 1}" src="${Deck.get(id).img}" alt="">`).join('');
    Audio.sfx('whoosh');
    await sleep(100); stage.classList.add('join');
    typeText(msg, 'Juntas, vocês formam um time!');
    await sleep(2300);
    flash(ov); Audio.sfx('unlock');
    stage.innerHTML = '';
    const [fx, fy] = centerOf(stage); Fx.burst(fx, fy, 70, { maxSpeed: 520 });
    await sleep(500);

    // 2) Camila
    const cam = createHoloCard(Deck.get('camila'), { side: 'back', className: 'rv-card enter' });
    stage.append(cam);
    await sleep(1100);
    await cam.flip('front');
    flash(ov); Audio.sfx('unlock');
    { const [x, y] = centerOf(cam); Fx.burst(x, y, 90, { maxSpeed: 560 }); Fx.confetti(140); }
    await sleep(500);
    title.classList.add('unlocked', 'snap'); Audio.sfx('snap');
    { const mq = $('.mq', title).getBoundingClientRect(); Fx.burst(mq.left + mq.width / 2, mq.top + mq.height / 2, 50, { maxSpeed: 300 }); }
    await sleep(900);
    typeText(msg, 'Obrigada por deixar a Camila fazer parte da família! 💙');
    await sleep(2200);
    btn.textContent = 'Próxima ▶'; btn.classList.remove('hidden');
    await waitClick(btn); btn.classList.add('hidden');

    // 3) Diana
    cam.classList.add('leave'); await sleep(450); cam.remove();
    const di = createHoloCard(Deck.get('diana'), { side: 'back', className: 'rv-card enter' });
    stage.append(di); msg.textContent = '';
    await sleep(900); await di.flip('front');
    flash(ov); Audio.sfx('unlock');
    { const [x, y] = centerOf(di); Fx.burst(x, y, 70, { maxSpeed: 480 }); Fx.confetti(80); }
    await sleep(500);
    typeText(msg, 'Obrigada por deixar a Diana fazer parte da família! 🐾');
    await sleep(2200);
    btn.textContent = '⚡ Liberar minigames'; btn.classList.remove('hidden');
    await waitClick(btn);

    Store.state.revealDone = true;
    ['samantha', 'alice', 'arthur', 'camila', 'diana'].forEach((id) => { if (!Store.state.revealed.includes(id)) Store.state.revealed.push(id); });
    Store.save(); close(); renderTitle(); refreshChrome();
    showView('play');
  }
  $('#replayReveal').addEventListener('click', async () => { if (busy) return; busy = true; await playReveal(); busy = false; });
  $('#goPlay').addEventListener('click', () => showView('play'));

  /* revelação de uma carta individual (desbloqueio por nível) */
  async function revealCard(card, label = 'NOVA CARTA!') {
    const { ov, close } = openOverlay(`
      <canvas class="rv-rays"></canvas><div class="rv-flash"></div>
      <div class="rv-top"><p class="px new-label">${label}</p></div>
      <div class="rv-stage" id="rvStage"></div>
      <p class="rv-msg" id="rvMsg"></p>
      <div class="rv-actions"><button class="btn big hidden" id="rvBtn">Continuar</button></div>`);
    const stage = $('#rvStage', ov);
    const el = createHoloCard(card, { side: 'back', className: 'rv-card enter' });
    stage.append(el); Audio.sfx('whoosh');
    await sleep(900); await el.flip('front'); flash(ov); Audio.sfx('unlock');
    const [x, y] = centerOf(el); Fx.burst(x, y, card.legendary ? 110 : 60, { maxSpeed: 520 }); if (card.legendary) Fx.confetti(120);
    typeText($('#rvMsg', ov), card.name.toUpperCase());
    await sleep(700);
    const b = $('#rvBtn', ov); b.classList.remove('hidden'); await waitClick(b);
    close();
    if (!Store.state.revealed.includes(card.id)) { Store.state.revealed.push(card.id); Store.save(); }
  }
  async function runUnlockQueue() {
    if (busy) return; busy = true;
    for (const card of Deck.pending()) await revealCard(card);
    busy = false; refreshChrome(); renderDeck();
  }

  /* ------------------------------ Deck ------------------------------ */
  function renderDeck() {
    const grid = $('#deckGrid'); grid.innerHTML = '';
    const list = Deck.all, pend = Deck.pending();
    const have = Deck.unlockedList().length;
    $('#deckCount').textContent = `${have}/${list.length}`;
    $('#deckBar').style.width = (have / list.length * 100) + '%';
    const banner = $('#pendingBanner');
    banner.classList.toggle('hidden', !pend.length);
    banner.innerHTML = pend.length ? `✨ ${pend.length} carta(s) nova(s) para revelar <button class="btn small" id="revealNow">Revelar</button>` : '';
    if (pend.length) $('#revealNow').onclick = runUnlockQueue;
    list.forEach((card) => {
      const ok = Deck.isUnlocked(card), isNew = ok && pend.includes(card);
      const b = document.createElement('button');
      b.className = 'tile' + (ok ? ' open' : ' locked') + (card.legendary ? ' leg' : '') + (isNew ? ' new' : '');
      if (card.theme) b.style.setProperty('--theme', card.theme);
      b.innerHTML = ok
        ? `<img src="${isNew ? card.back : card.img}" alt="${card.name}" loading="lazy">${isNew ? '<span class="badge">NOVA</span>' : ''}`
        : `<img src="${card.back}" alt="" loading="lazy"><span class="lock">🔒<small>${card.level ? 'NV ' + card.level : '???'}</small></span>`;
      b.onclick = () => {
        if (!ok) { toast(card.level ? `Alcance o nível ${card.level} nos minigames` : 'Escaneie as 3 cartas juntas'); return; }
        if (isNew) runUnlockQueue(); else openViewer(card.id);
      };
      grid.append(b);
    });
  }

  /* visualizador */
  let vList = [], vIdx = 0, stopViewerRays = null;
  function openViewer(id) {
    vList = Deck.unlockedList(); vIdx = Math.max(0, vList.findIndex((c) => c.id === id));
    $('#viewer').classList.remove('hidden'); renderViewer();
    stopViewerRays = Fx.startRays($('#viewerRays'), 40);
  }
  function renderViewer() {
    const card = vList[vIdx], box = $('#viewerCard');
    box.innerHTML = ''; const el = createHoloCard(card, { className: 'v-card' }); box.append(el);
    $('#viewerName').textContent = card.name.toUpperCase();
    $('#vFlip').onclick = () => el.flip();
  }
  const vStep = (d) => { vIdx = (vIdx + d + vList.length) % vList.length; renderViewer(); Audio.sfx('tap'); };
  $('#vPrev').onclick = () => vStep(-1); $('#vNext').onclick = () => vStep(1);
  $('#viewerClose').onclick = () => { $('#viewer').classList.add('hidden'); stopViewerRays && stopViewerRays(); };

  /* ------------------------------ Jogar ------------------------------ */
  function renderPlay() {
    const st = Store.state;
    $('#playLocked').classList.toggle('hidden', st.revealDone);
    $('#playBody').classList.toggle('hidden', !st.revealDone);
    if (!st.revealDone) return;
    $('#stages').innerHTML = STAGES.map((id, i) => `<div class="stage ${i === st.stage ? 'cur' : ''} ${i < st.stage ? 'done' : ''}" style="--c:${META[id].color}">
      <img src="${META[id].face}" alt=""><b class="px">${META[id].name}</b><small>${META[id].title}</small></div>${i < 2 ? '<span class="arrow">▶</span>' : ''}`).join('');
    $('#playBtn').textContent = '▶ JOGAR · ' + META[STAGES[st.stage]].name + (st.cycle ? ` · CICLO ${st.cycle + 1}` : '');
    const nx = Deck.nextLocked(), nc = $('#nextCard');
    if (nx) {
      const prev = Deck.all.filter((c) => c.level && c.level < nx.level).map((c) => c.level).pop() || 0;
      const f = clamp((st.levels - prev) / (nx.level - prev), 0, 1);
      nc.innerHTML = `<img src="${nx.back}" alt=""><div><p>Nível <b>${st.levels}</b> / ${nx.level}</p><div class="bar"><i style="width:${f * 100}%"></i></div><small class="muted">Cada minigame concluído = +${CFG.levels.perStageClear} nível</small></div>`;
    } else nc.innerHTML = '<p class="px sm">🏆 TODAS AS CARTAS LIBERADAS!</p>';
    $('#records').innerHTML = STAGES.map((id) => `<div><span>${META[id].name}</span><b>${st.best[id] || 0}</b></div>`).join('');
  }
  $('#playBtn').addEventListener('click', () => { Audio.init(); runStage(Store.state.stage); });

  const scaled = (name) => {
    const cfg = Object.assign({}, CFG.minigames[name]);
    const g = 1 + CFG.levels.targetGrowthPerCycle * Store.state.cycle;
    if (name === 'samantha') cfg.targetScore = Math.round(cfg.targetScore * g);
    if (name === 'alice') cfg.targetScore = Math.round(cfg.targetScore * g);
    if (name === 'arthur') cfg.targetLevel = Math.round(cfg.targetLevel * g);
    return cfg;
  };

  let game = null;
  const gm = () => $('#gModal');
  function modal(html) { const m = gm(); m.innerHTML = `<div class="g-card">${html}</div>`; m.classList.remove('hidden'); return m; }
  function closeGame() {
    if (game) { game.destroy(); game = null; }
    Audio.stopBeat(); $('#game').classList.add('hidden'); gm().classList.add('hidden');
    renderPlay(); refreshChrome(); runUnlockQueue();
  }
  $('#gQuit').onclick = closeGame;

  function runStage(i) {
    const name = STAGES[i], meta = META[name], cfg = scaled(name);
    const ov = $('#game'); ov.classList.remove('hidden'); ov.style.setProperty('--gc', meta.color);
    $('#gFace').src = meta.face; $('#gName').textContent = meta.name; $('#gBar').style.width = '0';
    $('#gBarTxt').textContent = ''; $('#gLives').innerHTML = '';
    const goal = name === 'arthur' ? `Alcance o nível ${cfg.targetLevel}` : `Faça ${cfg.targetScore} pontos`;
    const m = modal(`<p class="px" style="color:${meta.color}">${i + 1}/3 · ${meta.name}</p><h3>${meta.title}</h3><p class="muted">${meta.how}</p><p class="goal">🎯 ${goal}</p><button class="btn big" id="gStart">COMEÇAR</button>`);
    $('#gStart', m).onclick = () => {
      Audio.init(); m.classList.add('hidden');
      const hud = {
        progress(f, txt) { $('#gBar').style.width = clamp(f, 0, 1) * 100 + '%'; $('#gBarTxt').textContent = txt || ''; },
        lives(n, max) { $('#gLives').innerHTML = max ? Array.from({ length: max }, (_, k) => `<i class="${k < n ? '' : 'off'}">❤</i>`).join('') : ''; }
      };
      game = DK.Games[name]({
        canvas: $('#gCanvas'), cfg, hud,
        win: (score) => finish(true, i, score, cfg),
        lose: (why, score) => finish(false, i, score, cfg, why)
      });
      game.start();
    };
  }

  function finish(won, i, score, cfg, why) {
    if (!game) return;
    game.destroy(); game = null; Audio.stopBeat();
    const st = Store.state, name = STAGES[i], meta = META[name];
    st.best[name] = Math.max(st.best[name] || 0, score);
    if (!won) {
      Audio.sfx('lose'); Store.save();
      const m = modal(`<p class="px" style="color:#f87171">${name === 'arthur' ? 'ARTHUR CAIU!' : 'FIM DE JOGO'}</p><p class="muted">${why}</p><p>Pontuação: <b>${score}</b></p>
        <button class="btn big" id="gRetry">↻ Tentar de novo</button><button class="btn alt" id="gExit">Sair</button>`);
      $('#gRetry', m).onclick = () => runStage(i); $('#gExit', m).onclick = closeGame;
      return;
    }
    const before = Deck.pending().length;
    st.levels += CFG.levels.perStageClear;
    st.stage = (i + 1) % 3; if (i === 2) st.cycle++;
    Store.save(); refreshChrome();
    Audio.sfx('win'); Fx.confetti(90); Fx.burst(innerWidth / 2, innerHeight / 2, 60, { maxSpeed: 480 });
    const gained = Deck.pending().length - before;
    const extra = gained > 0 ? `<p class="goal">🃏 ${gained} carta(s) nova(s) liberada(s)!</p>` : '';
    if (i < 2) {
      const nx = META[STAGES[i + 1]];
      const m = modal(`<p class="px" style="color:${meta.color}">FASE CONCLUÍDA!</p><p>Pontuação: <b>${score}</b></p><p class="goal">⭐ +${CFG.levels.perStageClear} nível (total ${st.levels})</p>${extra}
        <button class="btn big" id="gNext" style="background:${nx.color}">Próximo: ${nx.name} ▶</button><button class="btn alt" id="gExit">Sair</button>`);
      $('#gNext', m).onclick = () => runStage(i + 1); $('#gExit', m).onclick = closeGame;
    } else {
      const m = modal(`<p class="px" style="color:${meta.color}">CICLO COMPLETO! 🏆</p><p>Arthur chegou ao nível <b>${score}</b></p><p class="goal">⭐ +${CFG.levels.perStageClear} nível (total ${st.levels})</p>${extra}
        <p class="muted">Próximo ciclo um pouco mais difícil.</p><button class="btn big" id="gExit">Ver minhas cartas</button>`);
      $('#gExit', m).onclick = () => { closeGame(); };
    }
  }

  /* ------------------------------ Toast ------------------------------ */
  let toastT;
  function toast(text) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.append(t); }
    t.textContent = text; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ------------------------------ Init ------------------------------ */
  Store.load(); Fx.init(); DK.bindGyro();
  renderTitle(); refreshChrome(); paintSlots();
  if (Store.state.unlocked && !Store.state.revealDone) { /* reveal interrompido: precisa escanear de novo */ Store.state.unlocked = false; }
  if (Store.state.revealDone) showView('deck'), renderDeck();
})();

/* Fundo ambiente: raios suaves + brilhos flutuantes */
(function () {
  const cv = document.getElementById('bgfx'), c = cv.getContext('2d');
  let W, H, dpr;
  const rs = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); };
  rs(); addEventListener('resize', rs);
  const motes = Array.from({ length: 36 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: 0.01 + Math.random() * 0.03, p: Math.random() * 6, h: [45, 200, 290][(Math.random() * 3) | 0] }));
  function frame(ms) {
    const t = ms / 1000; c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1230'); g.addColorStop(1, '#070a18'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    const ox = W * 0.5, oy = -H * 0.12, R = H * 1.4;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + Math.sin(t * 0.12 + i * 1.7) * 0.55 + (i - 3) * 0.17, w = 0.05 + 0.025 * Math.sin(t * 0.4 + i);
      const rg = c.createRadialGradient(ox, oy, 0, ox, oy, R); const hue = [45, 200, 280][i % 3];
      rg.addColorStop(0, `hsla(${hue},90%,70%,${0.12 + 0.05 * Math.sin(t * 0.7 + i)})`); rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg; c.beginPath(); c.moveTo(ox, oy); c.arc(ox, oy, R, a - w, a + w); c.closePath(); c.fill();
    }
    const gl = c.createRadialGradient(W * 0.5, H * 0.1, 0, W * 0.5, H * 0.1, H * 0.6); gl.addColorStop(0, 'hsla(45,100%,65%,0.10)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, H);
    motes.forEach((m) => {
      m.y -= m.v * 0.016; if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
      const a = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.9 + m.p)), x = (m.x + Math.sin(t * 0.3 + m.p) * 0.02) * W, y = m.y * H;
      const rg = c.createRadialGradient(x, y, 0, x, y, m.r * 6); rg.addColorStop(0, `hsla(${m.h},100%,80%,${a})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(x - m.r * 6, y - m.r * 6, m.r * 12, m.r * 12);
    });
    c.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
