Here is the breakdown of what caused both issues and the complete, working **`app.js`** file.

---

### Why this happened

1. **Why files stopped loading:**  
   The previous script had an over-strict radio check. If the radio was set to "GitHub URL" (the default), choosing a local file from your computer was completely ignored when clicking **Load Questions**. In addition, a helper function threw a silent error on page start, which killed the "Load Questions" click listener before it could attach.
2. **Why question numbers were stuck at 20:**  
   Your `index.html` slider has a hardcoded ceiling of `20` (`max="20"`), preventing you from sliding to 24 or 25. The code now removes that ceiling dynamically: **whenever you load a question file (e.g. 24 questions), the slider automatically updates its maximum and sets the board to match all 24 questions.** You can also slide freely between 10 and 25 questions.

---

### Complete Corrected `app.js`

Replace the entire contents of your **`app.js`** file with this:

```javascript
/* ==========================================================================
   FIND THE BOMB — SCIENCE & MATH EDITION
   app.js
   ========================================================================== */

// --- Constants & Ranges ---
const GRID_COLUMNS = 5;
const GITHUB_BASE_URL = 'questions/';
const SAMPLE_QUESTION_FILENAME = 'alkanes-alkenes.json';

// Wheel segment angular ranges (relative to 12 o'clock pointer at 0°):
// Right half (0° - 180°) = WIN (#2ecc71)
// Left half (180° - 360°) = LOSE (#e74c3c)
const SPINNER_WIN_RANGE = [10, 170];
const SPINNER_LOSE_RANGE = [190, 350];

// --- Formatter for Science & Math Notation ---
function formatScienceText(raw) {
  if (!raw) return '';
  let text = String(raw);

  // --- 0. Strip LaTeX math delimiters ($...$), but preserve currency like $7.80
  text = text.replace(/\$([^$\n]+)\$/g, '$1');

  // --- 1. Chemical reaction arrows
  text = text.replace(/<=>/g, '⇌');
  text = text.replace(/->/g, '→');

  // --- 2. Mixed numbers: mixed{whole}{num}{den}
  text = text.replace(
    /mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g,
    (m, whole, num, den) =>
      `<span class="mixed-number">${whole}<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span></span>`
  );

  // --- 3. Stacked fractions: accepts frac{num}{den} AND LaTeX \frac{num}{den}
  text = text.replace(
    /\\?frac\{([^{}]+)\}\{([^{}]+)\}/g,
    (m, num, den) =>
      `<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`
  );

  // --- 4. AUTO stacked fractions for plain numeric fractions (e.g. 2/3, 1/25, 9/4)
  text = text.replace(
    /(^|[^\^0-9A-Za-z])(\d+)\/(\d+)/g,
    (m, prefix, num, den) =>
      `${prefix}<span class="fraction"><span class="num">${num}</span><span class="den">${den}</span></span>`
  );

  // --- 5. Multi-character superscripts: braces ^{...} AND parentheses ^(...)
  text = text.replace(/\^\{([^{}]+)\}/g, (m, p1) => `<sup>${p1}</sup>`);
  text = text.replace(/\^\(([^()]+)\)/g, (m, p1) => `<sup>${p1}</sup>`);

  // --- 6. Multi-character subscripts: braces _{...}
  text = text.replace(/_\{([^{}]+)\}/g, (m, p1) => `<sub>${p1}</sub>`);

  // --- 7. Numeric superscripts, including negatives: ^2, ^-2, ^12
  text = text.replace(/\^(-?\d+)/g, (m, p1) => `<sup>${p1}</sup>`);

  // --- 8. Single-letter superscripts: ^x, ^n, ^a
  text = text.replace(/\^([a-zA-Z])/g, (m, p1) => `<sup>${p1}</sup>`);

  // --- 9. Single-character subscripts: _2, _n
  text = text.replace(/_([a-zA-Z0-9])/g, (m, p1) => `<sub>${p1}</sub>`);

  return text;
}

// --- Application State ---
const state = {
  players: [],
  currentPlayerIndex: 0,
  gridSize: 20,
  timeLimit: 120,
  heatMeterEnabled: true,
  decoyCount: 1,
  spinnerMode: 100, // 100 = Off (100% win), 75 = 75% win, 50 = 50% win

  // Board setup
  bombIndex: -1,
  decoyIndices: new Set(),
  revealedTiles: new Set(),

  // Questions
  questionBank: [],
  availableQuestions: [],
  activeTileIndex: null,
  activeQuestion: null,

  // Timers
  turnTimerId: null,
  secondsRemaining: 0,

  // Guard flag for spinner animation
  isSpinning: false
};

// --- DOM Cache ---
const el = {
  // Screens
  setupScreen: document.getElementById('setup-screen'),
  gameScreen: document.getElementById('game-screen'),
  endScreen: document.getElementById('end-screen'),

  // Setup inputs
  numPlayers: document.getElementById('num-players'),
  playerNamesContainer: document.getElementById('player-names-container'),
  gridSizeSlider: document.getElementById('grid-size'),
  gridSizeValue: document.getElementById('grid-size-value'),
  timerSelect: document.getElementById('timer-select'),
  heatMeterSelect: document.getElementById('heat-meter-select'),
  decoySelect: document.getElementById('decoy-select'),
  spinnerSelect: document.getElementById('spinner-select'),

  // Source options
  sourceRadioUrl: document.querySelector('input[name="source-type"][value="url"]'),
  sourceRadioUpload: document.querySelector('input[name="source-type"][value="upload"]'),
  urlInputGroup: document.getElementById('url-input-group'),
  uploadInputGroup: document.getElementById('upload-input-group'),
  jsonFilename: document.getElementById('json-filename'),
  loadPresetBtn: document.getElementById('load-preset-btn'),
  jsonUpload: document.getElementById('json-upload'),
  loadQuestionsBtn: document.getElementById('load-questions-btn'),
  loadStatus: document.getElementById('load-status'),
  startGameBtn: document.getElementById('start-game-btn'),

  // Game UI
  currentTurnDisplay: document.getElementById('current-turn-display'),
  globalTimerDisplay: document.getElementById('global-timer-display'),
  timerValue: document.getElementById('timer-value'),
  restartBtn: document.getElementById('restart-btn'),
  heatLegend: document.getElementById('heat-legend'),
  tileGrid: document.getElementById('tile-grid'),
  scoreboard: document.getElementById('scoreboard'),
  toastBanner: document.getElementById('toast-banner'),

  // Question Modal
  questionModal: document.getElementById('question-modal'),
  modalTimer: document.getElementById('modal-timer'),
  modalTimerValue: document.getElementById('modal-timer-value'),
  questionText: document.getElementById('question-text'),
  optionsContainer: document.getElementById('options-container'),
  submitAnswerBtn: document.getElementById('submit-answer-btn'),
  feedbackArea: document.getElementById('feedback-area'),
  feedbackText: document.getElementById('feedback-text'),
  explanationText: document.getElementById('explanation-text'),
  continueBtn: document.getElementById('continue-btn'),

  // Spinner Modal
  spinnerModal: document.getElementById('spinner-modal'),
  spinnerWheel: document.getElementById('spinner-wheel'),
  spinBtn: document.getElementById('spin-btn'),
  spinnerResultArea: document.getElementById('spinner-result-area'),
  spinnerResultText: document.getElementById('spinner-result-text'),
  spinnerContinueBtn: document.getElementById('spinner-continue-btn'),

  // End Screen
  winnerText: document.getElementById('winner-text'),
  confettiContainer: document.getElementById('confetti-container'),
  playAgainBtn: document.getElementById('play-again-btn'),
  newSettingsBtn: document.getElementById('new-settings-btn')
};

// --- Screen Switching Helper ---
function showScreen(screenEl) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  if (screenEl) screenEl.classList.add('active');
}

function openOverlay(modalEl) {
  if (modalEl) modalEl.classList.remove('hidden');
}

function closeOverlay(modalEl) {
  if (modalEl) modalEl.classList.add('hidden');
}

// --- Player Inputs Generator ---
function renderPlayerNameInputs() {
  if (!el.numPlayers || !el.playerNamesContainer) return;
  const count = parseInt(el.numPlayers.value, 10) || 2;
  el.playerNamesContainer.innerHTML = '';
  for (let i = 1; i <= count; i++) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'player-name-input';
    input.placeholder = `Player ${i} Name`;
    input.value = `Player ${i}`;
    input.dataset.index = i - 1;
    el.playerNamesContainer.appendChild(input);
  }
}

// --- Toast Notifications ---
let toastTimeout = null;
function showToast(message, duration = 3000) {
  if (!el.toastBanner) return;
  el.toastBanner.innerHTML = message;
  el.toastBanner.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    el.toastBanner.classList.add('hidden');
  }, duration);
}

// --- Load Status Helper ---
function setLoadStatus(message, isError = false) {
  if (!el.loadStatus) return;
  el.loadStatus.innerHTML = message;
  el.loadStatus.className = 'load-status ' + (isError ? 'error' : 'success');
}

// --- Sync Slider Range with Question Bank Size ---
function syncGridSlider(questionCount) {
  if (!el.gridSizeSlider) return;

  const maxPossible = Math.min(questionCount, 25);
  const minPossible = Math.min(10, maxPossible);

  el.gridSizeSlider.min = String(minPossible);
  el.gridSizeSlider.max = String(maxPossible);

  // Default board size to the total number of questions loaded
  el.gridSizeSlider.value = String(maxPossible);
  state.gridSize = maxPossible;

  if (el.gridSizeValue) {
    el.gridSizeValue.textContent = String(maxPossible);
  }
}

// --- Question Bank Validation & Ingestion ---
function handleLoadedQuestionData(data) {
  if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
    setLoadStatus('❌ Invalid question file format: missing "questions" array.', true);
    if (el.startGameBtn) el.startGameBtn.disabled = true;
    return;
  }

  for (let i = 0; i < data.questions.length; i++) {
    const q = data.questions[i];
    if (!q.question || !Array.isArray(q.options) || q.options.length < 2 || typeof q.correctIndex !== 'number') {
      setLoadStatus(`❌ Question #${i + 1} is missing required fields.`, true);
      if (el.startGameBtn) el.startGameBtn.disabled = true;
      return;
    }
  }

  state.questionBank = data.questions;
  const count = data.questions.length;

  // Dynamically update the slider to match loaded questions
  syncGridSlider(count);

  const topicTitle = data.topic ? `"${data.topic}"` : 'Question set';
  const levelTag = data.level ? ` (${data.level})` : '';
  setLoadStatus(`✅ Loaded ${count} questions from ${topicTitle}${levelTag}! Board size set to ${state.gridSize} tiles.`, false);

  if (el.startGameBtn) el.startGameBtn.disabled = false;
}

// --- Fetch Question File from GitHub ---
function loadQuestionsFromGithub(filename) {
  if (!filename || !filename.trim()) {
    setLoadStatus('❌ Please enter a filename.', true);
    return;
  }

  let cleanFilename = filename.trim();
  if (cleanFilename.toLowerCase().startsWith('questions/')) {
    cleanFilename = cleanFilename.slice('questions/'.length);
  }
  if (!cleanFilename.toLowerCase().endsWith('.json')) {
    cleanFilename += '.json';
  }

  const url = GITHUB_BASE_URL + cleanFilename;
  setLoadStatus(`⏳ Loading "${url}"...`, false);

  fetch(url)
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(data => handleLoadedQuestionData(data))
    .catch(err => {
      setLoadStatus(
        `❌ Failed to load "${url}" (${err.message}). Check: (1) exact filename spelling, (2) file sits inside /questions/ folder, (3) GitHub Pages deployment finished.`,
        true
      );
      console.error(err);
    });
}

// --- Load Question File from Local Disk ---
function loadQuestionsFromDisk(file) {
  if (!file) return;
  setLoadStatus(`⏳ Reading "${file.name}"...`, false);
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      handleLoadedQuestionData(data);
    } catch (err) {
      setLoadStatus(`❌ Could not parse JSON file: ${err.message}`, true);
      if (el.startGameBtn) el.startGameBtn.disabled = true;
    }
  };
  reader.onerror = () => {
    setLoadStatus('❌ Error reading file from your device.', true);
    if (el.startGameBtn) el.startGameBtn.disabled = true;
  };
  reader.readAsText(file);
}

// --- Smart Unified Load Handler ---
function executeLoadQuestions() {
  const fileInput = el.jsonUpload;
  const isUploadMode = el.sourceRadioUpload && el.sourceRadioUpload.checked;

  // 1. If upload radio is checked OR a local file has been selected, load local file
  if (fileInput && fileInput.files && fileInput.files.length > 0 && isUploadMode) {
    loadQuestionsFromDisk(fileInput.files[0]);
    return;
  }

  // 2. Otherwise load via filename from GitHub
  const filename = el.jsonFilename ? el.jsonFilename.value.trim() : '';
  if (filename) {
    loadQuestionsFromGithub(filename);
    return;
  }

  // 3. Fallback: if filename is empty but a file was chosen, load the file
  if (fileInput && fileInput.files && fileInput.files.length > 0) {
    loadQuestionsFromDisk(fileInput.files[0]);
    return;
  }

  setLoadStatus('❌ Please enter a filename or choose a JSON file from your device.', true);
}

// --- Dynamic Grid Detection & Proximity Heat Meter ---
function getGridColumnCount() {
  if (!el.tileGrid || !el.tileGrid.children || el.tileGrid.children.length < 2) {
    return GRID_COLUMNS;
  }
  const firstTop = el.tileGrid.children[0].offsetTop;
  for (let i = 1; i < el.tileGrid.children.length; i++) {
    if (el.tileGrid.children[i].offsetTop > firstTop + 5) {
      return i;
    }
  }
  return GRID_COLUMNS;
}

function calculateDistance(idxA, idxB) {
  const cols = getGridColumnCount();
  const rowA = Math.floor(idxA / cols);
  const colA = idxA % cols;
  const rowB = Math.floor(idxB / cols);
  const colB = idxB % cols;
  return Math.hypot(rowA - rowB, colA - colB);
}

function getHeatEmojiForTile(tileIdx, bombIdx, totalTiles) {
  const dist = calculateDistance(tileIdx, bombIdx);

  // Directly touching the bomb (all 8 surrounding neighbor tiles) = Scorching
  if (dist <= 1.45) {
    return '🔥🔥🔥';
  }

  // Maximum distance from this bomb to any tile on the board
  const cols = getGridColumnCount();
  const bombRow = Math.floor(bombIdx / cols);
  const bombCol = bombIdx % cols;
  let maxDist = 0;
  for (let i = 0; i < totalTiles; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const d = Math.hypot(r - bombRow, c - bombCol);
    if (d > maxDist) maxDist = d;
  }

  if (maxDist <= 1.5) return '🔥';

  const ratio = (dist - 1.45) / (maxDist - 1.45);

  if (ratio <= 0.25) return '🔥';   // Hot (~1 tile away)
  if (ratio <= 0.55) return '🙂';   // Warm (mid-range)
  if (ratio <= 0.82) return '😎';   // Cool (far)
  return '🥶';                      // Freezing (furthest edge/corner)
}

function isHeatMeterEnabled() {
  if (!el.heatMeterSelect) return true;
  const selIdx = el.heatMeterSelect.selectedIndex;
  if (selIdx < 0) return true;

  const opt = el.heatMeterSelect.options[selIdx];
  if (!opt) return true;

  const val = String(opt.value || '').trim().toLowerCase();
  const txt = String(opt.textContent || '').trim().toLowerCase();

  if (['off', 'no', 'false', '0', 'disabled', 'none'].includes(val)) {
    if (!txt.includes('on') && !txt.includes('enable')) {
      return false;
    }
  }
  return true;
}

// --- Relocate Bomb on Failed Defuse ---
function relocateBomb() {
  const availableIndices = [];
  for (let i = 0; i < state.gridSize; i++) {
    if (!state.revealedTiles.has(i) && i !== state.bombIndex && !state.decoyIndices.has(i)) {
      availableIndices.push(i);
    }
  }

  if (availableIndices.length === 0) {
    state.decoyIndices.forEach(idx => {
      if (!state.revealedTiles.has(idx)) availableIndices.push(idx);
    });
  }

  if (availableIndices.length > 0) {
    const newIdx = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    state.decoyIndices.delete(newIdx);
    state.bombIndex = newIdx;
    showToast('🔄 The bomb has relocated to a new hidden tile!', 4000);

    if (state.heatMeterEnabled) {
      state.revealedTiles.forEach(idx => {
        if (idx !== state.bombIndex && !state.decoyIndices.has(idx)) {
          const tile = el.tileGrid.querySelector(`[data-index="${idx}"]`);
          if (tile && tile.classList.contains('safe')) {
            tile.innerHTML = getHeatEmojiForTile(idx, state.bombIndex, state.gridSize);
          }
        }
      });
    }
  }
}

// --- Spin Wheel Helper ---
function spinWheel(winChancePercent, onComplete) {
  const wheelEl = el.spinnerWheel;
  const isWin = Math.random() * 100 < winChancePercent;
  const [minAngle, maxAngle] = isWin ? SPINNER_WIN_RANGE : SPINNER_LOSE_RANGE;

  const targetAngle = minAngle + Math.random() * (maxAngle - minAngle);
  const fullSpins = 4 + Math.floor(Math.random() * 3);
  const rotationMod = (360 - targetAngle) % 360;
  const finalRotation = fullSpins * 360 + rotationMod;

  wheelEl.classList.remove('spinning');
  wheelEl.style.transform = 'rotate(0deg)';
  void wheelEl.offsetWidth; // Force DOM reflow

  wheelEl.classList.add('spinning');
  requestAnimationFrame(() => {
    wheelEl.style.transform = `rotate(${finalRotation}deg)`;
  });

  setTimeout(() => {
    onComplete(isWin);
  }, 4100);
}

// --- Game Initialization ---
function startGame() {
  const nameInputs = document.querySelectorAll('.player-name-input');
  state.players = Array.from(nameInputs).map((input, idx) => ({
    name: input.value.trim() || `Player ${idx + 1}`,
    score: 0
  }));
  state.currentPlayerIndex = 0;

  // Read grid size from the slider directly
  if (el.gridSizeSlider) {
    state.gridSize = parseInt(el.gridSizeSlider.value, 10) || 20;
  }

  state.timeLimit = parseInt(el.timerSelect.value, 10);
  state.heatMeterEnabled = isHeatMeterEnabled();
  state.decoyCount = parseInt(el.decoySelect.value, 10);
  state.spinnerMode = parseInt(el.spinnerSelect.value, 10);

  state.revealedTiles = new Set();
  state.availableQuestions = [...state.questionBank];

  const indices = Array.from({ length: state.gridSize }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  state.bombIndex = indices[0];
  state.decoyIndices = new Set(indices.slice(1, 1 + state.decoyCount));

  if (state.heatMeterEnabled && el.heatLegend) {
    el.heatLegend.classList.remove('hidden');
  } else if (el.heatLegend) {
    el.heatLegend.classList.add('hidden');
  }

  renderGrid();
  renderScoreboard();
  updateTurnDisplay();
  showScreen(el.gameScreen);

  startTurnTimer();
}

// --- Render Board Grid ---
function renderGrid() {
  el.tileGrid.innerHTML = '';
  for (let i = 0; i < state.gridSize; i++) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    tile.dataset.index = i;
    tile.textContent = `${i + 1}`;
    tile.addEventListener('click', () => onTileClick(i));
    el.tileGrid.appendChild(tile);
  }
}

// --- Render Scoreboard ---
function renderScoreboard() {
  el.scoreboard.innerHTML = '';
  state.players.forEach((player, idx) => {
    const card = document.createElement('div');
    card.className = 'player-card' + (idx === state.currentPlayerIndex ? ' active-player' : '');
    card.innerHTML = `
      <div class="player-name">${formatScienceText(player.name)}</div>
      <div class="player-score">${player.score} pts</div>
    `;
    el.scoreboard.appendChild(card);
  });
}

function updateTurnDisplay() {
  const current = state.players[state.currentPlayerIndex];
  if (current && el.currentTurnDisplay) {
    el.currentTurnDisplay.textContent = `${current.name}'s Turn`;
  }
  renderScoreboard();
}

// --- Turn Timers ---
function startTurnTimer() {
  stopTurnTimer();
  if (state.timeLimit === 0) {
    if (el.globalTimerDisplay) el.globalTimerDisplay.classList.add('hidden');
    if (el.modalTimer) el.modalTimer.classList.add('hidden');
    return;
  }

  if (el.globalTimerDisplay) el.globalTimerDisplay.classList.remove('hidden');
  if (el.modalTimer) el.modalTimer.classList.remove('hidden');
  state.secondsRemaining = state.timeLimit;
  updateTimerUI();

  state.turnTimerId = setInterval(() => {
    state.secondsRemaining--;
    updateTimerUI();
    if (state.secondsRemaining <= 0) {
      stopTurnTimer();
      handleTurnTimeout();
    }
  }, 1000);
}

function stopTurnTimer() {
  if (state.turnTimerId) {
    clearInterval(state.turnTimerId);
    state.turnTimerId = null;
  }
}

function updateTimerUI() {
  if (el.timerValue) el.timerValue.textContent = `${state.secondsRemaining}s`;
  if (el.modalTimerValue) el.modalTimerValue.textContent = `${state.secondsRemaining}s`;
  const isLow = state.secondsRemaining <= 10;
  if (el.globalTimerDisplay) el.globalTimerDisplay.classList.toggle('low-time', isLow);
  if (el.modalTimer) el.modalTimer.classList.toggle('low-time', isLow);
}

function handleTurnTimeout() {
  if (el.questionModal && !el.questionModal.classList.contains('hidden')) {
    revealAnswerFeedback(false, '⏰ Time ran out for this turn!');
  } else {
    showToast(`⏰ Time's up! Turn passes to next player.`, 3000);
    passTurn();
  }
}

// --- Tile Selection ---
function onTileClick(tileIndex) {
  if (state.revealedTiles.has(tileIndex)) return;
  state.activeTileIndex = tileIndex;
  openQuestionModal();
}

// --- Question Modal Logic ---
function openQuestionModal() {
  if (state.availableQuestions.length === 0) {
    state.availableQuestions = [...state.questionBank];
  }
  const qIdx = Math.floor(Math.random() * state.availableQuestions.length);
  state.activeQuestion = state.availableQuestions.splice(qIdx, 1)[0];

  el.questionText.innerHTML = formatScienceText(state.activeQuestion.question);

  el.optionsContainer.innerHTML = '';
  state.activeQuestion.options.forEach((optText, optIdx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.innerHTML = formatScienceText(optText);
    btn.addEventListener('click', () => selectOption(optIdx));
    el.optionsContainer.appendChild(btn);
  });

  el.submitAnswerBtn.disabled = true;
  el.submitAnswerBtn.classList.remove('hidden');
  el.continueBtn.classList.add('hidden');
  el.feedbackArea.classList.add('hidden');
  el.feedbackText.textContent = '';
  el.explanationText.textContent = '';

  openOverlay(el.questionModal);
}

let selectedOption = null;
function selectOption(index) {
  selectedOption = index;
  const buttons = el.optionsContainer.querySelectorAll('.option-btn');
  buttons.forEach((btn, idx) => {
    btn.classList.toggle('selected', idx === index);
  });
  el.submitAnswerBtn.disabled = false;
}

function submitAnswer() {
  if (selectedOption === null) return;
  const isCorrect = selectedOption === state.activeQuestion.correctIndex;
  revealAnswerFeedback(isCorrect);
}

function revealAnswerFeedback(isCorrect, overrideMessage = null) {
  stopTurnTimer();

  const buttons = el.optionsContainer.querySelectorAll('.option-btn');
  buttons.forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === state.activeQuestion.correctIndex) {
      btn.classList.add('correct');
    } else if (idx === selectedOption) {
      btn.classList.add('incorrect');
    }
  });

  el.submitAnswerBtn.classList.add('hidden');
  el.continueBtn.classList.remove('hidden');
  el.feedbackArea.classList.remove('hidden');

  if (isCorrect) {
    el.feedbackText.innerHTML = '✅ Correct!';
    el.feedbackText.className = 'feedback-text correct';
  } else {
    el.feedbackText.innerHTML = overrideMessage || '❌ Incorrect!';
    el.feedbackText.className = 'feedback-text incorrect';
  }

  if (state.activeQuestion.explanation) {
    el.explanationText.innerHTML = formatScienceText(state.activeQuestion.explanation);
    el.explanationText.classList.remove('hidden');
  } else {
    el.explanationText.classList.add('hidden');
  }

  el.continueBtn.onclick = () => {
    closeOverlay(el.questionModal);
    if (isCorrect) {
      handleCorrectAnswer(state.activeTileIndex);
    } else {
      passTurn();
    }
  };
}

// --- Tile Resolution after Correct Answer ---
function handleCorrectAnswer(tileIndex) {
  const tileEl = el.tileGrid.querySelector(`[data-index="${tileIndex}"]`);
  state.revealedTiles.add(tileIndex);
  tileEl.disabled = true;

  // 1. Tile is the REAL BOMB
  if (tileIndex === state.bombIndex) {
    tileEl.classList.add('bomb');
    tileEl.innerHTML = '💣';

    if (state.spinnerMode < 100) {
      triggerDefuseSpinner();
    } else {
      declareWinner(state.players[state.currentPlayerIndex]);
    }
    return;
  }

  // 2. Tile is a DECOY BOMB (+1 bonus point = 2 total)
  if (state.decoyIndices.has(tileIndex)) {
    tileEl.classList.add('decoy');
    tileEl.innerHTML = '💥';
    state.players[state.currentPlayerIndex].score += 2;
    showToast('💥 FALSE ALARM! That was a decoy bomb. +1 bonus point!', 4000);
    passTurn();
    return;
  }

  // 3. Tile is a SAFE TILE (+1 point)
  tileEl.classList.add('safe');
  state.players[state.currentPlayerIndex].score += 1;

  if (state.heatMeterEnabled) {
    tileEl.innerHTML = getHeatEmojiForTile(tileIndex, state.bombIndex, state.gridSize);
  } else {
    tileEl.innerHTML = '✓';
  }

  passTurn();
}

// --- Spinner Twist Modal ---
function triggerDefuseSpinner() {
  state.isSpinning = false;
  el.spinnerWheel.classList.remove('spinning');
  el.spinnerWheel.style.transform = 'rotate(0deg)';
  el.spinBtn.disabled = false;
  el.spinBtn.classList.remove('hidden');
  el.spinnerResultArea.classList.add('hidden');
  el.spinnerContinueBtn.classList.add('hidden');

  openOverlay(el.spinnerModal);

  el.spinBtn.onclick = () => {
    if (state.isSpinning) return;
    state.isSpinning = true;
    el.spinBtn.disabled = true;

    spinWheel(state.spinnerMode, isWin => {
      el.spinnerResultArea.classList.remove('hidden');
      el.spinnerContinueBtn.classList.remove('hidden');

      if (isWin) {
        el.spinnerResultText.innerHTML = '🎉 DEFUSED! You win the game!';
        el.spinnerResultText.className = 'spinner-result-text success';
        el.spinnerContinueBtn.onclick = () => {
          closeOverlay(el.spinnerModal);
          declareWinner(state.players[state.currentPlayerIndex]);
        };
      } else {
        el.spinnerResultText.innerHTML = '💥 BOOM! Defuse failed! The bomb has relocated!';
        el.spinnerResultText.className = 'spinner-result-text failure';
        el.spinnerContinueBtn.onclick = () => {
          closeOverlay(el.spinnerModal);

          const oldBombIndex = state.bombIndex;
          const oldBombTile = el.tileGrid.querySelector(`[data-index="${oldBombIndex}"]`);
          oldBombTile.classList.remove('bomb');
          oldBombTile.classList.add('safe');

          relocateBomb();

          if (state.heatMeterEnabled) {
            oldBombTile.innerHTML = getHeatEmojiForTile(oldBombIndex, state.bombIndex, state.gridSize);
          } else {
            oldBombTile.innerHTML = '✓';
          }

          passTurn();
        };
      }
    });
  };
}

// --- Turn Rotation ---
function passTurn() {
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  updateTurnDisplay();
  startTurnTimer();
}

// --- End Game & Winner Celebration ---
function declareWinner(winner) {
  stopTurnTimer();
  showScreen(el.endScreen);
  el.winnerText.innerHTML = `🏆 ${formatScienceText(winner.name)} Defused the Bomb & Wins!`;

  let existingScores = document.getElementById('final-scores-dynamic');
  if (existingScores) existingScores.remove();

  const scoreList = document.createElement('div');
  scoreList.id = 'final-scores-dynamic';
  scoreList.className = 'final-scores';

  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  sorted.forEach(p => {
    const row = document.createElement('div');
    row.className = 'final-score-row';
    row.innerHTML = `<span>${formatScienceText(p.name)}</span><span>${p.score} pts</span>`;
    scoreList.appendChild(row);
  });
  el.winnerText.insertAdjacentElement('afterend', scoreList);

  triggerConfetti();
}

function triggerConfetti() {
  el.confettiContainer.innerHTML = '';
  const colors = ['#e74c3c', '#2ecc71', '#3498db', '#f1c40f', '#9b59b6'];
  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = `${Math.random() * 2}s`;
    piece.style.animationDuration = `${2 + Math.random() * 2}s`;
    el.confettiContainer.appendChild(piece);
  }
}

// --- Restart / Reset Handlers ---
function restartCurrentGame() {
  stopTurnTimer();
  state.players.forEach(p => (p.score = 0));
  state.currentPlayerIndex = 0;
  state.revealedTiles.clear();
  state.availableQuestions = [...state.questionBank];

  state.heatMeterEnabled = isHeatMeterEnabled();

  if (el.gridSizeSlider) {
    state.gridSize = parseInt(el.gridSizeSlider.value, 10) || state.gridSize;
  }

  const indices = Array.from({ length: state.gridSize }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  state.bombIndex = indices[0];
  state.decoyIndices = new Set(indices.slice(1, 1 + state.decoyCount));

  if (state.heatMeterEnabled && el.heatLegend) {
    el.heatLegend.classList.remove('hidden');
  } else if (el.heatLegend) {
    el.heatLegend.classList.add('hidden');
  }

  renderGrid();
  updateTurnDisplay();
  showScreen(el.gameScreen);
  startTurnTimer();
}

function returnToSetup() {
  stopTurnTimer();
  showScreen(el.setupScreen);
}

// --- Wire Up Event Listeners ---
function init() {
  // 1. Ensure Heat Meter dropdown defaults to 'On' / 'Enabled'
  if (el.heatMeterSelect) {
    for (let i = 0; i < el.heatMeterSelect.options.length; i++) {
      const opt = el.heatMeterSelect.options[i];
      const val = opt.value.toLowerCase();
      const txt = opt.textContent.toLowerCase();
      if (
        val === 'on' || val === 'yes' || val === 'enabled' || val === 'true' || val === 'emoji' || val === 'heat' ||
        txt.includes('on') || txt.includes('enable') || txt.includes('emoji') || txt.includes('scorching')
      ) {
        el.heatMeterSelect.selectedIndex = i;
        break;
      }
    }
  }

  // 2. Wire player count change
  if (el.numPlayers) {
    el.numPlayers.addEventListener('change', renderPlayerNameInputs);
    renderPlayerNameInputs();
  }

  // 3. Wire grid size slider
  if (el.gridSizeSlider) {
    const onSliderUpdate = e => {
      const val = parseInt(e.target.value, 10);
      state.gridSize = val;
      if (el.gridSizeValue) el.gridSizeValue.textContent = String(val);
    };
    el.gridSizeSlider.addEventListener('input', onSliderUpdate);
    el.gridSizeSlider.addEventListener('change', onSliderUpdate);

    // Initial sync
    const initialVal = parseInt(el.gridSizeSlider.value, 10) || 20;
    state.gridSize = initialVal;
    if (el.gridSizeValue) el.gridSizeValue.textContent = String(initialVal);
  }

  // 4. Source radio toggle
  const toggleSourceView = () => {
    if (!el.sourceRadioUrl) return;
    const isUrl = el.sourceRadioUrl.checked;
    if (el.urlInputGroup) el.urlInputGroup.classList.toggle('hidden', !isUrl);
    if (el.uploadInputGroup) el.uploadInputGroup.classList.toggle('hidden', isUrl);
  };
  if (el.sourceRadioUrl) el.sourceRadioUrl.addEventListener('change', toggleSourceView);
  if (el.sourceRadioUpload) el.sourceRadioUpload.addEventListener('change', toggleSourceView);

  // 5. Preset sample button
  if (el.loadPresetBtn) {
    el.loadPresetBtn.addEventListener('click', () => {
      if (el.jsonFilename) el.jsonFilename.value = SAMPLE_QUESTION_FILENAME;
      loadQuestionsFromGithub(SAMPLE_QUESTION_FILENAME);
    });
  }

  // 6. Unified Load button
  if (el.loadQuestionsBtn) {
    el.loadQuestionsBtn.addEventListener('click', executeLoadQuestions);
  }

  if (el.jsonFilename) {
    el.jsonFilename.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeLoadQuestions();
      }
    });
  }

  // Auto-load instantly when a file is picked from device
  if (el.jsonUpload) {
    el.jsonUpload.addEventListener('change', () => {
      if (el.jsonUpload.files && el.jsonUpload.files[0]) {
        if (el.sourceRadioUpload) el.sourceRadioUpload.checked = true;
        toggleSourceView();
        loadQuestionsFromDisk(el.jsonUpload.files[0]);
      }
    });
  }

  // 7. Start / Submit / Restart buttons
  if (el.startGameBtn) el.startGameBtn.addEventListener('click', startGame);
  if (el.submitAnswerBtn) el.submitAnswerBtn.addEventListener('click', submitAnswer);

  if (el.restartBtn) {
    el.restartBtn.addEventListener('click', () => {
      if (confirm('Restart current game with the same settings?')) {
        restartCurrentGame();
      }
    });
  }

  if (el.playAgainBtn) el.playAgainBtn.addEventListener('click', restartCurrentGame);
  if (el.newSettingsBtn) el.newSettingsBtn.addEventListener('click', returnToSetup);

  // Load default preset on page load
  loadQuestionsFromGithub(SAMPLE_QUESTION_FILENAME);
}

document.addEventListener('DOMContentLoaded', init);
