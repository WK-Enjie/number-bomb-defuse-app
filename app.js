/* ==========================================================================
   FIND THE BOMB — SCIENCE & MATH EDITION (APP ENGINE)
   ========================================================================== */

(function () {
  "use strict";

  // Default fallback GitHub repository (editable inside the UI or here)
  const DEFAULT_OWNER = "wk-enjie";
  const DEFAULT_REPO = "number-bomb-defuse-app";
  const QUESTIONS_DIR = "questions";
  const TEAM_COLORS = ["#38bdf8", "#34d399", "#fbbf24"];

  // --- APPLICATION STATE ---
  let questionPool = [];
  let bankMeta = { topic: "Science & Math", level: "Secondary" };

  let game = {
    teams: ["Team Alpha", "Team Bravo", "Team Charlie"],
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
    heatStamps: [],    // { emoji, label, tier } | null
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

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setStatus(htmlMsg, type) {
    const box = $("loader-status");
    if (!box) return;
    box.className = "status-banner status-" + (type || "info");
    box.innerHTML = htmlMsg;
  }

  // ========================================================================
  // 1. REPOSITORY PARSING & URL HELPERS
  // ========================================================================

  function detectHostedGitHubRepo() {
    const host = window.location.hostname || "";
    const pathParts = window.location.pathname.split("/").filter(Boolean);
    if (host.endsWith(".github.io")) {
      const owner = host.replace(/\.github\.io$/, "");
      const repo = pathParts[0] || (owner + ".github.io");
      if (owner && repo) return { owner: owner, repo: repo };
    }
    return { owner: DEFAULT_OWNER, repo: DEFAULT_REPO };
  }

  function parseRepoInput(raw) {
    const val = String(raw || "").trim();
    if (!val) return detectHostedGitHubRepo();

    // https://github.com/owner/repo(/...)
    const ghMatch = val.match(/github\.com\/([^\/\s]+)\/([^\/\s#?]+)/i);
    if (ghMatch) {
      return { owner: ghMatch[1], repo: ghMatch[2].replace(/\.git$/, "") };
    }

    // https://owner.github.io/repo(/...)
    const pagesMatch = val.match(/([^\/\s.]+)\.github\.io\/([^\/\s#?]+)/i);
    if (pagesMatch) {
      return { owner: pagesMatch[1], repo: pagesMatch[2] };
    }

    // owner/repo
    const slashParts = val.replace(/^\/+|\/+$/g, "").split("/");
    if (slashParts.length >= 2) {
      return { owner: slashParts[0], repo: slashParts[1].replace(/\.git$/, "") };
    }

    return detectHostedGitHubRepo();
  }

  function toRawGitHubUrl(urlStr) {
    // Convert https://github.com/owner/repo/blob/branch/path -> raw.githubusercontent.com
    const blobMatch = urlStr.match(/^https?:\/\/github\.com\/([^\/]+)\/([^\/]+)\/blob\/(.+)$/i);
    if (blobMatch) {
      return "https://raw.githubusercontent.com/" + blobMatch[1] + "/" + blobMatch[2] + "/" + blobMatch[3];
    }
    return urlStr;
  }

  function buildCandidateUrls(rawInput) {
    const trimmed = String(rawInput || "").trim();

    // If user pasted a direct URL to a JSON file
    if (/^https?:\/\//i.test(trimmed)) {
      return {
        label: trimmed.split("/").pop() || trimmed,
        urls: [toRawGitHubUrl(trimmed)]
      };
    }

    let clean = trimmed.replace(/^(\.\/|\/)+/, "");
    if (!clean.endsWith(".json")) clean += ".json";
    const fileOnly = clean.replace(new RegExp("^" + QUESTIONS_DIR + "/", "i"), "");
    const encodedPath = fileOnly.split("/").map(encodeURIComponent).join("/");

    const repoInfo = parseRepoInput($("github-repo-input") ? $("github-repo-input").value : "");
    const urls = [];

    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      urls.push("./" + QUESTIONS_DIR + "/" + encodedPath);
      urls.push("./" + encodedPath);
    }

    if (repoInfo && repoInfo.owner && repoInfo.repo) {
      urls.push("https://" + repoInfo.owner + ".github.io/" + repoInfo.repo + "/" + QUESTIONS_DIR + "/" + encodedPath);
      urls.push("https://raw.githubusercontent.com/" + repoInfo.owner + "/" + repoInfo.repo + "/main/" + QUESTIONS_DIR + "/" + encodedPath);
      urls.push("https://raw.githubusercontent.com/" + repoInfo.owner + "/" + repoInfo.repo + "/master/" + QUESTIONS_DIR + "/" + encodedPath);
    }

    // Deduplicate
    const uniqueUrls = Array.from(new Set(urls));
    return { label: QUESTIONS_DIR + "/" + fileOnly, urls: uniqueUrls };
  }

  // ========================================================================
  // 2. FLEXIBLE JSON PARSER & VALIDATOR
  // ========================================================================

  function normalizeOptions(rawOpts) {
    if (Array.isArray(rawOpts)) {
      return rawOpts.map(function (o) {
        if (o && typeof o === "object") {
          return String(o.text !== undefined ? o.text : (o.label !== undefined ? o.label : (o.value !== undefined ? o.value : "")));
        }
        return String(o);
      });
    }
    if (rawOpts && typeof rawOpts === "object") {
      const keys = Object.keys(rawOpts).sort();
      return keys.map(function (k) { return String(rawOpts[k]); });
    }
    return [];
  }

  function resolveAnswerIndex(q, options, qIdx) {
    const raw = q.correctIndex !== undefined ? q.correctIndex
              : q.correct_index !== undefined ? q.correct_index
              : q.answerIndex !== undefined ? q.answerIndex
              : q.answer !== undefined ? q.answer
              : q.correctAnswer !== undefined ? q.correctAnswer
              : q.correct_answer !== undefined ? q.correct_answer
              : q.correct !== undefined ? q.correct
              : q.ans !== undefined ? q.ans
              : undefined;

    if (raw === undefined || raw === null) {
      throw new Error("Question " + (qIdx + 1) + " is missing an answer field (e.g. 'correctIndex' or 'answer').");
    }

    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < options.length) {
      return raw;
    }

    if (typeof raw === "string") {
      const trimmed = raw.trim();

      // Exact option match first (handles numeric answers like "2" that are option text)
      const exactIdx = options.findIndex(function (opt) {
        return String(opt).trim().toLowerCase() === trimmed.toLowerCase();
      });
      if (exactIdx !== -1) return exactIdx;

      // Single letter A-F
      if (/^[A-Za-z]$/.test(trimmed)) {
        const letterIdx = trimmed.toUpperCase().charCodeAt(0) - 65;
        if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
      }

      // Numeric string index
      if (/^\d+$/.test(trimmed)) {
        const parsed = parseInt(trimmed, 10);
        if (parsed >= 0 && parsed < options.length) return parsed;
      }
    }

    throw new Error("Question " + (qIdx + 1) + " has an unrecognized answer: " + raw);
  }

  function processBankJSON(data, sourceLabel) {
    const rawList = Array.isArray(data) ? data
                  : (data && Array.isArray(data.questions)) ? data.questions
                  : (data && Array.isArray(data.items)) ? data.items
                  : (data && Array.isArray(data.quiz)) ? data.quiz
                  : (data && Array.isArray(data.data)) ? data.data
                  : null;

    if (!rawList) {
      throw new Error("JSON must be an array or contain a 'questions' array.");
    }

    const validated = [];
    rawList.forEach(function (q, idx) {
      const qText = q.question || q.q || q.prompt || q.stem || q.text;
      const options = normalizeOptions(q.options || q.choices || q.answers);

      if (!qText || options.length < 2) {
        throw new Error("Question " + (idx + 1) + " needs question text and at least 2 options.");
      }

      const correctIdx = resolveAnswerIndex(q, options, idx);
      validated.push({
        question: String(qText),
        options: options,
        correctIndex: correctIdx,
        explanation: String(q.explanation || q.solution || q.working || q.reason || "No explanation provided.")
      });
    });

    if (validated.length < 4) {
      throw new Error("Loaded " + validated.length + " questions. At least 4 questions are required.");
    }

    questionPool = validated;
    bankMeta.topic = (data && (data.topic || data.title || data.subject)) || "Science & Math";
    bankMeta.level = (data && (data.level || data.grade)) || "Classroom";

    $("badge-topic").textContent = bankMeta.topic;
    $("badge-level").textContent = bankMeta.level;
    $("badge-count").textContent = questionPool.length + " Questions";
    $("stats-badge-bar").classList.remove("hidden");

    // Dynamically configure board slider to match available questions
    const slider = $("tile-slider");
    const minTiles = Math.min(16, questionPool.length);
    const maxTiles = Math.min(25, questionPool.length);
    slider.min = minTiles;
    slider.max = maxTiles;
    slider.value = Math.min(16, maxTiles);
    slider.disabled = (minTiles === maxTiles);

    $("tile-slider-display").textContent = slider.value;
    $("slider-min-label").textContent = minTiles;
    $("slider-mid-label").textContent = Math.round((minTiles + maxTiles) / 2);
    $("slider-max-label").textContent = maxTiles;

    $("btn-start-game").disabled = false;

    setStatus(
      "✅ Loaded <strong>" + questionPool.length + " questions</strong> from <code>" + escapeHTML(sourceLabel) + "</code><br>" +
      "Topic: <strong>" + escapeHTML(bankMeta.topic) + "</strong> (" + escapeHTML(bankMeta.level) + ")",
      "success"
    );
  }

  // ========================================================================
  // 3. GITHUB FETCHER & FOLDER SCANNER
  // ========================================================================

  async function fetchQuestionBank(rawInput) {
    const loadBtn = $("btn-load-filename");
    loadBtn.disabled = true;
    loadBtn.textContent = "Loading...";
    $("btn-start-game").disabled = true;

    const target = buildCandidateUrls(rawInput);
    setStatus("⏳ Fetching <code>" + escapeHTML(target.label) + "</code>...", "info");

    let fetchedText = null;
    let successUrl = null;
    const attempts = [];

    for (let i = 0; i < target.urls.length; i++) {
      const url = target.urls[i];
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const text = await res.text();
          // Skip HTML error pages returned with HTTP 200
          if (text.trim().startsWith("<")) {
            attempts.push("HTML response at " + url);
            continue;
          }
          fetchedText = text;
          successUrl = url;
          break;
        } else {
          attempts.push("HTTP " + res.status + " — " + url);
        }
      } catch (err) {
        attempts.push((err.message || "Network error") + " — " + url);
      }
    }

    loadBtn.disabled = false;
    loadBtn.textContent = "Load";

    if (fetchedText !== null) {
      try {
        const parsed = JSON.parse(fetchedText);
        processBankJSON(parsed, target.label);
      } catch (parseErr) {
        setStatus(
          "❌ Downloaded <code>" + escapeHTML(successUrl) + "</code>, but JSON validation failed:<br>" +
          escapeHTML(parseErr.message),
          "error"
        );
      }
      return;
    }

    const repoNote = "Make sure the repository is <strong>Public</strong>, the filename spelling/casing matches GitHub exactly, and the file lives inside <code>" + QUESTIONS_DIR + "/</code>.";
    setStatus(
      "❌ Could not load <code>" + escapeHTML(target.label) + "</code>.<br>" +
      repoNote + "<br><small>Checked:<br>• " + attempts.map(escapeHTML).join("<br>• ") + "</small>",
      "error"
    );
  }

  async function scanQuestionsFolder() {
    const btn = $("btn-scan-folder");
    const repoInfo = parseRepoInput($("github-repo-input").value);
    btn.disabled = true;
    btn.textContent = "Scanning...";

    const apiUrl = "https://api.github.com/repos/" + encodeURIComponent(repoInfo.owner) + "/" + encodeURIComponent(repoInfo.repo) + "/contents/" + QUESTIONS_DIR;
    setStatus("⏳ Scanning <code>" + escapeHTML(repoInfo.owner + "/" + repoInfo.repo + "/" + QUESTIONS_DIR) + "</code>...", "info");

    try {
      const res = await fetch(apiUrl, { cache: "no-store" });
      if (!res.ok) {
        throw new Error("GitHub API returned HTTP " + res.status + " (check repo name, public visibility, or folder name '" + QUESTIONS_DIR + "').");
      }
      const entries = await res.json();
      if (!Array.isArray(entries)) {
        throw new Error("Expected a folder listing from GitHub.");
      }

      const jsonFiles = entries
        .filter(function (item) { return item.type === "file" && /\.json$/i.test(item.name); })
        .sort(function (a, b) { return a.name.localeCompare(b.name); });

      if (jsonFiles.length === 0) {
        throw new Error("No .json files found inside '" + QUESTIONS_DIR + "/'.");
      }

      const select = $("preset-select");
      select.innerHTML = '<option value="">-- Select a file (' + jsonFiles.length + ' found) --</option>';
      jsonFiles.forEach(function (file) {
        const opt = document.createElement("option");
        opt.value = file.name;
        opt.textContent = file.name;
        select.appendChild(opt);
      });

      // Pre-select the first file in the input box
      $("custom-filename-input").value = jsonFiles[0].name;
      setStatus(
        "✅ Found <strong>" + jsonFiles.length + " JSON files</strong> in <code>" + escapeHTML(repoInfo.owner + "/" + repoInfo.repo + "/" + QUESTIONS_DIR) + "</code>. Pick one from the dropdown above!",
        "success"
      );
    } catch (err) {
      setStatus("❌ Folder scan failed: " + escapeHTML(err.message), "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Scan Folder";
    }
  }

  // ========================================================================
  // 4. BUILT-IN DEMO BANK (INSTANT TESTING)
  // ========================================================================

  function getDemoBank() {
    return {
      topic: "Sec 1 Algebra (Demo)",
      level: "G3",
      questions: [
        { question: "Simplify $3x + 5x - 2x$.", options: ["$6x$", "$8x$", "$10x$", "$6x^3$"], answer: 0, explanation: "$3 + 5 - 2 = 6$, so the simplified expression is $6x$." },
        { question: "Expand $4(2x - 3)$.", options: ["$8x - 3$", "$8x - 12$", "$6x - 12$", "$8x + 12$"], answer: 1, explanation: "Multiply both terms inside the brackets by $4$: $4(2x) - 4(3) = 8x - 12$." },
        { question: "Solve for $x$: $2x + 7 = 19$.", options: ["$5$", "$6$", "$7$", "$13$"], answer: 1, explanation: "$2x = 19 - 7 = 12$, so $x = 6$." },
        { question: "Evaluate $3a - b$ when $a = 4$ and $b = -2$.", options: ["$10$", "$14$", "$6$", "$12$"], answer: 1, explanation: "$3(4) - (-2) = 12 + 2 = 14$." },
        { question: "Factorise $6y + 9$ completely.", options: ["$3(2y + 3)$", "$6(y + 3)$", "$3(2y + 9)$", "$9(y + 1)$"], answer: 0, explanation: "The HCF of $6y$ and $9$ is $3$: $3(2y + 3)$." },
        { question: "Simplify $5p - 2q - 3p + 7q$.", options: ["$2p + 5q$", "$2p - 9q$", "$8p + 5q$", "$2p + 9q$"], answer: 0, explanation: "Group like terms: $(5p - 3p) + (-2q + 7q) = 2p + 5q$." },
        { question: "Solve $\\frac{x}{4} = 5$.", options: ["$1.25$", "$9$", "$20$", "$1$"], answer: 2, explanation: "Multiply both sides by $4$: $x = 5 \\times 4 = 20$." },
        { question: "Expand and simplify $2(x + 3) + 3(x - 1)$.", options: ["$5x + 2$", "$5x + 3$", "$5x + 9$", "$6x + 3$"], answer: 1, explanation: "$2x + 6 + 3x - 3 = 5x + 3$." },
        { question: "A notebook costs $3 and a pen costs $x. What is the total cost of $2$ notebooks and $4$ pens?", options: ["$6 + 4x$", "$3 + 4x$", "$6x + 4$", "$10x$"], answer: 0, explanation: "2 notebooks cost $6 and 4 pens cost $4x, giving $6 + 4x$." },
        { question: "Solve $5x - 8 = 2x + 7$.", options: ["$3$", "$5$", "$-5$", "$15$"], answer: 1, explanation: "$5x - 2x = 7 + 8 \\rightarrow 3x = 15 \\rightarrow x = 5$." },
        { question: "Simplify $-3(2m - 5)$.", options: ["$-6m - 15$", "$-6m + 15$", "$6m - 15$", "$-5m + 15$"], answer: 1, explanation: "$(-3)(2m) = -6m$ and $(-3)(-5) = +15$." },
        { question: "Find the value of $x^2 + 2x$ when $x = -3$.", options: ["$-15$", "$3$", "$15$", "$-3$"], answer: 1, explanation: "$(-3)^2 + 2(-3) = 9 - 6 = 3$." },
        { question: "Express $\\frac{x}{2} + \\frac{x}{3}$ as a single fraction.", options: ["$\\frac{2x}{5}$", "$\\frac{5x}{6}$", "$\\frac{x}{6}$", "$\\frac{5x}{5}$"], answer: 1, explanation: "Common denominator is $6$: $\\frac{3x}{6} + \\frac{2x}{6} = \\frac{5x}{6}$." },
        { question: "Factorise $12a - 18b$ completely.", options: ["$2(6a - 9b)$", "$3(4a - 6b)$", "$6(2a - 3b)$", "$12(a - 6b)$"], answer: 2, explanation: "The highest common factor of $12$ and $18$ is $6$." },
        { question: "Solve $3(y - 2) = 12$.", options: ["$2$", "$4$", "$6$", "$8$"], answer: 2, explanation: "Divide both sides by $3$: $y - 2 = 4$, so $y = 6$." },
        { question: "Simplify $7k - (2k - 5)$.", options: ["$5k - 5$", "$5k + 5$", "$9k - 5$", "$5k - 2$"], answer: 1, explanation: "Distribute the negative sign: $7k - 2k + 5 = 5k + 5$." }
      ]
    };
  }

  // ========================================================================
  // 5. SCIENCE & MATH TEXT FORMATTER
  // ========================================================================

  function formatScienceText(raw) {
    if (raw == null) return "";
    let text = String(raw);

    // Protect currency like $5 or $12.50 before stripping LaTeX $...$
    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, function (m) {
      currencies.push(m);
      return "@@CURRENCY" + (currencies.length - 1) + "@@";
    });

    text = text.replace(/\$([^$\n]+)\$/g, "$1");
    text = escapeHTML(text);

    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");
    text = text.replace(/\\rightarrow/g, "→");
    text = text.replace(/\\times/g, "×");
    text = text.replace(/\\div/g, "÷");
    text = text.replace(/\\pm/g, "±");
    text = text.replace(/\\le/g, "≤");
    text = text.replace(/\\ge/g, "≥");
    text = text.replace(/\\neq/g, "≠");
    text = text.replace(/\\pi/g, "π");
    text = text.replace(/\\sqrt\{([^{}]+)\}/g, '√<span class="sqrt-bar">$1</span>');

    text = text.replace(/mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g, function (_, w, n, d) {
      return '<span class="mixed-number">' + w + '<span class="fraction"><span class="num">' + n + '</span><span class="den">' + d + '</span></span></span>';
    });

    text = text.replace(/\\?frac\{([^{}]+)\}\{([^{}]+)\}/g, function (_, n, d) {
      return '<span class="fraction"><span class="num">' + n + '</span><span class="den">' + d + '</span></span>';
    });

    text = text.replace(/(^|[^\w/])(\d+)\/(\d+)(?=[^\w/]|$)/g, function (_, prefix, n, d) {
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
  // 6. GAME ENGINE
  // ========================================================================

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function getGridColumns(tileCount) {
    if (tileCount <= 9) return 3;
    if (tileCount <= 16) return 4;
    return 5;
  }

  function renderTeamInputs(countRaw) {
    const count = (countRaw === 2 || countRaw === "2") ? 2 : 3;
    const container = $("team-inputs-grid");
    const defaults = ["Team Alpha", "Team Bravo", "Team Charlie"];
    const existing = Array.from(container.querySelectorAll("input")).map(function (i) { return i.value; });

    container.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "form-control team-input-" + i;
      inp.placeholder = "Team " + (i + 1);
      inp.value = existing[i] || defaults[i] || ("Team " + (i + 1));
      container.appendChild(inp);
    }
  }

  function startGame() {
    if (questionPool.length < 4) return;

    clearInterval(game.activeTimerInterval);
    $("turn-timer-display").classList.add("hidden");

    const inputs = $("team-inputs-grid").querySelectorAll("input");
    game.teams = Array.from(inputs).map(function (inp, idx) {
      return inp.value.trim() || ("Team " + (idx + 1));
    });
    game.scores = new Array(game.teams.length).fill(0);
    game.activeTeamIdx = 0;

    game.tileCount = Math.min(questionPool.length, parseInt($("tile-slider").value, 10) || 16);
    const requestedDecoys = parseInt($("decoy-select").value, 10);
    game.decoyCount = Math.min(Math.max(0, Number.isNaN(requestedDecoys) ? 0 : requestedDecoys), Math.max(0, game.tileCount - 2));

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
  }

  function renderBoard() {
    const grid = $("board-grid");
    const cols = getGridColumns(game.tileCount);
    grid.style.setProperty("--grid-cols", cols);
    grid.innerHTML = "";

    let remaining = 0;

    for (let i = 0; i < game.tileCount; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tile-btn";

      if (!game.revealedMap[i]) {
        remaining++;
        btn.textContent = i + 1;
        btn.addEventListener("click", (function (tileIdx) {
          return function () { openTileQuestion(tileIdx); };
        })(i));
      } else {
        btn.disabled = true;
        const type = game.revealedTypes[i];

        if (type === "bomb-defused") {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = '<span class="tile-main-icon">💣</span><span class="tile-sub-label">Defused</span>';
        } else if (type === "bomb-escaped") {
          btn.classList.add("revealed-bomb");
          btn.innerHTML = '<span class="tile-main-icon">💥</span><span class="tile-sub-label">Escaped</span>';
        } else if (type === "decoy") {
          btn.classList.add("revealed-decoy");
          btn.innerHTML = '<span class="tile-main-icon">🧨</span><span class="tile-sub-label">Decoy</span>';
        } else if (type === "missed") {
          btn.classList.add("revealed-missed");
          btn.innerHTML = '<span class="tile-main-icon">❌</span><span class="tile-sub-label">Missed</span>';
        } else {
          const heat = game.heatStamps[i];
          if (heat) {
            btn.classList.add(heat.tier);
            btn.innerHTML = '<span class="tile-main-icon">' + heat.emoji + '</span><span class="tile-sub-label">' + heat.label + '</span>';
          } else {
            btn.classList.add("revealed-safe");
            btn.innerHTML = '<span class="tile-main-icon">✅</span><span class="tile-sub-label">Wiped</span>';
          }
        }
      }

      grid.appendChild(btn);
    }

    $("tiles-left-count").textContent = remaining;
  }

  function updateScoreboard() {
    const sb = $("scoreboard");
    sb.innerHTML = "";
    game.teams.forEach(function (name, idx) {
      const card = document.createElement("div");
      card.className = "team-badge-card" + (idx === game.activeTeamIdx ? " active-turn" : "");
      card.style.setProperty("--team-accent", TEAM_COLORS[idx % TEAM_COLORS.length]);
      card.innerHTML =
        '<div class="team-badge-name">' + escapeHTML(name) + '</div>' +
        '<div class="team-badge-score">' + game.scores[idx] + ' pts</div>';
      sb.appendChild(card);
    });
  }

  function updateTurnBanner() {
    const color = TEAM_COLORS[game.activeTeamIdx % TEAM_COLORS.length];
    $("active-team-name").textContent = game.teams[game.activeTeamIdx];
    $("active-team-name").style.color = color;
    $("active-team-dot").style.background = color;
    $("active-team-dot").style.color = color;
  }

  function calculateHeat(tileIdx) {
    const cols = getGridColumns(game.tileCount);
    const r1 = Math.floor(tileIdx / cols);
    const c1 = tileIdx % cols;
    const r2 = Math.floor(game.bombIndex / cols);
    const c2 = game.bombIndex % cols;

    const rowDiff = Math.abs(r1 - r2);
    const colDiff = Math.abs(c1 - c2);
    const dist = Math.sqrt(rowDiff * rowDiff + colDiff * colDiff);

    if (rowDiff <= 1 && colDiff <= 1) return { emoji: "🔥🔥🔥", label: "Scorching", tier: "heat-scorching" };
    if (dist <= 2.25) return { emoji: "🔥", label: "Hot", tier: "heat-hot" };
    if (dist <= 3.25) return { emoji: "🙂", label: "Warm", tier: "heat-warm" };
    if (dist <= 4.25) return { emoji: "😎", label: "Cool", tier: "heat-cool" };
    return { emoji: "🥶", label: "Cold", tier: "heat-freezing" };
  }

  function showNoticeModal(icon, title, bodyHtml, statusType, onProceed) {
    $("notice-icon").textContent = icon;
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
  // 7. QUESTION & TURN WORKFLOW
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
      btn.addEventListener("click", function () { selectOption(idx); });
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
      btn.classList.toggle("selected", i === idx);
    });
    $("btn-submit-answer").disabled = false;
  }

  function submitAnswer() {
    if (game.selectedOptionIdx === null || game.answered) return;
    clearInterval(game.activeTimerInterval);
    game.answered = true;

    const correctIdx = game.activeQuestion.correctIndex;
    const isCorrect = (game.selectedOptionIdx === correctIdx);
    game.lastAnswerCorrect = isCorrect;

    const buttons = $("modal-options-list").querySelectorAll(".option-btn");
    buttons.forEach(function (btn, idx) {
      btn.disabled = true;
      if (idx === correctIdx) btn.classList.add("correct");
      else if (idx === game.selectedOptionIdx && !isCorrect) btn.classList.add("incorrect");
    });

    $("modal-explanation-content").innerHTML = formatScienceText(game.activeQuestion.explanation);
    $("modal-explanation-card").classList.remove("hidden");

    $("btn-submit-answer").classList.add("hidden");
    $("btn-continue-turn").classList.remove("hidden");

    if (isCorrect) {
      game.scores[game.activeTeamIdx] += 1;
      updateScoreboard();
    }
  }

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

  function continueTurn() {
    $("question-modal").classList.add("hidden");
    const tileIdx = game.currentTileIdx;
    game.revealedMap[tileIdx] = true;

    if (tileIdx === game.bombIndex) {
      if (game.lastAnswerCorrect) triggerBombSpinner(tileIdx);
      else triggerMissedBomb(tileIdx);
    } else if (game.decoyIndices.indexOf(tileIdx) !== -1) {
      triggerDecoyOutcome(tileIdx);
    } else {
      triggerSafeOutcome(tileIdx);
    }
  }

  function triggerSafeOutcome(tileIdx) {
    if (game.lastAnswerCorrect) {
      game.revealedTypes[tileIdx] = "safe";
      game.heatStamps[tileIdx] = calculateHeat(tileIdx);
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
        "🧨",
        "Decoy Bomb!",
        "<strong>" + teamName + "</strong> answered correctly and uncovered a Decoy Bomb!<br>+1 Bonus Point awarded (<strong>+2 pts total</strong>).",
        "warning",
        advanceTurn
      );
    } else {
      renderBoard();
      showNoticeModal(
        "🧨",
        "Decoy Bomb (Missed)",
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
        "💥",
        "Bomb Escaped!",
        "<strong>" + teamName + "</strong> hit the Real Bomb but missed the question.<br>The bomb relocated to a new hidden tile and <strong>all proximity heat sensors were wiped!</strong>",
        "error",
        advanceTurn
      );
    } else {
      showNoticeModal(
        "💥",
        "Bomb Detonated!",
        "<strong>" + teamName + "</strong> hit the Real Bomb on the final tile and missed the question. Mission over!",
        "error",
        finishGame
      );
    }
  }

  function triggerBombSpinner(tileIdx) {
    const outcomeBox = $("spinner-outcome-box");
    const proceedBtn = $("btn-spinner-proceed");
    const wheel = $("spinner-wheel");
    const needle = $("spinner-needle");
    const teamName = escapeHTML(game.teams[game.activeTeamIdx]);

    const greenDeg = Math.round((game.defuseChance / 100) * 360);
    wheel.style.background = "conic-gradient(#22c55e 0deg " + greenDeg + "deg, #ef4444 " + greenDeg + "deg 360deg)";
    $("spinner-chance-label").textContent = game.defuseChance + "%";

    outcomeBox.classList.add("hidden");
    proceedBtn.classList.add("hidden");

    $("spinner-title").textContent = "💣 Real Bomb Found!";
    $("spinner-subtitle").textContent =
      game.teams[game.activeTeamIdx] + " answered correctly! Spinning defusal dial (" + game.defuseChance + "% chance)...";

    // Decide outcome and compute matching needle angle
    const defused = (game.defuseChance >= 100) || (Math.random() * 100 < game.defuseChance);
    let landingAngle;
    if (defused) {
      const safeMax = Math.max(12, greenDeg - 10);
      landingAngle = 10 + Math.random() * (safeMax - 10);
    } else {
      const redStart = Math.min(350, greenDeg + 10);
      landingAngle = redStart + Math.random() * (350 - redStart);
    }

    // Reset needle cleanly before spinning
    needle.style.transition = "none";
    needle.style.transform = "rotate(0deg)";
    $("spinner-modal").classList.remove("hidden");

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        needle.style.transition = "transform 2.2s cubic-bezier(0.12, 0.85, 0.2, 1)";
        needle.style.transform = "rotate(" + (1800 + landingAngle) + "deg)";
      });
    });

    setTimeout(function () {
      outcomeBox.classList.remove("hidden");
      proceedBtn.classList.remove("hidden");

      if (defused) {
        game.revealedTypes[tileIdx] = "bomb-defused";
        game.scores[game.activeTeamIdx] += 2;
        updateScoreboard();

        outcomeBox.className = "status-banner status-success";
        outcomeBox.innerHTML =
          "🎉 <strong>BOMB DEFUSED!</strong><br>" +
          teamName + " earns +2 Defusal Bonus Points (<strong>+3 pts total</strong>) and completes the mission!";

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
          ? "💥 <strong>DEFUSAL FAILED!</strong><br>The bomb relocated to a new hidden tile and <strong>all proximity heat sensors were wiped!</strong>"
          : "💥 <strong>DEFUSAL FAILED!</strong><br>No hidden tiles remain for the bomb to relocate to. Mission over!";

        proceedBtn.onclick = function () {
          $("spinner-modal").classList.add("hidden");
          renderBoard();
          if (relocated) advanceTurn();
          else finishGame();
        };
      }
    }, 2350);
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
    if (game.revealedMap.every(Boolean)) {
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

    const topScore = standings.length > 0 ? standings[0].score : 0;

    standings.forEach(function (team, idx) {
      const isWinner = team.score === topScore;
      const row = document.createElement("div");
      row.className = "rank-row" + (isWinner ? " winner" : "");
      row.innerHTML =
        "<span>" + (isWinner ? "🏆 " : "#" + (idx + 1) + " ") + escapeHTML(team.name) + "</span>" +
        "<span>" + team.score + " pts</span>";
      container.appendChild(row);
    });

    $("gameover-modal").classList.remove("hidden");
  }

  // ========================================================================
  // 8. INITIALIZATION & EVENT WIRING
  // ========================================================================

  function init() {
    const detected = detectHostedGitHubRepo();
    $("github-repo-input").value = detected.owner + "/" + detected.repo;

    $("btn-scan-folder").addEventListener("click", scanQuestionsFolder);

    $("btn-load-filename").addEventListener("click", function () {
      const val = $("custom-filename-input").value.trim();
      if (!val) {
        setStatus("⚠️ Enter a filename or GitHub URL first.", "error");
        return;
      }
      fetchQuestionBank(val);
    });

    $("custom-filename-input").addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        $("btn-load-filename").click();
      }
    });

    $("preset-select").addEventListener("change", function () {
      if (!this.value) return;
      $("custom-filename-input").value = this.value;
      fetchQuestionBank(this.value);
    });

    $("file-upload-input").addEventListener("change", function () {
      const file = this.files && this.files[0];
      if (!file) return;
      setStatus("⏳ Reading <code>" + escapeHTML(file.name) + "</code>...", "info");

      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          processBankJSON(JSON.parse(e.target.result), file.name);
        } catch (err) {
          setStatus("❌ JSON error: " + escapeHTML(err.message), "error");
        }
      };
      reader.onerror = function () {
        setStatus("❌ Failed to read local file.", "error");
      };
      reader.readAsText(file);
    });

    $("btn-apply-paste").addEventListener("click", function () {
      const raw = $("paste-json-input").value.trim();
      if (!raw) {
        setStatus("⚠️ Paste JSON content first.", "error");
        return;
      }
      try {
        processBankJSON(JSON.parse(raw), "Pasted JSON");
      } catch (err) {
        setStatus("❌ JSON parsing failed: " + escapeHTML(err.message), "error");
      }
    });

    $("btn-load-demo").addEventListener("click", function () {
      processBankJSON(getDemoBank(), "Built-in Demo Bank");
    });

    $("team-select").addEventListener("change", function () {
      renderTeamInputs(this.value);
    });

    $("tile-slider").addEventListener("input", function () {
      $("tile-slider-display").textContent = this.value;
    });

    $("btn-start-game").addEventListener("click", startGame);
    $("btn-submit-answer").addEventListener("click", submitAnswer);
    $("btn-continue-turn").addEventListener("click", continueTurn);

    $("btn-quit-game").addEventListener("click", function () {
      if (confirm("End current mission and return to setup?")) {
        clearInterval(game.activeTimerInterval);
        $("game-screen").classList.add("hidden");
        $("setup-screen").classList.remove("hidden");
      }
    });

    $("btn-play-again").addEventListener("click", function () {
      clearInterval(game.activeTimerInterval);
      $("gameover-modal").classList.add("hidden");
      $("game-screen").classList.add("hidden");
      $("setup-screen").classList.remove("hidden");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();