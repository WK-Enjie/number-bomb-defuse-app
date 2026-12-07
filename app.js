/*
 * Find the Bomb — Science & Math Edition
 *
 * Question banks are separate JSON files in the questions/ folder.
 * No questions are embedded in this file.
 */

(function () {
  "use strict";

  const MIN_TILES = 16;
  const MAX_TILES = 25;

  const el = {};
  let loadedQuestions = [];
  let loadedFilename = "";
  let loadSequence = 0;

  let players = [];
  let currentPlayerIndex = 0;
  let tiles = [];
  let realBombIndex = -1;

  let heatEnabled = true;
  let spinnerChance = 100;
  let timerSeconds = 60;

  let timerId = null;
  let delayedActionId = null;
  let answerLocked = false;

  function bindElements() {
    const ids = [
      "setup-screen",
      "game-screen",
      "summary-screen",
      "json-filename",
      "load-questions-btn",
      "load-status",
      "num-players",
      "player-names-container",
      "grid-size",
      "grid-size-value",
      "timer-select",
      "heat-meter-select",
      "decoy-select",
      "spinner-select",
      "start-game-btn",
      "restart-game-btn",
      "current-player-display",
      "turn-timer",
      "scoreboard",
      "tile-grid",
      "question-modal",
      "modal-tile-label",
      "modal-timer-text",
      "modal-timer-bar",
      "modal-question-text",
      "modal-options",
      "modal-feedback",
      "spinner-modal",
      "spinner-chance",
      "spinner-wheel",
      "spinner-feedback",
      "spin-btn",
      "summary-title",
      "summary-subtitle",
      "summary-winner",
      "final-scoreboard",
      "play-again-btn"
    ];

    ids.forEach(function (id) {
      el[id] = document.getElementById(id);
      if (!el[id]) {
        throw new Error("Missing required HTML element: " + id);
      }
    });
  }

  function showStatus(message, type) {
    el["load-status"].textContent = message;
    el["load-status"].className = "status " + type;
  }

  function setLoadingState() {
    loadedQuestions = [];
    loadedFilename = "";
    el["start-game-btn"].disabled = true;
    el["grid-size"].disabled = true;
    el["grid-size-value"].textContent = "Load questions first";
  }

  function normalizeFilename(input) {
    let name = input.trim();

    // Allow filename, ./questions/filename, or questions/filename.
    name = name.replace(/^\.\/+/, "");
    name = name.replace(/^questions\//, "");

    if (!name) {
      throw new Error("Please enter a question filename.");
    }

    // Restrict this loader to a file directly inside questions/.
    if (
      name.includes("/") ||
      name.includes("\\") ||
      name.includes("..") ||
      name.includes("?") ||
      name.includes("#")
    ) {
      throw new Error("Enter a filename, optionally prefixed with questions/.");
    }

    if (!/\.json$/i.test(name)) {
      name += ".json";
    }

    return name;
  }

  function validateQuestions(data) {
    const list = Array.isArray(data)
      ? data
      : data && Array.isArray(data.questions)
        ? data.questions
        : null;

    if (!list) {
      throw new Error(
        "JSON must be an array, or an object containing a questions array."
      );
    }

    const result = list.map(function (item, index) {
      const number = index + 1;

      if (!item || typeof item.question !== "string" || !item.question.trim()) {
        throw new Error("Question " + number + " needs a question text.");
      }

      if (
        !Array.isArray(item.options) ||
        item.options.length < 2 ||
        !item.options.every(function (option) {
          return typeof option === "string";
        })
      ) {
        throw new Error(
          "Question " + number + " needs at least two text options."
        );
      }

      let answer = item.correct;

      // Support the alternative numeric field "answer".
      if (answer === undefined && item.answer !== undefined) {
        answer = item.answer;
      }

      let correctIndex = -1;

      if (typeof answer === "number" && Number.isInteger(answer)) {
        correctIndex = answer;
      } else if (typeof answer === "string") {
        // Exact option text or a letter such as A, B, C or D.
        correctIndex = item.options.indexOf(answer);

        if (correctIndex === -1 && /^[A-Za-z]$/.test(answer.trim())) {
          correctIndex = answer.trim().toUpperCase().charCodeAt(0) - 65;
        }
      }

      if (correctIndex < 0 || correctIndex >= item.options.length) {
        throw new Error(
          "Question " + number +
          " has an invalid answer. Use a zero-based correct index, " +
          "an option letter, or the exact option text."
        );
      }

      return {
        question: item.question,
        options: item.options.slice(),
        correct: correctIndex,
        explanation:
          typeof item.explanation === "string" ? item.explanation : ""
      };
    });

    if (result.length < MIN_TILES) {
      throw new Error(
        "Found " + result.length +
        " questions. At least " + MIN_TILES + " are required."
      );
    }

    return result;
  }

  async function loadQuestions() {
    const sequence = ++loadSequence;
    setLoadingState();

    let filename;

    try {
      filename = normalizeFilename(el["json-filename"].value);
    } catch (error) {
      showStatus(error.message, "error");
      return;
    }

    /*
     * Relative to the page:
     * https://wk-enjie.github.io/number-bomb-defuse-app/
     * + questions/filename.json
     */
    const url = new URL(
      "questions/" + encodeURIComponent(filename),
      document.baseURI
    );

    showStatus("Loading questions/" + filename + " …", "info");

    try {
      const response = await fetch(url.href, { cache: "no-cache" });

      if (!response.ok) {
        throw new Error(
          "HTTP " + response.status + " when loading " + url.href
        );
      }

      let data;

      try {
        data = await response.json();
      } catch (error) {
        throw new Error("The file was found, but it is not valid JSON.");
      }

      const questions = validateQuestions(data);

      // Ignore an older request if a newer load was started.
      if (sequence !== loadSequence) return;

      loadedQuestions = questions;
      loadedFilename = filename;

      const max = Math.min(MAX_TILES, questions.length);

      el["grid-size"].min = String(MIN_TILES);
      el["grid-size"].max = String(max);
      el["grid-size"].value = String(max);
      el["grid-size"].disabled = false;

      updateSliderLabel();
      el["start-game-btn"].disabled = false;

      showStatus(
        "Loaded " + questions.length + " questions from questions/" +
        filename + ". Ready to start.",
        "success"
      );
    } catch (error) {
      if (sequence !== loadSequence) return;

      setLoadingState();
      showStatus(
        "Could not load questions/" + filename + ": " + error.message +
        " Check the filename, capitalization, and GitHub Pages deployment.",
        "error"
      );
    }
  }

  function updateSliderLabel() {
    el["grid-size-value"].textContent = el["grid-size"].value + " tiles";
  }

  function renderPlayerInputs() {
    const count = Number(el["num-players"].value);
    const container = el["player-names-container"];

    // Preserve existing names when the player count changes.
    const previous = Array.from(container.querySelectorAll("input")).map(
      function (input) {
        return input.value;
      }
    );

    container.replaceChildren();

    for (let i = 0; i < count; i++) {
      const wrapper = document.createElement("div");
      const label = document.createElement("label");
      const input = document.createElement("input");

      input.type = "text";
      input.id = "player-name-" + i;
      input.maxLength = 24;
      input.value = previous[i] || "Player " + (i + 1);

      label.htmlFor = input.id;
      label.textContent = "Player / Team " + (i + 1);

      wrapper.append(label, input);
      container.appendChild(wrapper);
    }
  }

  function shuffled(array) {
    const copy = array.slice();

    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    return copy;
  }

  function clearScheduledActions() {
    clearInterval(timerId);
    clearTimeout(delayedActionId);
    timerId = null;
    delayedActionId = null;
  }

  function startGame() {
    if (loadedQuestions.length < MIN_TILES) {
      showStatus("Load a valid question file before starting.", "error");
      return;
    }

    clearScheduledActions();

    const size = Number(el["grid-size"].value);
    const max = Math.min(MAX_TILES, loadedQuestions.length);

    if (!Number.isInteger(size) || size < MIN_TILES || size > max) {
      showStatus("Choose a valid number of tiles.", "error");
      return;
    }

    const playerCount = Number(el["num-players"].value);

    players = Array.from({ length: playerCount }, function (_, index) {
      const input = document.getElementById("player-name-" + index);

      return {
        name: input.value.trim() || "Player " + (index + 1),
        score: 0,
        turns: 0,
        correct: 0
      };
    });

    currentPlayerIndex = 0;
    heatEnabled = el["heat-meter-select"].value === "on";
    spinnerChance = Number(el["spinner-select"].value);
    timerSeconds = Number(el["timer-select"].value);

    const chosenQuestions = shuffled(loadedQuestions).slice(0, size);
    const positions = shuffled(
      Array.from({ length: size }, function (_, index) {
        return index;
      })
    );

    realBombIndex = positions[0];

    const decoyCount = Number(el["decoy-select"].value);
    const decoys = new Set(positions.slice(1, 1 + decoyCount));

    tiles = chosenQuestions.map(function (question, index) {
      return {
        index: index,
        question: question,
        revealed: false,
        isDecoy: decoys.has(index)
      };
    });

    el["setup-screen"].classList.add("hidden");
    el["summary-screen"].classList.add("hidden");
    el["game-screen"].classList.remove("hidden");

    el["turn-timer"].textContent =
      timerSeconds === 0 ? "⏳ ∞" : "⏳ " + timerSeconds + "s";

    renderBoard();
    renderScoreboard();
  }

  /*
   * Math formatting
   * Escape text before inserting markup, so question files are not treated
   * as arbitrary HTML.
   */
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fractionHtml(numerator, denominator) {
    return (
      '<span class="fraction">' +
        '<span class="num">' + numerator + "</span>" +
        '<span class="den">' + denominator + "</span>" +
      "</span>"
    );
  }

  function formatScienceText(raw) {
    let text = String(raw == null ? "" : raw);

    // Preserve common currency amounts before removing paired math delimiters.
    const currencies = [];

    text = text.replace(/\$\d+(?:\.\d{2})(?!\d)/g, function (match) {
      currencies.push(match);
      return "CURRENCYTOKEN" + (currencies.length - 1) + "END";
    });

    text = text.replace(/\$([^$\n]+)\$/g, "$1");
    text = escapeHtml(text);

    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");

    text = text.replace(
      /mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g,
      function (_, whole, numerator, denominator) {
        return (
          '<span class="mixed-number">' +
          whole +
          fractionHtml(numerator, denominator) +
          "</span>"
        );
      }
    );

    // Handle simple frac{...}{...} and \frac{...}{...}.
    text = text.replace(
      /\\?frac\{([^{}]+)\}\{([^{}]+)\}/g,
      function (_, numerator, denominator) {
        return fractionHtml(numerator, denominator);
      }
    );

    // Handle numeric fractions, including fractional powers such as 2/3.
    text = text.replace(
      /(^|[^0-9A-Za-z])(\d+)\/(\d+)/g,
      function (_, prefix, numerator, denominator) {
        return prefix + fractionHtml(numerator, denominator);
      }
    );

    text = text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    text = text.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    text = text.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    text = text.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
    text = text.replace(/\^([a-zA-Z])/g, "<sup>$1</sup>");
    text = text.replace(/_([a-zA-Z0-9])/g, "<sub>$1</sub>");

    text = text.replace(
      /CURRENCYTOKEN(\d+)END/g,
      function (_, index) {
        return currencies[Number(index)];
      }
    );

    return text;
  }

  function getGridColumnCount() {
    const children = Array.from(el["tile-grid"].children);

    if (children.length < 2) return 5;

    const firstTop = children[0].offsetTop;
    let count = 0;

    for (const child of children) {
      if (child.offsetTop !== firstTop) break;
      count++;
    }

    return count || 5;
  }

  function heatEmoji(tileIndex) {
    if (!heatEnabled) return "✅";

    const columns = getGridColumnCount();
    const tileRow = Math.floor(tileIndex / columns);
    const tileCol = tileIndex % columns;
    const bombRow = Math.floor(realBombIndex / columns);
    const bombCol = realBombIndex % columns;

    const distance = Math.hypot(tileRow - bombRow, tileCol - bombCol);

    if (distance <= 1.45) return "🔥🔥🔥";

    let maxDistance = 1;

    for (let i = 0; i < tiles.length; i++) {
      const row = Math.floor(i / columns);
      const col = i % columns;

      maxDistance = Math.max(
        maxDistance,
        Math.hypot(row - bombRow, col - bombCol)
      );
    }

    const ratio = distance / maxDistance;

    if (ratio <= 0.35) return "🔥";
    if (ratio <= 0.60) return "🙂";
    if (ratio <= 0.85) return "😎";
    return "🥶";
  }

  function renderBoard() {
    const grid = el["tile-grid"];
    grid.replaceChildren();

    tiles.forEach(function (tile) {
      const button = document.createElement("button");
      button.type = "button";
      button.id = "tile-" + tile.index;
      button.className = "grid-tile";
      button.setAttribute("aria-label", "Tile " + (tile.index + 1));

      if (tile.revealed) {
        button.disabled = true;

        if (tile.index === realBombIndex) {
          button.classList.add("bomb");
          button.innerHTML =
            '<span class="tile-icon">💣</span><span class="tile-tag">BOMB</span>';
        } else if (tile.isDecoy) {
          button.classList.add("decoy");
          button.innerHTML =
            '<span class="tile-icon">💥</span><span class="tile-tag">+2 POINTS</span>';
        } else {
          button.classList.add("safe");
          button.innerHTML =
            '<span class="tile-icon"></span><span class="tile-tag">SAFE</span>';
        }
      } else {
        button.textContent = String(tile.index + 1);
        button.addEventListener("click", function () {
          openQuestion(tile);
        });
      }

      grid.appendChild(button);
    });

    // Calculate heat only after all tiles are in the grid.
    updateHeatDisplays();
  }

  function updateHeatDisplays() {
    tiles.forEach(function (tile) {
      if (
        tile.revealed &&
        tile.index !== realBombIndex &&
        !tile.isDecoy
      ) {
        const button = document.getElementById("tile-" + tile.index);

        if (button) {
          const icon = button.querySelector(".tile-icon");
          if (icon) icon.textContent = heatEmoji(tile.index);
        }
      }
    });
  }

  function renderScoreboard() {
    el["current-player-display"].textContent =
      players[currentPlayerIndex].name;

    const board = el.scoreboard;
    board.replaceChildren();

    players.forEach(function (player, index) {
      const pill = document.createElement("div");
      const name = document.createElement("div");
      const score = document.createElement("div");

      pill.className = "score-pill" +
        (index === currentPlayerIndex ? " active" : "");

      name.className = "score-name";
      name.textContent = player.name;

      score.className = "score-points";
      score.textContent = "⭐ " + player.score;

      pill.append(name, score);
      board.appendChild(pill);
    });
  }

  function nextTurn() {
    clearInterval(timerId);
    timerId = null;

    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;

    el["turn-timer"].textContent =
      timerSeconds === 0 ? "⏳ ∞" : "⏳ " + timerSeconds + "s";

    renderScoreboard();
  }

  function openQuestion(tile) {
    if (tile.revealed) return;

    clearInterval(timerId);
    answerLocked = false;

    el["modal-tile-label"].textContent = "Tile " + (tile.index + 1);
    el["modal-question-text"].innerHTML =
      formatScienceText(tile.question.question);

    el["modal-options"].replaceChildren();
    el["modal-feedback"].className = "feedback hidden";
    el["modal-feedback"].replaceChildren();

    tile.question.options.forEach(function (option, index) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option-btn";

      const letter = document.createElement("span");
      letter.className = "option-letter";
      letter.textContent = String.fromCharCode(65 + index);

      const content = document.createElement("span");
      content.innerHTML = formatScienceText(option);

      button.append(letter, content);
      button.addEventListener("click", function () {
        submitAnswer(tile, index);
      });

      el["modal-options"].appendChild(button);
    });

    el["question-modal"].classList.remove("hidden");

    if (timerSeconds === 0) {
      el["modal-timer-text"].textContent = "No limit";
      el["turn-timer"].textContent = "⏳ ∞";
      el["modal-timer-bar"].style.width = "100%";
      return;
    }

    const deadline = Date.now() + timerSeconds * 1000;

    function updateTimer() {
      const remaining = Math.max(
        0,
        Math.ceil((deadline - Date.now()) / 1000)
      );

      el["modal-timer-text"].textContent = remaining + "s";
      el["turn-timer"].textContent = "⏳ " + remaining + "s";
      el["modal-timer-bar"].style.width =
        (remaining / timerSeconds * 100) + "%";

      if (remaining <= 0) {
        clearInterval(timerId);
        timerId = null;
        handleTimeout();
      }
    }

    updateTimer();
    timerId = setInterval(updateTimer, 250);
  }

  function disableOptions() {
    el["modal-options"].querySelectorAll("button").forEach(function (button) {
      button.disabled = true;
    });
  }

  function showQuestionFeedback(message, success, explanation) {
    const feedback = el["modal-feedback"];
    feedback.className = "feedback " + (success ? "success" : "error");
    feedback.textContent = message;

    if (explanation) {
      const detail = document.createElement("div");
      detail.className = "explanation";
      detail.innerHTML = formatScienceText(explanation);
      feedback.appendChild(detail);
    }
  }

  function handleTimeout() {
    if (answerLocked) return;

    answerLocked = true;
    players[currentPlayerIndex].turns++;
    disableOptions();

    showQuestionFeedback(
      "⏰ Time is up. The tile stays hidden.",
      false,
      ""
    );

    delayedActionId = setTimeout(function () {
      el["question-modal"].classList.add("hidden");
      nextTurn();
    }, 1800);
  }

  function submitAnswer(tile, selectedIndex) {
    if (answerLocked) return;

    answerLocked = true;
    clearInterval(timerId);
    timerId = null;

    disableOptions();

    const player = players[currentPlayerIndex];
    player.turns++;

    const buttons = el["modal-options"].querySelectorAll("button");
    const correct = selectedIndex === tile.question.correct;

    buttons[selectedIndex].classList.add(correct ? "correct" : "wrong");

    if (!correct) {
      buttons[tile.question.correct].classList.add("correct");
    }

    if (correct) {
      player.correct++;

      showQuestionFeedback(
        "🎉 Correct! The tile will be revealed.",
        true,
        tile.question.explanation
      );

      delayedActionId = setTimeout(function () {
        el["question-modal"].classList.add("hidden");
        revealTile(tile);
      }, 1800);
    } else {
      showQuestionFeedback(
        "❌ Incorrect. The tile stays hidden.",
        false,
        tile.question.explanation
      );

      delayedActionId = setTimeout(function () {
        el["question-modal"].classList.add("hidden");
        nextTurn();
      }, 2200);
    }
  }

  function revealTile(tile) {
    tile.revealed = true;
    const player = players[currentPlayerIndex];

    if (tile.index === realBombIndex) {
      renderBoard();

      if (spinnerChance === 100) {
        player.score += 3;
        endGame(player, "The real bomb was found and defused.");
      } else {
        openSpinner();
      }

      return;
    }

    player.score += tile.isDecoy ? 2 : 1;
    renderBoard();

    // Keep playing until the real bomb is found.
    nextTurn();
  }

  function openSpinner() {
    const greenDegrees = spinnerChance / 100 * 360;

    el["spinner-chance"].textContent =
      spinnerChance + "% chance of defusing the bomb.";

    el["spinner-wheel"].style.transition = "none";
    el["spinner-wheel"].style.transform = "rotate(0deg)";
    el["spinner-wheel"].style.background =
      "conic-gradient(#22c55e 0deg " + greenDegrees +
      "deg, #ef4444 " + greenDegrees + "deg 360deg)";

    el["spinner-feedback"].className = "feedback hidden";
    el["spinner-feedback"].textContent = "";
    el["spin-btn"].disabled = false;

    el["spinner-modal"].classList.remove("hidden");
  }

  function spin() {
    el["spin-btn"].disabled = true;

    const greenDegrees = spinnerChance / 100 * 360;
    const success = Math.random() * 100 < spinnerChance;

    /*
     * The pointer is at 0 degrees. Select a point inside the chosen
     * segment, then rotate that point to the pointer.
     */
    const margin = 3;
    let segmentAngle;

    if (success) {
      segmentAngle =
        margin + Math.random() * (greenDegrees - 2 * margin);
    } else {
      segmentAngle =
        greenDegrees + margin +
        Math.random() * (360 - greenDegrees - 2 * margin);
    }

    const finalRotation = 5 * 360 + (360 - segmentAngle);

    // Apply the reset before starting the animation.
    void el["spinner-wheel"].offsetWidth;

    el["spinner-wheel"].style.transition =
      "transform 3.5s cubic-bezier(0.15, 0.9, 0.2, 1)";
    el["spinner-wheel"].style.transform =
      "rotate(" + finalRotation + "deg)";

    delayedActionId = setTimeout(function () {
      const feedback = el["spinner-feedback"];

      if (success) {
        const player = players[currentPlayerIndex];
        player.score += 3;

        feedback.className = "feedback success";
        feedback.textContent = "🎉 Defused! +3 points.";

        delayedActionId = setTimeout(function () {
          el["spinner-modal"].classList.add("hidden");
          endGame(player, "The bomb was successfully defused.");
        }, 1800);
      } else {
        const relocated = relocateBomb();

        feedback.className = "feedback error";
        feedback.textContent = relocated
          ? "💥 Defuse failed. The bomb moved to another hidden safe tile."
          : "💥 Defuse failed. No other hidden safe tile remains, so the bomb stays hidden here.";

        delayedActionId = setTimeout(function () {
          el["spinner-modal"].classList.add("hidden");
          nextTurn();
        }, 2200);
      }
    }, 3600);
  }

  function relocateBomb() {
    const candidates = tiles.filter(function (tile) {
      return (
        !tile.revealed &&
        !tile.isDecoy &&
        tile.index !== realBombIndex
      );
    });

    if (candidates.length === 0) {
      // No valid destination: keep the existing bomb available to find.
      tiles[realBombIndex].revealed = false;
      renderBoard();
      return false;
    }

    const newTile = candidates[
      Math.floor(Math.random() * candidates.length)
    ];

    realBombIndex = newTile.index;

    // The old bomb tile remains revealed as a safe tile.
    renderBoard();
    return true;
  }

  function endGame(defuser, reason) {
    clearScheduledActions();

    el["game-screen"].classList.add("hidden");
    el["question-modal"].classList.add("hidden");
    el["spinner-modal"].classList.add("hidden");
    el["summary-screen"].classList.remove("hidden");

    el["summary-title"].textContent = "🎉 Bomb Defused!";
    el["summary-subtitle"].textContent =
      defuser.name + " defused the bomb. " + reason;

    const sorted = players.slice().sort(function (a, b) {
      return b.score - a.score;
    });

    const topScore = sorted[0].score;
    const winners = sorted.filter(function (player) {
      return player.score === topScore;
    });

    el["summary-winner"].textContent =
      winners.length === 1
        ? "🏆 Highest score: " + winners[0].name + " — " + topScore + " points"
        : "🤝 Tie: " + winners.map(function (player) {
            return player.name;
          }).join(" & ") + " — " + topScore + " points";

    el["final-scoreboard"].replaceChildren();

    sorted.forEach(function (player, index) {
      const row = document.createElement("div");
      const name = document.createElement("span");
      const score = document.createElement("span");

      row.className = "final-score-row";
      name.textContent = (index + 1) + ". " + player.name;
      score.textContent =
        player.score + " pts · " +
        player.correct + "/" + player.turns + " correct";

      row.append(name, score);
      el["final-scoreboard"].appendChild(row);
    });
  }

  function resetToSetup() {
    clearScheduledActions();

    el["game-screen"].classList.add("hidden");
    el["summary-screen"].classList.add("hidden");
    el["question-modal"].classList.add("hidden");
    el["spinner-modal"].classList.add("hidden");
    el["setup-screen"].classList.remove("hidden");

    if (loadedQuestions.length >= MIN_TILES) {
      showStatus(
        "Loaded " + loadedQuestions.length + " questions from questions/" +
        loadedFilename + ". Ready to start.",
        "success"
      );
    }
  }

  function init() {
    try {
      bindElements();
    } catch (error) {
      console.error(error);
      alert("App setup error: " + error.message);
      return;
    }

    setLoadingState();
    renderPlayerInputs();

    el["load-questions-btn"].addEventListener("click", loadQuestions);

    el["json-filename"].addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        loadQuestions();
      }
    });

    el["num-players"].addEventListener("change", renderPlayerInputs);
    el["grid-size"].addEventListener("input", updateSliderLabel);
    el["grid-size"].addEventListener("change", updateSliderLabel);

    el["start-game-btn"].addEventListener("click", startGame);
    el["restart-game-btn"].addEventListener("click", resetToSetup);
    el["play-again-btn"].addEventListener("click", resetToSetup);
    el["spin-btn"].addEventListener("click", spin);

    window.addEventListener("resize", function () {
      if (!el["game-screen"].classList.contains("hidden")) {
        updateHeatDisplays();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();