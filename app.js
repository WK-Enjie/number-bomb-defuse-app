0, $8.90, $100)
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, match => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Strip LaTeX single dollar delimiters ($3x+2=8$ -> 3x+2=8)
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

  // --- Normalizer & URL Resolver ---
  function normalizeFilename(input) {
    let name = input.trim().replace(/^\.\/+/, "").replace(/^questions\//i, "");
    if (!name) throw new Error("Please enter a question filename.");
    if (name.includes("/") || name.includes("\\") || name.includes("..")) {
      throw new Error("Enter a filename inside the questions folder (e.g. s1-emath-algebra-G3-5).");
    }
    if (!/\.json$/i.test(name)) name += ".json";
    return name;
  }

  function resolveBankUrl(filename) {
    return new URL("questions/" + encodeURIComponent(filename), document.baseURI).href;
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
  async function loadQuestionBank(overrideFilename = null) {
    const rawInput = typeof overrideFilename === "string" ? overrideFilename : el.bankInput.value.trim();
    if (!rawInput) {
      showStatus("Please enter a question filename.", "error");
      return;
    }

    let filename, targetUrl;
    try {
      filename = normalizeFilename(rawInput);
      targetUrl = resolveBankUrl(filename);
    } catch (err) {
      showStatus(err.message, "error");
      return;
    }

    el.bankInput.value = filename.replace(/\.json$/i, "");
    showStatus(`Loading questions from <a href="${targetUrl}" target="_blank" rel="noopener">${filename}</a>...`, "info", true);
    el.loadBankBtn.disabled = true;

    try {
      const response = await fetch(targetUrl, { cache: "no-store" });

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(`File not found (404). Check if questions/${filename} exists in your repository.`);
        }
        throw new Error(`HTTP ${response.status} (${response.statusText})`);
      }

      const json = await response.json();
      const parsed = validateAndNormalizeBank(json);

      loadedQuestions = parsed.questions;
      currentTopic = parsed.topic;
      currentLevel = parsed.level;

      el.topicDisplay.textContent = currentTopic;
      el.levelDisplay.textContent = currentLevel;
      el.countDisplay.textContent = `${loadedQuestions.length} Questions Loaded`;

      // Update Slider limits dynamically
      const maxCeiling = Math.min(25, loadedQuestions.length);
      el.gridSize.max = maxCeiling;
      if (parseInt(el.gridSize.value, 10) > maxCeiling) {
        el.gridSize.value = maxCeiling;
      }
      el.gridSizeDisplay.textContent = el.gridSize.value;
      el.gridSize.disabled = false;

      // Enable Start Game Button
      el.startGameBtn.disabled = false;
      el.startGameBtn.classList.add("btn-pulse");

      showStatus(`✓ Successfully loaded "${parsed.topic}" (${loadedQuestions.length} questions). Ready to play!`, "success");
    } catch (err) {
      loadedQuestions = [];
      el.startGameBtn.disabled = true;
      el.startGameBtn.classList.remove("btn-pulse");
      el.gridSize.disabled = true;
      showStatus(`Could not load questions/${filename}: ${err.message}`, "error");
    } finally {
      el.loadBankBtn.disabled = false;
    }
  }

  function showStatus(msg, type, isHtml = false) {
    if (isHtml) {
      el.loadStatus.innerHTML = msg;
    } else {
      el.loadStatus.textContent = msg;
    }
    el.loadStatus.className = `status-banner ${type}`;
  }

  // --- Dynamic Player Names ---
  function renderPlayerInputs() {
    const count = parseInt(el.playerCount.value, 10) || 2;
    el.playerNamesWrapper.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const div = document.createElement("div");
      div.className = "player-name-field";
      div.innerHTML = `
        <label for="player-input-${i}">Team ${i} Name:</label>
        <input type="text" id="player-input-${i}" value="Team ${i}" maxlength="20" />
      `;
      el.playerNamesWrapper.appendChild(div);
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
    currentPlayerIndex = 0;

    timerSetting = parseInt(el.turnTimer.value, 10);

    const shuffled = [...loadedQuestions].sort(() => Math.random() - 0.5);
    activeGameQuestions = shuffled.slice(0, gridSize);

    const indices = Array.from({ length: gridSize }, (_, i) => i).sort(() => Math.random() - 0.5);
    bombIndex = indices[0];

    const requestedDecoys = parseInt(el.decoyCount.value, 10);
    const decoyCount = Math.min(requestedDecoys, gridSize - 2);
    decoyIndices = indices.slice(1, 1 + decoyCount);

    revealedTiles = new Array(gridSize).fill(false);
    tileHeatReadings = new Array(gridSize).fill(null);
    gameActive = true;

    el.setupPanel.classList.add("hidden");
    el.gamePanel.classList.remove("hidden");

    renderScoreboard();
    renderBoard();
    updateTurnDisplay();
    updateHeatBanner();
  }

  // --- Board Grid Rendering with Persistent Heat Sensors ---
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
          // If a persistent heat sensor is stamped on this safe tile, display it!
          if (isHeatEnabled && tileHeatReadings[i]) {
            tile.innerHTML = `<span class="tile-heat-badge">${tileHeatReadings[i]}</span>`;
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

  // --- Heat Meter Calculations ---
  function calculateHeat(tileIndex) {
    if (el.heatMeterToggle.value !== "on" || tileIndex === null || tileIndex === undefined) return null;

    const cols = gridSize > 20 ? 5 : gridSize > 16 ? 5 : 4;
    const r1 = Math.floor(tileIndex / cols);
    const c1 = tileIndex % cols;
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

  function updateHeatBanner(lastRevealed = null) {
    if (el.heatMeterToggle.value !== "on") {
      el.heatDisplay.classList.add("hidden");
      return;
    }
    el.heatDisplay.classList.remove("hidden");
    const heat = calculateHeat(lastRevealed);
    if (!heat) {
      el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span>Pick a safe tile to scan proximity heat...</span>`;
      return;
    }
    el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span class="heat-badge">${heat.emoji} ${heat.level}</span> <small>(${heat.note})</small>`;
  }

  // --- Turn / Scoreboard / Timer ---
  function updateTurnDisplay() {
    const current = players[currentPlayerIndex];
    el.turnIndicator.innerHTML = `Current Turn: <strong>${escapeHtml(current.name)}</strong>`;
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
    el.scoreboard.innerHTML = "";
    players.forEach((p, idx) => {
      const card = document.createElement("div");
      card.className = `score-card ${idx === currentPlayerIndex ? "active-team" : ""}`;
      card.innerHTML = `
        <span class="team-label">${escapeHtml(p.name)}</span>
        <span class="team-score">${p.score} pts</span>
      `;
      el.scoreboard.appendChild(card);
    });
  }

  // --- Tile Challenge Modal: Select -> Submit -> Continue ---
  function handleTileClick(index) {
    if (!gameActive || revealedTiles[index]) return;
    clearInterval(timerInterval);

    currentTileIndex = index;
    currentQuestion = activeGameQuestions[index];
    selectedOptionIndex = null;
    questionAnswered = false;

    el.modalTitle.textContent = `Tile #${index + 1} Challenge`;
    el.modalQuestionText.innerHTML = formatScienceText(currentQuestion.question);
    el.modalOptions.innerHTML = "";
    el.modalFeedback.className = "feedback-box hidden";
    el.modalExplanation.className = "explanation-box hidden";

    el.modalSubmitBtn.classList.remove("hidden");
    el.modalSubmitBtn.disabled = true;
    el.modalContinueBtn.classList.add("hidden");

    currentQuestion.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="opt-letter">${String.fromCharCode(65 + optIdx)}</span> <span>${formatScienceText(optText)}</span>`;

      btn.addEventListener("click", () => {
        if (questionAnswered) return;
        selectOption(optIdx);
      });

      el.modalOptions.appendChild(btn);
    });

    el.questionModal.classList.remove("hidden");
  }

  function selectOption(optIdx) {
    selectedOptionIndex = optIdx;

    const optionBtns = el.modalOptions.querySelectorAll(".option-btn");
    optionBtns.forEach((btn, idx) => {
      if (idx === optIdx) {
        btn.classList.add("selected-option");
      } else {
        btn.classList.remove("selected-option");
      }
    });

    el.modalSubmitBtn.disabled = false;
  }

  function submitCurrentAnswer(forcedIdx = null) {
    if (questionAnswered) return;
    questionAnswered = true;
    clearInterval(timerInterval);

    const chosenIdx = forcedIdx !== null ? forcedIdx : selectedOptionIndex;
    const correctIdx = currentQuestion.correctIndex;
    const isCorrect = chosenIdx === correctIdx;

    const optionBtns = el.modalOptions.querySelectorAll(".option-btn");
    optionBtns.forEach((btn, idx) => {
      btn.disabled = true;
      btn.classList.remove("selected-option");
      if (idx === correctIdx) btn.classList.add("correct-option");
      if (idx === chosenIdx && !isCorrect) btn.classList.add("wrong-option");
    });

    el.modalFeedback.classList.remove("hidden");
    if (isCorrect) {
      el.modalFeedback.className = "feedback-box feedback-correct";
      el.modalFeedback.textContent = "✓ Correct Answer!";
    } else {
      el.modalFeedback.className = "feedback-box feedback-wrong";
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
      processTileOutcome(currentTileIndex, isCorrect);
    };
  }

  // --- Tile Outcome Processing ---
  function processTileOutcome(tileIdx, isCorrect) {
    const currentPlayer = players[currentPlayerIndex];

    if (!isCorrect) {
      renderScoreboard();
      nextTurn();
      return;
    }

    revealedTiles[tileIdx] = true;

    // Calculate and stamp persistent heat sensor on this tile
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

    updateHeatBanner(tileIdx);
    renderScoreboard();

    // Win check
    const unrevealedSafe = revealedTiles.filter((rev, idx) => !rev && idx !== bombIndex).length;
    if (unrevealedSafe === 0) {
      endGame("All safe tiles cleared! The bomb was successfully isolated.");
      return;
    }

    nextTurn();
  }

  // --- Bomb Defusal & Spinner ---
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
    el.spinnerActionBtn.classList.add("hidden");
    el.spinnerWheel.className = "spinner-wheel spinning";
    el.spinnerModal.classList.remove("hidden");

    setTimeout(() => {
      el.spinnerWheel.classList.remove("spinning");
      const isSuccess = Math.random() < successRate;

      if (isSuccess) {
        player.score += 3;
        el.spinnerResult.innerHTML = `<span style="color: #16a34a;">🎉 SUCCESS! Bomb Defused (+3 pts)!</span>`;
        el.spinnerActionBtn.textContent = "Finish Game";
        el.spinnerActionBtn.classList.remove("hidden");
        el.spinnerActionBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderScoreboard();
          endGame(`💣 BOMB DEFUSED! ${player.name} successfully defused the bomb on the spinner!`);
        };
      } else {
        el.spinnerResult.innerHTML = `<span style="color: #dc2626;">⚠️ DEFUSE FAILED! The bomb relocated to a new safe tile!</span>`;
        relocateBomb();
        el.spinnerActionBtn.textContent = "Continue Game";
        el.spinnerActionBtn.classList.remove("hidden");
        el.spinnerActionBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderScoreboard();
          renderBoard();
          updateHeatBanner();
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

    el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span style="color: #dc2626; font-weight: 700;">Bomb relocated! All previous heat readings scrambled and cleared!</span>`;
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

  // --- Event Listeners ---
  function attachEvents() {
    el.loadBankBtn.addEventListener("click", () => loadQuestionBank());

    el.bankInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        loadQuestionBank();
      }
    });

    // Preset button clicks
    document.querySelectorAll(".preset-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        const bankName = e.target.getAttribute("data-bank");
        if (bankName) {
          el.bankInput.value = bankName;
          loadQuestionBank(bankName);
        }
      });
    });

    el.modalSubmitBtn.addEventListener("click", () => submitCurrentAnswer());

    el.gridSize.addEventListener("input", () => {
      el.gridSizeDisplay.textContent = el.gridSize.value;
    });

    el.playerCount.addEventListener("change", renderPlayerInputs);
    el.startGameBtn.addEventListener("click", startGame);
    el.restartGameBtn.addEventListener("click", resetToSetup);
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