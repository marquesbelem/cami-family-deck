# 🃏 Deck Família Marques De Lima

<p align="center">
  <img src="assets/og-banner.jpg" alt="Banner Deck Família Marques De Lima" width="100%">
</p>

Aplicação web **mobile-first** de realidade aumentada feita como presente de família: três cartas físicas (Samantha, Alice e Arthur) precisam ser escaneadas **juntas**, simbolizando o trabalho em equipe, para liberar as cartas da **Camila** e da **Diana**. Ao liberar, o nome do deck ganha o "Marques", e três minigames em sequência destravam o restante da coleção de pets e cartas super lendárias.

<p align="center">
  <img src="docs/04-camila.jpg" width="240" alt="Revelação da carta lendária da Camila">
  <img src="docs/08-deck.jpg" width="240" alt="Aba Deck">
  <img src="docs/12-visualizador.jpg" width="240" alt="Visualizador holográfico">
</p>

## ✨ Destaques

- **Escaneamento em equipe:** as três cartas precisam ser lidas juntas (por câmera ou por código de teste).
- **Revelação animada:** as cartas se unem, a carta lendária da Camila vira sob raios de luz e confete, e a palavra **MARQUES** "encaixa" no título (de *Deck Família De Lima* para *Deck Família Marques De Lima*). Depois vem a carta da Diana, com agradecimento a cada uma.
- **Cartas holográficas:** brilho foil, reflexo de luz que segue o dedo/mouse ou o giroscópio, partículas e aura pulsante nas lendárias.
- **Deck persistente:** as cartas são liberadas uma a uma e o progresso fica salvo no `localStorage`.
- **3 minigames em sequência**, no visual pixel-art das cartas.
- **Tudo configurável** em um único arquivo ([`js/config.js`](js/config.js)).

## 📱 Telas

| Escanear | Leitura parcial | Cartas se unindo |
|:--:|:--:|:--:|
| <img src="docs/01-scan.jpg" width="220"> | <img src="docs/02-scan-parcial.jpg" width="220"> | <img src="docs/03-uniao.jpg" width="220"> |
| Câmera AR + campo de código de teste | Faltam cartas: precisam ser lidas juntas | Samantha + Alice + Arthur |

| Camila | Diana | Jogar |
|:--:|:--:|:--:|
| <img src="docs/04-camila.jpg" width="220"> | <img src="docs/05-diana.jpg" width="220"> | <img src="docs/06-jogar.jpg" width="220"> |
| "MARQUES" encaixa no título | Agradecimento pela Diana | Fases, próxima carta e recordes |

| Nova carta | Deck | Visualizador |
|:--:|:--:|:--:|
| <img src="docs/07-nova-carta.jpg" width="220"> | <img src="docs/08-deck.jpg" width="220"> | <img src="docs/12-visualizador.jpg" width="220"> |
| Desbloqueio por nível | Coleção com cartas travadas | Luz holográfica, botão de virar |

## 🎮 Minigames

Jogados em sequência. Cada fase concluída vale **+1 nível**, e os níveis destravam as cartas de pets e lendárias. A cada ciclo completo a dificuldade sobe 15%.

| 1 · Samantha | 2 · Alice | 3 · Arthur |
|:--:|:--:|:--:|
| <img src="docs/09-samantha.jpg" width="220"> | <img src="docs/10-alice.jpg" width="220"> | <img src="docs/11-arthur.jpg" width="220"> |
| **Chuva de Gatinhos**: mova a Samantha e recolha os gatinhos (os dourados valem mais) | **Ritmo Geométrico**: toque no botão da forma quando ela cruzar a linha, estilo Pump It Up | **Craque Gigante**: estilo .io; cresça com as bolas de futebol, fuja das vermelhas |

<p align="center">
  <img src="docs/09-samantha-intro.jpg" width="200">
  <img src="docs/10-alice-intro.jpg" width="200">
  <img src="docs/11-arthur-intro.jpg" width="200">
</p>

## 🛠️ Tecnologias

- **HTML5, CSS3 e JavaScript puro** (sem build, sem framework): abre em qualquer hospedagem estática, como o GitHub Pages.
- **Canvas 2D** para os minigames, sprites pixel-art gerados por código, partículas e raios de luz animados.
- **CSS 3D + blend modes** (`color-dodge`, `overlay`) para o efeito holográfico das cartas.
- **WebAudio API** para efeitos sonoros e a batida procedural do jogo da Alice (sem arquivos de áudio).
- **MediaDevices (getUserMedia)** para a câmera e **DeviceOrientation** para a luz controlada pelo giroscópio.
- **Pointer Events** para controle unificado de toque e mouse (joystick virtual no jogo do Arthur).
- **localStorage** para salvar progresso, níveis, recordes e cartas reveladas.

## 🚀 Como rodar

A câmera exige **HTTPS ou localhost**:

```bash
python -m http.server 8080
# abra http://localhost:8080
```

Também funciona no **GitHub Pages**: ative em *Settings → Pages* usando a branch `main` e a pasta raiz.

### Códigos de teste (aba Escanear)

| Código | Efeito |
|---|---|
| `SAM ALI ART` | simula as três cartas lidas juntas (qualquer ordem) |
| `FAMILIA` | atalho para as três de uma vez |
| `NIVEL+3` | soma níveis para testar desbloqueios |
| `RESET` | apaga o progresso salvo |

## ⚙️ Configuração

Em [`js/config.js`](js/config.js) é possível ajustar:

- códigos de teste, tempo de leitura "em conjunto" e cores detectadas pela câmera;
- níveis necessários para cada carta e crescimento de dificuldade por ciclo;
- parâmetros de cada minigame (meta, vidas, velocidades, BPM, janelas de acerto, tamanho da arena, inimigos etc.).

## 📂 Estrutura

```
index.html            # estrutura das telas e metatags Open Graph/PWA
manifest.webmanifest  # manifesto web app (ícones ao salvar na tela inicial)
assets/               # favicon SVG/PNG, apple-touch-icon e banner de compartilhamento
css/style.css         # identidade visual, cartas holográficas, animações
js/config.js          # configuração geral e dos minigames
js/core.js            # storage, áudio, partículas, sprites, carta holográfica
js/scanner.js         # detecção pela câmera
js/game-*.js          # minigames (Samantha, Alice, Arthur)
js/app.js             # telas, revelação, deck e fluxo de jogo
cards/                # imagens das cartas
docs/                 # capturas de tela
```

## ⚠️ Observação

O escaneamento por câmera é uma **heurística por cor dominante** (verde, roxo e dourado das cartas), não um reconhecimento de imagem. Ajuste as faixas em `scan.camera.colors` conforme a iluminação e a impressão das cartas.
