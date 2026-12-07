/* ============================================================
   Find the Bomb — Science & Math Edition (app.js)
   Robust JSON loader supporting 'correctIndex', 'answer', and all ID formats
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
  let timerSetting = 60; // 60, 120, 0
  
  let gridSize = 20;
  let bombIndex = -1;
  let decoyIndices = [];
  let revealedTiles = [];
  let currentTileIndex = null;
  let currentQuestion = null;
  let gameActive = false;

  // --- DOM Elements Cache with Multi-ID Fallback ---
  const el = {};

  function getEl(...selectors) {
    for (const sel of selectors) {
      const found = document.getElementById(sel) || document.querySelector(sel);
      if (found) return found;
    }
    return null;
  }

  function initElements() {
    el.fileInput = getEl("question-filename", "file-input", "bank-filename");
    el.loadFileBtn = getEl("load-bank-btn", "load-file-btn", "load-btn");
    el.loadStatus = getEl("bank-load-status", "load-status", "status-msg");
    
    el.topicDisplay = getEl("topic-display", "current-topic");
    el.levelDisplay = getEl("level-display", "current-level");
    el.questionCountDisplay = getEl("question-count-display", "question-count");
    
    el.gridSize = getEl("grid-size", "board-size");
    el.gridSizeVal = getEl("grid-size-val", "grid-size-value", "grid-size-display");
    
    el.playerCount = getEl("player-count", "team-count");
    el.playerNamesContainer = getEl("player-names-container", "player-inputs", "team-inputs");
    
    el.turnTimer = getEl("turn-timer", "timer-select");
    el.heatMeterToggle = getEl("heat-meter-toggle", "heat-meter", "heat-meter-select");
    el.decoyCount = getEl("decoy-count", "decoys-select");
    el.defuseRate = getEl("defuse-rate", "defuse-spinner", "spinner-rate");
    el.startGameBtn = getEl("start-game-btn", "start-btn");
    
    el.setupPanel = getEl("setup-panel");
    el.gamePanel = getEl("game-panel");
    
    el.scoreboard = getEl("scoreboard");
    el.turnIndicator = getEl("turn-indicator");
    el.timerDisplay = getEl("timer-display");
    el.heatDisplay = getEl("heat-display");
    el.boardGrid = getEl("board-grid", "grid-container");
    
    el.questionModal = getEl("question-modal");
    el.modalTitle = getEl("modal-title");
    el.modalQuestionText = getEl("modal-question-text", "modal-question");
    el.modalOptions = getEl("modal-options");
    el.modalFeedback = getEl("modal-feedback");
    el.modalExplanation = getEl("modal-explanation");
    el.modalCloseBtn = getEl("modal-close-btn");
    
    el.spinnerModal = getEl("spinner-modal");
    el.spinnerWheel = getEl("spinner-wheel");
    el.spinnerResult = getEl("spinner-result");
    el.spinnerActionBtn = getEl("spinner-action-btn");
    
    el.gameoverModal = getEl("gameover-modal");
    el.gameoverTitle = getEl("gameover-title");
    el.gameoverMessage = getEl("gameover-message");
    el.gameoverScores = getEl("gameover-scores");
    el.restartGameBtn = getEl("restart-game-btn");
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

    // 1. Preserve currency values (e.g. $12.50, $8.90, $100)
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, match => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Strip LaTeX single dollar delimiters
    text = text.replace(/\$([^$\n]+)\$/g, "$1");

    // 3. Escape HTML
    text = escapeHtml(text);

    // 4. Chemical arrows
    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");

    // 5. Mixed numbers: mixed{3}{1}{2} -> 3 1/2
    text = text.replace(/mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g, (_, w, n, d) =>
      `<span class="mixed-number">${w}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span></span>`
    );

    // 6. LaTeX fractions: \frac{a}{b} or frac{a}{b}
    text = text.replace(/\\?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n, d) =>
      `<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    // 7. Standard numerical division fractions: e.g. 3/4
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

  // --- Filename Normalizer ---
  function normalizeFilename(input) {
    let name = input.trim().replace(/^\.\/+/, "").replace(/^questions\//i, "");
    if (!name) throw new Error("Please enter a question filename.");
    if (name.includes("/") || name.includes("\\") || name.includes("..")) {
      throw new Error("Enter a filename inside the questions folder (e.g. s1-emath-algebra-G3-5).");
    }
    if (!/\.json$/i.test(name)) name += ".json";
    return name;
  }

  // --- Flexible Answer Resolver (correctIndex, answer, letter, exact text) ---
  function resolveAnswerIndex(q, options, qIdx) {
    const raw = q.correctIndex !== undefined ? q.correctIndex
              : q.answer !== undefined ? q.answer
              : q.correctAnswer !== undefined ? q.correctAnswer
              : q.correct_index !== undefined ? q.correct_index
              : undefined;

    if (raw === undefined || raw === null) {
      throw new Error(`Question ${qIdx + 1} is missing 'correctIndex' or 'answer'.`);
    }

    // Number 0, 1, 2, 3
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < options.length) {
      return raw;
    }

    // String number "0", "1", "2", "3"
    if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
      const parsed = parseInt(raw.trim(), 10);
      if (parsed >= 0 && parsed < options.length) return parsed;
    }

    // Option letters "A", "B", "C", "D"
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (/^[A-Za-z]$/.test(trimmed)) {
        const letterIdx = trimmed.toUpperCase().charCodeAt(0) - 65;
        if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
      }

      // Exact text match
      const matchIdx = options.findIndex(opt => String(opt).trim() === trimmed);
      if (matchIdx !== -1) return matchIdx;
    }

    throw new Error(`Question ${qIdx + 1} has an invalid answer: "${raw}". Use 0-based index or option letter.`);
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

  // --- Question Loader ---
  async function loadQuestionBank() {
    if (!el.fileInput) return;
    const rawInput = el.fileInput.value.trim();
    if (!rawInput) {
      showStatus("Please enter a question filename.", "error");
      return;
    }

    let filename;
    try {
      filename = normalizeFilename(rawInput);
    } catch (err) {
      showStatus(err.message, "error");
      return;
    }

    showStatus(`Loading questions/${filename}...`, "info");
    if (el.loadFileBtn) el.loadFileBtn.disabled = true;

    try {
      const targetUrl = new URL("questions/" + encodeURIComponent(filename), document.baseURI);
      const response = await fetch(targetUrl, { cache: "no-store" });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} (${response.statusText}). Check if questions/${filename} exists in your repository.`);
      }

      const json = await response.json();
      const parsed = validateAndNormalizeBank(json);

      loadedQuestions = parsed.questions;
      currentTopic = parsed.topic;
      currentLevel = parsed.level;

      if (el.topicDisplay) el.topicDisplay.textContent = currentTopic;
      if (el.levelDisplay) el.levelDisplay.textContent = currentLevel;
      if (el.questionCountDisplay) el.questionCountDisplay.textContent = `${loadedQuestions.length} Questions Loaded`;

      // Adjust Slider max up to 25
      const maxCeiling = Math.min(25, loadedQuestions.length);
      if (el.gridSize) {
        el.gridSize.max = maxCeiling;
        if (parseInt(el.gridSize.value, 10) > maxCeiling) {
          el.gridSize.value = maxCeiling;
        }
        if (el.gridSizeVal) el.gridSizeVal.textContent = el.gridSize.value;
        el.gridSize.disabled = false;
      }

      if (el.startGameBtn) el.startGameBtn.disabled = false;

      showStatus(`✓ Successfully loaded "${parsed.topic}" (${loadedQuestions.length} questions). Ready to play!`, "success");
    } catch (err) {
      loadedQuestions = [];
      if (el.startGameBtn) el.startGameBtn.disabled = true;
      if (el.gridSize) el.gridSize.disabled = true;
      showStatus(`Could not load questions/${filename}: ${err.message}`, "error");
    } finally {
      if (el.loadFileBtn) el.loadFileBtn.disabled = false;
    }
  }

  function showStatus(msg, type) {
    if (!el.loadStatus) return;
    el.loadStatus.textContent = msg;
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

    const requestedDecoys = parseInt(el.decoyCount ? el.decoyCount.value : 0, 10);
    const decoyCount = Math.min(requestedDecoys, gridSize - 2);
    decoyIndices = indices.slice(1, 1 + decoyCount);

    revealedTiles = new Array(gridSize).fill(false);
    gameActive = true;

    if (el.setupPanel) el.setupPanel.classList.add("hidden");
    if (el.gamePanel) el.gamePanel.classList.remove("hidden");

    renderScoreboard();
    renderBoard();
    updateTurnDisplay();
    updateHeatMeter();
  }

  // --- Board Grid ---
  function renderBoard() {
    if (!el.boardGrid) return;
    el.boardGrid.innerHTML = "";
    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    el.boardGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

    for (let i = 0; i < gridSize; i++) {
      const tile = document.createElement("button");
      tile.className = "tile";
      tile.id = `tile-${i}`;
      tile.textContent = `${i + 1}`;
      tile.setAttribute("aria-label", `Tile number ${i + 1}`);

      if (revealedTiles[i]) {
        tile.classList.add("revealed");
        tile.disabled = true;
        if (i === bombIndex) {
          tile.classList.add("tile-bomb");
          tile.textContent = "💣";
        } else if (decoyIndices.includes(i)) {
          tile.classList.add("tile-decoy");
          tile.textContent = "⚡";
        } else {
          tile.classList.add("tile-safe");
          tile.textContent = "✓";
        }
      } else {
        tile.addEventListener("click", () => handleTileClick(i));
      }

      el.boardGrid.appendChild(tile);
    }
  }

  // --- Heat Meter ---
  function calculateHeat(lastRevealedIndex) {
    const isHeatOn = el.heatMeterToggle && (el.heatMeterToggle.value === "on" || el.heatMeterToggle.value === "yes");
    if (!isHeatOn || lastRevealedIndex === null || lastRevealedIndex === undefined) return null;

    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    const r1 = Math.floor(lastRevealedIndex / cols);
    const c1 = lastRevealedIndex % cols;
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
    el.heatDisplay.innerHTML = `<strong>Proximity Heat:</strong> <span class="heat-badge">${heat.emoji} ${heat.level}</span> <small>(${heat.note})</small>`;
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
      resolveQuestionAnswer(-1);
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

  // --- Question Modal & Answers ---
  function handleTileClick(index) {
    if (!gameActive || revealedTiles[index]) return;
    clearInterval(timerInterval);

    currentTileIndex = index;
    currentQuestion = activeGameQuestions[index];

    if (el.modalTitle) el.modalTitle.textContent = `Tile #${index + 1} Challenge`;
    if (el.modalQuestionText) el.modalQuestionText.innerHTML = formatScienceText(currentQuestion.question);
    if (el.modalOptions) el.modalOptions.innerHTML = "";
    if (el.modalFeedback) el.modalFeedback.className = "modal-feedback hidden";
    if (el.modalExplanation) el.modalExplanation.className = "modal-explanation hidden";
    if (el.modalCloseBtn) el.modalCloseBtn.classList.add("hidden");

    currentQuestion.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.innerHTML = `<span class="opt-letter">${String.fromCharCode(65 + optIdx)}</span> <span class="opt-text">${formatScienceText(optText)}</span>`;
      btn.addEventListener("click", () => resolveQuestionAnswer(optIdx));
      if (el.modalOptions) el.modalOptions.appendChild(btn);
    });

    if (el.questionModal) el.questionModal.classList.remove("hidden");
  }

  function resolveQuestionAnswer(selectedIdx) {
    clearInterval(timerInterval);
    const correctIdx = currentQuestion.correctIndex;
    const isCorrect = selectedIdx === correctIdx;

    if (el.modalOptions) {
      const optionBtns = el.modalOptions.querySelectorAll(".option-btn");
      optionBtns.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === correctIdx) btn.classList.add("correct-opt");
        if (idx === selectedIdx && !isCorrect) btn.classList.add("wrong-opt");
      });
    }

    if (el.modalFeedback) {
      el.modalFeedback.classList.remove("hidden");
      if (isCorrect) {
        el.modalFeedback.className = "modal-feedback feedback-correct";
        el.modalFeedback.textContent = "✓ Correct Answer!";
      } else {
        el.modalFeedback.className = "modal-feedback feedback-wrong";
        el.modalFeedback.textContent = selectedIdx === -1 ? "⏰ Time Expired! Incorrect." : "✗ Incorrect Answer!";
      }
    }

    if (el.modalExplanation && currentQuestion.explanation) {
      el.modalExplanation.innerHTML = `<strong>Explanation:</strong> ${formatScienceText(currentQuestion.explanation)}`;
      el.modalExplanation.classList.remove("hidden");
    }

    if (el.modalCloseBtn) {
      el.modalCloseBtn.classList.remove("hidden");
      el.modalCloseBtn.onclick = () => {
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

    revealedTiles[tileIdx] = true;
    renderBoard();

    if (tileIdx === bombIndex) {
      handleBombHit(currentPlayer);
      return;
    }

    if (decoyIndices.includes(tileIdx)) {
      currentPlayer.score += 2;
      alert(`⚡ DECOY BOMB DEFUSED! ${currentPlayer.name} earns +2 points! The real bomb is still hidden!`);
    } else {
      currentPlayer.score += 1;
    }

    updateHeatMeter(tileIdx);
    renderScoreboard();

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
    if (el.loadFileBtn) el.loadFileBtn.addEventListener("click", loadQuestionBank);
    if (el.fileInput) {
      el.fileInput.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          loadQuestionBank();
        }
      });
    }

    if (el.gridSize) {
      el.gridSize.addEventListener("input", () => {
        if (el.gridSizeVal) el.gridSizeVal.textContent = el.gridSize.value;
      });
    }

    if (el.playerCount) el.playerCount.addEventListener("change", renderPlayerInputs);
    if (el.startGameBtn) el.startGameBtn.addEventListener("click", startGame);
    if (el.restartGameBtn) el.restartGameBtn.addEventListener("click", resetToSetup);
  }

  // --- Safe Bootloader ---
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