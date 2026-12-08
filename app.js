/* ============================================================
   Find the Bomb — Science & Math Edition (app.js)
   - Persistent tile proximity heat sensors
   - Heat sensor wipe on bomb relocation
   - Two-step answer submission (Select -> Submit -> Continue)
   ============================================================ */

(() => {
  "use strict";

  // --- State Variables ---
  let loadedQuestions = [];
  let currentTopic = "";
  let currentLevel = "";
  let activeGameQuestions = [];
  
  let players = [];
  let currentPlayerIndex = 0;
  let timerInterval = null;
  let timeLeft = 0;
  let timerSetting = 60;
  
  let gridSize = 20;
  let bombIndex = -1;
  let decoyIndices = [];
  let revealedTiles = [];
  let tileHeatReadings = []; // Stores heat emoji string for each tile
  let currentTileIndex = null;
  let currentQuestion = null;
  let selectedOptionIndex = null;
  let questionAnswered = false;
  let gameActive = false;

  // --- DOM Elements Cache with Multi-Selector Fallback ---
  const el = {};

  function findElement(...ids) {
    for (const id of ids) {
      const item = document.getElementById(id) || document.querySelector(id);
      if (item) return item;
    }
    return null;
  }

  function initElements() {
    el.fileInput = findElement("question-filename", "file-input");
    el.loadFileBtn = findElement("load-bank-btn", "load-file-btn");
    el.loadStatus = findElement("bank-load-status", "load-status");
    
    el.topicDisplay = findElement("topic-display");
    el.levelDisplay = findElement("level-display");
    el.questionCountDisplay = findElement("question-count-display");
    
    el.gridSize = findElement("grid-size");
    el.gridSizeVal = findElement("grid-size-val");
    
    el.playerCount = findElement("player-count");
    el.playerNamesContainer = findElement("player-names-container");
    
    el.turnTimer = findElement("turn-timer");
    el.heatMeterToggle = findElement("heat-meter-toggle");
    el.decoyCount = findElement("decoy-count");
    el.defuseRate = findElement("defuse-rate");
    el.startGameBtn = findElement("start-game-btn");
    
    el.setupPanel = findElement("setup-panel");
    el.gamePanel = findElement("game-panel");
    
    el.scoreboard = findElement("scoreboard");
    el.turnIndicator = findElement("turn-indicator");
    el.timerDisplay = findElement("timer-display");
    el.heatDisplay = findElement("heat-display");
    el.boardGrid = findElement("board-grid");
    
    el.questionModal = findElement("question-modal");
    el.modalTitle = findElement("modal-title");
    el.modalQuestionText = findElement("modal-question-text");
    el.modalOptions = findElement("modal-options");
    el.modalFeedback = findElement("modal-feedback");
    el.modalExplanation = findElement("modal-explanation");
    el.modalSubmitBtn = findElement("modal-submit-btn");
    el.modalContinueBtn = findElement("modal-continue-btn", "modal-close-btn");
    
    el.spinnerModal = findElement("spinner-modal");
    el.spinnerWheel = findElement("spinner-wheel");
    el.spinnerResult = findElement("spinner-result");
    el.spinnerActionBtn = findElement("spinner-action-btn");
    
    el.gameoverModal = findElement("gameover-modal");
    el.gameoverTitle = findElement("gameover-title");
    el.gameoverMessage = findElement("gameover-message");
    el.gameoverScores = findElement("gameover-scores");
    el.restartGameBtn = findElement("restart-game-btn");
  }

  // --- Math & Science Text Formatter ---
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    // 1. Preserve currency values ($12.50, $8.90, $100)
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, match => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Strip LaTeX single dollar delimiters ($3x+2=8$ -> 3x+2=8)
    text = text.replace(/\$([^$\n]+)\$/g, "$1");

    // 3. Escape HTML
    text = escapeHtml(text);

    // 4. Chemical / Reaction arrows
    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");

    // 5. Mixed numbers: mixed{3}{1}{2} -> 3 1/2
    text = text.replace(/mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g, (_, w, n, d) =>
      `<span class="mixed-number">${w}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span></span>`
    );

    // 6. LaTeX style fractions: \frac{a}{b} or frac{a}{b}
    text = text.replace(/\\?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n, d) =>
      `<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    // 7. Numerical fractions: e.g. 3/4
    text = text.replace(/(^|[^\w])(\d+)\/(\d+)(?=[^\w]|$)/g, (_, prefix, n, d) =>
      `${prefix}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    // 8. Exponents & Superscripts
    text = text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    text = text.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    text = text.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
    text = text.replace(/\^([a-zA-Z])/g, "<sup>$1</sup>");

    // 9. Subscripts
    text = text.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    text = text.replace(/_([a-zA-Z0-9])/g, "<sub>$1</sub>");

    // 10. Restore currency values
    text = text.replace(/###CURRENCY_(\d+)###/g, (_, i) => currencies[Number(i)]);

    return text;
  }

  // --- Safe Filename and Base URL Resolution ---
  function normalizeFilename(input) {
    let name = input.trim().replace(/^\.\/+/, "").replace(/^questions\//i, "");
    if (!name) throw new Error("Please enter a question filename.");
    if (name.includes("/") || name.includes("\\") || name.includes("..")) {
      throw new Error("Enter a filename inside the questions folder (e.g. s1-emath-algebra-G3-5).");
    }
    if (!/\.json$/i.test(name)) name += ".json";
    return name;
  }

  function resolveQuestionsUrl(filename) {
    if (window.location.protocol === "file:") {
      throw new Error("Browsers block fetching JSON on file:// protocol. Please open this app on your GitHub Pages URL or a local web server.");
    }

    let base = window.location.href.split("?")[0].split("#")[0];
    if (/\.html?$/i.test(base)) {
      base = base.substring(0, base.lastIndexOf("/") + 1);
    } else if (!base.endsWith("/")) {
      base += "/";
    }

    return new URL("questions/" + encodeURIComponent(filename), base).href;
  }

  // --- Answer Index Resolver (Supports correctIndex, answer, letter, exact text) ---
  function resolveAnswerIndex(q, options, qIdx) {
    const raw = q.correctIndex !== undefined ? q.correctIndex
              : q.answer !== undefined ? q.answer
              : q.correctAnswer !== undefined ? q.correctAnswer
              : q.correct_index !== undefined ? q.correct_index
              : undefined;

    if (raw === undefined || raw === null) {
      throw new Error(`Question ${qIdx + 1} is missing 'correctIndex' or 'answer'.`);
    }

    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < options.length) {
      return raw;
    }

    if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
      const parsed = parseInt(raw.trim(), 10);
      if (parsed >= 0 && parsed < options.length) return parsed;
    }

    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (/^[A-Za-z]$/.test(trimmed)) {
        const letterIdx = trimmed.toUpperCase().charCodeAt(0) - 65;
        if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
      }

      const matchIdx = options.findIndex(opt => String(opt).trim() === trimmed);
      if (matchIdx !== -1) return matchIdx;
    }

    throw new Error(`Question ${qIdx + 1} has an invalid answer: "${raw}". Expected 0-based index or option letter.`);
  }

  // --- Question Bank Validator ---
  function validateAndNormalizeBank(data) {
    if (!data || typeof data !== "object") {
      throw new Error("Invalid JSON: Root must be an object.");
    }
    const questionsRaw = Array.isArray(data.questions) ? data.questions : Array.isArray(data) ? data : null;
    if (!questionsRaw || questionsRaw.length < 16) {
      throw new Error(`A minimum of 16 questions is required. Found: ${questionsRaw ? questionsRaw.length : 0}`);
    }

    const validated = [];
    for (let i = 0; i < questionsRaw.length; i++) {
      const q = questionsRaw[i];
      if (!q || typeof q !== "object") throw new Error(`Question ${i + 1} is not a valid object.`);
      if (!q.question || typeof q.question !== "string" || !q.question.trim()) {
        throw new Error(`Question ${i + 1} is missing question text.`);
      }
      if (!Array.isArray(q.options) || q.options.length < 2) {
        throw new Error(`Question ${i + 1} must have at least 2 options.`);
      }

      const options = q.options.map(opt => String(opt));
      const resolvedAnswer = resolveAnswerIndex(q, options, i);

      validated.push({
        question: q.question.trim(),
        options: options,
        correctIndex: resolvedAnswer,
        answer: resolvedAnswer,
        explanation: q.explanation ? String(q.explanation).trim() : ""
      });
    }

    return {
      topic: data.topic || "General Mathematics / Science",
      level: data.level || "Standard Level",
      questions: validated
    };
  }

  // --- Load Question Bank ---
  async function loadQuestionBank(overrideFilename = null) {
    const rawInput = typeof overrideFilename === "string" ? overrideFilename : (el.fileInput ? el.fileInput.value.trim() : "");
    if (!rawInput) {
      showStatus("Please enter a question filename.", "error");
      return;
    }

    let filename, targetUrl;
    try {
      filename = normalizeFilename(rawInput);
      targetUrl = resolveQuestionsUrl(filename);
    } catch (err) {
      showStatus(err.message, "error");
      return;
    }

    if (el.fileInput) el.fileInput.value = filename.replace(/\.json$/i, "");
    showStatus(`Fetching <a href="${targetUrl}" target="_blank" rel="noopener">${targetUrl}</a>...`, "info", true);
    if (el.loadFileBtn) el.loadFileBtn.disabled = true;

    try {
      const response = await fetch(targetUrl, { cache: "no-store" });

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(`File not found (404). If recently pushed, wait 1-2 minutes for GitHub Pages to deploy, or verify questions/${filename} exists.`);
        }
        throw new Error(`HTTP ${response.status} (${response.statusText})`);
      }

      const json = await response.json();
      const parsed = validateAndNormalizeBank(json);

      loadedQuestions = parsed.questions;
      currentTopic = parsed.topic;
      currentLevel = parsed.level;

      if (el.topicDisplay) el.topicDisplay.textContent = currentTopic;
      if (el.levelDisplay) el.levelDisplay.textContent = currentLevel;
      if (el.questionCountDisplay) el.questionCountDisplay.textContent = `${loadedQuestions.length} Questions Loaded`;

      // Update Slider bounds
      const maxCeiling = Math.min(25, loadedQuestions.length);
      if (el.gridSize) {
        el.gridSize.max = maxCeiling;
        if (parseInt(el.gridSize.value, 10) > maxCeiling) {
          el.gridSize.value = maxCeiling;
        }
        if (el.gridSizeVal) el.gridSizeVal.textContent = el.gridSize.value;
        el.gridSize.disabled = false;
      }

      if (el.startGameBtn) {
        el.startGameBtn.disabled = false;
        el.startGameBtn.classList.add("btn-pulse");
      }

      showStatus(`✓ Successfully loaded "${parsed.topic}" (${loadedQuestions.length} questions). Ready to play!`, "success");
    } catch (err) {
      loadedQuestions = [];
      if (el.startGameBtn) {
        el.startGameBtn.disabled = true;
        el.startGameBtn.classList.remove("btn-pulse");
      }
      if (el.gridSize) el.gridSize.disabled = true;
      showStatus(`Failed to load ${filename}: ${err.message}`, "error");
    } finally {
      if (el.loadFileBtn) el.loadFileBtn.disabled = false;
    }
  }

  function showStatus(msg, type, isHtml = false) {
    if (!el.loadStatus) return;
    if (isHtml) {
      el.loadStatus.innerHTML = msg;
    } else {
      el.loadStatus.textContent = msg;
    }
    el.loadStatus.className = `status-msg ${type}`;
  }

  // --- Dynamic Player Inputs ---
  function renderPlayerInputs() {
    if (!el.playerCount || !el.playerNamesContainer) return;
    const count = parseInt(el.playerCount.value, 10) || 2;
    el.playerNamesContainer.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const div = document.createElement("div");
      div.className = "player-input-row";
      div.innerHTML = `
        <label for="player-name-${i}">Player / Team ${i}:</label>
        <input type="text" id="player-name-${i}" value="Team ${i}" maxlength="20" />
      `;
      el.playerNamesContainer.appendChild(div);
    }
  }

  // --- Game Startup ---
  function startGame() {
    if (!loadedQuestions || loadedQuestions.length < 16) {
      alert("Please load a question bank with at least 16 questions first.");
      return;
    }

    gridSize = parseInt(el.gridSize ? el.gridSize.value : 20, 10);
    if (gridSize > loadedQuestions.length) gridSize = loadedQuestions.length;

    const count = parseInt(el.playerCount ? el.playerCount.value : 2, 10);
    players = [];
    for (let i = 1; i <= count; i++) {
      const input = document.getElementById(`player-name-${i}`);
      const name = input && input.value.trim() ? input.value.trim() : `Team ${i}`;
      players.push({ name, score: 0 });
    }
    currentPlayerIndex = 0;

    timerSetting = parseInt(el.turnTimer ? el.turnTimer.value : 60, 10);

    const shuffled = [...loadedQuestions].sort(() => Math.random() - 0.5);
    activeGameQuestions = shuffled.slice(0, gridSize);

    const indices = Array.from({ length: gridSize }, (_, i) => i).sort(() => Math.random() - 0.5);
    bombIndex = indices[0];

    const requestedDecoys = parseInt(el.decoyCount ? el.decoyCount.value : 1, 10);
    const decoyCount = Math.min(requestedDecoys, gridSize - 2);
    decoyIndices = indices.slice(1, 1 + decoyCount);

    revealedTiles = new Array(gridSize).fill(false);
    tileHeatReadings = new Array(gridSize).fill(null); // Track heat emoji per tile
    gameActive = true;

    if (el.setupPanel) el.setupPanel.classList.add("hidden");
    if (el.gamePanel) el.gamePanel.classList.remove("hidden");

    renderScoreboard();
    renderBoard();
    updateTurnDisplay();
    updateHeatMeter();
  }

  // --- Board Grid Rendering (Displays Persistent Tile Heat) ---
  function renderBoard() {
    if (!el.boardGrid) return;
    el.boardGrid.innerHTML = "";
    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    el.boardGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

    const isHeatEnabled = el.heatMeterToggle && (el.heatMeterToggle.value === "on" || el.heatMeterToggle.value === "yes");

    for (let i = 0; i < gridSize; i++) {
      const tile = document.createElement("button");
      tile.className = "tile";
      tile.id = `tile-${i}`;
      tile.setAttribute("aria-label", `Tile number ${i + 1}`);

      if (revealedTiles[i]) {
        tile.classList.add("revealed");
        tile.disabled = true;

        if (i === bombIndex) {
          tile.classList.add("tile-bomb");
          tile.innerHTML = `<span class="tile-icon">💣</span>`;
        } else if (decoyIndices.includes(i)) {
          tile.classList.add("tile-decoy");
          tile.innerHTML = `<span class="tile-icon">⚡</span>`;
        } else {
          tile.classList.add("tile-safe");
          // If heat reading exists on this tile and heat meter is enabled, display it persistently!
          if (isHeatEnabled && tileHeatReadings[i]) {
            tile.innerHTML = `<span class="tile-heat-tag">${tileHeatReadings[i]}</span>`;
          } else {
            tile.innerHTML = `<span class="tile-icon">✓</span>`;
          }
        }
      } else {
        tile.textContent = `${i + 1}`;
        tile.addEventListener("click", () => handleTileClick(i));
      }

      el.boardGrid.appendChild(tile);
    }
  }

  // --- Heat Meter Proximity Calculation ---
  function calculateHeat(tileIndex) {
    const isHeatOn = el.heatMeterToggle && (el.heatMeterToggle.value === "on" || el.heatMeterToggle.value === "yes");
    if (!isHeatOn || tileIndex === null || tileIndex === undefined) return null;

    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    const r1 = Math.floor(tileIndex / cols);
    const c1 = tileIndex % cols;
    const r2 = Math.floor(bombIndex / cols);
    const c2 = bombIndex % cols;

    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);

    if (dr <= 1 && dc <= 1) return { level: "Scorching Hot", emoji: "🔥🔥🔥", note: "Adjacent to the Bomb!" };
    const dist = Math.hypot(dr, dc);
    if (dist <= 2.2) return { level: "Hot", emoji: "🔥", note: "Very Close!" };
    if (dist <= 3.2) return { level: "Warm", emoji: "🙂", note: "Moderate Distance" };
    if (dist <= 4.2) return { level: "Cool", emoji: "😎", note: "Far" };
    return { level: "Freezing Cold", emoji: "🥶", note: "Very Far" };
  }

  function updateHeatMeter(lastRevealed = null) {
    if (!el.heatDisplay) return;
    const isHeatOn = el.heatMeterToggle && (el.heatMeterToggle.value === "on" || el.heatMeterToggle.value === "yes");
    if (!isHeatOn) {
      el.heatDisplay.classList.add("hidden");
      return;
    }
    el.heatDisplay.classList.remove("hidden");
    const heat = calculateHeat(lastRevealed);
    if (!heat) {
      el.heatDisplay.innerHTML = `<strong>Proximity Heat:</strong> <span>Pick a tile to scan...</span>`;
      return;
    }
    el.heatDisplay.innerHTML = `<strong>Last Tile Heat:</strong> <span class="heat-badge">${heat.emoji} ${heat.level}</span> <small>(${heat.note})</small>`;
  }

  // --- Turn / Scoreboard / Timer ---
  function updateTurnDisplay() {
    if (!el.turnIndicator) return;
    const current = players[currentPlayerIndex];
    el.turnIndicator.innerHTML = `Current Turn: <strong>${escapeHtml(current.name)}</strong>`;
    startTurnTimer();
  }

  function startTurnTimer() {
    clearInterval(timerInterval);
    if (!el.timerDisplay) return;
    if (timerSetting <= 0) {
      el.timerDisplay.textContent = "Timer: Off";
      return;
    }
    timeLeft = timerSetting;
    el.timerDisplay.textContent = `Time Left: ${timeLeft}s`;

    timerInterval = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        el.timerDisplay.textContent = "Time's up!";
        handleTimeout();
      } else {
        el.timerDisplay.textContent = `Time Left: ${timeLeft}s`;
      }
    }, 1000);
  }

  function handleTimeout() {
    if (el.questionModal && !el.questionModal.classList.contains("hidden")) {
      // Auto-submit current selection or fail if none selected
      if (!questionAnswered) {
        submitCurrentAnswer(selectedOptionIndex !== null ? selectedOptionIndex : -1);
      }
    } else {
      nextTurn();
    }
  }

  function nextTurn() {
    clearInterval(timerInterval);
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    renderScoreboard();
    updateTurnDisplay();
  }

  function renderScoreboard() {
    if (!el.scoreboard) return;
    el.scoreboard.innerHTML = "";
    players.forEach((p, idx) => {
      const card = document.createElement("div");
      card.className = `score-card ${idx === currentPlayerIndex ? "active-player" : ""}`;
      card.innerHTML = `
        <span class="player-name">${escapeHtml(p.name)}</span>
        <span class="player-score">${p.score} pts</span>
      `;
      el.scoreboard.appendChild(card);
    });
  }

  // --- Tile Challenge Modal (Select -> Submit -> Continue) ---
  function handleTileClick(index) {
    if (!gameActive || revealedTiles[index]) return;
    clearInterval(timerInterval);

    currentTileIndex = index;
    currentQuestion = activeGameQuestions[index];
    selectedOptionIndex = null;
    questionAnswered = false;

    if (el.modalTitle) el.modalTitle.textContent = `Tile #${index + 1} Challenge`;
    if (el.modalQuestionText) el.modalQuestionText.innerHTML = formatScienceText(currentQuestion.question);
    if (el.modalOptions) el.modalOptions.innerHTML = "";
    if (el.modalFeedback) el.modalFeedback.className = "modal-feedback hidden";
    if (el.modalExplanation) el.modalExplanation.className = "modal-explanation hidden";

    // Setup Submit and Continue Buttons
    if (el.modalSubmitBtn) {
      el.modalSubmitBtn.classList.remove("hidden");
      el.modalSubmitBtn.disabled = true; // disabled until an option is selected
    }
    if (el.modalContinueBtn) {
      el.modalContinueBtn.classList.add("hidden");
    }

    currentQuestion.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="opt-letter">${String.fromCharCode(65 + optIdx)}</span> <span class="opt-text">${formatScienceText(optText)}</span>`;
      
      // Selecting an option (does not submit immediately)
      btn.addEventListener("click", () => {
        if (questionAnswered) return;
        selectOption(optIdx);
      });

      if (el.modalOptions) el.modalOptions.appendChild(btn);
    });

    if (el.questionModal) el.questionModal.classList.remove("hidden");
  }

  function selectOption(optIdx) {
    selectedOptionIndex = optIdx;

    // Highlight selected option
    const optionBtns = el.modalOptions.querySelectorAll(".option-btn");
    optionBtns.forEach((btn, idx) => {
      if (idx === optIdx) {
        btn.classList.add("selected-opt");
      } else {
        btn.classList.remove("selected-opt");
      }
    });

    // Enable the Submit button
    if (el.modalSubmitBtn) {
      el.modalSubmitBtn.disabled = false;
    }
  }

  // Triggers ONLY when user clicks "Submit Answer"
  function submitCurrentAnswer(forcedIdx = null) {
    if (questionAnswered) return;
    questionAnswered = true;
    clearInterval(timerInterval);

    const chosenIdx = forcedIdx !== null ? forcedIdx : selectedOptionIndex;
    const correctIdx = currentQuestion.correctIndex;
    const isCorrect = chosenIdx === correctIdx;

    // Disable all options and show correctness colors
    if (el.modalOptions) {
      const optionBtns = el.modalOptions.querySelectorAll(".option-btn");
      optionBtns.forEach((btn, idx) => {
        btn.disabled = true;
        btn.classList.remove("selected-opt");
        if (idx === correctIdx) btn.classList.add("correct-opt");
        if (idx === chosenIdx && !isCorrect) btn.classList.add("wrong-opt");
      });
    }

    // Display feedback message
    if (el.modalFeedback) {
      el.modalFeedback.classList.remove("hidden");
      if (isCorrect) {
        el.modalFeedback.className = "modal-feedback feedback-correct";
        el.modalFeedback.textContent = "✓ Correct Answer!";
      } else {
        el.modalFeedback.className = "modal-feedback feedback-wrong";
        el.modalFeedback.textContent = chosenIdx === -1 ? "⏰ Time Expired! Incorrect." : "✗ Incorrect Answer!";
      }
    }

    // Display explanation
    if (el.modalExplanation && currentQuestion.explanation) {
      el.modalExplanation.innerHTML = `<strong>Explanation:</strong> ${formatScienceText(currentQuestion.explanation)}`;
      el.modalExplanation.classList.remove("hidden");
    }

    // Hide Submit, show Continue button
    if (el.modalSubmitBtn) el.modalSubmitBtn.classList.add("hidden");
    if (el.modalContinueBtn) {
      el.modalContinueBtn.classList.remove("hidden");
      el.modalContinueBtn.onclick = () => {
        if (el.questionModal) el.questionModal.classList.add("hidden");
        processTileOutcome(currentTileIndex, isCorrect);
      };
    }
  }

  // --- Tile Outcome Handling ---
  function processTileOutcome(tileIdx, isCorrect) {
    const currentPlayer = players[currentPlayerIndex];

    if (!isCorrect) {
      renderScoreboard();
      nextTurn();
      return;
    }

    // Reveal Safe / Decoy / Bomb Tile
    revealedTiles[tileIdx] = true;

    // If safe or decoy, stamp the proximity heat onto this tile!
    const heat = calculateHeat(tileIdx);
    if (heat) {
      tileHeatReadings[tileIdx] = heat.emoji;
    }

    renderBoard();

    // Bomb Hit
    if (tileIdx === bombIndex) {
      handleBombHit(currentPlayer);
      return;
    }

    // Decoy Hit
    if (decoyIndices.includes(tileIdx)) {
      currentPlayer.score += 2;
      alert(`⚡ DECOY BOMB DEFUSED! ${currentPlayer.name} earns +2 points! The real bomb is still hidden!`);
    } else {
      currentPlayer.score += 1;
    }

    updateHeatMeter(tileIdx);
    renderScoreboard();

    // Check Win by clearing all safe tiles
    const unrevealedSafe = revealedTiles.filter((rev, idx) => !rev && idx !== bombIndex).length;
    if (unrevealedSafe === 0) {
      endGame("All safe tiles have been cleared! The bomb was isolated.");
      return;
    }

    nextTurn();
  }

  // --- Defuse Spinner & Bomb Hit ---
  function handleBombHit(player) {
    const defuseMode = el.defuseRate ? el.defuseRate.value : "100";

    if (defuseMode === "100") {
      player.score += 3;
      renderScoreboard();
      endGame(`💣 BOMB DEFUSED! ${player.name} located and successfully defused the real bomb (+3 pts)!`);
      return;
    }

    const successRate = defuseMode === "75" ? 0.75 : 0.50;
    launchSpinner(player, successRate);
  }

  function launchSpinner(player, successRate) {
    if (!el.spinnerModal) return;
    el.spinnerResult.textContent = `Defuse probability: ${Math.round(successRate * 100)}%. Spinning...`;
    el.spinnerActionBtn.classList.add("hidden");
    el.spinnerWheel.className = "spinner-wheel spinning";
    el.spinnerModal.classList.remove("hidden");

    setTimeout(() => {
      el.spinnerWheel.classList.remove("spinning");
      const isSuccess = Math.random() < successRate;

      if (isSuccess) {
        player.score += 3;
        el.spinnerResult.innerHTML = `<span class="text-success">🎉 SUCCESS! Bomb Defused (+3 pts)!</span>`;
        el.spinnerActionBtn.textContent = "Finish Game";
        el.spinnerActionBtn.classList.remove("hidden");
        el.spinnerActionBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderScoreboard();
          endGame(`💣 BOMB DEFUSED! ${player.name} successfully defused the bomb on the spinner!`);
        };
      } else {
        el.spinnerResult.innerHTML = `<span class="text-danger">⚠️ DEFUSE FAILED! The bomb relocated to a new safe tile!</span>`;
        relocateBomb();
        el.spinnerActionBtn.textContent = "Continue Game";
        el.spinnerActionBtn.classList.remove("hidden");
        el.spinnerActionBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderScoreboard();
          renderBoard();
          updateHeatMeter();
          nextTurn();
        };
      }
    }, 2000);
  }

  // --- Relocate Bomb & Wipe Sensor Readings ---
  function relocateBomb() {
    const candidates = [];
    for (let i = 0; i < gridSize; i++) {
      if (!revealedTiles[i] && i !== bombIndex && !decoyIndices.includes(i)) {
        candidates.push(i);
      }
    }
    if (candidates.length > 0) {
      bombIndex = candidates[Math.floor(Math.random() * candidates.length)];
    }

    // WIPE ALL PREVIOUS HEAT SENSOR READINGS FROM REVEALED TILES
    tileHeatReadings.fill(null);

    if (el.heatDisplay) {
      el.heatDisplay.innerHTML = `<strong>Proximity Heat:</strong> <span style="color: #c0392b;">Bomb relocated! All previous heat readings scrambled and cleared!</span>`;
    }
  }

  // --- End Game Modal ---
  function endGame(reasonText) {
    gameActive = false;
    clearInterval(timerInterval);

    for (let i = 0; i < gridSize; i++) revealedTiles[i] = true;
    renderBoard();

    const sorted = [...players].sort((a, b) => b.score - a.score);
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);

    if (el.gameoverTitle) el.gameoverTitle.textContent = winners.length > 1 ? "🤝 It's a Tie!" : `🏆 ${winners[0].name} Wins!`;
    if (el.gameoverMessage) el.gameoverMessage.textContent = reasonText;

    if (el.gameoverScores) {
      el.gameoverScores.innerHTML = sorted
        .map((p, idx) => `<li><strong>#${idx + 1} ${escapeHtml(p.name)}</strong>: ${p.score} pts</li>`)
        .join("");
    }

    if (el.gameoverModal) el.gameoverModal.classList.remove("hidden");
  }

  function resetToSetup() {
    if (el.gameoverModal) el.gameoverModal.classList.add("hidden");
    if (el.gamePanel) el.gamePanel.classList.add("hidden");
    if (el.setupPanel) el.setupPanel.classList.remove("hidden");
    gameActive = false;
  }

  // --- Event Listeners ---
  function attachEvents() {
    if (el.loadFileBtn) el.loadFileBtn.addEventListener("click", () => loadQuestionBank());
    if (el.fileInput) {
      el.fileInput.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          loadQuestionBank();
        }
      });
    }

    // Submit answer button inside question modal
    if (el.modalSubmitBtn) {
      el.modalSubmitBtn.addEventListener("click", () => submitCurrentAnswer());
    }

    // Preset quick-bank buttons
    document.querySelectorAll(".quick-bank-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        const file = e.target.getAttribute("data-file");
        if (file) {
          if (el.fileInput) el.fileInput.value = file;
          loadQuestionBank(file);
        }
      });
    });

    if (el.gridSize) {
      el.gridSize.addEventListener("input", () => {
        if (el.gridSizeVal) el.gridSizeVal.textContent = el.gridSize.value;
      });
    }

    if (el.playerCount) el.playerCount.addEventListener("change", renderPlayerInputs);
    if (el.startGameBtn) el.startGameBtn.addEventListener("click", startGame);
    if (el.restartGameBtn) el.restartGameBtn.addEventListener("click", resetToSetup);
  }

  // --- Bootloader ---
  function boot() {
    initElements();
    renderPlayerInputs();
    attachEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();