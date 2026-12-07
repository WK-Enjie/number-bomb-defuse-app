/* ============================================================
   Find the Bomb — Science & Math Edition (app.js)
   Fully external JSON loader supporting 'correctIndex' and 'answer'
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
  let revealedTiles = []; // boolean array
  let currentTileIndex = null;
  let currentQuestion = null;
  let gameActive = false;

  // --- DOM Elements Cache ---
  const el = {};

  function initElements() {
    const ids = [
      "file-input", "load-file-btn", "load-status",
      "topic-display", "level-display", "question-count-display",
      "grid-size", "grid-size-val",
      "player-count", "player-names-container",
      "turn-timer", "heat-meter-toggle", "decoy-count", "defuse-rate",
      "start-game-btn",
      "setup-panel", "game-panel",
      "scoreboard", "turn-indicator", "timer-display", "heat-display",
      "board-grid",
      "question-modal", "modal-title", "modal-question-text", "modal-options",
      "modal-feedback", "modal-explanation", "modal-close-btn",
      "spinner-modal", "spinner-wheel", "spinner-result", "spinner-action-btn",
      "gameover-modal", "gameover-title", "gameover-message", "gameover-scores", "restart-game-btn"
    ];
    ids.forEach(id => {
      const camel = id.replace(/-([a-z])/g, (_, g) => g.toUpperCase());
      el[camel] = document.getElementById(id);
      el[id] = el[camel]; // keep both access styles safe
    });
  }

  // --- Math & Science Text Formatter ---
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    // 1. Preserve currency values like $12.50, $8.90, $100
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, match => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Strip single LaTeX dollar signs e.g., $3x + 2 = 8$ -> 3x + 2 = 8
    text = text.replace(/\$([^$\n]+)\$/g, "$1");

    // 3. Escape HTML special characters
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

    // 7. Standard numerical division fractions: e.g. 3/4 (isolated numbers)
    text = text.replace(/(^|[^\w])(\d+)\/(\d+)(?=[^\w]|$)/g, (_, prefix, n, d) =>
      `${prefix}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    // 8. Exponents & Superscripts: ^{2}, ^(x+1), ^2, ^x
    text = text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    text = text.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    text = text.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
    text = text.replace(/\^([a-zA-Z])/g, "<sup>$1</sup>");

    // 9. Subscripts: _{2}, _2, _x (Chemical formulas e.g. H_2O, CO_2)
    text = text.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    text = text.replace(/_([a-zA-Z0-9])/g, "<sub>$1</sub>");

    // 10. Restore protected currency values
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

  // --- Robust Answer Index Resolver (Supports correctIndex, answer, letters A-D, text) ---
  function resolveAnswerIndex(q, options, qIdx) {
    // Check correctIndex first, then answer / correctAnswer
    const raw = q.correctIndex !== undefined ? q.correctIndex
              : q.answer !== undefined ? q.answer
              : q.correctAnswer !== undefined ? q.correctAnswer
              : q.correct_index !== undefined ? q.correct_index
              : undefined;

    if (raw === undefined || raw === null) {
      throw new Error(`Question ${qIdx + 1} is missing 'correctIndex' or 'answer'.`);
    }

    // Case 1: Exact integer (0-based)
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < options.length) {
      return raw;
    }

    // Case 2: String containing number e.g. "2"
    if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
      const parsed = parseInt(raw.trim(), 10);
      if (parsed >= 0 && parsed < options.length) return parsed;
    }

    // Case 3: Option letters e.g. "A", "B", "C", "D"
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (/^[A-Za-z]$/.test(trimmed)) {
        const letterIdx = trimmed.toUpperCase().charCodeAt(0) - 65;
        if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
      }

      // Case 4: Exact string match with one of the options
      const matchIdx = options.findIndex(opt => String(opt).trim() === trimmed);
      if (matchIdx !== -1) return matchIdx;
    }

    throw new Error(`Question ${qIdx + 1} has an invalid answer: "${raw}". Use 0-based correctIndex (0-${options.length - 1}) or matching letter.`);
  }

  // --- Question Bank Validator & Normalizer ---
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
        answer: resolvedAnswer, // mirrored for dual compatibility
        explanation: q.explanation ? String(q.explanation).trim() : ""
      });
    }

    return {
      topic: data.topic || "General Mathematics / Science",
      level: data.level || "Standard Level",
      questions: validated
    };
  }

  // --- Fetch and Load Questions ---
  async function loadQuestionBank() {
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
    el.loadFileBtn.disabled = true;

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

      el.topicDisplay.textContent = currentTopic;
      el.levelDisplay.textContent = currentLevel;
      el.questionCountDisplay.textContent = `${loadedQuestions.length} Questions Loaded`;

      // Update Slider bounds
      const maxCeiling = Math.min(25, loadedQuestions.length);
      el.gridSize.max = maxCeiling;
      if (parseInt(el.gridSize.value, 10) > maxCeiling) {
        el.gridSize.value = maxCeiling;
      }
      el.gridSizeVal.textContent = el.gridSize.value;

      el.gridSize.disabled = false;
      el.startGameBtn.disabled = false;

      showStatus(`✓ Successfully loaded "${parsed.topic}" (${loadedQuestions.length} questions). Ready to play!`, "success");
    } catch (err) {
      loadedQuestions = [];
      el.startGameBtn.disabled = true;
      el.gridSize.disabled = true;
      showStatus(`Could not load questions/${filename}: ${err.message}`, "error");
    } finally {
      el.loadFileBtn.disabled = false;
    }
  }

  function showStatus(msg, type) {
    el.loadStatus.textContent = msg;
    el.loadStatus.className = `status-msg ${type}`;
  }

  // --- Dynamic Player Inputs ---
  function renderPlayerInputs() {
    const count = parseInt(el.playerCount.value, 10);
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

  // --- Game Initialization ---
  function startGame() {
    if (!loadedQuestions || loadedQuestions.length < 16) {
      alert("Please load a question bank with at least 16 questions first.");
      return;
    }

    gridSize = parseInt(el.gridSize.value, 10);
    if (gridSize > loadedQuestions.length) {
      gridSize = loadedQuestions.length;
    }

    // Players setup
    const count = parseInt(el.playerCount.value, 10);
    players = [];
    for (let i = 1; i <= count; i++) {
      const input = document.getElementById(`player-name-${i}`);
      const name = input && input.value.trim() ? input.value.trim() : `Team ${i}`;
      players.push({ name, score: 0 });
    }
    currentPlayerIndex = 0;

    // Timer & rules
    timerSetting = parseInt(el.turnTimer.value, 10);

    // Shuffle questions for this round
    const shuffled = [...loadedQuestions].sort(() => Math.random() - 0.5);
    activeGameQuestions = shuffled.slice(0, gridSize);

    // Assign Bomb and Decoys
    const indices = Array.from({ length: gridSize }, (_, i) => i).sort(() => Math.random() - 0.5);
    bombIndex = indices[0];

    const decoyCount = Math.min(parseInt(el.decoyCount.value, 10), gridSize - 2);
    decoyIndices = indices.slice(1, 1 + decoyCount);

    revealedTiles = new Array(gridSize).fill(false);
    gameActive = true;

    // Render Panels
    el.setupPanel.classList.add("hidden");
    el.gamePanel.classList.remove("hidden");

    renderScoreboard();
    renderBoard();
    updateTurnDisplay();
    updateHeatMeter();
  }

  // --- Board Rendering ---
  function renderBoard() {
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

  // --- Heat Meter Proximity Calculation ---
  function calculateHeat(lastRevealedIndex) {
    if (el.heatMeterToggle.value !== "on" || lastRevealedIndex === null || lastRevealedIndex === undefined) {
      return null;
    }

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
    if (el.heatMeterToggle.value !== "on") {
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

  // --- Turn & Timer Management ---
  function updateTurnDisplay() {
    const current = players[currentPlayerIndex];
    el.turnIndicator.innerHTML = `Current Turn: <strong>${escapeHtml(current.name)}</strong>`;
    startTurnTimer();
  }

  function startTurnTimer() {
    clearInterval(timerInterval);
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
    if (!el.questionModal.classList.contains("hidden")) {
      // Auto-fail current question
      resolveQuestionAnswer(-1);
    } else {
      nextTurn();
    }
  }

  function nextTurn() {
    clearInterval(timerInterval);
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    updateTurnDisplay();
  }

  function renderScoreboard() {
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

  // --- Tile Click & Question Modal ---
  function handleTileClick(index) {
    if (!gameActive || revealedTiles[index]) return;
    clearInterval(timerInterval);

    currentTileIndex = index;
    currentQuestion = activeGameQuestions[index];

    el.modalTitle.textContent = `Tile #${index + 1} Challenge`;
    el.modalQuestionText.innerHTML = formatScienceText(currentQuestion.question);
    el.modalOptions.innerHTML = "";
    el.modalFeedback.className = "modal-feedback hidden";
    el.modalExplanation.className = "modal-explanation hidden";
    el.modalCloseBtn.classList.add("hidden");

    currentQuestion.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.innerHTML = `<span class="opt-letter">${String.fromCharCode(65 + optIdx)}</span> <span class="opt-text">${formatScienceText(optText)}</span>`;
      btn.addEventListener("click", () => resolveQuestionAnswer(optIdx));
      el.modalOptions.appendChild(btn);
    });

    el.questionModal.classList.remove("hidden");
  }

  function resolveQuestionAnswer(selectedIdx) {
    clearInterval(timerInterval);
    const correctIdx = currentQuestion.correctIndex;
    const isCorrect = selectedIdx === correctIdx;
    const currentPlayer = players[currentPlayerIndex];

    const optionBtns = el.modalOptions.querySelectorAll(".option-btn");
    optionBtns.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === correctIdx) btn.classList.add("correct-opt");
      if (idx === selectedIdx && !isCorrect) btn.classList.add("wrong-opt");
    });

    el.modalFeedback.classList.remove("hidden");
    if (isCorrect) {
      el.modalFeedback.className = "modal-feedback feedback-correct";
      el.modalFeedback.textContent = "✓ Correct Answer!";
    } else {
      el.modalFeedback.className = "modal-feedback feedback-wrong";
      el.modalFeedback.textContent = selectedIdx === -1 ? "⏰ Time Expired! Incorrect." : "✗ Incorrect Answer!";
    }

    if (currentQuestion.explanation) {
      el.modalExplanation.innerHTML = `<strong>Explanation:</strong> ${formatScienceText(currentQuestion.explanation)}`;
      el.modalExplanation.classList.remove("hidden");
    }

    el.modalCloseBtn.classList.remove("hidden");
    el.modalCloseBtn.onclick = () => {
      el.questionModal.classList.add("hidden");
      processTileOutcome(currentTileIndex, isCorrect);
    };
  }

  // --- Tile Outcome Processing ---
  function processTileOutcome(tileIdx, isCorrect) {
    const currentPlayer = players[currentPlayerIndex];

    if (!isCorrect) {
      // Wrong answer: tile remains covered, turn passes
      renderScoreboard();
      nextTurn();
      return;
    }

    // Correct Answer: Reveal Tile
    revealedTiles[tileIdx] = true;
    renderBoard();

    // Check if Real Bomb
    if (tileIdx === bombIndex) {
      handleBombHit(currentPlayer);
      return;
    }

    // Check if Decoy Bomb
    if (decoyIndices.includes(tileIdx)) {
      currentPlayer.score += 2; // 1 safe + 1 bonus decoy pt
      alert(`⚡ DECOY BOMB DEFUSED! ${currentPlayer.name} earns +2 points! The real bomb is still hidden!`);
    } else {
      // Safe Tile
      currentPlayer.score += 1;
    }

    updateHeatMeter(tileIdx);
    renderScoreboard();

    // Check if all safe tiles revealed
    const unrevealedSafe = revealedTiles.filter((rev, idx) => !rev && idx !== bombIndex).length;
    if (unrevealedSafe === 0) {
      endGame("All safe tiles have been cleared! The bomb was isolated.");
      return;
    }

    nextTurn();
  }

  // --- Bomb Hit & Defuse Spinner ---
  function handleBombHit(player) {
    const defuseMode = el.defuseRate.value; // "100", "75", "50"

    if (defuseMode === "100") {
      player.score += 3;
      renderScoreboard();
      endGame(`💣 BOMB DEFUSED! ${player.name} located and successfully defused the real bomb (+3 pts)!`);
      return;
    }

    // Trigger Spinner for 75% or 50%
    const successRate = defuseMode === "75" ? 0.75 : 0.50;
    launchSpinner(player, successRate);
  }

  function launchSpinner(player, successRate) {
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
    // Find unrevealed non-decoy tiles
    const candidates = [];
    for (let i = 0; i < gridSize; i++) {
      if (!revealedTiles[i] && i !== bombIndex && !decoyIndices.includes(i)) {
        candidates.push(i);
      }
    }

    if (candidates.length > 0) {
      const newBomb = candidates[Math.floor(Math.random() * candidates.length)];
      bombIndex = newBomb;
    }
  }

  // --- End Game ---
  function endGame(reasonText) {
    gameActive = false;
    clearInterval(timerInterval);

    // Reveal full board
    for (let i = 0; i < gridSize; i++) revealedTiles[i] = true;
    renderBoard();

    // Determine Winners
    const sorted = [...players].sort((a, b) => b.score - a.score);
    const topScore = sorted[0].score;
    const winners = sorted.filter(p => p.score === topScore);

    el.gameoverTitle.textContent = winners.length > 1 ? "🤝 It's a Tie!" : `🏆 ${winners[0].name} Wins!`;
    el.gameoverMessage.textContent = reasonText;

    el.gameoverScores.innerHTML = sorted
      .map((p, idx) => `<li><strong>#${idx + 1} ${escapeHtml(p.name)}</strong>: ${p.score} pts</li>`)
      .join("");

    el.gameoverModal.classList.remove("hidden");
  }

  function resetToSetup() {
    el.gameoverModal.classList.add("hidden");
    el.gamePanel.classList.add("hidden");
    el.setupPanel.classList.remove("hidden");
    gameActive = false;
  }

  // --- Event Listeners ---
  function attachEvents() {
    el.loadFileBtn.addEventListener("click", loadQuestionBank);
    el.fileInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        loadQuestionBank();
      }
    });

    el.gridSize.addEventListener("input", () => {
      el.gridSizeVal.textContent = el.gridSize.value;
    });

    el.playerCount.addEventListener("change", renderPlayerInputs);
    el.startGameBtn.addEventListener("click", startGame);
    el.restartGameBtn.addEventListener("click", resetToSetup);
  }

  // --- Bootloader ---
  document.addEventListener("DOMContentLoaded", () => {
    initElements();
    renderPlayerInputs();
    attachEvents();
  });
})();