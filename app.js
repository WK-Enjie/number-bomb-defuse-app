The reason the game stopped working completely is because **triple backticks (```` ``` ````)** were accidentally copied into your `.js`, `.css`, or `.html` files. 

In code editors, triple backticks are **not valid code**—they are just markdown display markers used by chat platforms. If even a single line with ```` ``` ```` is pasted into `app.js`, JavaScript crashes with a fatal `SyntaxError` on line 1, which shuts down the entire script and causes all buttons, styling, and game logic to freeze.

Here is the clean, rock-solid code for all 3 files.

> **Important:** When copying each file below, copy **only the code inside the box**. Do **NOT** copy any lines containing ```` ``` ````.

---

### File 1: `index.html`

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Find the Bomb — Science & Math Edition</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="app-container">
    <!-- Header -->
    <header class="app-header">
      <div class="header-badge">Classroom Quiz Game</div>
      <h1>💣 Find the Bomb — Science & Math Edition</h1>
      <p class="subtitle">Answer questions, read the heat sensors, avoid decoys, and defuse the hidden bomb!</p>
    </header>

    <!-- SETUP SCREEN -->
    <main id="setup-panel" class="setup-panel">
      <!-- 1. Question Bank Loader -->
      <section class="card">
        <div class="card-title-row">
          <span class="step-badge">1</span>
          <div>
            <h2>Load Question Bank</h2>
            <p class="card-desc">Choose a quick preset, type a filename from your <code>questions/</code> folder, or upload a local JSON file directly.</p>
          </div>
        </div>

        <!-- Presets -->
        <div class="preset-row">
          <span class="preset-label">Presets:</span>
          <button type="button" class="preset-btn" data-bank="s1-emath-algebra-G3-5">s1-emath-algebra-G3-5</button>
          <button type="button" class="preset-btn" data-bank="s1-emath-algebra-G3-1">s1-emath-algebra-G3-1</button>
          <button type="button" class="preset-btn" data-bank="alkanes-alkenes">alkanes-alkenes</button>
        </div>

        <!-- Input Row -->
        <div class="input-row">
          <input type="text" id="bank-input" placeholder="e.g. s1-emath-algebra-G3-5" value="s1-emath-algebra-G3-5" />
          <button type="button" id="load-bank-btn" class="btn btn-primary">Load From Repository</button>
        </div>

        <!-- Direct Upload Option -->
        <div class="file-upload-row">
          <span>Or test immediately:</span>
          <label for="local-file-input" class="btn btn-secondary file-upload-label">📁 Upload JSON File</label>
          <input type="file" id="local-file-input" accept=".json" class="hidden-file-input" />
        </div>

        <!-- Status Box -->
        <div id="status-box" class="status-box status-info">
          Click <strong>"Load From Repository"</strong> or <strong>"Upload JSON File"</strong> to begin.
        </div>

        <!-- Metadata Grid -->
        <div class="meta-bar">
          <div class="meta-col">
            <span class="meta-label">Topic</span>
            <span id="topic-text" class="meta-value">—</span>
          </div>
          <div class="meta-col">
            <span class="meta-label">Level</span>
            <span id="level-text" class="meta-value">—</span>
          </div>
          <div class="meta-col">
            <span class="meta-label">Questions Loaded</span>
            <span id="count-text" class="meta-value">0 Questions</span>
          </div>
        </div>
      </section>

      <!-- 2. Game Settings -->
      <section class="card">
        <div class="card-title-row">
          <span class="step-badge">2</span>
          <div>
            <h2>Game Rules & Options</h2>
            <p class="card-desc">Configure the board size, player teams, turn timers, and twists.</p>
          </div>
        </div>

        <div class="settings-grid">
          <div class="setting-item full-width">
            <div class="slider-label-row">
              <label for="grid-size">Board Tiles: <strong id="grid-size-text">20</strong> Tiles</label>
              <span class="slider-hint">(Unlocks up to 25 once question bank is loaded)</span>
            </div>
            <input type="range" id="grid-size" min="16" max="20" value="20" disabled />
          </div>

          <div class="setting-item">
            <label for="player-count">Players / Teams</label>
            <select id="player-count">
              <option value="2" selected>2 Teams</option>
              <option value="3">3 Teams</option>
              <option value="4">4 Teams</option>
              <option value="5">5 Teams</option>
              <option value="6">6 Teams</option>
            </select>
          </div>

          <div class="setting-item">
            <label for="turn-timer">Turn Timer</label>
            <select id="turn-timer">
              <option value="60" selected>60 Seconds</option>
              <option value="120">120 Seconds</option>
              <option value="0">No Timer (Untimed)</option>
            </select>
          </div>

          <div class="setting-item">
            <label for="heat-meter-toggle">Proximity Heat Sensors</label>
            <select id="heat-meter-toggle">
              <option value="on" selected>Enabled (Stamps Heat on Tiles)</option>
              <option value="off">Disabled</option>
            </select>
          </div>

          <div class="setting-item">
            <label for="decoy-count">Decoy Bombs (⚡)</label>
            <select id="decoy-count">
              <option value="0">0 Decoys</option>
              <option value="1" selected>1 Decoy (+2 pts)</option>
              <option value="2">2 Decoys (+2 pts)</option>
            </select>
          </div>

          <div class="setting-item full-width">
            <label for="defuse-rate">Defusal Twist on Real Bomb</label>
            <select id="defuse-rate">
              <option value="100" selected>100% Guaranteed Defuse (+3 pts)</option>
              <option value="75">75% Defusal Spinner (25% Fail Causes Bomb Relocation)</option>
              <option value="50">50% Defusal Spinner (50% Fail Causes Bomb Relocation)</option>
            </select>
          </div>
        </div>

        <div id="player-names-container" class="player-names-grid"></div>

        <button type="button" id="start-game-btn" class="btn btn-success btn-large" disabled>
          ▶ Start Game
        </button>
      </section>
    </main>

    <!-- GAMEPLAY SCREEN -->
    <main id="game-panel" class="game-panel hidden">
      <!-- HUD -->
      <section class="game-hud">
        <div id="scoreboard" class="scoreboard"></div>
        <div class="status-bar">
          <div id="turn-display" class="hud-box turn-box">Current Turn: <strong>Team 1</strong></div>
          <div id="timer-display" class="hud-box timer-box">⏱ 60s</div>
        </div>
        <div id="heat-display" class="heat-box">
          <strong>Proximity Sensor:</strong> <span>Pick a safe tile to scan for proximity heat...</span>
        </div>
      </section>

      <!-- Board Grid -->
      <section class="board-card">
        <div id="board-grid" class="board-grid"></div>
      </section>
    </main>

    <!-- QUESTION MODAL (Two-Step Submit -> Continue) -->
    <div id="question-modal" class="modal-backdrop hidden">
      <div class="modal-card">
        <div class="modal-header">
          <h3 id="modal-title">Tile Challenge</h3>
          <span class="modal-pill">1 Point Tile</span>
        </div>

        <div id="modal-question" class="modal-question"></div>
        <div id="modal-options" class="modal-options"></div>

        <div id="modal-feedback" class="feedback-banner hidden"></div>
        <div id="modal-explanation" class="explanation-banner hidden"></div>

        <div class="modal-footer">
          <button type="button" id="modal-submit-btn" class="btn btn-primary" disabled>Submit Answer</button>
          <button type="button" id="modal-continue-btn" class="btn btn-success hidden">Continue</button>
        </div>
      </div>
    </div>

    <!-- SPINNER MODAL -->
    <div id="spinner-modal" class="modal-backdrop hidden">
      <div class="modal-card spinner-card">
        <h3>⚡ Real Bomb Defusal Spinner!</h3>
        <p class="spinner-desc">Testing defusal mechanism stability...</p>
        <div class="spinner-wheel-wrapper">
          <div id="spinner-wheel" class="spinner-wheel"></div>
        </div>
        <div id="spinner-result" class="spinner-outcome">Spinning...</div>
        <button type="button" id="spinner-continue-btn" class="btn btn-primary hidden">Continue</button>
      </div>
    </div>

    <!-- GAME OVER MODAL -->
    <div id="gameover-modal" class="modal-backdrop hidden">
      <div class="modal-card gameover-card">
        <h2 id="gameover-title">🏆 Mission Complete!</h2>
        <p id="gameover-message" class="gameover-subtitle"></p>
        <div class="leaderboard-card">
          <ul id="gameover-scores" class="leaderboard-list"></ul>
        </div>
        <button type="button" id="restart-game-btn" class="btn btn-success btn-large">Play New Game</button>
      </div>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

---

### File 2: `style.css`

```css
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  background-color: #f1f5f9;
  color: #1e293b;
  line-height: 1.5;
  padding: 24px 16px;
}

.app-container {
  max-width: 900px;
  margin: 0 auto;
}

.app-header {
  text-align: center;
  margin-bottom: 24px;
}

.header-badge {
  display: inline-block;
  background: #dbeafe;
  color: #1e40af;
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  padding: 4px 12px;
  border-radius: 999px;
  margin-bottom: 8px;
}

.app-header h1 {
  font-size: 2.1rem;
  color: #0f172a;
  font-weight: 800;
  margin-bottom: 6px;
}

.subtitle {
  color: #64748b;
  font-size: 1rem;
}

.setup-panel, .game-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hidden {
  display: none !important;
}

.card {
  background: #ffffff;
  border-radius: 12px;
  padding: 24px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
}

.card-title-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 18px;
}

.step-badge {
  background: #2563eb;
  color: #ffffff;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1rem;
  flex-shrink: 0;
}

.card-title-row h2 {
  font-size: 1.25rem;
  color: #0f172a;
  margin-bottom: 2px;
}

.card-desc {
  font-size: 0.9rem;
  color: #64748b;
}

.card-desc code {
  background: #f1f5f9;
  padding: 2px 6px;
  border-radius: 4px;
  color: #e11d48;
  font-family: monospace;
}

.preset-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.preset-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: #64748b;
}

.preset-btn {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #334155;
  padding: 6px 12px;
  font-size: 0.85rem;
  font-weight: 600;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.preset-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.input-row {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}

.input-row input {
  flex: 1;
  padding: 12px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 1rem;
  outline: none;
}

.input-row input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.file-upload-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.9rem;
  color: #64748b;
  margin-bottom: 16px;
}

.hidden-file-input {
  display: none;
}

.file-upload-label {
  display: inline-block;
  cursor: pointer;
}

.btn {
  padding: 11px 20px;
  font-size: 0.95rem;
  font-weight: 700;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none !important;
  box-shadow: none !important;
}

.btn-primary {
  background-color: #2563eb;
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background-color: #1d4ed8;
}

.btn-secondary {
  background-color: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #334155;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #e2e8f0;
}

.btn-success {
  background-color: #16a34a;
  color: #ffffff;
}

.btn-success:hover:not(:disabled) {
  background-color: #15803d;
}

.btn-large {
  width: 100%;
  padding: 15px;
  font-size: 1.15rem;
  letter-spacing: 0.5px;
}

.btn-pulse {
  animation: pulse-ring 1.8s infinite;
}

@keyframes pulse-ring {
  0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.4); }
  70% { box-shadow: 0 0 0 10px rgba(22, 163, 74, 0); }
  100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
}

.status-box {
  padding: 12px 16px;
  border-radius: 8px;
  font-size: 0.95rem;
  margin-bottom: 16px;
  word-break: break-all;
}

.status-info {
  background-color: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.status-success {
  background-color: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.status-error {
  background-color: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
}

.meta-bar {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
  background: #f8fafc;
  padding: 14px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.meta-col {
  display: flex;
  flex-direction: column;
}

.meta-label {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #64748b;
  margin-bottom: 2px;
}

.meta-value {
  font-size: 0.95rem;
  font-weight: 600;
  color: #0f172a;
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.setting-item {
  display: flex;
  flex-direction: column;
}

.setting-item.full-width {
  grid-column: 1 / -1;
}

.setting-item label {
  font-size: 0.85rem;
  font-weight: 700;
  color: #334155;
  margin-bottom: 6px;
}

.slider-label-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 6px;
}

.slider-hint {
  font-size: 0.8rem;
  color: #64748b;
}

.setting-item input[type="range"] {
  width: 100%;
  accent-color: #2563eb;
}

.setting-item select {
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.95rem;
  background: #ffffff;
  outline: none;
}

.setting-item select:focus {
  border-color: #2563eb;
}

.player-names-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 10px;
  margin-bottom: 20px;
}

.player-field label {
  display: block;
  font-size: 0.8rem;
  font-weight: 700;
  color: #475569;
  margin-bottom: 4px;
}

.player-field input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 0.95rem;
  outline: none;
}

.player-field input:focus {
  border-color: #2563eb;
}

.game-hud {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scoreboard {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.team-card {
  flex: 1;
  min-width: 120px;
  background: #ffffff;
  padding: 12px;
  border-radius: 10px;
  border: 2px solid transparent;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
  text-align: center;
  transition: all 0.2s ease;
}

.team-card.active-team {
  border-color: #2563eb;
  background-color: #eff6ff;
  transform: translateY(-2px);
  box-shadow: 0 6px 12px rgba(37, 99, 235, 0.12);
}

.team-name {
  display: block;
  font-size: 0.85rem;
  font-weight: 700;
  color: #475569;
}

.team-points {
  display: block;
  font-size: 1.4rem;
  font-weight: 800;
  color: #0f172a;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.hud-box {
  background: #ffffff;
  padding: 10px 18px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}

.turn-box {
  font-size: 1.05rem;
  color: #1e293b;
}

.timer-box {
  font-size: 1.15rem;
  font-weight: 800;
  color: #ea580c;
}

.heat-box {
  background: #ffffff;
  padding: 12px 18px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
  font-size: 0.95rem;
}

.heat-highlight {
  font-weight: 800;
  color: #dc2626;
  margin-left: 4px;
}

.board-card {
  background: #ffffff;
  padding: 24px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
}

.board-grid {
  display: grid;
  gap: 12px;
}

.tile {
  aspect-ratio: 1;
  background-color: #334155;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  font-size: 1.5rem;
  font-weight: 800;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 0 #1e293b;
  transition: all 0.15s ease;
  user-select: none;
}

.tile:hover:not(:disabled) {
  background-color: #1e293b;
  transform: translateY(-2px);
  box-shadow: 0 6px 0 #0f172a;
}

.tile:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #0f172a;
}

.tile.revealed {
  cursor: default;
  transform: none !important;
  box-shadow: none !important;
}

.tile-safe {
  background-color: #10b981 !important;
  color: #ffffff !important;
}

.tile-decoy {
  background-color: #f59e0b !important;
  color: #ffffff !important;
}

.tile-bomb {
  background-color: #ef4444 !important;
  color: #ffffff !important;
}

.tile-heat-stamp {
  font-size: 1.15rem;
  letter-spacing: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 1000;
}

.modal-card {
  background: #ffffff;
  padding: 28px;
  border-radius: 14px;
  max-width: 600px;
  width: 100%;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
  border: 1px solid #e2e8f0;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.modal-header h3 {
  font-size: 1.3rem;
  color: #0f172a;
}

.modal-pill {
  background: #f1f5f9;
  color: #475569;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 4px;
}

.modal-question {
  font-size: 1.15rem;
  color: #1e293b;
  margin-bottom: 20px;
  line-height: 1.6;
}

.modal-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}

.opt-btn {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  font-size: 1.05rem;
  color: #1e293b;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}

.opt-btn:hover:not(:disabled) {
  border-color: #93c5fd;
  background-color: #f8fafc;
}

.opt-btn.opt-selected {
  border-color: #2563eb !important;
  background-color: #eff6ff !important;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.2);
}

.opt-letter {
  font-weight: 800;
  background: #f1f5f9;
  padding: 4px 10px;
  border-radius: 6px;
  margin-right: 12px;
  color: #334155;
  font-size: 0.95rem;
}

.opt-correct {
  border-color: #10b981 !important;
  background-color: #ecfdf5 !important;
  color: #065f46 !important;
}

.opt-wrong {
  border-color: #ef4444 !important;
  background-color: #fef2f2 !important;
  color: #991b1b !important;
}

.feedback-banner {
  padding: 12px 16px;
  border-radius: 8px;
  font-weight: 700;
  margin-bottom: 14px;
}

.feedback-correct {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}

.feedback-wrong {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.explanation-banner {
  background: #f8fafc;
  padding: 14px 16px;
  border-radius: 8px;
  font-size: 0.95rem;
  color: #334155;
  margin-bottom: 20px;
  border-left: 4px solid #2563eb;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.spinner-card {
  text-align: center;
}

.spinner-desc {
  color: #64748b;
  font-size: 0.95rem;
  margin-top: 4px;
}

.spinner-wheel-wrapper {
  display: flex;
  justify-content: center;
  margin: 24px 0;
}

.spinner-wheel {
  width: 80px;
  height: 80px;
  border: 8px solid #f1f5f9;
  border-top: 8px solid #ef4444;
  border-radius: 50%;
}

.spinner-wheel.spinning {
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.spinner-outcome {
  font-size: 1.2rem;
  font-weight: 800;
  margin-bottom: 20px;
}

.gameover-card {
  text-align: center;
}

.gameover-subtitle {
  font-size: 1.1rem;
  color: #64748b;
  margin-top: 8px;
  margin-bottom: 20px;
}

.leaderboard-card {
  background: #f8fafc;
  padding: 16px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  margin-bottom: 24px;
}

.leaderboard-list {
  list-style: none;
  text-align: left;
}

.leaderboard-list li {
  padding: 8px 0;
  border-bottom: 1px solid #e2e8f0;
  font-size: 1.05rem;
}

.leaderboard-list li:last-child {
  border-bottom: none;
}

.fraction {
  display: inline-flex;
  flex-direction: column;
  vertical-align: middle;
  text-align: center;
  padding: 0 4px;
  font-size: 0.9em;
  line-height: 1.1;
}

.fraction .num {
  border-bottom: 1.5px solid currentColor;
  padding-bottom: 1px;
}

.fraction .den {
  padding-top: 1px;
}

.mixed-number {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
```

---

### File 3: `app.js`

```javascript
(() => {
  "use strict";

  let loadedQuestions = [];
  let currentTopic = "";
  let currentLevel = "";
  let activeQuestions = [];

  let players = [];
  let currentPlayerIdx = 0;
  let timerInterval = null;
  let timeLeft = 0;
  let timerSetting = 60;

  let gridSize = 20;
  let bombIndex = -1;
  let decoyIndices = [];
  let revealedTiles = [];
  let tileHeatStamps = [];
  let currentTileIdx = null;
  let currentQuestion = null;
  let selectedOptionIdx = null;
  let questionAnswered = false;
  let gameActive = false;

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

    const currencies = [];
    text = text.replace(/\$\d+(?:\.\d{2})?(?!\w)/g, match => {
      currencies.push(match);
      return `###CURRENCY_${currencies.length - 1}###`;
    });

    text = text.replace(/\$([^$\n]+)\$/g, "$1");
    text = escapeHtml(text);

    text = text.replace(/&lt;=&gt;/g, "⇌");
    text = text.replace(/-&gt;/g, "→");

    text = text.replace(/mixed\{([^{}]+)\}\{([^{}]+)\}\{([^{}]+)\}/g, (_, w, n, d) =>
      `<span class="mixed-number">${w}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span></span>`
    );

    text = text.replace(/\\?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n, d) =>
      `<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    text = text.replace(/(^|[^\w])(\d+)\/(\d+)(?=[^\w]|$)/g, (_, prefix, n, d) =>
      `${prefix}<span class="fraction"><span class="num">${n}</span><span class="den">${d}</span></span>`
    );

    text = text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
    text = text.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    text = text.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
    text = text.replace(/\^([a-zA-Z])/g, "<sup>$1</sup>");

    text = text.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
    text = text.replace(/_([a-zA-Z0-9])/g, "<sub>$1</sub>");

    text = text.replace(/###CURRENCY_(\d+)###/g, (_, i) => currencies[Number(i)]);

    return text;
  }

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

  function applyLoadedBank(parsed, sourceLabel) {
    loadedQuestions = parsed.questions;
    currentTopic = parsed.topic;
    currentLevel = parsed.level;

    el.topicText.textContent = currentTopic;
    el.levelText.textContent = currentLevel;
    el.countText.textContent = `${loadedQuestions.length} Questions Loaded`;

    const maxCeiling = Math.min(25, loadedQuestions.length);
    el.gridSize.max = maxCeiling;
    if (parseInt(el.gridSize.value, 10) > maxCeiling) {
      el.gridSize.value = maxCeiling;
    }
    el.gridSizeText.textContent = el.gridSize.value;
    el.gridSize.disabled = false;

    el.startGameBtn.disabled = false;
    el.startGameBtn.classList.add("btn-pulse");

    showStatus(`✓ Successfully loaded "${parsed.topic}" (${loadedQuestions.length} questions) from ${sourceLabel}! Ready to play!`, "status-success");
  }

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
          throw new Error(`File not found (404). If recently pushed, GitHub Pages may take 1-2 minutes to deploy. (Tip: You can use "Upload JSON File" below to play immediately without waiting!)`);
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
      el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span>Pick a safe tile to scan for proximity heat...</span>`;
      return;
    }
    el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span class="heat-highlight">${heat.emoji} ${heat.level}</span> <small>(${heat.note})</small>`;
  }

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
    el.modalSubmitBtn.disabled = true;
    el.modalContinueBtn.classList.add("hidden");

    currentQuestion.options.forEach((optText, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt-btn";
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

  function processTileOutcome(tileIdx, isCorrect) {
    const currentPlayer = players[currentPlayerIdx];

    if (!isCorrect) {
      renderScoreboard();
      nextTurn();
      return;
    }

    revealedTiles[tileIdx] = true;

    const heat = calculateHeat(tileIdx);
    if (heat) {
      tileHeatStamps[tileIdx] = heat.emoji;
    }

    renderBoard();

    if (tileIdx === bombIndex) {
      handleBombHit(currentPlayer);
      return;
    }

    if (decoyIndices.includes(tileIdx)) {
      currentPlayer.score += 2;
      alert(`⚡ DECOY BOMB DEFUSED! ${currentPlayer.name} earns +2 points! The real bomb is still hidden!`);
    } else {
      currentPlayer.score += 1;
    }

    updateHeatDisplay(tileIdx);
    renderScoreboard();

    const unrevealedSafe = revealedTiles.filter((rev, idx) => !rev && idx !== bombIndex).length;
    if (unrevealedSafe === 0) {
      endGame("All safe tiles have been cleared! The bomb was successfully isolated.");
      return;
    }

    nextTurn();
  }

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

    tileHeatStamps.fill(null);

    el.heatDisplay.innerHTML = `<strong>Proximity Sensor:</strong> <span style="color: #dc2626; font-weight: 700;">Bomb relocated! All previous heat sensor readings cleared!</span>`;
  }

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
```
