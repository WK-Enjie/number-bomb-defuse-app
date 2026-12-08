g per tile
  let currentTileIdx = null;
  let currentQuestion = null;
  let selectedOptionIdx = null;
  let questionAnswered = false;
  let gameActive = false;

  // --- DOM Elements ---
  const el = {};

  function initElements() {
    el.bankInput = document.getElementById("bank-input");
    el.loadBankBtn = document.getElementById("load-bank-btn");
    el.localFileInput = document.getElementById("local-file-input");
    el.statusBox = document.getElementById("status-box");

    el.topicText = document.getElementById("topic-text");
    el.levelText = document.getElementById("level-text");
    el.countText = document.getElementById("count-text");

    el.gridSize = document.getElementById("grid-size");
    el.gridSizeText = document.getElementById("grid-size-text");

    el.playerCount = document.getElementById("player-count");
    el.playerNamesContainer = document.getElementById("player-names-container");

    el.turnTimer = document.getElementById("turn-timer");
    el.heatMeterToggle = document.getElementById("heat-meter-toggle");
    el.decoyCount = document.getElementById("decoy-count");
    el.defuseRate = document.getElementById("defuse-rate");
    el.startGameBtn = document.getElementById("start-game-btn");

    el.setupPanel = document.getElementById("setup-panel");
    el.gamePanel = document.getElementById("game-panel");

    el.scoreboard = document.getElementById("scoreboard");
    el.turnDisplay = document.getElementById("turn-display");
    el.timerDisplay = document.getElementById("timer-display");
    el.heatDisplay = document.getElementById("heat-display");
    el.boardGrid = document.getElementById("board-grid");

    el.questionModal = document.getElementById("question-modal");
    el.modalTitle = document.getElementById("modal-title");
    el.modalQuestion = document.getElementById("modal-question");
    el.modalOptions = document.getElementById("modal-options");
    el.modalFeedback = document.getElementById("modal-feedback");
    el.modalExplanation = document.getElementById("modal-explanation");
    el.modalSubmitBtn = document.getElementById("modal-submit-btn");
    el.modalContinueBtn = document.getElementById("modal-continue-btn");

    el.spinnerModal = document.getElementById("spinner-modal");
    el.spinnerWheel = document.getElementById("spinner-wheel");
    el.spinnerResult = document.getElementById("spinner-result");
    el.spinnerContinueBtn = document.getElementById("spinner-continue-btn");

    el.gameoverModal = document.getElementById("gameover-modal");
    el.gameoverTitle = document.getElementById("gameover-title");
    el.gameoverMessage = document.getElementById("gameover-message");
    el.gameoverScores = document.getElementById("gameover-scores");
    el.restartGameBtn = document.getElementById("restart-game-btn");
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

    // 1. Preserve currency values ($12, $8.90, $150.00)
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, match => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Strip single LaTeX dollar signs ($3x+2=8$)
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

  // --- URL Normalizer ---
  function normalizeFilename(input) {
    let name = input.trim().replace(/^\.\/+/, "").replace(/^questions\//i, "");
    if (!name) throw new Error("Please enter a question filename.");
    if (name.includes("/") || name.includes("\\") || name.includes("..")) {
      throw new Error("Enter a filename inside questions folder (e.g. s1-emath-algebra-G3-5).");
    }
    if (!/\.json$/i.test(name)) name += ".json";
    return name;
  }

  function getQuestionsFolderUrl(filename) {
    let loc = window.location.href.split("?")[0].split("#")[0];
    if (/\.html?$/i.test(loc)) {
      loc = loc.substring(0, loc.lastIndexOf("/") + 1);
    } else if (!loc.endsWith("/")) {
      loc += "/";
    }
    return new URL("questions/" + encodeURIComponent(filename), loc).href;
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

  // --- Validate Question Bank ---
  function validateQuestionBank(data) {
    if (!data || typeof data !== "object") {
      throw new Error("Invalid JSON: Root must be an object.");
    }
    const rawList = Array.isArray(data.questions) ? data.questions : Array.isArray(data) ? data : null;
    if (!rawList || rawList.length < 16) {
      throw new Error(`A minimum of 16 questions is required. Found: ${rawList ? rawList.length : 0}`);
    }

    const validated = [];
    for (let i = 0; i < rawList.length; i++) {
      const q = rawList[i];
      if (!q || typeof q !== "object") throw new Error(`Question ${i + 1} is not an object.`);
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

  // --- Apply Successfully Loaded Bank ---
  function applyLoadedBank(parsed, sourceLabel) {
    loadedQuestions = parsed.questions;
    currentTopic = parsed.topic;
    currentLevel = parsed.level;

    el.topicText.textContent = currentTopic;
    el.levelText.textContent = currentLevel;
    el.countText.textContent = `${loadedQuestions.length} Questions Loaded`;

    // Dynamic slider adjustment up to 25
    const maxCeiling = Math.min(25, loadedQuestions.length);
    el.gridSize.max = maxCeiling;
    if (parseInt(el.gridSize.value, 10) > maxCeiling) {
      el.gridSize.value = maxCeiling;
    }
    el.gridSizeText.textContent = el.gridSize.value;
    el.gridSize.disabled = false;

    // Enable Start Button
    el.startGameBtn.disabled = false;
    el.startGameBtn.classList.add("btn-pulse");

    showStatus(`✓ Successfully loaded "${parsed.topic}" (${loadedQuestions.length} questions) from ${sourceLabel}! Ready to play!`, "status-success");
  }

  // --- Load From Repository URL ---
  async function loadFromRepository(overrideFilename = null) {
    const rawInput = typeof overrideFilename === "string" ? overrideFilename : el.bankInput.value.trim();
    if (!rawInput) {
      showStatus("Please enter a question filename.", "status-error");
      return;
    }

    let filename, targetUrl;
    try {
      filename = normalizeFilename(rawInput);
      targetUrl = getQuestionsFolderUrl(filename);
    } catch (err) {
      showStatus(err.message, "status-error");
      return;
    }

    el.bankInput.value = filename.replace(/\.json$/i, "");
    showStatus(`Fetching <a href="${targetUrl}" target="_blank" rel="noopener">${targetUrl}</a>...`, "status-info", true);
    el.loadBankBtn.disabled = true;

    try {
      const response = await fetch(targetUrl, { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(`File not found (404). If recently pushed, GitHub Pages may take 1-2 minutes to deploy. (Tip: You can also use the "Upload JSON File" button below to play immediately!)`);
        }
        throw new Error(`HTTP ${response.status} (${response.statusText})`);
      }

      const json = await response.json();
      const parsed = validateQuestionBank(json);
      applyLoadedBank(parsed, `questions/${filename}`);
    } catch (err) {
      disableGameStart(`Could not load questions/${filename}: ${err.message}`);
    } finally {
      el.loadBankBtn.disabled = false;
    }
  }

  // --- Load Local File Directly (Bypasses GitHub deploy delay entirely!) ---
  function handleLocalFileUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    showStatus(`Reading local file "${file.name}"...`, "status-info");
    const reader = new FileReader();

    reader.onload = evt => {
      try {
        const json = JSON.parse(evt.target.result);
        const parsed = validateQuestionBank(json);
        el.bankInput.value = file.name.replace(/\.json$/i, "");
        applyLoadedBank(parsed, `local file "${file.name}"`);
      } catch (err) {
        disableGameStart(`Invalid JSON in "${file.name}": ${err.message}`);
      }
    };

    reader.onerror = () => {
      disableGameStart(`Failed to read "${file.name}".`);
    };

    reader.readAsText(file);
    // Reset file input so re-selecting same file triggers change event
    e.target.value = "";
  }

  function disableGameStart(errorMsg) {
    loadedQuestions = [];
    el.startGameBtn.disabled = true;
    el.startGameBtn.classList.remove("btn-pulse");
    el.gridSize.disabled = true;
    showStatus(errorMsg, "status-error");
  }

  function showStatus(msg, statusClass, isHtml = false) {
    if (isHtml) {
      el.statusBox.innerHTML = msg;
    } else {
      el.statusBox.textContent = msg;
    }
    el.statusBox.className = `status-box ${statusClass}`;
  }

  // --- Dynamic Player Names ---
  function renderPlayerInputs() {
    const count = parseInt(el.playerCount.value, 10) || 2;
    el.playerNamesContainer.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const div = document.createElement("div");
      div.className = "player-field";
      div.innerHTML = `
        <label for="player-input-${i}">Team ${i} Name:</label>
        <input type="text" id="player-input-${i}" value="Team ${i}" maxlength="20" />
      `;
      el.playerNamesContainer.appendChild(div);
    }
  }

  // --- Start Game ---
  function startGame() {
    if (!loadedQuestions || loadedQuestions.length < 16) {
      alert("Please load a question bank with at least 16 questions first.");
      return;
    }

    gridSize = parseInt(el.gridSize.value, 10);
    if (gridSize > loadedQuestions.length) gridSize = loadedQuestions.length;

    const count = parseInt(el.playerCount.value, 10);
    players = [];
    for (let i = 1; i <= count; i++) {
      const input = document.getElementById(`player-input-${i}`);
      const name = input && input.value.trim() ? input.value.trim() : `Team ${i}`;
      players.push({ name, score: 0 });
    }
    currentPlayerIdx = 0;

    timerSetting = parseInt(el.turnTimer.value, 10);

    const shuffled = [...loadedQuestions].sort(() => Math.random() - 0.5);
    activeQuestions = shuffled.slice(0, gridSize);

    const indices = Array.from({ length: gridSize }, (_, i) => i).sort(() => Math.random() - 0.5);
    bombIndex = indices[0];

    const requestedDecoys = parseInt(el.decoyCount.value, 10);
    const decoyCount = Math.min(requestedDecoys, gridSize - 2);
    decoyIndices = indices.slice(1, 1 + decoyCount);

    revealedTiles = new Array(gridSize).fill(false);
    tileHeatStamps = new Array(gridSize).fill(null);
    gameActive = true;

    el.setupPanel.classList.add("hidden");
    el.gamePanel.classList.remove("hidden");

    renderScoreboard();
    renderBoard();
    updateTurnDisplay();
    updateHeatDisplay();
  }

  // --- Board Grid with Persistent Stamped Heat Sensors ---
  function renderBoard() {
    el.boardGrid.innerHTML = "";
    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    el.boardGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

    const isHeatEnabled = el.heatMeterToggle.value === "on";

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
          tile.innerHTML = `<span>💣</span>`;
        } else if (decoyIndices.includes(i)) {
          tile.classList.add("tile-decoy");
          tile.innerHTML = `<span>⚡</span>`;
        } else {
          tile.classList.add("tile-safe");
          // If a heat sensor reading exists, stamp it permanently on this safe tile!
          if (isHeatEnabled && tileHeatStamps[i]) {
            tile.innerHTML = `<span class="tile-heat-stamp">${tileHeatStamps[i]}</span>`;
          } else {
            tile.innerHTML = `<span>✓</span>`;
          }
        }
      } else {
        tile.textContent = `${i + 1}`;
        tile.addEventListener("click", () => handleTileClick(i));
      }

      el.boardGrid.appendChild(tile);
    }
  }

  // --- Proximity Heat Calculations ---
  function calculateHeat(tileIdx) {
    if (el.heatMeterToggle.value !== "on" || tileIdx === null || tileIdx === undefined) return null;

    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    const r1 = Math.floor(tileIdx / cols);
    const c1 = tileIdx % cols;
    const r2 = Math.floor(bombIndex / cols);
    const c2 = bombIndex % cols;

    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);

    if (dr <= 1 && dc <= 1) return { level: "Scorching Hot", emoji: "🔥🔥🔥", note: "Adjacent to Bomb!" };
    const dist = Math.hypot(dr, dc);
    if (dist <= 2.25) return { level: "Hot", emoji: "🔥", note: "Very Close" };
    if (dist <= 3.25) return { level: "Warm", emoji: "🙂", note: "Moderate Distance" };
    if (dist <= 4.25) return { level: "Cool", emoji: "😎", note: "Far" };
    return { level: "Freezing Cold", emoji: "🥶", note: "Very Far" };
  }

  function updateHeatDisplay(lastRevealed = null) {
    if (el.heatMeterToggle.value !== "on") {
      el.heatDisplay.classList.add("hidden");
      return;
    }
    el.heatDisplay.classList.remove("hidden");
    const heat = calculateHeat(lastRevealed);
    if (!heat) {
      el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span>Pick a safe tile to scan for bomb heat...</span>`;
      return;
    }
    el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span class="heat-highlight">${heat.emoji} ${heat.level}</span> <small>(${heat.note})</small>`;
  }

  // --- Turn / Scoreboard / Timer ---
  function updateTurnDisplay() {
    const current = players[currentPlayerIdx];
    el.turnDisplay.innerHTML = `Current Turn: <strong>${escapeHtml(current.name)}</strong>`;
    startTurnTimer();
  }

  function startTurnTimer() {
    clearInterval(timerInterval);
    if (timerSetting <= 0) {
      el.timerDisplay.textContent = "⏱ Off";
      return;
    }
    timeLeft = timerSetting;
    el.timerDisplay.textContent = `⏱ ${timeLeft}s`;

    timerInterval = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        el.timerDisplay.textContent = "⏱ Time's up!";
        handleTimeout();
      } else {
        el.timerDisplay.textContent = `⏱ ${timeLeft}s`;
      }
    }, 1000);
  }

  function handleTimeout() {
    if (!el.questionModal.classList.contains("hidden")) {
      if (!questionAnswered) {
        submitCurrentAnswer(selectedOptionIdx !== null ? selectedOptionIdx : -1);
      }
    } else {
      nextTurn();
    }
  }

  function nextTurn() {
    clearInterval(timerInterval);
    currentPlayerIdx = (currentPlayerIdx + 1) % players.length;
    renderScoreboard();
    updateTurnDisplay();
  }

  function renderScoreboard() {
    el.scoreboard.innerHTML = "";
    players.forEach((p, idx) => {
      const card = document.createElement("div");
      card.className = `team-card ${idx === currentPlayerIdx ? "active-team" : ""}`;
      card.innerHTML = `
        <span class="team-name">${escapeHtml(p.name)}</span>
        <span class="team-points">${p.score} pts</span>
      `;
      el.scoreboard.appendChild(card);
    });
  }

  // --- Tile Challenge Modal: Select -> Submit -> Continue ---
  function handleTileClick(index) {
    if (!gameActive || revealedTiles[index]) return;
    clearInterval(timerInterval);

    currentTileIdx = index;
    currentQuestion = activeQuestions[index];
    selectedOptionIdx = null;
    questionAnswered = false;

    el.modalTitle.textContent = `Tile #${index + 1} Challenge`;
    el.modalQuestion.innerHTML = formatScienceText(currentQuestion.question);
    el.modalOptions.innerHTML = "";
    el.modalFeedback.className = "feedback-banner hidden";
    el.modalExplanation.className = "explanation-banner hidden";

    el.modalSubmitBtn.classList.remove("hidden");
    el.modalSubmitBtn.disabled = true; // disabled until an option is selected
    el.modalContinueBtn.classList.add("hidden");

    currentQuestion.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt-btn";
      btn.innerHTML = `<span class="opt-letter">${String.fromCharCode(65 + optIdx)}</span> <span>${formatScienceText(optText)}</span>`;

      // Click only SELECTS the option
      btn.addEventListener("click", () => {
        if (questionAnswered) return;
        selectOption(optIdx);
      });

      el.modalOptions.appendChild(btn);
    });

    el.questionModal.classList.remove("hidden");
  }

  function selectOption(optIdx) {
    selectedOptionIdx = optIdx;

    const btns = el.modalOptions.querySelectorAll(".opt-btn");
    btns.forEach((btn, idx) => {
      if (idx === optIdx) {
        btn.classList.add("opt-selected");
      } else {
        btn.classList.remove("opt-selected");
      }
    });

    el.modalSubmitBtn.disabled = false;
  }

  // Click SUBMIT ANSWER to evaluate
  function submitCurrentAnswer(forcedIdx = null) {
    if (questionAnswered) return;
    questionAnswered = true;
    clearInterval(timerInterval);

    const chosenIdx = forcedIdx !== null ? forcedIdx : selectedOptionIdx;
    const correctIdx = currentQuestion.correctIndex;
    const isCorrect = chosenIdx === correctIdx;

    const btns = el.modalOptions.querySelectorAll(".opt-btn");
    btns.forEach((btn, idx) => {
      btn.disabled = true;
      btn.classList.remove("opt-selected");
      if (idx === correctIdx) btn.classList.add("opt-correct");
      if (idx === chosenIdx && !isCorrect) btn.classList.add("opt-wrong");
    });

    el.modalFeedback.classList.remove("hidden");
    if (isCorrect) {
      el.modalFeedback.className = "feedback-banner feedback-correct";
      el.modalFeedback.textContent = "✓ Correct Answer!";
    } else {
      el.modalFeedback.className = "feedback-banner feedback-wrong";
      el.modalFeedback.textContent = chosenIdx === -1 ? "⏰ Time Expired! Incorrect." : "✗ Incorrect Answer!";
    }

    if (currentQuestion.explanation) {
      el.modalExplanation.innerHTML = `<strong>Explanation:</strong> ${formatScienceText(currentQuestion.explanation)}`;
      el.modalExplanation.classList.remove("hidden");
    }

    el.modalSubmitBtn.classList.add("hidden");
    el.modalContinueBtn.classList.remove("hidden");
    el.modalContinueBtn.onclick = () => {
      el.questionModal.classList.add("hidden");
      processTileOutcome(currentTileIdx, isCorrect);
    };
  }

  // --- Tile Outcome Processing ---
  function processTileOutcome(tileIdx, isCorrect) {
    const currentPlayer = players[currentPlayerIdx];

    if (!isCorrect) {
      renderScoreboard();
      nextTurn();
      return;
    }

    revealedTiles[tileIdx] = true;

    // Stamp the persistent heat reading on safe tile
    const heat = calculateHeat(tileIdx);
    if (heat) {
      tileHeatStamps[tileIdx] = heat.emoji;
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

    updateHeatDisplay(tileIdx);
    renderScoreboard();

    // Win check
    const unrevealedSafe = revealedTiles.filter((rev, idx) => !rev && idx !== bombIndex).length;
    if (unrevealedSafe === 0) {
      endGame("All safe tiles have been cleared! The bomb was successfully isolated.");
      return;
    }

    nextTurn();
  }

  // --- Bomb Defusal & Spinner Twist ---
  function handleBombHit(player) {
    const defuseMode = el.defuseRate.value;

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
    el.spinnerResult.textContent = `Defuse probability: ${Math.round(successRate * 100)}%. Spinning...`;
    el.spinnerContinueBtn.classList.add("hidden");
    el.spinnerWheel.className = "spinner-wheel spinning";
    el.spinnerModal.classList.remove("hidden");

    setTimeout(() => {
      el.spinnerWheel.classList.remove("spinning");
      const isSuccess = Math.random() < successRate;

      if (isSuccess) {
        player.score += 3;
        el.spinnerResult.innerHTML = `<span style="color: #16a34a;">🎉 SUCCESS! Bomb Defused (+3 pts)!</span>`;
        el.spinnerContinueBtn.textContent = "Finish Game";
        el.spinnerContinueBtn.classList.remove("hidden");
        el.spinnerContinueBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderScoreboard();
          endGame(`💣 BOMB DEFUSED! ${player.name} successfully defused the bomb on the spinner!`);
        };
      } else {
        el.spinnerResult.innerHTML = `<span style="color: #dc2626;">⚠️ DEFUSE FAILED! The bomb relocated to a new safe tile!</span>`;
        relocateBomb();
        el.spinnerContinueBtn.textContent = "Continue Game";
        el.spinnerContinueBtn.classList.remove("hidden");
        el.spinnerContinueBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderScoreboard();
          renderBoard();
          updateHeatDisplay();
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

    // WIPE ALL PREVIOUS HEAT SENSORS FROM THE BOARD
    tileHeatStamps.fill(null);

    el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span style="color: #dc2626; font-weight: 700;">Bomb relocated! All previous heat sensor readings cleared!</span>`;
  }

  // --- Game Over ---
  function endGame(reasonText) {
    gameActive = false;
    clearInterval(timerInterval);

    for (let i = 0; i < gridSize; i++) revealedTiles[i] = true;
    renderBoard();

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

  // --- Attach Event Listeners ---
  function attachEvents() {
    el.loadBankBtn.addEventListener("click", () => loadFromRepository());

    el.bankInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        loadFromRepository();
      }
    });

    el.localFileInput.addEventListener("change", handleLocalFileUpload);

    document.querySelectorAll(".preset-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        const bank = e.target.getAttribute("data-bank");
        if (bank) {
          el.bankInput.value = bank;
          loadFromRepository(bank);
        }
      });
    });

    el.modalSubmitBtn.addEventListener("click", () => submitCurrentAnswer());

    el.gridSize.addEventListener("input", () => {
      el.gridSizeText.textContent = el.gridSize.value;
    });

    el.playerCount.addEventListener("change", renderPlayerInputs);
    el.startGameBtn.addEventListener("click", startGame);
    el.restartGameBtn.addEventListener("click", resetToSetup);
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