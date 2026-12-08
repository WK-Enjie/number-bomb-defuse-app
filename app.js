
        return;
      }
      fetchQuestionBank(val);
    });

    // Direct JSON upload
    el.fileUploadInput.addEventListener("change", function (e) {
      const file = e.target.files[0];
      if (file) parseLocalFile(file);
    });

    // 2 or 3 Teams change
    el.teamSelect.addEventListener("change", function (e) {
      renderTeamInputs(parseInt(e.target.value, 10));
    });

    // Slider display
    el.tileSlider.addEventListener("input", function (e) {
      el.tileSliderDisplay.textContent = e.target.value;
    });

    // Start / Quit
    el.btnStartGame.addEventListener("click", startGame);
    el.btnQuitGame.addEventListener("click", function () {
      if (confirm("End current game and return to setup?")) {
        clearInterval(game.activeTimerInterval);
        el.gameScreen.classList.add("hidden");
        el.setupScreen.classList.remove("hidden");
      }
    });

    // Question Modal
    el.btnSubmitAnswer.addEventListener("click", submitAnswer);
    el.btnContinueTurn.addEventListener("click", continueAfterQuestion);

    // Play Again
    el.btnPlayAgain.addEventListener("click", function () {
      el.gameoverModal.classList.add("hidden");
      el.gameScreen.classList.add("hidden");
      el.setupScreen.classList.remove("hidden");
    });
  }

  function setStatus(htmlMsg, type) {
    if (!el.loaderStatus) return;
    el.loaderStatus.className = "status-banner status-" + (type || "info");
    el.loaderStatus.innerHTML = htmlMsg;
  }

  function resolveAnswerIndex(q, options, qIdx) {
    const raw = q.correctIndex !== undefined ? q.correctIndex
              : q.answer !== undefined ? q.answer
              : q.correctAnswer !== undefined ? q.correctAnswer
              : q.correct_index !== undefined ? q.correct_index
              : undefined;

    if (raw === undefined || raw === null) {
      throw new Error("Question " + (qIdx + 1) + " is missing 'correctIndex' or 'answer'.");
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
      const matchIdx = options.findIndex(function (opt) {
        return String(opt).trim() === trimmed;
      });
      if (matchIdx !== -1) return matchIdx;
    }

    throw new Error("Question " + (qIdx + 1) + " has an invalid answer: " + raw);
  }

  function processBankJSON(data, sourceLabel) {
    if (!data || !Array.isArray(data.questions)) {
      throw new Error("JSON must contain a root 'questions' array.");
    }

    const validated = [];
    data.questions.forEach(function (q, idx) {
      if (!q.question || !Array.isArray(q.options) || q.options.length < 2) {
        throw new Error("Question " + (idx + 1) + " must have 'question' and at least 2 'options'.");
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
      throw new Error("Loaded " + validated.length + " questions. Minimum 16 questions required to play.");
    }

    questionPool = validated;
    bankMeta.topic = data.topic || "Science & Math";
    bankMeta.level = data.level || "Classroom";

    el.badgeTopic.textContent = bankMeta.topic;
    el.badgeLevel.textContent = bankMeta.level;
    el.badgeCount.textContent = questionPool.length + " Questions";
    el.badgeBar.classList.remove("hidden");

    const maxAllowed = Math.min(25, questionPool.length);
    el.tileSlider.max = maxAllowed;
    el.tileSlider.value = Math.min(16, maxAllowed);
    el.tileSliderDisplay.textContent = el.tileSlider.value;
    el.tileSlider.disabled = false;
    el.btnStartGame.disabled = false;

    setStatus(
      "✅ Loaded <strong>" + questionPool.length + " questions</strong> from <code>" + sourceLabel + "</code>.<br>" +
      "Topic: <strong>" + bankMeta.topic + "</strong> (" + bankMeta.level + ")",
      "success"
    );
  }

  async function fetchQuestionBank(rawInput) {
    el.btnLoadFilename.disabled = true;
    el.btnLoadFilename.textContent = "Loading...";
    el.btnStartGame.disabled = true;

    setStatus("⏳ Fetching question bank...", "info");

    let clean = String(rawInput || "").trim().replace(/^(\.\/|\/)+/, "");
    if (!clean.endsWith(".json")) {
      clean += ".json";
    }
    const fileOnly = clean.replace(/^questions\//, "");

    const urlsToTry = [
      "questions/" + fileOnly,
      "./questions/" + fileOnly,
      clean,
      "https://wk-enjie.github.io/number-bomb-defuse-app/questions/" + fileOnly,
      "https://raw.githubusercontent.com/wk-enjie/number-bomb-defuse-app/main/questions/" + fileOnly
    ];

    let lastErr = null;

    for (let i = 0; i < urlsToTry.length; i++) {
      const url = urlsToTry[i];
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (response.ok) {
          const text = await response.text();
          const data = JSON.parse(text);
          processBankJSON(data, fileOnly);
          el.btnLoadFilename.disabled = false;
          el.btnLoadFilename.textContent = "Load";
          return;
        } else {
          lastErr = new Error("HTTP " + response.status + " from " + url);
        }
      } catch (err) {
        lastErr = err;
      }
    }

    el.btnLoadFilename.disabled = false;
    el.btnLoadFilename.textContent = "Load";

    let note = "";
    if (window.location.protocol === "file:") {
      note = "<br><br>⚠️ <strong>Running via file:///</strong>: Browsers block fetch requests on local desktop files. Please use the <strong>Upload Local JSON File</strong> option above.";
    }

    setStatus(
      "❌ Could not load <code>" + fileOnly + "</code> (" + (lastErr ? lastErr.message : "Not found") + ").<br>" +
      "Verify that <code>questions/" + fileOnly + "</code> is committed to GitHub, or use <strong>Upload Local JSON File</strong>." + note,
      "error"
    );
  }

  function parseLocalFile(file) {
    setStatus("⏳ Reading <code>" + file.name + "</code>...", "info");
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const data = JSON.parse(e.target.result);
        processBankJSON(data, file.name);
      } catch (err) {
        setStatus("❌ Error parsing JSON: " + err.message, "error");
        el.btnStartGame.disabled = true;
      }
    };
    reader.onerror = function () {
      setStatus("❌ Failed to read file.", "error");
    };
    reader.readAsText(file);
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, function (match) {
      currencies.push(match);
      return "###CURRENCY_" + (currencies.length - 1) + "###";
    });

    text = text.replace(/\$([^$\n]+)\$/g, "$1");
    text = escapeHTML(text);

    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");

    text = text.replace(/mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g, function (_, w, n, d) {
      return '<span class="mixed-number">' + w + '<span class="fraction"><span class="num">' + n + '</span><span class="den">' + d + '</span></span></span>';
    });

    text = text.replace(/\\?frac\{([^{}]+)\}\{([^{}]+)\}/g, function (_, n, d) {
      return '<span class="fraction"><span class="num">' + n + '</span><span class="den">' + d + '</span></span>';
    });

    text = text.replace(/(^|[^\w])(\d+)\/(\d+)(?=[^\w]|$)/g, function (_, prefix, n, d) {
      return prefix + '<span class="fraction"><span class="num">' + n + '</span><span class="den">' + d + '</span></span>';
    });

    text = text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    text = text.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    text = text.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
    text = text.replace(/\^([a-zA-Z])/g, "<sup>$1</sup>");

    text = text.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    text = text.replace(/_([a-zA-Z0-9])/g, "<sub>$1</sub>");

    text = text.replace(/###CURRENCY_(\d+)###/g, function (_, i) {
      return currencies[Number(i)];
    });

    return text;
  }

  function renderTeamInputs(countRaw) {
    const count = (countRaw === 2 || countRaw === "2") ? 2 : 3;
    el.teamInputsGrid.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "form-control";
      inp.placeholder = "Team " + i;
      inp.value = "Team " + i;
      el.teamInputsGrid.appendChild(inp);
    }
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function startGame() {
    if (questionPool.length < 16) return;

    const inputs = el.teamInputsGrid.querySelectorAll("input");
    game.teams = Array.from(inputs).map(function (inp, idx) {
      return inp.value.trim() || ("Team " + (idx + 1));
    });
    game.scores = new Array(game.teams.length).fill(0);
    game.activeTeamIdx = 0;

    game.tileCount = parseInt(el.tileSlider.value, 10);
    game.decoyCount = parseInt(el.decoySelect.value, 10);
    game.defuseChance = parseInt(el.defuseRateSelect.value, 10);
    game.timerSeconds = parseInt(el.timerSelect.value, 10);

    const indices = [];
    for (let i = 0; i < game.tileCount; i++) indices.push(i);
    const shuffledIndices = shuffle(indices);

    game.bombIndex = shuffledIndices[0];
    game.decoyIndices = shuffledIndices.slice(1, 1 + game.decoyCount);

    game.revealedMap = new Array(game.tileCount).fill(false);
    game.heatStamps = new Array(game.tileCount).fill(null);
    game.assignedQuestions = shuffle(questionPool).slice(0, game.tileCount);

    renderBoard();
    updateScoreboard();
    updateTurnBanner();

    el.setupScreen.classList.add("hidden");
    el.gameScreen.classList.remove("hidden");
  }

  function renderBoard() {
    el.boardGrid.innerHTML = "";
    const gridClass = game.tileCount <= 16 ? "grid-16" : (game.tileCount <= 20 ? "grid-20" : "grid-25");
    el.boardGrid.className = "tile-grid " + gridClass;

    for (let i = 0; i < game.tileCount; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-btn";

      if (!game.revealedMap[i]) {
        btn.textContent = i + 1;
        (function (idx) {
          btn.addEventListener("click", function () {
            openTileQuestion(idx);
          });
        })(i);
      } else {
        btn.disabled = true;
        if (i === game.bombIndex) {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = "💣";
        } else if (game.decoyIndices.indexOf(i) !== -1) {
          btn.classList.add("revealed-decoy");
          btn.innerHTML = "🧨";
        } else {
          btn.classList.add("revealed-safe");
          const stamp = game.heatStamps[i] || "✅";
          btn.innerHTML = "<span>✅</span><span class='tile-heat-stamp'>" + stamp + "</span>";
        }
      }

      el.boardGrid.appendChild(btn);
    }
  }

  function updateScoreboard() {
    el.scoreboard.innerHTML = "";
    game.teams.forEach(function (name, idx) {
      const card = document.createElement("div");
      card.className = "team-badge-card" + (idx === game.activeTeamIdx ? " active-turn" : "");
      card.innerHTML =
        '<div class="team-badge-name">' + escapeHTML(name) + '</div>' +
        '<div class="team-badge-score">' + game.scores[idx] + ' pts</div>';
      el.scoreboard.appendChild(card);
    });
  }

  function updateTurnBanner() {
    el.activeTeamName.textContent = game.teams[game.activeTeamIdx];
  }

  function calculateHeat(tileIdx) {
    const cols = (game.tileCount === 16) ? 4 : 5;
    const r1 = Math.floor(tileIdx / cols);
    const c1 = tileIdx % cols;
    const r2 = Math.floor(game.bombIndex / cols);
    const c2 = game.bombIndex % cols;

    const rowDiff = Math.abs(r1 - r2);
    const colDiff = Math.abs(c1 - c2);
    const dist = Math.sqrt(rowDiff * rowDiff + colDiff * colDiff);

    if (rowDiff <= 1 && colDiff <= 1) return { emoji: "🔥🔥🔥", label: "Scorching Hot!" };
    if (dist <= 2.25) return { emoji: "🔥", label: "Hot!" };
    if (dist <= 3.25) return { emoji: "🙂", label: "Warm" };
    if (dist <= 4.25) return { emoji: "😎", label: "Cool" };
    return { emoji: "🥶", label: "Freezing Cold" };
  }

  function openTileQuestion(tileIdx) {
    game.currentTileIdx = tileIdx;
    game.activeQuestion = game.assignedQuestions[tileIdx];
    game.selectedOptionIdx = null;
    game.answered = false;

    el.modalTileTag.textContent = "Tile #" + (tileIdx + 1) + " — " + game.teams[game.activeTeamIdx];
    el.modalQuestionBody.innerHTML = formatScienceText(game.activeQuestion.question);
    el.modalExplanationCard.classList.add("hidden");
    el.modalExplanationContent.innerHTML = "";

    el.btnSubmitAnswer.disabled = true;
    el.btnSubmitAnswer.classList.remove("hidden");
    el.btnContinueTurn.classList.add("hidden");

    el.modalOptionsList.innerHTML = "";
    const letters = ["A", "B", "C", "D", "E", "F"];

    game.activeQuestion.options.forEach(function (optText, idx) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML =
        '<span class="opt-prefix">' + (letters[idx] || (idx + 1)) + '</span>' +
        '<span>' + formatScienceText(optText) + '</span>';
      btn.addEventListener("click", function () {
        selectOption(idx);
      });
      el.modalOptionsList.appendChild(btn);
    });

    startTurnTimer();
    el.questionModal.classList.remove("hidden");
  }

  function selectOption(idx) {
    if (game.answered) return;
    game.selectedOptionIdx = idx;

    const buttons = el.modalOptionsList.querySelectorAll(".option-btn");
    buttons.forEach(function (btn, i) {
      if (i === idx) btn.classList.add("selected");
      else btn.classList.remove("selected");
    });

    el.btnSubmitAnswer.disabled = false;
  }

  function submitAnswer() {
    if (game.selectedOptionIdx === null || game.answered) return;
    clearInterval(game.activeTimerInterval);
    game.answered = true;

    const correctIdx = game.activeQuestion.correctIndex;
    const isCorrect = (game.selectedOptionIdx === correctIdx);
    const buttons = el.modalOptionsList.querySelectorAll(".option-btn");

    buttons.forEach(function (btn, idx) {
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

  function startTurnTimer() {
    clearInterval(game.activeTimerInterval);
    if (game.timerSeconds <= 0) {
      el.modalTimerPill.classList.add("hidden");
      el.turnTimerDisplay.classList.add("hidden");
      return;
    }

    game.timeRemaining = game.timerSeconds;
    el.timerCount.textContent = game.timeRemaining;
    el.modalTimerPill.textContent = game.timeRemaining + "s";
    el.modalTimerPill.classList.remove("hidden");
    el.turnTimerDisplay.classList.remove("hidden");

    game.activeTimerInterval = setInterval(function () {
      game.timeRemaining--;
      el.timerCount.textContent = game.timeRemaining;
      el.modalTimerPill.textContent = game.timeRemaining + "s";

      if (game.timeRemaining <= 0) {
        clearInterval(game.activeTimerInterval);
        handleTimerExpired();
      }
    }, 1000);
  }

  function handleTimerExpired() {
    if (game.answered) return;
    game.answered = true;

    const correctIdx = game.activeQuestion.correctIndex;
    const buttons = el.modalOptionsList.querySelectorAll(".option-btn");
    buttons.forEach(function (btn, idx) {
      btn.disabled = true;
      if (idx === correctIdx) btn.classList.add("correct");
    });

    el.modalExplanationContent.innerHTML =
      "<strong>⏰ Time is up!</strong><br>" + formatScienceText(game.activeQuestion.explanation);
    el.modalExplanationCard.classList.remove("hidden");

    el.btnSubmitAnswer.classList.add("hidden");
    el.btnContinueTurn.classList.remove("hidden");
  }

  function continueAfterQuestion() {
    el.questionModal.classList.add("hidden");
    const tileIdx = game.currentTileIdx;
    game.revealedMap[tileIdx] = true;

    if (tileIdx === game.bombIndex) {
      triggerBombSpinner();
    } else if (game.decoyIndices.indexOf(tileIdx) !== -1) {
      triggerDecoyOutcome();
    } else {
      triggerSafeOutcome(tileIdx);
    }
  }

  function triggerSafeOutcome(tileIdx) {
    const heat = calculateHeat(tileIdx);
    game.heatStamps[tileIdx] = heat.emoji;
    renderBoard();
    advanceTurn();
  }

  function triggerDecoyOutcome() {
    game.scores[game.activeTeamIdx] += 1;
    updateScoreboard();
    renderBoard();
    alert("🧨 DECOY BOMB!\n\n" + game.teams[game.activeTeamIdx] + " found a Decoy Bomb! +1 Bonus Point awarded (+2 total)!");
    advanceTurn();
  }

  function triggerBombSpinner() {
    el.spinnerOutcomeBox.classList.add("hidden");
    el.btnSpinnerProceed.classList.add("hidden");
    el.spinnerWheel.classList.remove("spinning");

    el.spinnerTitle.textContent = "💣 REAL BOMB ENCOUNTERED!";
    el.spinnerSubtitle.textContent =
      game.teams[game.activeTeamIdx] + " found the bomb! Spinning for defusal (" + game.defuseChance + "% chance)...";
    el.spinnerModal.classList.remove("hidden");

    setTimeout(function () {
      el.spinnerWheel.classList.add("spinning");
    }, 80);

    setTimeout(function () {
      const roll = Math.random() * 100;
      const defused = (roll <= game.defuseChance);

      el.spinnerOutcomeBox.classList.remove("hidden");
      el.btnSpinnerProceed.classList.remove("hidden");

      if (defused) {
        game.scores[game.activeTeamIdx] += 2;
        updateScoreboard();

        el.spinnerOutcomeBox.className = "status-banner status-success";
        el.spinnerOutcomeBox.innerHTML =
          "🎉 <strong>BOMB DEFUSED!</strong><br>" +
          game.teams[game.activeTeamIdx] + " earns +2 Defusal Bonus Points (+3 total) and wins the round!";

        el.btnSpinnerProceed.onclick = function () {
          el.spinnerModal.classList.add("hidden");
          renderBoard();
          finishGame();
        };
      } else {
        el.spinnerOutcomeBox.className = "status-banner status-error";
        el.spinnerOutcomeBox.innerHTML =
          "💥 <strong>DEFUSAL FAILED!</strong><br>" +
          "The bomb relocated to a new hidden tile! <strong>All proximity heat sensors have been wiped!</strong>";

        el.btnSpinnerProceed.onclick = function () {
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
      if (!game.revealedMap[i] && game.decoyIndices.indexOf(i) === -1) {
        candidates.push(i);
      }
    }
    if (candidates.length > 0) {
      game.bombIndex = candidates[Math.floor(Math.random() * candidates.length)];
    }
    game.heatStamps.fill(null);
  }

  function advanceTurn() {
    const allRevealed = game.revealedMap.every(function (v) { return v === true; });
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

    const standings = game.teams.map(function (name, idx) {
      return { name: name, score: game.scores[idx] };
    }).sort(function (a, b) {
      return b.score - a.score;
    });

    standings.forEach(function (team, idx) {
      const row = document.createElement("div");
      row.className = "rank-row" + (idx === 0 ? " winner" : "");
      row.innerHTML =
        "<span>" + (idx === 0 ? "🏆 " : "#" + (idx + 1) + " ") + escapeHTML(team.name) + "</span>" +
        "<span>" + team.score + " pts</span>";
      el.rankingsContainer.appendChild(row);
    });

    el.gameoverModal.classList.remove("hidden");
  }

  init();
});
```

---

### `questions/s1-emath-algebra-G3-5.json`

```json
{
  "topic": "Linear Equations: Forming and Solving Word Problems",
  "level": "Secondary 1/2 E-Maths",
  "questions": [
    {
      "question": "The sum of three consecutive integers is 102. Find the largest of these integers.",
      "options": ["33", "34", "35", "36"],
      "correctIndex": 2,
      "explanation": "Let the integers be x, x + 1, and x + 2. Then 3x + 3 = 102 -> 3x = 99 -> x = 33. The largest integer is 33 + 2 = 35."
    },
    {
      "question": "The sum of three consecutive odd integers is 81. Find the smallest of these integers.",
      "options": ["23", "25", "27", "29"],
      "correctIndex": 1,
      "explanation": "Let the odd integers be x, x + 2, and x + 4. Then 3x + 6 = 81 -> 3x = 75 -> x = 25."
    },
    {
      "question": "A rectangle has a length that is 5 cm longer than its breadth. If the perimeter of the rectangle is 58 cm, find its breadth.",
      "options": ["12 cm", "13 cm", "17 cm", "24 cm"],
      "correctIndex": 0,
      "explanation": "Let the breadth be x cm. Length = (x + 5) cm. Perimeter: 2(x + x + 5) = 58 -> 2x + 5 = 29 -> 2x = 24 -> x = 12 cm."
    },
    {
      "question": "A father is currently 4 times as old as his son. In 6 years' time, the sum of their ages will be 62 years. How old is the son now?",
      "options": ["8 years old", "10 years old", "12 years old", "14 years old"],
      "correctIndex": 1,
      "explanation": "Let the son's age be x. Father's age = 4x. In 6 years: (x + 6) + (4x + 6) = 62 -> 5x + 12 = 62 -> 5x = 50 -> x = 10."
    },
    {
      "question": "An apple costs $0.80 and a mango costs $1.50. Mrs Tan bought a total of 12 fruits for $13.80. How many mangoes did she buy?",
      "options": ["5", "6", "7", "8"],
      "correctIndex": 1,
      "explanation": "Let the number of mangoes be x. Then apples = 12 - x. 1.50x + 0.80(12 - x) = 13.80 -> 1.50x + 9.60 - 0.80x = 13.80 -> 0.70x = 4.20 -> x = 6."
    },
    {
      "question": "When 15 is subtracted from 4 times a certain number, the result is equal to twice the number plus 9. Find the number.",
      "options": ["8", "10", "12", "14"],
      "correctIndex": 2,
      "explanation": "Let the number be x. 4x - 15 = 2x + 9 -> 2x = 24 -> x = 12."
    },
    {
      "question": "A piece of wire 72 cm long is bent to form a triangle with sides in the ratio 3 : 4 : 5. Find the length of the longest side.",
      "options": ["18 cm", "24 cm", "30 cm", "36 cm"],
      "correctIndex": 2,
      "explanation": "Let the sides be 3x, 4x, and 5x. 3x + 4x + 5x = 72 -> 12x = 72 -> x = 6. Longest side = 5(6) = 30 cm."
    },
    {
      "question": "Sarah has $20 more than Bernard. If Sarah gives Bernard $6, she will have twice as much money as Bernard. How much money did Bernard have at first?",
      "options": ["$2", "$4", "$6", "$8"],
      "correctIndex": 0,
      "explanation": "Let Bernard have $x at first. Sarah has $(x + 20). After giving $6: (x + 20 - 6) = 2(x + 6) -> x + 14 = 2x + 12 -> x = 2."
    },
    {
      "question": "Two-thirds of a number is 14 more than one-fifth of the same number. Find the number.",
      "options": ["25", "30", "35", "45"],
      "correctIndex": 1,
      "explanation": "Let the number be x. 2/3 x - 1/5 x = 14 -> 10/15 x - 3/15 x = 14 -> 7/15 x = 14 -> x = 30."
    },
    {
      "question": "A piggy bank contains an equal number of 20-cent and 50-cent coins. If the total value of the coins is $14.00, how many coins are there altogether?",
      "options": ["20", "30", "40", "50"],
      "correctIndex": 2,
      "explanation": "Let there be x of each coin type. 0.20x + 0.50x = 14.00 -> 0.70x = 14.00 -> x = 20. Total coins = 2x = 40."
    },
    {
      "question": "In an examination, a student scores 4 marks for every correct answer and loses 1 mark for every wrong answer. Ali answered all 25 questions and scored 65 marks. How many questions did he answer correctly?",
      "options": ["16", "17", "18", "19"],
      "correctIndex": 2,
      "explanation": "Let correct answers be x. Wrong answers = 25 - x. 4x - 1(25 - x) = 65 -> 5x - 25 = 65 -> 5x = 90 -> x = 18."
    },
    {
      "question": "The numerator of a fraction is 3 less than its denominator. If 2 is added to both the numerator and the denominator, the resulting fraction is equal to 3/4. Find the original fraction.",
      "options": ["4/7", "5/8", "6/9", "7/10"],
      "correctIndex": 3,
      "explanation": "Let the denominator be x. Numerator = x - 3. (x - 3 + 2)/(x + 2) = 3/4 -> 4(x - 1) = 3(x + 2) -> 4x - 4 = 3x + 6 -> x = 10. Original fraction = 7/10."
    },
    {
      "question": "A motorist travelled at x km/h for 3 hours and then at (x + 15) km/h for 2 hours. If the total distance covered was 330 km, find the value of x.",
      "options": ["50", "55", "60", "65"],
      "correctIndex": 2,
      "explanation": "Total distance: 3x + 2(x + 15) = 330 -> 5x + 30 = 330 -> 5x = 300 -> x = 60."
    },
    {
      "question": "Five notebooks and three pens cost $19.50. Each notebook costs $1.50 more than each pen. Find the cost of one pen.",
      "options": ["$1.20", "$1.50", "$1.80", "$2.00"],
      "correctIndex": 1,
      "explanation": "Let a pen cost $x. Notebook = $(x + 1.50). 5(x + 1.50) + 3x = 19.50 -> 8x + 7.50 = 19.50 -> 8x = 12.00 -> x = 1.50."
    },
    {
      "question": "The sum of the interior angles of a triangle is 180 degrees. If the angles are (2x + 10) degrees, (3x - 20) degrees, and (x + 10) degrees, find the value of x.",
      "options": ["25", "30", "35", "40"],
      "correctIndex": 1,
      "explanation": "(2x + 10) + (3x - 20) + (x + 10) = 180 -> 6x = 180 -> x = 30."
    },
    {
      "question": "A plumber charges a fixed call-out fee of $45 plus $30 for every hour of work. If a customer was billed $165, how many hours did the plumber work?",
      "options": ["3 hours", "3.5 hours", "4 hours", "4.5 hours"],
      "correctIndex": 2,
      "explanation": "Let the number of hours be h. 45 + 30h = 165 -> 30h = 120 -> h = 4."
    },
    {
      "question": "David is 36 years old and his daughter is 8 years old. In how many years' time will David be twice as old as his daughter?",
      "options": ["16 years", "18 years", "20 years", "22 years"],
      "correctIndex": 2,
      "explanation": "Let the number of years be x. 36 + x = 2(8 + x) -> 36 + x = 16 + 2x -> x = 20."
    },
    {
      "question": "When a number is divided by 4 and the result is increased by 7, the answer is 16. Find the number.",
      "options": ["28", "32", "36", "40"],
      "correctIndex": 2,
      "explanation": "Let the number be x. x/4 + 7 = 16 -> x/4 = 9 -> x = 36."
    },
    {
      "question": "A basket of oranges is shared among 3 boys. The first boy receives 1/3 of the oranges, the second boy receives 2/5 of the oranges, and the third boy receives the remaining 12 oranges. How many oranges were in the basket?",
      "options": ["30", "45", "60", "75"],
      "correctIndex": 1,
      "explanation": "Let total oranges be x. x - 1/3 x - 2/5 x = 12 -> 4/15 x = 12 -> x = 45."
    },
    {
      "question": "Tickets to a school concert cost $12 for adults and $7 for students. A group of 20 people paid $180 altogether. How many adults were in the group?",
      "options": ["6", "8", "10", "12"],
      "correctIndex": 1,
      "explanation": "Let adults be x. Students = 20 - x. 12x + 7(20 - x) = 180 -> 5x + 140 = 180 -> 5x = 40 -> x = 8."
    }
  ]
}
