/* =====================================================================
 *  DECK FAMÍLIA MARQUES DE LIMA  —  ARQUIVO DE CONFIGURAÇÃO
 *  Edite os valores abaixo para ajustar scanner, minigames e desbloqueios.
 *  (Depois de editar, basta recarregar a página. Para zerar o progresso
 *  salvo, digite RESET no campo de código da aba "Escanear".)
 * ===================================================================== */
window.DECK_CONFIG = {

  storageKey: 'deck-familia-marques-de-lima:v1',

  /* ------------------------------------------------------------------
   *  ESCANEAR AS 3 CARTAS
   * ------------------------------------------------------------------ */
  scan: {
    // Códigos de teste. Digite os três juntos (qualquer ordem, separados por
    // espaço, vírgula ou +):  SAM ALI ART
    codes: { samantha: 'SAM', alice: 'ALI', arthur: 'ART' },
    // Código "mestre": equivale a escanear as três de uma vez.
    masterCode: 'FAMILIA',
    // As cartas precisam ser lidas "juntas": tempo (ms) que cada leitura
    // continua válida enquanto as outras são lidas.
    togetherWindowMs: 6000,
    // Mostrar a dica com os códigos de teste na tela?
    showTestHint: true,

    // Detecção por câmera (heurística por cor dominante de cada carta).
    camera: {
      enabled: true,
      holdMs: 900,             // tempo que as 3 cartas precisam ficar ativas
      minFraction: 0.025,      // fração mínima de pixels da cor no quadro (0-1)
      intervalMs: 150,         // intervalo entre análises
      // faixas de matiz (0-360), saturação e brilho mínimos de cada carta
      // calibradas para leitura real de cartas impressas pela câmera
      colors: {
        samantha: { hue: [88, 172], sat: 0.18, val: 0.16 }, // verde esmeralda
        alice: { hue: [245, 325], sat: 0.16, val: 0.18 }, // roxo / lilás
        arthur: { hue: [18, 58], sat: 0.22, val: 0.28 }  // dourado / âmbar
      }
    }
  },

  /* ------------------------------------------------------------------
   *  NÍVEIS E DESBLOQUEIOS
   * ------------------------------------------------------------------ */
  levels: {
    perStageClear: 1,        // níveis ganhos ao concluir cada minigame
    targetGrowthPerCycle: 0.15     // cada ciclo completo (Samantha→Alice→Arthur) fica 15% mais difícil
  },

  /* Cartas do deck (ordem de exibição). `level` = níveis totais para liberar.
     Cartas "core" são liberadas ao escanear as 3 cartas. */
  cards: [
    { id: 'samantha', name: 'Samantha', img: 'cards/samantha-frente.jpg', back: 'cards/samantha-back.jpg', kind: 'core', legendary: true, theme: '#34d399' },
    { id: 'alice', name: 'Alice', img: 'cards/alice-frente.jpg', back: 'cards/alice-back.jpg', kind: 'core', legendary: true, theme: '#c084fc' },
    { id: 'arthur', name: 'Arthur', img: 'cards/arthur-frente.jpg', back: 'cards/arthur-back.jpg', kind: 'core', legendary: true, theme: '#fbbf24' },
    { id: 'camila', name: 'Camila', img: 'cards/cami-frente.jpg', back: 'cards/cami-back.jpg', kind: 'reward', legendary: true, theme: '#38bdf8' },
    { id: 'diana', name: 'Diana', img: 'cards/pet-10.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'reward', theme: '#fbbf24' },

    { id: 'pet-01', name: 'Fofo', img: 'cards/pet-01.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 1 },
    { id: 'pet-02', name: 'Preta', img: 'cards/pet-02.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 2 },
    { id: 'pet-03', name: 'Pretinha', img: 'cards/pet-03.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 3 },
    { id: 'pet-04', name: 'Salem', img: 'cards/pet-04.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 4 },
    { id: 'pet-05', name: 'Salmão', img: 'cards/pet-05.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 5 },
    { id: 'pet-06', name: 'Atum', img: 'cards/pet-06.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 6 },
    { id: 'pet-07', name: 'Théo', img: 'cards/pet-07.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 7 },
    { id: 'pet-08', name: 'Oreo', img: 'cards/pet-08.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 8 },
    { id: 'pet-09', name: 'Gatão', img: 'cards/pet-09.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'pet', level: 9 },

    { id: 'lend-01', name: 'Super Lendária I', img: 'cards/lendaria-01.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'legend', legendary: true, level: 12, theme: '#e879f9' },
    { id: 'lend-02', name: 'Super Lendária II', img: 'cards/lendaria-02.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'legend', legendary: true, level: 12, theme: '#34d399' },
    { id: 'lend-03', name: 'Super Lendária III', img: 'cards/lendaria-03.jpg', back: 'cards/pet-legendaria-back.jpg', kind: 'legend', legendary: true, level: 12, theme: '#fbbf24' }
  ],

  /* ------------------------------------------------------------------
   *  MINIGAMES  (jogados em sequência: Samantha → Alice → Arthur)
   * ------------------------------------------------------------------ */
  minigames: {

    /* 1) SAMANTHA — gatinhos caindo do céu */
    samantha: {
      targetScore: 25,        // pontos para passar para o jogo da Alice
      lives: 5,               // gatinhos que podem escapar (0 = infinito)
      moveSpeed: 700,         // velocidade máxima da Samantha (px/s)
      catchPadding: 14,       // folga extra de captura (px)
      spawnIntervalStart: 1.0,// segundos entre gatinhos no início
      spawnIntervalEnd: 0.42, // ... perto do alvo
      fallSpeedStart: 130,    // px/s no início
      fallSpeedEnd: 320,      // px/s perto do alvo
      goldenChance: 0.12,     // chance de gatinho dourado
      goldenValue: 3,         // pontos do dourado
      normalValue: 1
    },

    /* 2) ALICE — ritmo estilo Pump It Up (formas geométricas) */
    alice: {
      targetScore: 6000,      // pontuação para passar para o jogo do Arthur
      bpm: 112,
      approachTime: 1.7,      // segundos que a nota leva para cair até a linha
      noteChance: 0.8,        // chance de haver nota em cada batida (0-1)
      doubleChance: 0.16,     // chance de nota dupla
      subdivision: 1,         // 1 = por batida, 2 = meias batidas (mais difícil)
      windowPerfect: 0.07,    // janelas de acerto (segundos)
      windowGreat: 0.12,
      windowGood: 0.18,
      pointsPerfect: 100,
      pointsGreat: 70,
      pointsGood: 40,
      comboStep: 10,          // a cada N de combo o multiplicador sobe (máx x4)
      health: 100,
      missDamage: 12,         // vida perdida por nota errada
      healOnHit: 2,
      penalizeEmptyPress: false
    },

    /* 3) ARTHUR — estilo .io: colete bolas de futebol, fuja das inimigas */
    arthur: {
      targetLevel: 8,         // nível de tamanho para concluir
      worldSize: 3200,        // tamanho da arena (px)
      startMass: 10,
      minMass: 5,             // abaixo disso o Arthur "morre"
      massPerLevel: 10,       // massa necessária por nível
      ballValue: 1.6,         // massa ganha por bola
      goldenValue: 7,         // massa da bola dourada
      goldenChance: 0.05,
      goodBalls: 140,         // quantidade de bolas boas na arena
      enemyBalls: 10,         // bolas inimigas no início
      enemyPerLevel: 2,       // inimigas extras por nível
      enemyShrink: 0.30,      // % da massa perdida ao tocar numa inimiga (0-1)
      enemySpeed: 70,
      enemyChaseRange: 260,   // distância em que a inimiga persegue (0 = não persegue)
      baseSpeed: 230,         // velocidade do Arthur no tamanho inicial
      massDecayPerSec: 0.15,  // perda passiva de massa (0 = desligado)
      safeSpawnRadius: 420
    }
  }
};
