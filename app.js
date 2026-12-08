
    if (valid.length < 16) {
      throw new Error(`Loaded ${valid.length} questions. Minimum 16 questions required to play.`);
    }

    loadedQuestions = valid;
    bankMeta.topic = data.topic || "Science & Math";
    bankMeta.level = data.level || "Classroom";

    // Update UI Stats
    el.topicBadge.textContent = bankMeta.topic;
    el.levelBadge.textContent = bankMeta.level;
    el.qCountBadge.textContent = `${loadedQuestions.length} Questions`;
    el.statsBar.classList.remove("hidden");

    // Enable slider and start button
    const maxTiles = Math.min(25, loadedQuestions.length);
    el.tileCountSlider.max = maxTiles;
    el.tileCountSlider.value = Math.min(16, maxTiles);
    el.tileCountDisplay.textContent = el.tileCountSlider.value;
    el.tileCountSlider.disabled = false;
    el.startGameBtn.disabled = false;

    showStatus(`✅ Successfully loaded <strong>${loadedQuestions.length} questions</strong> from <em>${sourceLabel}</em>.<br>Topic: <strong>${bankMeta.topic}</strong> (${bankMeta.level})`, "success");
  }

  function loadBankFromUrl(rawPath) {
    showStatus("⏳ Fetching question bank...", "info");
    el.startGameBtn.disabled = true;

    // Normalize path
    let normalized = rawPath.trim();
    if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) {
      if (!normalized.startsWith("questions/")) {
        normalized = "questions/" + normalized;
      }
      if (!normalized.endsWith(".json")) {
        normalized += ".json";
      }
    }

    // Resolve relative to current base document
    const finalUrl = new URL(normalized, document.baseURI).href;

    fetch(finalUrl)
      .then(res => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} (${res.statusText}) while fetching ${normalized}`);
        }
        return res.json();
      })
      .then(data => {
        processQuestionBankData(data, normalized);
      })
      .catch(err => {
        console.error(err);
        showStatus(`❌ Failed to load bank: ${err.message}<br><small>Tip: If testing locally from your desktop, use the <strong>Upload Local File</strong> button below.</small>`, "error");
        el.startGameBtn.disabled = true;
      });
  }

  function loadBankFromFile(file) {
    showStatus(`⏳ Reading ${file.name}...`, "info");
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        processQuestionBankData(data, file.name);
      } catch (err) {
        showStatus(`❌ Error parsing JSON file: ${err.message}`, "error");
        el.startGameBtn.disabled = true;
      }
    };
    reader.onerror = () => {
      showStatus("❌ Failed to read local file.", "error");
    };
    reader.readAsText(file);
  }

  // ========================================================================
  // 3. MATH & SCIENCE TEXT FORMATTER
  // ========================================================================

  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    // 1. Protect Currencies ($7.80)
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, (match) => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Remove LaTeX Math mode delimiters ($...$)
    text = text.replace(/\$([^$\n]+)\$/g, "$1");

    // 3. Escape HTML
    text = escapeHtml(text);

    // 4. Chemical Arrows
    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");

    // 5. Mixed Fractions: mixed{1}{2}{3}
    text = text.replace(/mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g, (_, w, n, d) =>
      `<span class="mixed-number">${w}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span></span>`
    );

    // 6. LaTeX Fractions: \frac{a}{b} or frac{a}{b}
    text = text.replace(/\\?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n, d) =>
      `<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    // 7. Standalone Simple Fractions: 3/4
    text = text.replace(/(^|[^\w])(\d+)\/(\d+)(?=[^\w]|$)/g, (_, prefix, n, d) =>
      `${prefix}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    // 8. Exponents: ^{2}, ^(3), ^2, ^x
    text = text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    text = text.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    text = text.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
    text = text.replace(/\^([a-zA-Z])/g, "<sup>$1</sup>");

    // 9. Subscripts: _{2}, _2
    text = text.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    text = text.replace(/_([a-zA-Z0-9])/g, "<sub>$1</sub>");

    // 10. Restore Currencies
    text = text.replace(/###CURRENCY_(\d+)###/g, (_, i) => currencies[Number(i)]);

    return text;
  }

  // ========================================================================
  // 4. GAME SETUP & BOARD GENERATION
  // ========================================================================

  function renderTeamInputs(count) {
    el.teamNamesContainer.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const input = document.createElement("input");
      input.type = "text";
      input.className = "form-control";
      input.placeholder = `Team ${i}`;
      input.value = `Team ${i}`;
      input.dataset.teamIdx = i - 1;
      el.teamNamesContainer.appendChild(input);
    }
  }

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startGame() {
    // Read Team Names
    const nameInputs = el.teamNamesContainer.querySelectorAll("input");
    gameState.teamCount = nameInputs.length;
    gameState.teamNames = Array.from(nameInputs).map((inp, idx) => inp.value.trim() || `Team ${idx + 1}`);
    gameState.teamScores = new Array(gameState.teamCount).fill(0);
    gameState.currentTeamIdx = 0;

    // Config
    gameState.tileCount = parseInt(el.tileCountSlider.value, 10);
    gameState.decoyCount = parseInt(el.decoyCountSelect.value, 10);
    gameState.defuseRate = parseInt(el.defuseRateSelect.value, 10);
    gameState.timerDuration = parseInt(el.turnTimerSelect.value, 10);

    // Assign Tiles & Bombs
    const indices = Array.from({ length: gameState.tileCount }, (_, i) => i);
    const shuffledIndices = shuffle(indices);

    gameState.bombIndex = shuffledIndices[0];
    gameState.decoyIndices = shuffledIndices.slice(1, 1 + gameState.decoyCount);

    gameState.revealedTiles = new Array(gameState.tileCount).fill(false);
    gameState.tileHeatStamps = new Array(gameState.tileCount).fill(null);

    // Assign Questions
    const shuffledQ = shuffle(loadedQuestions);
    gameState.assignedQuestions = shuffledQ.slice(0, gameState.tileCount);

    // Setup Grid UI
    renderBoard();
    updateScoreboard();
    updateTurnBanner();

    el.setupScreen.classList.add("hidden");
    el.gameScreen.classList.remove("hidden");
  }

  function renderBoard() {
    el.tileGrid.innerHTML = "";
    el.tileGrid.className = `tile-grid grid-${gameState.tileCount <= 16 ? 16 : (gameState.tileCount <= 20 ? 20 : 25)}`;

    for (let i = 0; i < gameState.tileCount; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-btn";
      btn.dataset.tileIdx = i;

      if (!gameState.revealedTiles[i]) {
        btn.textContent = i + 1;
        btn.addEventListener("click", () => handleTileClick(i));
      } else {
        btn.disabled = true;
        if (i === gameState.bombIndex) {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = "💣";
        } else if (gameState.decoyIndices.includes(i)) {
          btn.classList.add("revealed-decoy");
          btn.innerHTML = "🧨";
        } else {
          btn.classList.add("revealed-safe");
          const stamp = gameState.tileHeatStamps[i] || "✅";
          btn.innerHTML = `<span>✅</span><span class="tile-heat-emoji">${stamp}</span>`;
        }
      }

      el.tileGrid.appendChild(btn);
    }
  }

  function updateScoreboard() {
    el.scoreboard.innerHTML = "";
    gameState.teamNames.forEach((name, idx) => {
      const card = document.createElement("div");
      card.className = `team-card ${idx === gameState.currentTeamIdx ? "active-turn" : ""}`;
      card.innerHTML = `
        <div class="team-card-name" title="${name}">${name}</div>
        <div class="team-card-score">${gameState.teamScores[idx]} pts</div>
      `;
      el.scoreboard.appendChild(card);
    });
  }

  function updateTurnBanner() {
    el.currentTeamName.textContent = gameState.teamNames[gameState.currentTeamIdx];
  }

  // ========================================================================
  // 5. PROXIMITY HEAT METER LOGIC
  // ========================================================================

  function getProximityHeat(tileIdx) {
    const cols = (gameState.tileCount === 16) ? 4 : 5;
    const r1 = Math.floor(tileIdx / cols);
    const c1 = tileIdx % cols;
    const r2 = Math.floor(gameState.bombIndex / cols);
    const c2 = gameState.bombIndex % cols;

    const rowDiff = Math.abs(r1 - r2);
    const colDiff = Math.abs(c1 - c2);
    const dist = Math.sqrt(rowDiff * rowDiff + colDiff * colDiff);

    if (rowDiff <= 1 && colDiff <= 1) {
      return { emoji: "🔥🔥🔥", label: "Scorching Hot!" };
    }
    if (dist <= 2.25) {
      return { emoji: "🔥", label: "Hot!" };
    }
    if (dist <= 3.25) {
      return { emoji: "🙂", label: "Warm" };
    }
    if (dist <= 4.25) {
      return { emoji: "😎", label: "Cool" };
    }
    return { emoji: "🥶", label: "Freezing Cold" };
  }

  // ========================================================================
  // 6. QUESTION & ANSWER WORKFLOW (TWO-STEP CONFIRMATION)
  // ========================================================================

  function handleTileClick(tileIdx) {
    gameState.activeTileIndex = tileIdx;
    gameState.currentQuestion = gameState.assignedQuestions[tileIdx];
    gameState.selectedOptionIdx = null;
    gameState.isQuestionAnswered = false;

    // Reset Modal UI
    el.modalQNumber.textContent = `Tile #${tileIdx + 1} Question`;
    el.modalQText.innerHTML = formatScienceText(gameState.currentQuestion.question);
    el.modalExplanationBox.classList.add("hidden");
    el.modalExplanationText.innerHTML = "";
    el.submitAnswerBtn.disabled = true;
    el.submitAnswerBtn.classList.remove("hidden");
    el.continueTurnBtn.classList.add("hidden");

    // Render Options
    el.modalOptionsContainer.innerHTML = "";
    const letters = ["A", "B", "C", "D", "E", "F"];
    gameState.currentQuestion.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `
        <span class="option-letter">${letters[idx] || idx + 1}</span>
        <span class="option-content">${formatScienceText(optText)}</span>
      `;
      btn.addEventListener("click", () => handleOptionSelect(idx));
      el.modalOptionsContainer.appendChild(btn);
    });

    // Start Timer if enabled
    startTurnTimer();

    el.qModal.classList.remove("hidden");
  }

  function startTurnTimer() {
    clearInterval(gameState.activeTimer);
    if (gameState.timerDuration <= 0) {
      el.modalTimerBadge.classList.add("hidden");
      el.timerBox.classList.add("hidden");
      return;
    }

    gameState.timerSecondsLeft = gameState.timerDuration;
    el.timerSeconds.textContent = gameState.timerSecondsLeft;
    el.modalTimerBadge.textContent = `${gameState.timerSecondsLeft}s`;
    el.modalTimerBadge.classList.remove("hidden");
    el.timerBox.classList.remove("hidden");

    gameState.activeTimer = setInterval(() => {
      gameState.timerSecondsLeft--;
      el.timerSeconds.textContent = gameState.timerSecondsLeft;
      el.modalTimerBadge.textContent = `${gameState.timerSecondsLeft}s`;

      if (gameState.timerSecondsLeft <= 0) {
        clearInterval(gameState.activeTimer);
        handleTimeExpired();
      }
    }, 1000);
  }

  function handleOptionSelect(idx) {
    if (gameState.isQuestionAnswered) return;
    gameState.selectedOptionIdx = idx;

    const optButtons = el.modalOptionsContainer.querySelectorAll(".option-btn");
    optButtons.forEach((b, i) => {
      if (i === idx) b.classList.add("selected");
      else b.classList.remove("selected");
    });

    el.submitAnswerBtn.disabled = false;
  }

  function handleSubmitAnswer() {
    if (gameState.selectedOptionIdx === null || gameState.isQuestionAnswered) return;
    clearInterval(gameState.activeTimer);
    gameState.isQuestionAnswered = true;

    const correctIdx = gameState.currentQuestion.correctIndex;
    const isCorrect = (gameState.selectedOptionIdx === correctIdx);
    const optButtons = el.modalOptionsContainer.querySelectorAll(".option-btn");

    optButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === correctIdx) {
        btn.classList.add("correct");
      } else if (idx === gameState.selectedOptionIdx && !isCorrect) {
        btn.classList.add("incorrect");
      }
    });

    // Show Explanation
    el.modalExplanationText.innerHTML = formatScienceText(gameState.currentQuestion.explanation);
    el.modalExplanationBox.classList.remove("hidden");

    // Toggle Action Buttons
    el.submitAnswerBtn.classList.add("hidden");
    el.continueTurnBtn.classList.remove("hidden");

    // Award Points
    if (isCorrect) {
      gameState.teamScores[gameState.currentTeamIdx] += 1;
      updateScoreboard();
    }
  }

  function handleTimeExpired() {
    if (gameState.isQuestionAnswered) return;
    gameState.isQuestionAnswered = true;

    const correctIdx = gameState.currentQuestion.correctIndex;
    const optButtons = el.modalOptionsContainer.querySelectorAll(".option-btn");
    optButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === correctIdx) btn.classList.add("correct");
    });

    el.modalExplanationText.innerHTML = "<strong>⏰ Time expired!</strong><br>" + formatScienceText(gameState.currentQuestion.explanation);
    el.modalExplanationBox.classList.remove("hidden");

    el.submitAnswerBtn.classList.add("hidden");
    el.continueTurnBtn.classList.remove("hidden");
  }

  function handleContinueTurn() {
    el.qModal.classList.add("hidden");
    const tileIdx = gameState.activeTileIndex;
    gameState.revealedTiles[tileIdx] = true;

    // Check Tile Type
    if (tileIdx === gameState.bombIndex) {
      triggerBombSpinner();
    } else if (gameState.decoyIndices.includes(tileIdx)) {
      triggerDecoyTile(tileIdx);
    } else {
      triggerSafeTile(tileIdx);
    }
  }

  // ========================================================================
  // 7. TILE OUTCOMES & DEFUSAL SPINNER
  // ========================================================================

  function triggerSafeTile(tileIdx) {
    const heat = getProximityHeat(tileIdx);
    gameState.tileHeatStamps[tileIdx] = heat.emoji;
    renderBoard();
    advanceTurn();
  }

  function triggerDecoyTile(tileIdx) {
    // Decoy bonus (+1 bonus point, so +2 total)
    gameState.teamScores[gameState.currentTeamIdx] += 1;
    updateScoreboard();
    renderBoard();
    alert(`🧨 DECOY BOMB TRIGGERED!\n\n${gameState.teamNames[gameState.currentTeamIdx]} found a decoy bomb! You earn +1 BONUS point (+2 total) and are safe from the blast!`);
    advanceTurn();
  }

  function triggerBombSpinner() {
    el.spinnerResultBox.classList.add("hidden");
    el.spinnerContinueBtn.classList.add("hidden");
    el.spinnerDial.classList.remove("spinning");

    el.spinnerTitle.textContent = "💣 REAL BOMB ENCOUNTERED!";
    el.spinnerDesc.textContent = `${gameState.teamNames[gameState.currentTeamIdx]} found the bomb! Spinning for defusal (${gameState.defuseRate}% chance)...`;
    el.spinnerModal.classList.remove("hidden");

    // Start Spin
    setTimeout(() => {
      el.spinnerDial.classList.add("spinning");
    }, 100);

    setTimeout(() => {
      const roll = Math.random() * 100;
      const isDefused = (roll <= gameState.defuseRate);

      el.spinnerResultBox.classList.remove("hidden");
      el.spinnerContinueBtn.classList.remove("hidden");

      if (isDefused) {
        gameState.teamScores[gameState.currentTeamIdx] += 2; // +3 pts total (+1 for answering + 2 for defusing)
        updateScoreboard();

        el.spinnerResultBox.className = "status-box success";
        el.spinnerResultBox.innerHTML = `🎉 <strong>BOMB SUCCESSFULLY DEFUSED!</strong><br>${gameState.teamNames[gameState.currentTeamIdx]} earns +2 BONUS points (+3 total) and wins the round!`;

        el.spinnerContinueBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderBoard();
          endGame();
        };
      } else {
        el.spinnerResultBox.className = "status-box error";
        el.spinnerResultBox.innerHTML = `💥 <strong>DEFUSAL FAILED!</strong><br>The bomb detonated and relocated to a new hidden tile! <strong>All proximity heat sensors have been wiped!</strong>`;

        el.spinnerContinueBtn.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          relocateBomb();
          renderBoard();
          advanceTurn();
        };
      }
    }, 2100);
  }

  function relocateBomb() {
    // Find unrevealed, non-decoy tiles
    const candidates = [];
    for (let i = 0; i < gameState.tileCount; i++) {
      if (!gameState.revealedTiles[i] && !gameState.decoyIndices.includes(i)) {
        candidates.push(i);
      }
    }

    if (candidates.length > 0) {
      const newBombIdx = candidates[Math.floor(Math.random() * candidates.length)];
      gameState.bombIndex = newBombIdx;
    }

    // Wipe all heat sensor stamps from revealed safe tiles
    gameState.tileHeatStamps.fill(null);
  }

  function advanceTurn() {
    // Check if board is exhausted
    const allRevealed = gameState.revealedTiles.every(r => r === true);
    if (allRevealed) {
      endGame();
      return;
    }

    gameState.currentTeamIdx = (gameState.currentTeamIdx + 1) % gameState.teamCount;
    updateScoreboard();
    updateTurnBanner();
  }

  function endGame() {
    clearInterval(gameState.activeTimer);
    el.gameoverRankings.innerHTML = "";

    // Sort teams by score
    const standings = gameState.teamNames.map((name, idx) => ({
      name,
      score: gameState.teamScores[idx]
    })).sort((a, b) => b.score - a.score);

    standings.forEach((st, idx) => {
      const item = document.createElement("div");
      item.className = `ranking-item ${idx === 0 ? "winner" : ""}`;
      item.innerHTML = `
        <span>${idx === 0 ? "🏆" : `#${idx + 1}`} ${st.name}</span>
        <span>${st.score} pts</span>
      `;
      el.gameoverRankings.appendChild(item);
    });

    el.gameoverModal.classList.remove("hidden");
  }

  // Run initialization
  init();
});
