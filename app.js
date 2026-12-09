/* ==========================================================================
   FIND THE BOMB — SCIENCE & MATH EDITION (APP ENGINE)
   ========================================================================== */

(function () {
  "use strict";

  // Configure GitHub fallback repo details in one place
  const GITHUB_OWNER = "wk-enjie";
  const GITHUB_REPO = "number-bomb-defuse-app";
  const GITHUB_BRANCH = "main";
  const QUESTIONS_DIR = "questions";

  // --- APPLICATION STATE ---
  let questionPool = [];
  let bankMeta = { topic: "Science & Math", level: "Secondary" };

  let game = {
    teams: ["Team 1", "Team 2", "Team 3"],
    scores: [0, 0, 0],
    activeTeamIdx: 0,
    tileCount: 16,
    decoyCount: 1,
    defuseChance: 75,
    timerSeconds: 60,
    activeTimerInterval: null,
    timeRemaining: 0,

    bombIndex: -1,
    decoyIndices: [],
    revealedMap: [],
    revealedTypes: [], // "safe" | "missed" | "decoy" | "bomb-defused" | "bomb-escaped"
    heatStamps: [],
    assignedQuestions: [],

    currentTileIdx: null,
    selectedOptionIdx: null,
    answered: false,
    lastAnswerCorrect: false,
    activeQuestion: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function setStatus(htmlMsg, type) {
    const box = $("loader-status");
    if (!box) return;
    box.className = "status-banner status-" + (type || "info");
    box.innerHTML = htmlMsg;
  }

  // ========================================================================
  // 1. QUESTION PARSER & ANSWER RESOLVER
  // ========================================================================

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

    if ($("badge-topic")) $("badge-topic").textContent = bankMeta.topic;
    if ($("badge-level")) $("badge-level").textContent = bankMeta.level;
    if ($("badge-count")) $("badge-count").textContent = questionPool.length + " Questions";
    if ($("stats-badge-bar")) $("stats-badge-bar").classList.remove("hidden");

    const slider = $("tile-slider");
    const display = $("tile-slider-display");
    if (slider) {
      const maxAllowed = Math.min(25, questionPool.length);
      slider.max = maxAllowed;
      slider.value = Math.min(16, maxAllowed);
      slider.disabled = false;
      if (display) display.textContent = slider.value;
      if ($("slider-mid-label")) $("slider-mid-label").textContent = Math.round((16 + maxAllowed) / 2);
      if ($("slider-max-label")) $("slider-max-label").textContent = maxAllowed;
    }

    if ($("btn-start-game")) $("btn-start-game").disabled = false;

    setStatus(
      "✅ Loaded <strong>" + questionPool.length + " questions</strong> from <code>" + escapeHTML(sourceLabel) + "</code>.<br>" +
      "Topic: <strong>" + escapeHTML(bankMeta.topic) + "</strong> (" + escapeHTML(bankMeta.level) + ")",
      "success"
    );
  }

  // ========================================================================
  // 2. NETWORK FETCHER WITH FALLBACKS & SEPARATED VALIDATION ERRORS
  // ========================================================================

  async function fetchQuestionBank(rawInput) {
    const loadBtn = $("btn-load-filename");
    if (loadBtn) {
      loadBtn.disabled = true;
      loadBtn.textContent = "Loading...";
    }
    if ($("btn-start-game")) $("btn-start-game").disabled = true;

    setStatus("⏳ Fetching question bank...", "info");

    let clean = String(rawInput || "").trim().replace(/^(\.\/|\/)+/, "");
    if (!clean.endsWith(".json")) clean += ".json";
    const fileOnly = clean.replace(new RegExp("^" + QUESTIONS_DIR + "/"), "");
    const encodedPath = fileOnly.split("/").map(encodeURIComponent).join("/");

    const urls = [
      "./" + QUESTIONS_DIR + "/" + encodedPath,
      "./" + encodedPath,
      "https://" + GITHUB_OWNER + ".github.io/" + GITHUB_REPO + "/" + QUESTIONS_DIR + "/" + encodedPath,
      "https://raw.githubusercontent.com/" + GITHUB_OWNER + "/" + GITHUB_REPO + "/" + GITHUB_BRANCH + "/" + QUESTIONS_DIR + "/" + encodedPath
    ];

    let fetchedText = null;
    let lastNetworkError = null;

    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await fetch(urls[i], { cache: "no-store" });
        if (res.ok) {
          fetchedText = await res.text();
          break;
        } else {
          lastNetworkError = new Error("HTTP " + res.status + " at " + urls[i]);
        }
      } catch (err) {
        lastNetworkError = err;
      }
    }

    if (loadBtn) {
      loadBtn.disabled = false;
      loadBtn.textContent = "Load";
    }

    // If a file was downloaded, parse & validate separately so JSON errors are never masked by 404s
    if (fetchedText !== null) {
      try {
        const parsed = JSON.parse(fetchedText);
        processBankJSON(parsed, fileOnly);
      } catch (parseErr) {
        setStatus(
          "❌ Found <code>" + escapeHTML(fileOnly) + "</code>, but the JSON is invalid:<br>" +
          escapeHTML(parseErr.message),
          "error"
        );
      }
      return;
    }

    let localHint = "";
    if (window.location.protocol === "file:") {
      localHint = "<br><br>⚠️ <strong>Running from file:///</strong>: Browsers block relative fetch requests locally. Use the <strong>Upload Local JSON File</strong> button or paste the JSON text directly.";
    }

    setStatus(
      "❌ Could not load <code>" + escapeHTML(fileOnly) + "</code> (" + escapeHTML(lastNetworkError ? lastNetworkError.message : "Not found") + ").<br>" +
      "Check exact filename spelling/casing in GitHub's <code>" + QUESTIONS_DIR + "/</code> folder, or use <strong>Upload Local JSON File</strong>." + localHint,
      "error"
    );
  }

  // ========================================================================
  // 3. EXPOSED GLOBAL CONTROLLERS
  // ========================================================================

  window.handleLoadClick = function () {
    const input = $("custom-filename-input");
    const val = input ? input.value.trim() : "";
    if (!val) {
      setStatus("⚠️ Please enter a filename.", "error");
      return;
    }
    fetchQuestionBank(val);
  };

  window.handlePresetChange = function (val) {
    if (!val) return;
    const input = $("custom-filename-input");
    if (input) input.value = val;
    fetchQuestionBank(val);
  };

  window.handleFileUpload = function (inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    setStatus("⏳ Reading <code>" + escapeHTML(file.name) + "</code>...", "info");

    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const parsed = JSON.parse(e.target.result);
        processBankJSON(parsed, file.name);
      } catch (err) {
        setStatus("❌ JSON error: " + escapeHTML(err.message), "error");
      }
    };
    reader.onerror = function () {
      setStatus("❌ Failed to read file.", "error");
    };
    reader.readAsText(file);
  };

  window.handlePasteJSON = function () {
    const area = $("paste-json-input");
    const raw = area ? area.value.trim() : "";
    if (!raw) {
      setStatus("⚠️ Paste JSON content first.", "error");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      processBankJSON(parsed, "Pasted Content");
    } catch (err) {
      setStatus("❌ JSON parsing failed: " + escapeHTML(err.message), "error");
    }
  };

  window.handleTeamCountChange = function (val) {
    renderTeamInputs(val);
  };

  function renderTeamInputs(countRaw) {
    const count = (countRaw === 2 || countRaw === "2") ? 2 : 3;
    const container = $("team-inputs-grid");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 1; i <= count; i++) {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "form-control";
      inp.placeholder = "Team " + i;
      inp.value = "Team " + i;
      container.appendChild(inp);
    }
  }

  // ========================================================================
  // 4. SCIENCE & MATH TEXT FORMATTER
  // ========================================================================

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    // Protect currency values using an underscore-free placeholder
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, function (m) {
      currencies.push(m);
      return "@@CURRENCY" + (currencies.length - 1) + "@@";
    });

    text = text.replace(/\$([^$\n]+)\$/g, "$1");
    text = escapeHTML(text);

    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");
    text = text.replace(/\\times/g, "×");
    text = text.replace(/\\div/g, "÷");
    text = text.replace(/\\pm/g, "±");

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

    text = text.replace(/@@CURRENCY(\d+)@@/g, function (_, i) {
      return currencies[Number(i)];
    });

    return text;
  }

  // ========================================================================
  // 5. GAME ENGINE
  // ========================================================================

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

  window.startGame = function () {
    if (questionPool.length < 16) return;

    clearInterval(game.activeTimerInterval);
    $("turn-timer-display").classList.add("hidden");

    const inputs = $("team-inputs-grid").querySelectorAll("input");
    game.teams = Array.from(inputs).map(function (inp, idx) {
      return inp.value.trim() || ("Team " + (idx + 1));
    });
    game.scores = new Array(game.teams.length).fill(0);
    game.activeTeamIdx = 0;

    game.tileCount = parseInt($("tile-slider").value, 10) || 16;
    const parsedDecoys = parseInt($("decoy-select").value, 10);
    game.decoyCount = Number.isNaN(parsedDecoys) ? 0 : parsedDecoys;
    const parsedDefuse = parseInt($("defuse-rate-select").value, 10);
    game.defuseChance = Number.isNaN(parsedDefuse) ? 75 : parsedDefuse;
    const parsedTimer = parseInt($("timer-select").value, 10);
    game.timerSeconds = Number.isNaN(parsedTimer) ? 0 : parsedTimer;

    const indices = [];
    for (let i = 0; i < game.tileCount; i++) indices.push(i);
    const shuffledIndices = shuffle(indices);

    game.bombIndex = shuffledIndices[0];
    game.decoyIndices = shuffledIndices.slice(1, 1 + game.decoyCount);

    game.revealedMap = new Array(game.tileCount).fill(false);
    game.revealedTypes = new Array(game.tileCount).fill(null);
    game.heatStamps = new Array(game.tileCount).fill(null);
    game.assignedQuestions = shuffle(questionPool).slice(0, game.tileCount);

    renderBoard();
    updateScoreboard();
    updateTurnBanner();

    $("setup-screen").classList.add("hidden");
    $("game-screen").classList.remove("hidden");
  };

  window.quitGame = function () {
    if (confirm("End current game and return to setup?")) {
      clearInterval(game.activeTimerInterval);
      $("game-screen").classList.add("hidden");
      $("setup-screen").classList.remove("hidden");
    }
  };

  window.resetGame = function () {
    clearInterval(game.activeTimerInterval);
    $("gameover-modal").classList.add("hidden");
    $("game-screen").classList.add("hidden");
    $("setup-screen").classList.remove("hidden");
  };

  function renderBoard() {
    const grid = $("board-grid");
    grid.innerHTML = "";
    const gridClass = game.tileCount <= 16 ? "grid-16" : (game.tileCount <= 20 ? "grid-20" : "grid-25");
    grid.className = "tile-grid " + gridClass;

    for (let i = 0; i < game.tileCount; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-btn";

      if (!game.revealedMap[i]) {
        btn.textContent = i + 1;
        (function (tileIdx) {
          btn.addEventListener("click", function () {
            openTileQuestion(tileIdx);
          });
        })(i);
      } else {
        btn.disabled = true;
        const type = game.revealedTypes[i];

        if (type === "bomb-defused") {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = "💣";
        } else if (type === "bomb-escaped") {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = "💥";
        } else if (type === "decoy") {
          btn.classList.add("revealed-decoy");
          btn.innerHTML = "🧨";
        } else if (type === "missed") {
          btn.classList.add("revealed-missed");
          btn.innerHTML = "❌";
        } else {
          btn.classList.add("revealed-safe");
          const stamp = game.heatStamps[i] || "—";
          btn.innerHTML = "<span>✅</span><span class='tile-heat-stamp'>" + stamp + "</span>";
        }
      }

      grid.appendChild(btn);
    }
  }

  function updateScoreboard() {
    const sb = $("scoreboard");
    sb.innerHTML = "";
    game.teams.forEach(function (name, idx) {
      const card = document.createElement("div");
      card.className = "team-badge-card" + (idx === game.activeTeamIdx ? " active-turn" : "");
      card.innerHTML =
        '<div class="team-badge-name">' + escapeHTML(name) + '</div>' +
        '<div class="team-badge-score">' + game.scores[idx] + ' pts</div>';
      sb.appendChild(card);
    });
  }

  function updateTurnBanner() {
    $("active-team-name").textContent = game.teams[game.activeTeamIdx];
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

  function showNoticeModal(title, bodyHtml, statusType, onProceed) {
    $("notice-title").textContent = title;
    const bodyEl = $("notice-body");
    bodyEl.className = "status-banner status-" + (statusType || "info");
    bodyEl.innerHTML = bodyHtml;

    $("btn-notice-proceed").onclick = function () {
      $("notice-modal").classList.add("hidden");
      if (typeof onProceed === "function") onProceed();
    };
    $("notice-modal").classList.remove("hidden");
  }

  // ========================================================================
  // 6. QUESTION & ANSWER WORKFLOW
  // ========================================================================

  function openTileQuestion(tileIdx) {
    game.currentTileIdx = tileIdx;
    game.activeQuestion = game.assignedQuestions[tileIdx];
    game.selectedOptionIdx = null;
    game.answered = false;
    game.lastAnswerCorrect = false;

    $("modal-tile-tag").textContent = "Tile #" + (tileIdx + 1) + " — " + game.teams[game.activeTeamIdx];
    $("modal-question-body").innerHTML = formatScienceText(game.activeQuestion.question);
    $("modal-explanation-card").classList.add("hidden");
    $("modal-explanation-content").innerHTML = "";

    const submitBtn = $("btn-submit-answer");
    submitBtn.disabled = true;
    submitBtn.classList.remove("hidden");
    $("btn-continue-turn").classList.add("hidden");

    const list = $("modal-options-list");
    list.innerHTML = "";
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
      list.appendChild(btn);
    });

    startTurnTimer();
    $("question-modal").classList.remove("hidden");
  }

  function selectOption(idx) {
    if (game.answered) return;
    game.selectedOptionIdx = idx;

    const buttons = $("modal-options-list").querySelectorAll(".option-btn");
    buttons.forEach(function (btn, i) {
      if (i === idx) btn.classList.add("selected");
      else btn.classList.remove("selected");
    });

    $("btn-submit-answer").disabled = false;
  }

  window.submitAnswer = function () {
    if (game.selectedOptionIdx === null || game.answered) return;
    clearInterval(game.activeTimerInterval);
    game.answered = true;

    const correctIdx = game.activeQuestion.correctIndex;
    const isCorrect = (game.selectedOptionIdx === correctIdx);
    game.lastAnswerCorrect = isCorrect;

    const buttons = $("modal-options-list").querySelectorAll(".option-btn");
    buttons.forEach(function (btn, idx) {
      btn.disabled = true;
      if (idx === correctIdx) {
        btn.classList.add("correct");
      } else if (idx === game.selectedOptionIdx && !isCorrect) {
        btn.classList.add("incorrect");
      }
    });

    $("modal-explanation-content").innerHTML = formatScienceText(game.activeQuestion.explanation);
    $("modal-explanation-card").classList.remove("hidden");

    $("btn-submit-answer").classList.add("hidden");
    $("btn-continue-turn").classList.remove("hidden");

    if (isCorrect) {
      game.scores[game.activeTeamIdx] += 1;
      updateScoreboard();
    }
  };

  function startTurnTimer() {
    clearInterval(game.activeTimerInterval);
    const pill = $("modal-timer-pill");
    const barTimer = $("turn-timer-display");
    const countSpan = $("timer-count");

    if (game.timerSeconds <= 0) {
      pill.classList.add("hidden");
      barTimer.classList.add("hidden");
      return;
    }

    game.timeRemaining = game.timerSeconds;
    countSpan.textContent = game.timeRemaining;
    pill.textContent = game.timeRemaining + "s";
    pill.classList.remove("hidden");
    barTimer.classList.remove("hidden");

    game.activeTimerInterval = setInterval(function () {
      game.timeRemaining--;
      countSpan.textContent = game.timeRemaining;
      pill.textContent = game.timeRemaining + "s";

      if (game.timeRemaining <= 0) {
        clearInterval(game.activeTimerInterval);
        handleTimerExpired();
      }
    }, 1000);
  }

  function handleTimerExpired() {
    if (game.answered) return;
    game.answered = true;
    game.lastAnswerCorrect = false;

    const correctIdx = game.activeQuestion.correctIndex;
    const buttons = $("modal-options-list").querySelectorAll(".option-btn");
    buttons.forEach(function (btn, idx) {
      btn.disabled = true;
      if (idx === correctIdx) btn.classList.add("correct");
    });

    $("modal-explanation-content").innerHTML =
      "<strong>⏰ Time expired!</strong><br>" + formatScienceText(game.activeQuestion.explanation);
    $("modal-explanation-card").classList.remove("hidden");

    $("btn-submit-answer").classList.add("hidden");
    $("btn-continue-turn").classList.remove("hidden");
  }

  window.continueTurn = function () {
    $("question-modal").classList.add("hidden");
    const tileIdx = game.currentTileIdx;
    game.revealedMap[tileIdx] = true;

    if (tileIdx === game.bombIndex) {
      if (game.lastAnswerCorrect) {
        triggerBombSpinner(tileIdx);
      } else {
        triggerMissedBomb(tileIdx);
      }
    } else if (game.decoyIndices.indexOf(tileIdx) !== -1) {
      triggerDecoyOutcome(tileIdx);
    } else {
      triggerSafeOutcome(tileIdx);
    }
  };

  function triggerSafeOutcome(tileIdx) {
    if (game.lastAnswerCorrect) {
      const heat = calculateHeat(tileIdx);
      game.revealedTypes[tileIdx] = "safe";
      game.heatStamps[tileIdx] = heat.emoji;
    } else {
      game.revealedTypes[tileIdx] = "missed";
      game.heatStamps[tileIdx] = null;
    }
    renderBoard();
    advanceTurn();
  }

  function triggerDecoyOutcome(tileIdx) {
    game.revealedTypes[tileIdx] = "decoy";
    const teamName = escapeHTML(game.teams[game.activeTeamIdx]);

    if (game.lastAnswerCorrect) {
      game.scores[game.activeTeamIdx] += 1;
      updateScoreboard();
      renderBoard();
      showNoticeModal(
        "🧨 Decoy Bomb!",
        "<strong>" + teamName + "</strong> answered correctly and uncovered a Decoy Bomb!<br>+1 Bonus Point awarded (<strong>+2 pts total</strong> for this turn).",
        "warning",
        advanceTurn
      );
    } else {
      renderBoard();
      showNoticeModal(
        "🧨 Decoy Bomb (Missed)",
        "<strong>" + teamName + "</strong> uncovered a Decoy Bomb, but missed the question.<br>No bonus points awarded.",
        "info",
        advanceTurn
      );
    }
  }

  function triggerMissedBomb(tileIdx) {
    game.revealedTypes[tileIdx] = "bomb-escaped";
    const teamName = escapeHTML(game.teams[game.activeTeamIdx]);
    const relocated = relocateBomb();
    renderBoard();

    if (relocated) {
      showNoticeModal(
        "💥 Bomb Escaped!",
        "<strong>" + teamName + "</strong> hit the Real Bomb but missed the question — defusal failed automatically.<br>The bomb relocated to a new hidden tile and <strong>all heat sensors have been wiped!</strong>",
        "error",
        advanceTurn
      );
    } else {
      showNoticeModal(
        "💥 Bomb Detonated!",
        "<strong>" + teamName + "</strong> hit the Real Bomb on the last available tile and missed the question. Game over!",
        "error",
        finishGame
      );
    }
  }

  function triggerBombSpinner(tileIdx) {
    const outcomeBox = $("spinner-outcome-box");
    const proceedBtn = $("btn-spinner-proceed");
    const wheel = $("spinner-wheel");
    const teamName = escapeHTML(game.teams[game.activeTeamIdx]);

    outcomeBox.classList.add("hidden");
    proceedBtn.classList.add("hidden");
    wheel.classList.remove("spinning");

    $("spinner-title").textContent = "💣 REAL BOMB ENCOUNTERED!";
    $("spinner-subtitle").textContent =
      game.teams[game.activeTeamIdx] + " answered correctly! Spinning for defusal (" + game.defuseChance + "% chance)...";
    $("spinner-modal").classList.remove("hidden");

    setTimeout(function () {
      wheel.classList.add("spinning");
    }, 80);

    setTimeout(function () {
      const roll = Math.random() * 100;
      const defused = (roll <= game.defuseChance);

      outcomeBox.classList.remove("hidden");
      proceedBtn.classList.remove("hidden");

      if (defused) {
        game.revealedTypes[tileIdx] = "bomb-defused";
        game.scores[game.activeTeamIdx] += 2;
        updateScoreboard();

        outcomeBox.className = "status-banner status-success";
        outcomeBox.innerHTML =
          "🎉 <strong>BOMB DEFUSED!</strong><br>" +
          teamName + " earns +2 Defusal Bonus Points (+3 total) and ends the round!";

        proceedBtn.onclick = function () {
          $("spinner-modal").classList.add("hidden");
          renderBoard();
          finishGame();
        };
      } else {
        game.revealedTypes[tileIdx] = "bomb-escaped";
        const relocated = relocateBomb();

        outcomeBox.className = "status-banner status-error";
        outcomeBox.innerHTML = relocated
          ? "💥 <strong>DEFUSAL FAILED!</strong><br>The bomb relocated to a new hidden tile! <strong>All proximity heat sensors have been wiped!</strong>"
          : "💥 <strong>DEFUSAL FAILED!</strong><br>No hidden tiles remain for the bomb to relocate to. Game over!";

        proceedBtn.onclick = function () {
          $("spinner-modal").classList.add("hidden");
          renderBoard();
          if (relocated) advanceTurn();
          else finishGame();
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
    game.heatStamps.fill(null);

    if (candidates.length > 0) {
      game.bombIndex = candidates[Math.floor(Math.random() * candidates.length)];
      return true;
    }
    game.bombIndex = -1;
    return false;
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
    const container = $("rankings-container");
    container.innerHTML = "";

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
      container.appendChild(row);
    });

    $("gameover-modal").classList.remove("hidden");
  }

})();