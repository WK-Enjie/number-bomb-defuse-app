/**
 * Find the Bomb — Science & Math Edition
 * Pure Vanilla JavaScript Game Engine
 */

(function () {
  'use strict';

  // ================= DEFAULT EMBEDDED QUESTION BANK =================
  const DEFAULT_QUESTIONS = [
    {
      question: "Which of the following is the correct molecular formula for propane?",
      options: ["C_{2}H_{6}", "C_{3}H_{8}", "C_{4}H_{10}", "C_{3}H_{6}"],
      correct: 1,
      explanation: "Propane is an alkane with n=3, so C_n H_{2n+2} = C_3 H_8."
    },
    {
      question: "Solve the linear equation: 4x - 7 = 13",
      options: ["x = 3", "x = 4", "x = 5", "x = 6"],
      correct: 2,
      explanation: "4x = 13 + 7 = 20 => x = 5."
    },
    {
      question: "What is the general formula for alkenes containing one double bond?",
      options: ["C_{n}H_{2n+2}", "C_{n}H_{2n}", "C_{n}H_{2n-2}", "C_{n}H_{n}"],
      correct: 1,
      explanation: "Alkenes possess one C=C double bond and follow C_n H_{2n}."
    },
    {
      question: "Simplify: frac{3x}{4} + frac{x}{2}",
      options: ["frac{4x}{6}", "frac{5x}{4}", "frac{3x}{8}", "frac{5x}{2}"],
      correct: 1,
      explanation: "frac{3x}{4} + frac{2x}{4} = frac{5x}{4}."
    },
    {
      question: "What is the product when ethene reacts with bromine water, Br_{2}(aq)?",
      options: ["1,2-dibromoethane", "Bromoethane", "1,1-dibromoethane", "Ethanol"],
      correct: 0,
      explanation: "Electrophilic addition opens the double bond to yield 1,2-dibromoethane."
    },
    {
      question: "Evaluate: 27^{2/3}",
      options: ["3", "6", "9", "18"],
      correct: 2,
      explanation: "27^{2/3} = (\\sqrt[3]{27})^2 = 3^2 = 9."
    },
    {
      question: "Which gas turns damp red litmus paper blue?",
      options: ["CO_{2}", "NH_{3}", "SO_{2}", "Cl_{2}"],
      correct: 1,
      explanation: "Ammonia (NH_3) is an alkaline gas that turns red litmus blue."
    },
    {
      question: "Expand and simplify: (2x + 3)(x - 4)",
      options: ["2x^2 - 5x - 12", "2x^2 + 5x - 12", "2x^2 - 11x - 12", "2x^2 - 5x + 12"],
      correct: 0,
      explanation: "2x(x) - 8x + 3x - 12 = 2x^2 - 5x - 12."
    },
    {
      question: "What type of reaction converts vegetable oils into margarine?",
      options: ["Cracking", "Hydrogenation", "Hydration", "Polymerisation"],
      correct: 1,
      explanation: "Hydrogenation adds H_2 across unsaturated carbon bonds with a nickel catalyst."
    },
    {
      question: "Simplify the index expression: (a^3 b^{-2})^2",
      options: ["a^5 b^0", "frac{a^6}{b^4}", "frac{a^5}{b^4}", "a^6 b^4"],
      correct: 1,
      explanation: "(a^3)^2 * (b^{-2})^2 = a^6 b^{-4} = frac{a^6}{b^4}."
    },
    {
      question: "In the complete combustion of methane, CH_{4} + 2O_{2} -> CO_{2} + 2H_{2}O, what is the mole ratio of CH_{4} to O_{2}?",
      options: ["1 : 1", "1 : 2", "2 : 1", "1 : 4"],
      correct: 1,
      explanation: "The stoichiometric coefficients give a ratio of 1 : 2."
    },
    {
      question: "Solve for x: frac{2}{3}x - 5 = 7",
      options: ["x = 8", "x = 12", "x = 18", "x = 24"],
      correct: 2,
      explanation: "frac{2}{3}x = 12 => x = 12 * frac{3}{2} = 18."
    },
    {
      question: "Which of the following unbranched alkanes is a liquid at room temperature (25°C)?",
      options: ["CH_{4}", "C_{2}H_{6}", "C_{4}H_{10}", "C_{6}H_{14}"],
      correct: 3,
      explanation: "C1 to C4 alkanes are gases; hexane (C_6H_{14}) is a liquid."
    },
    {
      question: "Factorise completely: 6x^2 - 9xy",
      options: ["3x(2x - 3y)", "3(2x^2 - 3xy)", "x(6x - 9y)", "3xy(2x - 3)"],
      correct: 0,
      explanation: "The highest common factor is 3x: 3x(2x - 3y)."
    },
    {
      question: "Which metal reacts vigorously with cold water?",
      options: ["Copper", "Iron", "Magnesium", "Sodium"],
      correct: 3,
      explanation: "Sodium is high in the reactivity series and reacts vigorously with cold water."
    },
    {
      question: "Simplify: frac{4}{x} - frac{1}{2x}",
      options: ["frac{3}{2x}", "frac{7}{2x}", "frac{3}{x}", "frac{7}{x}"],
      correct: 1,
      explanation: "frac{8}{2x} - frac{1}{2x} = frac{7}{2x}."
    },
    {
      question: "What is the catalyst used in the industrial Haber Process?",
      options: ["Nickel", "Vanadium(V) oxide", "Finely divided Iron", "Platinum"],
      correct: 2,
      explanation: "Finely divided iron catalyst is used at ~450°C and 200 atm."
    },
    {
      question: "Evaluate: 4^{-3/2}",
      options: ["frac{1}{8}", "-8", "frac{1}{6}", "frac{1}{16}"],
      correct: 0,
      explanation: "4^{-3/2} = frac{1}{(4^{1/2})^3} = frac{1}{2^3} = frac{1}{8}."
    },
    {
      question: "What is observed when acidified KMnO_{4}(aq) is bubbled with propene?",
      options: ["Stays purple", "Purple to colourless", "Orange to green", "Forms white precipitate"],
      correct: 1,
      explanation: "Propene oxidises/reacts, decolourising purple KMnO4."
    },
    {
      question: "Express as a single fraction: frac{2}{x+1} + frac{3}{x-1}",
      options: ["frac{5x - 1}{x^2 - 1}", "frac{5x + 1}{x^2 - 1}", "frac{5}{2x}", "frac{5x - 1}{x - 1}"],
      correct: 1,
      explanation: "2(x-1) + 3(x+1) = 2x - 2 + 3x + 3 = 5x + 1 over (x^2 - 1)."
    },
    {
      question: "Which of the following is a greenhouse gas?",
      options: ["N_{2}", "O_{2}", "CH_{4}", "Ar"],
      correct: 2,
      explanation: "Methane (CH_4) is a potent greenhouse gas."
    },
    {
      question: "If 3^{2x-1} = 27, find x.",
      options: ["x = 1", "x = 2", "x = 3", "x = 4"],
      correct: 1,
      explanation: "3^{2x-1} = 3^3 => 2x - 1 = 3 => 2x = 4 => x = 2."
    },
    {
      question: "What is the pH of a neutral solution at 25°C?",
      options: ["0", "1", "7", "14"],
      correct: 2,
      explanation: "Pure water has a neutral pH of 7 at 25°C."
    },
    {
      question: "Simplify: (2x^3 y^2) * (5x^{-1} y^4)",
      options: ["10x^2 y^6", "10x^4 y^6", "7x^2 y^6", "10x^{-3} y^8"],
      correct: 0,
      explanation: "(2*5) * x^{3-1} * y^{2+4} = 10x^2 y^6."
    },
    {
      question: "Which substance is an isomer of butane (C_{4}H_{10})?",
      options: ["Cyclobutane", "2-methylpropane", "Methylpropene", "Pentane"],
      correct: 1,
      explanation: "2-methylpropane is a branched alkane with molecular formula C_4H_10."
    }
  ];

  // ================= STATE =================
  let loadedQuestions = [...DEFAULT_QUESTIONS];
  let currentQuestions = [];
  let players = [];
  let currentPlayerIndex = 0;
  let tiles = [];
  let realBombIndex = -1;
  let decoyIndices = new Set();
  let revealedTilesCount = 0;
  let targetGridSize = 20;

  // Twists & Timers
  let heatMeterEnabled = true;
  let decoyCountSetting = 1;
  let spinnerChanceSetting = 100;
  let turnTimerSetting = 60;

  let activeTimerId = null;
  let activeTimeRemaining = 0;
  let currentActiveTile = null;

  // ================= DOM ELEMENT BINDINGS =================
  const el = {};

  function bindElements() {
    el.setupScreen = document.getElementById('setup-screen');
    el.gameScreen = document.getElementById('game-screen');
    el.summaryScreen = document.getElementById('summary-screen');

    el.jsonFilename = document.getElementById('json-filename');
    el.loadUrlBtn = document.getElementById('load-url-btn');
    el.jsonFile = document.getElementById('json-file');
    el.loadStatus = document.getElementById('load-status');

    el.numPlayers = document.getElementById('num-players');
    el.playerNamesContainer = document.getElementById('player-names-container');

    el.gridSize = document.getElementById('grid-size');
    el.gridSizeValue = document.getElementById('grid-size-value');
    el.timerSelect = document.getElementById('timer-select');
    el.heatMeterSelect = document.getElementById('heat-meter-select');
    el.decoySelect = document.getElementById('decoy-select');
    el.spinnerSelect = document.getElementById('spinner-select');
    el.startGameBtn = document.getElementById('start-game-btn');
    el.restartGameBtn = document.getElementById('restart-game-btn');

    el.currentPlayerDisplay = document.getElementById('current-player-display');
    el.turnTimer = document.getElementById('turn-timer');
    el.scoreboard = document.getElementById('scoreboard');
    el.tileGrid = document.getElementById('tile-grid');

    // Question Modal
    el.questionModal = document.getElementById('question-modal');
    el.modalTileLabel = document.getElementById('modal-tile-label');
    el.modalTimerText = document.getElementById('modal-timer-text');
    el.modalTimerBar = document.getElementById('modal-timer-bar');
    el.modalQuestionText = document.getElementById('modal-question-text');
    el.modalOptions = document.getElementById('modal-options');
    el.modalFeedback = document.getElementById('modal-feedback');

    // Spinner Modal
    el.spinnerModal = document.getElementById('spinner-modal');
    el.spinnerWheel = document.getElementById('spinner-wheel');
    el.spinBtn = document.getElementById('spin-btn');
    el.spinnerFeedback = document.getElementById('spinner-feedback');

    // Summary Screen
    el.summaryTitle = document.getElementById('summary-title');
    el.summarySubtitle = document.getElementById('summary-subtitle');
    el.summaryWinner = document.getElementById('summary-winner');
    el.finalScoreboard = document.getElementById('final-scoreboard');
    el.playAgainBtn = document.getElementById('play-again-btn');
  }

  // ================= SCIENCE & MATH FORMATTER =================
  function formatScienceText(raw) {
    if (raw === null || raw === undefined) return '';
    let text = String(raw);

    // 1. Strip LaTeX math dollar delimiters ($...$) without eating currency
    text = text.replace(/\$([^$\n]+)\$/g, '$1');

    // 2. Chemical reaction arrows
    text = text.replace(/<=>/g, '⇌');
    text = text.replace(/->/g, '→');

    // 3. Mixed numbers: mixed{3}{1}{4}
    text = text.replace(
      /mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g,
      (m, whole, num, den) =>
        `<span class="mixed-number">${whole}<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span></span>`
    );

    // 4. Fractions: \frac{a}{b} or frac{a}{b}
    text = text.replace(
      /\\?frac\{([^{}]+)\}\{([^{}]+)\}/g,
      (m, num, den) =>
        `<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`
    );

    // 5. Standalone numeric fractions: 3/4
    text = text.replace(
      /(^|[^\^0-9A-Za-z])(\d+)\/(\d+)/g,
      (m, prefix, num, den) =>
        `${prefix}<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`
    );

    // 6. Exponents & Superscripts
    text = text.replace(/\^\{([^{}]+)\}/g, (m, p1) => `<sup>${p1}</sup>`);
    text = text.replace(/\^\(([^()]+)\)/g, (m, p1) => `<sup>${p1}</sup>`);
    text = text.replace(/_\{([^{}]+)\}/g, (m, p1) => `<sub>${p1}</sub>`);
    text = text.replace(/\^(-?\d+)/g, (m, p1) => `<sup>${p1}</sup>`);
    text = text.replace(/\^([a-zA-Z])/g, (m, p1) => `<sup>${p1}</sup>`);

    // 7. Chemical formula subscripts
    text = text.replace(/_([a-zA-Z0-9])/g, (m, p1) => `<sub>${p1}</sub>`);

    return text;
  }

  // ================= QUESTION VALIDATION & PARSING =================
  function parseAndValidateQuestions(data) {
    let rawList = [];
    if (Array.isArray(data)) {
      rawList = data;
    } else if (data && Array.isArray(data.questions)) {
      rawList = data.questions;
    } else {
      throw new Error("JSON must be an array of questions or an object with a 'questions' array.");
    }

    const validated = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item.question || !Array.isArray(item.options) || item.options.length < 2) {
        continue;
      }

      let correctIndex = 0;
      if (typeof item.correct === 'number') {
        correctIndex = item.correct;
      } else if (typeof item.answer === 'number') {
        correctIndex = item.answer;
      } else if (typeof item.correct === 'string') {
        const found = item.options.indexOf(item.correct);
        correctIndex = found !== -1 ? found : 0;
      }

      validated.push({
        question: item.question,
        options: item.options,
        correct: Math.max(0, Math.min(item.options.length - 1, correctIndex)),
        explanation: item.explanation || ''
      });
    }

    if (validated.length < 16) {
      throw new Error(`Loaded ${validated.length} valid questions. Minimum 16 questions required for the game.`);
    }

    return validated;
  }

  // ================= DYNAMIC SLIDER SYNCHRONIZATION =================
  function syncGridSlider() {
    if (!el.gridSize || !el.gridSizeValue) return;

    const available = loadedQuestions.length || 20;
    const maxPossible = Math.min(25, available);
    const minPossible = 16;

    el.gridSize.min = String(minPossible);
    el.gridSize.max = String(maxPossible);

    let currentVal = parseInt(el.gridSize.value, 10);
    if (isNaN(currentVal) || currentVal < minPossible) {
      currentVal = Math.min(20, maxPossible);
    }
    if (currentVal > maxPossible) {
      currentVal = maxPossible;
    }

    el.gridSize.value = String(currentVal);
    el.gridSizeValue.textContent = `${currentVal} Tiles`;
    targetGridSize = currentVal;
  }

  // ================= QUESTION BANK LOADERS =================
  function showStatus(msg, isError = false) {
    if (!el.loadStatus) return;
    el.loadStatus.innerHTML = msg;
    el.loadStatus.className = `status-banner ${isError ? 'status-error' : 'status-success'}`;
  }

  function handleLoadedData(parsedData, sourceName) {
    const validQuestions = parseAndValidateQuestions(parsedData);
    loadedQuestions = validQuestions;
    syncGridSlider();
    showStatus(`✅ Successfully loaded <strong>${loadedQuestions.length} questions</strong> from <em>${sourceName}</em>!`);
  }

  // 1. Fetch from GitHub / URL
  async function loadFromUrl() {
    let inputVal = el.jsonFilename.value.trim();
    if (!inputVal) {
      inputVal = 'alkanes-alkenes.json';
      el.jsonFilename.value = inputVal;
    }

    let cleanName = inputVal.replace(/^(\.\/|\/)+/, '');
    if (!cleanName.endsWith('.json')) {
      cleanName += '.json';
    }

    const candidateUrls = [
      `questions/${cleanName}`,
      `./questions/${cleanName}`,
      cleanName,
      `./${cleanName}`
    ];

    showStatus(`⏳ Fetching question bank...`);

    let lastError = null;
    for (const url of candidateUrls) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          handleLoadedData(json, url);
          return;
        }
      } catch (err) {
        lastError = err;
      }
    }

    showStatus(`❌ Could not load <code>${cleanName}</code>. If running locally, please use the <strong>Upload File</strong> option below due to browser CORS security.`, true);
  }

  // 2. Load from Local File Picker
  function loadFromFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    showStatus(`⏳ Reading file: ${file.name}...`);
    const reader = new FileReader();

    reader.onload = function (e) {
      try {
        const json = JSON.parse(e.target.result);
        handleLoadedData(json, file.name);
      } catch (err) {
        showStatus(`❌ Error parsing JSON: ${err.message}`, true);
      }
    };

    reader.onerror = function () {
      showStatus(`❌ Failed to read file from disk.`, true);
    };

    reader.readAsText(file);
  }

  // ================= PLAYER SETUP =================
  function renderPlayerInputs() {
    if (!el.playerNamesContainer || !el.numPlayers) return;
    const count = parseInt(el.numPlayers.value, 10) || 4;
    el.playerNamesContainer.innerHTML = '';

    const defaultNames = ["Team Alpha", "Team Beta", "Team Gamma", "Team Delta", "Team Epsilon", "Team Zeta"];

    for (let i = 0; i < count; i++) {
      const wrap = document.createElement('div');
      wrap.className = 'player-input-item';
      wrap.innerHTML = `
        <label for="player-name-${i}">Player / Team ${i + 1}:</label>
        <input type="text" id="player-name-${i}" value="${defaultNames[i] || `Player ${i + 1}`}" maxlength="24" />
      `;
      el.playerNamesContainer.appendChild(wrap);
    }
  }

  // ================= GAME INITIALIZATION =================
  function startGame() {
    // 1. Gather Players
    const count = parseInt(el.numPlayers.value, 10) || 4;
    players = [];
    for (let i = 0; i < count; i++) {
      const input = document.getElementById(`player-name-${i}`);
      const name = (input && input.value.trim()) || `Player ${i + 1}`;
      players.push({
        id: i,
        name: name,
        score: 0,
        turnsTaken: 0,
        correctAnswers: 0
      });
    }

    currentPlayerIndex = 0;
    targetGridSize = parseInt(el.gridSize.value, 10) || 20;

    // 2. Read Twist Settings
    const heatVal = el.heatMeterSelect.value.toLowerCase();
    heatMeterEnabled = !(heatVal === 'off' || heatVal === 'no' || heatVal === 'false' || heatVal === '0');

    decoyCountSetting = parseInt(el.decoySelect.value, 10) || 0;
    spinnerChanceSetting = parseInt(el.spinnerSelect.value, 10) || 100;
    turnTimerSetting = parseInt(el.timerSelect.value, 10);
    if (isNaN(turnTimerSetting)) turnTimerSetting = 60;

    // 3. Shuffle & Pick Questions
    const shuffledQ = [...loadedQuestions].sort(() => 0.5 - Math.random());
    currentQuestions = shuffledQ.slice(0, targetGridSize);

    // If bank has fewer questions than board, wrap around
    while (currentQuestions.length < targetGridSize) {
      currentQuestions.push(shuffledQ[currentQuestions.length % shuffledQ.length]);
    }

    // 4. Assign Bombs & Decoys
    const indices = Array.from({ length: targetGridSize }, (_, i) => i);
    indices.sort(() => 0.5 - Math.random());

    realBombIndex = indices[0];
    decoyIndices = new Set();
    for (let i = 1; i <= decoyCountSetting && i < indices.length; i++) {
      decoyIndices.add(indices[i]);
    }

    // 5. Build Tiles
    tiles = [];
    revealedTilesCount = 0;
    for (let i = 0; i < targetGridSize; i++) {
      tiles.push({
        index: i,
        revealed: false,
        isRealBomb: i === realBombIndex,
        isDecoy: decoyIndices.has(i),
        question: currentQuestions[i]
      });
    }

    // 6. Switch Screens & Render Board
    el.setupScreen.classList.add('hidden');
    el.summaryScreen.classList.add('hidden');
    el.gameScreen.classList.remove('hidden');

    renderScoreboard();
    renderBoard();
    updateTurnDisplay();
  }

  // ================= GRID RENDERING & HEAT MATH =================
  function getGridColumnCount() {
    if (!el.tileGrid || !el.tileGrid.children.length) return 5;
    const firstTile = el.tileGrid.children[0];
    const firstTop = firstTile.offsetTop;
    let cols = 0;
    for (let i = 0; i < el.tileGrid.children.length; i++) {
      if (el.tileGrid.children[i].offsetTop === firstTop) {
        cols++;
      } else {
        break;
      }
    }
    return cols > 0 ? cols : 5;
  }

  function calculateHeatEmoji(tileIdx, bombIdx) {
    if (!heatMeterEnabled) return '✅';
    if (tileIdx === bombIdx) return '💣';

    const cols = getGridColumnCount();
    const r1 = Math.floor(tileIdx / cols);
    const c1 = tileIdx % cols;
    const r2 = Math.floor(bombIdx / cols);
    const c2 = bombIdx % cols;

    const dist = Math.hypot(r1 - r2, c1 - c2);

    // Hardcode: any immediately adjacent tile (distance <= 1.45) is ALWAYS max heat 🔥🔥🔥
    if (dist <= 1.45) {
      return '🔥🔥🔥';
    }

    // Calculate maximum possible distance to any corner from this specific bomb location
    const totalRows = Math.ceil(targetGridSize / cols);
    const maxRowDist = Math.max(r2, totalRows - 1 - r2);
    const maxColDist = Math.max(c2, cols - 1 - c2);
    const maxPossibleDist = Math.hypot(maxRowDist, maxColDist) || 1;

    const ratio = dist / maxPossibleDist;

    if (ratio <= 0.35) return '🔥';
    if (ratio <= 0.60) return '🙂';
    if (ratio <= 0.85) return '😎';
    return '🥶';
  }

  function renderBoard() {
    el.tileGrid.innerHTML = '';
    tiles.forEach((tile, idx) => {
      const tileBtn = document.createElement('button');
      tileBtn.className = 'grid-tile';
      tileBtn.id = `tile-${idx}`;
      tileBtn.setAttribute('aria-label', `Tile ${idx + 1}`);

      if (tile.revealed) {
        tileBtn.classList.add('revealed');
        if (tile.isRealBomb) {
          tileBtn.classList.add('bomb');
          tileBtn.innerHTML = `<span class="tile-icon">💣</span><span class="tile-tag">BOMB</span>`;
        } else if (tile.isDecoy) {
          tileBtn.classList.add('decoy');
          tileBtn.innerHTML = `<span class="tile-icon">💥</span><span class="tile-tag">+2 Bonus</span>`;
        } else {
          tileBtn.classList.add('safe');
          const emoji = calculateHeatEmoji(idx, realBombIndex);
          tileBtn.innerHTML = `<span class="tile-icon">${emoji}</span><span class="tile-tag">SAFE</span>`;
        }
        tileBtn.disabled = true;
      } else {
        tileBtn.innerHTML = `<span class="tile-number">${idx + 1}</span>`;
        tileBtn.addEventListener('click', () => onTileClick(idx));
      }

      el.tileGrid.appendChild(tileBtn);
    });
  }

  function updateRevealedSafeTiles() {
    tiles.forEach((tile, idx) => {
      if (tile.revealed && !tile.isRealBomb && !tile.isDecoy) {
        const btn = document.getElementById(`tile-${idx}`);
        if (btn) {
          const emoji = calculateHeatEmoji(idx, realBombIndex);
          btn.innerHTML = `<span class="tile-icon">${emoji}</span><span class="tile-tag">SAFE</span>`;
        }
      }
    });
  }

  // ================= SCOREBOARD & TURN MANAGEMENT =================
  function renderScoreboard() {
    el.scoreboard.innerHTML = '';
    players.forEach((p, idx) => {
      const pill = document.createElement('div');
      pill.className = `score-pill ${idx === currentPlayerIndex ? 'active-player' : ''}`;
      pill.innerHTML = `
        <div class="score-name">${p.name}</div>
        <div class="score-points">⭐ ${p.score}</div>
      `;
      el.scoreboard.appendChild(pill);
    });
  }

  function updateTurnDisplay() {
    const cur = players[currentPlayerIndex];
    el.currentPlayerDisplay.textContent = cur.name;
    renderScoreboard();
  }

  function nextTurn() {
    clearInterval(activeTimerId);
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    updateTurnDisplay();
  }

  // ================= TILE CLICK & QUESTION MODAL =================
  function onTileClick(tileIndex) {
    const tile = tiles[tileIndex];
    if (!tile || tile.revealed) return;

    currentActiveTile = tile;
    openQuestionModal(tile);
  }

  function openQuestionModal(tile) {
    el.modalTileLabel.textContent = `Tile ${tile.index + 1} Question`;
    el.modalQuestionText.innerHTML = formatScienceText(tile.question.question);
    el.modalFeedback.className = 'feedback-box hidden';
    el.modalFeedback.innerHTML = '';

    el.modalOptions.innerHTML = '';
    tile.question.options.forEach((optText, optIdx) => {
      const optBtn = document.createElement('button');
      optBtn.className = 'option-btn';
      optBtn.innerHTML = `<span class="option-letter">${String.fromCharCode(65 + optIdx)}</span> <span class="option-content">${formatScienceText(optText)}</span>`;
      optBtn.addEventListener('click', () => handleAnswerSubmission(optIdx, tile));
      el.modalOptions.appendChild(optBtn);
    });

    el.questionModal.classList.remove('hidden');

    // Turn Timer Start
    if (turnTimerSetting > 0) {
      activeTimeRemaining = turnTimerSetting;
      el.modalTimerText.textContent = `${activeTimeRemaining}s`;
      el.turnTimer.textContent = `⏳ ${activeTimeRemaining}s`;
      el.modalTimerBar.style.width = '100%';

      clearInterval(activeTimerId);
      activeTimerId = setInterval(() => {
        activeTimeRemaining--;
        el.modalTimerText.textContent = `${activeTimeRemaining}s`;
        el.turnTimer.textContent = `⏳ ${activeTimeRemaining}s`;
        const pct = Math.max(0, (activeTimeRemaining / turnTimerSetting) * 100);
        el.modalTimerBar.style.width = `${pct}%`;

        if (activeTimeRemaining <= 0) {
          clearInterval(activeTimerId);
          handleTurnTimeout(tile);
        }
      }, 1000);
    } else {
      el.modalTimerText.textContent = 'No Limit';
      el.turnTimer.textContent = '⏳ ∞';
      el.modalTimerBar.style.width = '100%';
    }
  }

  function handleTurnTimeout(tile) {
    disableOptionButtons();
    el.modalFeedback.className = 'feedback-box feedback-error';
    el.modalFeedback.innerHTML = `⏰ <strong>Time's Up!</strong> Turn passes to the next player.`;
    el.modalFeedback.classList.remove('hidden');

    setTimeout(() => {
      el.questionModal.classList.add('hidden');
      nextTurn();
    }, 2200);
  }

  function disableOptionButtons() {
    const buttons = el.modalOptions.querySelectorAll('button');
    buttons.forEach(btn => (btn.disabled = true));
  }

  function handleAnswerSubmission(selectedIdx, tile) {
    clearInterval(activeTimerId);
    disableOptionButtons();

    const isCorrect = selectedIdx === tile.question.correct;
    const buttons = el.modalOptions.querySelectorAll('button');
    const curPlayer = players[currentPlayerIndex];
    curPlayer.turnsTaken++;

    if (buttons[selectedIdx]) {
      buttons[selectedIdx].classList.add(isCorrect ? 'correct' : 'wrong');
    }
    if (!isCorrect && buttons[tile.question.correct]) {
      buttons[tile.question.correct].classList.add('correct');
    }

    if (isCorrect) {
      curPlayer.correctAnswers++;
      el.modalFeedback.className = 'feedback-box feedback-success';
      let msg = `🎉 <strong>Correct!</strong> Tile ${tile.index + 1} revealed!`;
      if (tile.question.explanation) {
        msg += `<div class="explanation-text">${formatScienceText(tile.question.explanation)}</div>`;
      }
      el.modalFeedback.innerHTML = msg;
      el.modalFeedback.classList.remove('hidden');

      setTimeout(() => {
        el.questionModal.classList.add('hidden');
        processTileReveal(tile);
      }, 1800);

    } else {
      el.modalFeedback.className = 'feedback-box feedback-error';
      let msg = `❌ <strong>Incorrect!</strong> Tile remains hidden.`;
      if (tile.question.explanation) {
        msg += `<div class="explanation-text">${formatScienceText(tile.question.explanation)}</div>`;
      }
      el.modalFeedback.innerHTML = msg;
      el.modalFeedback.classList.remove('hidden');

      setTimeout(() => {
        el.questionModal.classList.add('hidden');
        nextTurn();
      }, 2400);
    }
  }

  // ================= TILE REVEAL LOGIC =================
  function processTileReveal(tile) {
    tile.revealed = true;
    revealedTilesCount++;
    const curPlayer = players[currentPlayerIndex];

    if (tile.isRealBomb) {
      // Trigger Bomb / Defuse Spinner
      renderBoard();
      handleBombEncounter(curPlayer);
    } else if (tile.isDecoy) {
      // Decoy Bomb (+1 Bonus Point => Total +2)
      curPlayer.score += 2;
      renderBoard();
      updateTurnDisplay();
      checkWinCondition();
    } else {
      // Safe Tile (+1 Point)
      curPlayer.score += 1;
      renderBoard();
      updateTurnDisplay();
      checkWinCondition();
    }
  }

  // ================= SPINNER & BOMB DEFUSAL =================
  function handleBombEncounter(player) {
    if (spinnerChanceSetting >= 100) {
      // Direct Defusal Win
      player.score += 3;
      endGame(true, player, "Direct Defuse! 💣 Real Bomb found!");
      return;
    }

    // Open Spinner Modal
    el.spinnerFeedback.className = 'feedback-box hidden';
    el.spinnerFeedback.innerHTML = '';
    el.spinBtn.disabled = false;
    el.spinnerWheel.style.transform = 'rotate(0deg)';
    el.spinnerModal.classList.remove('hidden');
  }

  function executeSpin() {
    el.spinBtn.disabled = true;
    const curPlayer = players[currentPlayerIndex];

    // Determine win based on spinnerChanceSetting (e.g. 75% or 50%)
    const isSuccess = Math.random() * 100 < spinnerChanceSetting;

    // Angle: 10° to 170° = Green Defused, 190° to 350° = Red Relocated
    const targetBase = isSuccess
      ? 20 + Math.random() * 140
      : 200 + Math.random() * 140;

    const fullRotations = 5 * 360;
    const finalDegree = fullRotations + targetBase;

    el.spinnerWheel.style.transition = 'transform 3.5s cubic-bezier(0.15, 0.9, 0.2, 1)';
    el.spinnerWheel.style.transform = `rotate(${finalDegree}deg)`;

    setTimeout(() => {
      if (isSuccess) {
        curPlayer.score += 3;
        el.spinnerFeedback.className = 'feedback-box feedback-success';
        el.spinnerFeedback.innerHTML = `🎉 <strong>DEFUSED!</strong> ${curPlayer.name} successfully defused the bomb! (+3 Points)`;
        el.spinnerFeedback.classList.remove('hidden');

        setTimeout(() => {
          el.spinnerModal.classList.add('hidden');
          endGame(true, curPlayer, "Bomb Successfully Defused!");
        }, 2200);

      } else {
        el.spinnerFeedback.className = 'feedback-box feedback-error';
        el.spinnerFeedback.innerHTML = `💥 <strong>DEFUSE FAILED!</strong> The bomb relocated to a new safe tile!`;
        el.spinnerFeedback.classList.remove('hidden');

        relocateBomb();

        setTimeout(() => {
          el.spinnerModal.classList.add('hidden');
          nextTurn();
        }, 2500);
      }
    }, 3800);
  }

  function relocateBomb() {
    const unrevealedSafeTiles = tiles.filter(t => !t.revealed && !t.isDecoy && !t.isRealBomb);

    if (unrevealedSafeTiles.length > 0) {
      // Old bomb becomes safe
      const oldBomb = tiles[realBombIndex];
      oldBomb.isRealBomb = false;

      // Pick new safe tile
      const randomNew = unrevealedSafeTiles[Math.floor(Math.random() * unrevealedSafeTiles.length)];
      realBombIndex = randomNew.index;
      randomNew.isRealBomb = true;

      renderBoard();
      updateRevealedSafeTiles();
    } else {
      // No more hidden safe tiles, game ends
      endGame(false, null, "All safe tiles exhausted!");
    }
  }

  // ================= GAME COMPLETION & SUMMARY =================
  function checkWinCondition() {
    const hiddenSafeTiles = tiles.filter(t => !t.revealed && !t.isRealBomb);
    if (hiddenSafeTiles.length === 0) {
      endGame(false, null, "All safe tiles cleared!");
    } else {
      nextTurn();
    }
  }

  function endGame(bombDefused, defuser, reasonText) {
    clearInterval(activeTimerId);
    el.gameScreen.classList.add('hidden');
    el.questionModal.classList.add('hidden');
    el.spinnerModal.classList.add('hidden');
    el.summaryScreen.classList.remove('hidden');

    el.summaryTitle.textContent = bombDefused ? "🎉 Bomb Defused!" : "🏁 Game Over!";
    el.summarySubtitle.textContent = reasonText || "Challenge Completed";

    // Sort players by score
    const sorted = [...players].sort((a, b) => b.score - a.score);
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);

    if (winners.length === 1) {
      el.summaryWinner.innerHTML = `🏆 Winner: <strong>${winners[0].name}</strong> with ${winners[0].score} Points!`;
    } else {
      el.summaryWinner.innerHTML = `🤝 It's a Tie between <strong>${winners.map(w => w.name).join(' & ')}</strong> with ${topScore} Points!`;
    }

    el.finalScoreboard.innerHTML = '';
    sorted.forEach((p, rank) => {
      const row = document.createElement('div');
      row.className = 'final-score-row';
      row.innerHTML = `
        <span class="rank-badge">#${rank + 1}</span>
        <span class="rank-name">${p.name}</span>
        <span class="rank-stat">Correct: ${p.correctAnswers}/${p.turnsTaken}</span>
        <span class="rank-points">⭐ ${p.score} pts</span>
      `;
      el.finalScoreboard.appendChild(row);
    });
  }

  function resetToSetup() {
    clearInterval(activeTimerId);
    el.gameScreen.classList.add('hidden');
    el.summaryScreen.classList.add('hidden');
    el.questionModal.classList.add('hidden');
    el.spinnerModal.classList.add('hidden');
    el.setupScreen.classList.remove('hidden');
    syncGridSlider();
  }

  // ================= ATTACH EVENT LISTENERS =================
  function init() {
    bindElements();

    // 1. Slider Events (live badge update)
    if (el.gridSize) {
      el.gridSize.addEventListener('input', (e) => {
        if (el.gridSizeValue) el.gridSizeValue.textContent = `${e.target.value} Tiles`;
        targetGridSize = parseInt(e.target.value, 10);
      });
      el.gridSize.addEventListener('change', (e) => {
        if (el.gridSizeValue) el.gridSizeValue.textContent = `${e.target.value} Tiles`;
        targetGridSize = parseInt(e.target.value, 10);
      });
    }

    // 2. Question Loader Buttons & Inputs
    if (el.loadUrlBtn) {
      el.loadUrlBtn.addEventListener('click', loadFromUrl);
    }
    if (el.jsonFilename) {
      el.jsonFilename.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          loadFromUrl();
        }
      });
    }
    if (el.jsonFile) {
      el.jsonFile.addEventListener('change', loadFromFile);
    }

    // 3. Player Count Change
    if (el.numPlayers) {
      el.numPlayers.addEventListener('change', renderPlayerInputs);
      renderPlayerInputs();
    }

    // 4. Start / Play Again / Spin Buttons
    if (el.startGameBtn) el.startGameBtn.addEventListener('click', startGame);
    if (el.restartGameBtn) el.restartGameBtn.addEventListener('click', resetToSetup);
    if (el.playAgainBtn) el.playAgainBtn.addEventListener('click', resetToSetup);
    if (el.spinBtn) el.spinBtn.addEventListener('click', executeSpin);

    // Initial sync
    syncGridSlider();
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
