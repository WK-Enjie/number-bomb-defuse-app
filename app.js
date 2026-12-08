den");
      el.gameScreen.classList.add("hidden");
      el.setupScreen.classList.remove("hidden");
    });
  }

  // ========================================================================
  // 2. QUESTION LOADER & ANSWER KEY RESOLVER
  // ========================================================================

  function setStatus(htmlMsg, type = "info") {
    el.loaderStatus.className = `status-banner status-${type}`;
    el.loaderStatus.innerHTML = htmlMsg;
  }

  function resolveAnswerIndex(q, options, qIdx) {
    const raw = q.correctIndex !== undefined ? q.correctIndex
              : q.answer !== undefined ? q.answer
              : q.correctAnswer !== undefined ? q.correctAnswer
              : q.correct_index !== undefined ? q.correct_index
              : undefined;

    if (raw === undefined || raw === null) {
      throw new Error(`Question ${qIdx + 1} is missing a correct answer field.`);
    }

    // Number index (0-based)
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < options.length) {
      return raw;
    }

    // String number "0", "1", "2"
    if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
      const parsed = parseInt(raw.trim(), 10);
      if (parsed >= 0 && parsed < options.length) return parsed;
    }

    // Letter "A", "B", "C", "D"
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (/^[A-Za-z]$/.test(trimmed)) {
        const letterIdx = trimmed.toUpperCase().charCodeAt(0) - 65;
        if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
      }
      // Exact string match against options
      const matchIdx = options.findIndex(opt => String(opt).trim() === trimmed);
      if (matchIdx !== -1) return matchIdx;
    }

    throw new Error(`Question ${qIdx + 1} has an invalid answer key: "${raw}".`);
  }

  function processBankJSON(data, sourceName) {
    if (!data || !Array.isArray(data.questions)) {
      throw new Error("Invalid JSON: Root must contain a 'questions' array.");
    }

    const validated = [];
    data.questions.forEach((q, idx) => {
      if (!q.question || !Array.isArray(q.options) || q.options.length < 2) {
        throw new Error(`Question ${idx + 1} is malformed (must have 'question' text and at least 2 'options').`);
      }
      const correctIdx = resolveAnswerIndex(q, q.options, idx);
      validated.push({
        question: q.question,
        options: q.options,
        correctIndex: correctIdx,
        explanation: q.explanation || "No explanation provided."
      });
    });

    if (validated.length < 16) {
      throw new Error(`Loaded ${validated.length} questions. At least 16 questions are required to start.`);
    }

    questionPool = validated;
    bankMeta.topic = data.topic || "Science & Math";
    bankMeta.level = data.level || "Classroom";

    // Update Badges
    el.badgeTopic.textContent = bankMeta.topic;
    el.badgeLevel.textContent = bankMeta.level;
    el.badgeCount.textContent = `${questionPool.length} Questions`;
    el.badgeBar.classList.remove("hidden");

    // Enable Game Start
    const maxAllowed = Math.min(25, questionPool.length);
    el.tileSlider.max = maxAllowed;
    el.tileSlider.value = Math.min(16, maxAllowed);
    el.tileSliderDisplay.textContent = el.tileSlider.value;
    el.tileSlider.disabled = false;
    el.btnStartGame.disabled = false;

    setStatus(`✅ Successfully loaded <strong>${questionPool.length} questions</strong> from <em>${sourceName}</em>.<br>Topic: <strong>${bankMeta.topic}</strong> (${bankMeta.level})`, "success");
  }

  async function fetchQuestionBank(filename) {
    setStatus("⏳ Fetching question bank...", "info");
    el.btnStartGame.disabled = true;

    const clean = filename.trim().replace(/^(\.\/|\/)/, "");
    const baseName = clean.endsWith(".json") ? clean : clean + ".json";

    // Try relative candidates
    const candidates = [
      `./questions/${baseName.replace(/^questions\//, "")}`,
      `questions/${baseName.replace(/^questions\//, "")}`,
      `./${baseName}`
    ];

    let lastError = null;
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          processBankJSON(data, url);
          return;
        }
      } catch (err) {
        lastError = err;
      }
    }

    console.error("Fetch failure:", lastError);
    setStatus(`❌ Could not load <strong>${clean}</strong>.<br><small>If testing locally or offline, drag and drop the JSON file into the upload box below.</small>`, "error");
    el.btnStartGame.disabled = true;
  }

  function parseLocalFile(file) {
    setStatus(`⏳ Reading file: ${file.name}...`, "info");
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        processBankJSON(data, file.name);
      } catch (err) {
        setStatus(`❌ Error reading JSON: ${err.message}`, "error");
        el.btnStartGame.disabled = true;
      }
    };
    reader.onerror = () => {
      setStatus("❌ Failed to read local file.", "error");
    };
    reader.readAsText(file);
  }

  // ========================================================================
  // 3. MATH & SCIENCE TEXT FORMATTER
  // ========================================================================

  function escapeHTML(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    // 1. Protect currency ($7.80)
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, (m) => {
      currencies.push(m);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    // 2. Strip LaTeX dollar delimiters
    text = text.replace(/\$([^$\n]+)\$/g, "$1");

    // 3. Escape HTML
    text = escapeHTML(text);

    // 4. Reaction arrows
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

    // 7. Simple Fraction: 3/4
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
  // 4. GAME INITIALIZATION & BOARD LOGIC
  // ========================================================================

  function renderTeamInputs(count) {
    el.teamInputsGrid.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const input = document.createElement("input");
      input.type = "text";
      input.className = "form-control";
      input.placeholder = `Team ${i}`;
      input.value = `Team ${i}`;
      el.teamInputsGrid.appendChild(input);
    }
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startGame() {
    const inputs = el.teamInputsGrid.querySelectorAll("input");
    game.teams = Array.from(inputs).map((inp, idx) => inp.value.trim() || `Team ${idx + 1}`);
    game.scores = new Array(game.teams.length).fill(0);
    game.activeTeamIdx = 0;

    game.tileCount = parseInt(el.tileSlider.value, 10);
    game.decoyCount = parseInt(el.decoySelect.value, 10);
    game.defuseChance = parseInt(el.defuseRateSelect.value, 10);
    game.timerSeconds = parseInt(el.timerSelect.value, 10);

    // Distribute bomb and decoys
    const tileIndices = shuffle(Array.from({ length: game.tileCount }, (_, i) => i));
    game.bombIndex = tileIndices[0];
    game.decoyIndices = tileIndices.slice(1, 1 + game.decoyCount);

    game.revealedMap = new Array(game.tileCount).fill(false);
    game.heatStamps = new Array(game.tileCount).fill(null);

    // Shuffle and assign questions
    const shuffledQuestions = shuffle(questionPool);
    game.assignedQuestions = shuffledQuestions.slice(0, game.tileCount);

    renderBoard();
    updateScoreboard();
    updateTurnBanner();

    el.setupScreen.classList.add("hidden");
    el.gameScreen.classList.remove("hidden");
  }

  function renderBoard() {
    el.boardGrid.innerHTML = "";
    el.boardGrid.className = `tile-grid grid-${game.tileCount <= 16 ? 16 : (game.tileCount <= 20 ? 20 : 25)}`;

    for (let i = 0; i < game.tileCount; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-btn";
      btn.dataset.index = i;

      if (!game.revealedMap[i]) {
        btn.textContent = i + 1;
        btn.addEventListener("click", () => handleTileClick(i));
      } else {
        btn.disabled = true;
        if (i === game.bombIndex) {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = "💣";
        } else if (game.decoyIndices.includes(i)) {
          btn.classList.add("revealed-decoy");
          btn.innerHTML = "🧨";
        } else {
          btn.classList.add("revealed-safe");
          const stamp = game.heatStamps[i] || "✅";
          btn.innerHTML = `<span>✅</span><span class="tile-heat-stamp">${stamp}</span>`;
        }
      }

      el.boardGrid.appendChild(btn);
    }
  }

  function updateScoreboard() {
    el.scoreboard.innerHTML = "";
    game.teams.forEach((name, idx) => {
      const card = document.createElement("div");
      card.className = `team-badge-card ${idx === game.activeTeamIdx ? "active-turn" : ""}`;
      card.innerHTML = `
        <div class="team-badge-name" title="${name}">${name}</div>
        <div class="team-badge-score">${game.scores[idx]} pts</div>
      `;
      el.scoreboard.appendChild(card);
    });
  }

  function updateTurnBanner() {
    el.activeTeamName.textContent = game.teams[game.activeTeamIdx];
  }

  // ========================================================================
  // 5. PROXIMITY HEAT SENSOR
  // ========================================================================

  function calculateHeat(tileIdx) {
    const cols = (game.tileCount === 16) ? 4 : 5;
    const r1 = Math.floor(tileIdx / cols);
    const c1 = tileIdx % cols;
    const r2 = Math.floor(game.bombIndex / cols);
    const c2 = game.bombIndex % cols;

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
  // 6. QUESTION & ANSWER FLOW (TWO-STEP SUBMIT)
  // ========================================================================

  function handleTileClick(tileIdx) {
    game.currentTileIdx = tileIdx;
    game.activeQuestion = game.assignedQuestions[tileIdx];
    game.selectedOptionIdx = null;
    game.answered = false;

    el.modalTileTag.textContent = `Tile #${tileIdx + 1} Question`;
    el.modalQuestionBody.innerHTML = formatScienceText(game.activeQuestion.question);
    el.modalExplanationCard.classList.add("hidden");
    el.modalExplanationContent.innerHTML = "";
    el.btnSubmitAnswer.disabled = true;
    el.btnSubmitAnswer.classList.remove("hidden");
    el.btnContinueTurn.classList.add("hidden");

    // Options
    el.modalOptionsList.innerHTML = "";
    const letters = ["A", "B", "C", "D", "E", "F"];
    game.activeQuestion.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `
        <span class="opt-prefix">${letters[idx] || idx + 1}</span>
        <span class="opt-text">${formatScienceText(optText)}</span>
      `;
      btn.addEventListener("click", () => selectOption(idx));
      el.modalOptionsList.appendChild(btn);
    });

    startTurnTimer();
    el.questionModal.classList.remove("hidden");
  }

  function startTurnTimer() {
    clearInterval(game.activeTimerInterval);
    if (game.timerSeconds <= 0) {
      el.modalTimerPill.classList.add("hidden");
      el.turnTimerDisplay.classList.add("hidden");
      return;
    }

    game.timeRemaining = game.timerSeconds;
    el.timerCount.textContent = game.timeRemaining;
    el.modalTimerPill.textContent = `${game.timeRemaining}s`;
    el.modalTimerPill.classList.remove("hidden");
    el.turnTimerDisplay.classList.remove("hidden");

    game.activeTimerInterval = setInterval(() => {
      game.timeRemaining--;
      el.timerCount.textContent = game.timeRemaining;
      el.modalTimerPill.textContent = `${game.timeRemaining}s`;

      if (game.timeRemaining <= 0) {
        clearInterval(game.activeTimerInterval);
        handleTimerExpired();
      }
    }, 1000);
  }

  function selectOption(idx) {
    if (game.answered) return;
    game.selectedOptionIdx = idx;

    const optButtons = el.modalOptionsList.querySelectorAll(".option-btn");
    optButtons.forEach((b, i) => {
      if (i === idx) b.classList.add("selected");
      else b.classList.remove("selected");
    });

    el.btnSubmitAnswer.disabled = false;
  }

  function submitAnswer() {
    if (game.selectedOptionIdx === null || game.answered) return;
    clearInterval(game.activeTimerInterval);
    game.answered = true;

    const correctIdx = game.activeQuestion.correctIndex;
    const isCorrect = (game.selectedOptionIdx === correctIdx);
    const optButtons = el.modalOptionsList.querySelectorAll(".option-btn");

    optButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === correctIdx) {
        btn.classList.add("correct");
      } else if (idx === game.selectedOptionIdx && !isCorrect) {
        btn.classList.add("incorrect");
      }
    });

    el.modalExplanationContent.innerHTML = formatScienceText(game.activeQuestion.explanation);
    el.modalExplanationCard.classList.remove("hidden");

    el.btnSubmitAnswer.classList.add("hidden");
    el.btnContinueTurn.classList.remove("hidden");

    if (isCorrect) {
      game.scores[game.activeTeamIdx] += 1;
      updateScoreboard();
    }
  }

  function handleTimerExpired() {
    if (game.answered) return;
    game.answered = true;

    const correctIdx = game.activeQuestion.correctIndex;
    const optButtons = el.modalOptionsList.querySelectorAll(".option-btn");
    optButtons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === correctIdx) btn.classList.add("correct");
    });

    el.modalExplanationContent.innerHTML = "<strong>⏰ Time expired!</strong><br>" + formatScienceText(game.activeQuestion.explanation);
    el.modalExplanationCard.classList.remove("hidden");

    el.btnSubmitAnswer.classList.add("hidden");
    el.btnContinueTurn.classList.remove("hidden");
  }

  function continueAfterQuestion() {
    el.questionModal.classList.add("hidden");
    const tileIdx = game.currentTileIdx;
    game.revealedMap[tileIdx] = true;

    if (tileIdx === game.bombIndex) {
      triggerBombEncounter();
    } else if (game.decoyIndices.includes(tileIdx)) {
      triggerDecoyEncounter(tileIdx);
    } else {
      triggerSafeEncounter(tileIdx);
    }
  }

  // ========================================================================
  // 7. TILE OUTCOMES & SPINNER
  // ========================================================================

  function triggerSafeEncounter(tileIdx) {
    const heat = calculateHeat(tileIdx);
    game.heatStamps[tileIdx] = heat.emoji;
    renderBoard();
    advanceTurn();
  }

  function triggerDecoyEncounter(tileIdx) {
    game.scores[game.activeTeamIdx] += 1; // +1 decoy bonus (+2 total)
    updateScoreboard();
    renderBoard();
    alert(`🧨 DECOY BOMB TRIGGERED!\n\n${game.teams[game.activeTeamIdx]} discovered a decoy bomb! You earn +1 BONUS point (+2 total) and are safe from the blast!`);
    advanceTurn();
  }

  function triggerBombEncounter() {
    el.spinnerOutcomeBox.classList.add("hidden");
    el.btnSpinnerProceed.classList.add("hidden");
    el.spinnerWheel.classList.remove("spinning");

    el.spinnerTitle.textContent = "💣 REAL BOMB ENCOUNTERED!";
    el.spinnerSubtitle.textContent = `${game.teams[game.activeTeamIdx]} found the bomb! Spinning for defusal (${game.defuseChance}% chance)...`;
    el.spinnerModal.classList.remove("hidden");

    setTimeout(() => {
      el.spinnerWheel.classList.add("spinning");
    }, 100);

    setTimeout(() => {
      const roll = Math.random() * 100;
      const defused = (roll <= game.defuseChance);

      el.spinnerOutcomeBox.classList.remove("hidden");
      el.btnSpinnerProceed.classList.remove("hidden");

      if (defused) {
        game.scores[game.activeTeamIdx] += 2; // +3 total
        updateScoreboard();

        el.spinnerOutcomeBox.className = "status-banner status-success";
        el.spinnerOutcomeBox.innerHTML = `🎉 <strong>BOMB SUCCESSFULLY DEFUSED!</strong><br>${game.teams[game.activeTeamIdx]} earns +2 BONUS points (+3 total) and wins the round!`;

        el.btnSpinnerProceed.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          renderBoard();
          finishGame();
        };
      } else {
        el.spinnerOutcomeBox.className = "status-banner status-error";
        el.spinnerOutcomeBox.innerHTML = `💥 <strong>DEFUSAL FAILED!</strong><br>The bomb detonated and relocated to a new hidden tile! <strong>All proximity heat sensors have been wiped!</strong>`;

        el.btnSpinnerProceed.onclick = () => {
          el.spinnerModal.classList.add("hidden");
          relocateBomb();
          renderBoard();
          advanceTurn();
        };
      }
    }, 2100);
  }

  function relocateBomb() {
    const candidates = [];
    for (let i = 0; i < game.tileCount; i++) {
      if (!game.revealedMap[i] && !game.decoyIndices.includes(i)) {
        candidates.push(i);
      }
    }

    if (candidates.length > 0) {
      game.bombIndex = candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Wipe all proximity stamps
    game.heatStamps.fill(null);
  }

  function advanceTurn() {
    const allRevealed = game.revealedMap.every(r => r === true);
    if (allRevealed) {
      finishGame();
      return;
    }

    game.activeTeamIdx = (game.activeTeamIdx + 1) % game.teams.length;
    updateScoreboard();
    updateTurnBanner();
  }

  function finishGame() {
    clearInterval(game.activeTimerInterval);
    el.rankingsContainer.innerHTML = "";

    const standings = game.teams.map((name, idx) => ({
      name,
      score: game.scores[idx]
    })).sort((a, b) => b.score - a.score);

    standings.forEach((team, idx) => {
      const row = document.createElement("div");
      row.className = `rank-row ${idx === 0 ? "winner" : ""}`;
      row.innerHTML = `
        <span>${idx === 0 ? "🏆" : `#${idx + 1}`} ${team.name}</span>
        <span>${team.score} pts</span>
      `;
      el.rankingsContainer.appendChild(row);
    });

    el.gameoverModal.classList.remove("hidden");
  }

  // Start app
  init();
});
