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

    <!-- ================= SETUP SCREEN ================= -->
    <section id="setup-screen" class="card setup-card">
      <header class="header-banner">
        <h1>💣 Find the Bomb!</h1>
        <p class="subtitle">Science & Math Classroom Challenge</p>
      </header>

      <form id="setup-form" onsubmit="return false;">
        <!-- Question Bank Source -->
        <fieldset class="form-section">
          <legend>📚 1. Question Bank</legend>
          
          <div class="input-group">
            <label for="json-filename">GitHub / Online Filename or Path:</label>
            <div class="input-with-button">
              <input
                type="text"
                id="json-filename"
                placeholder="e.g. alkanes-alkenes.json or sec3-algebra-expansion-A"
                value="alkanes-alkenes.json"
              />
              <button type="button" id="load-url-btn" class="btn btn-secondary">Fetch</button>
            </div>
            <small class="hint-text">Auto-checks <code>questions/</code> folder on your repository.</small>
          </div>

          <div class="divider-text"><span>OR</span></div>

          <div class="input-group">
            <label for="json-file">Upload JSON from Computer / Device:</label>
            <input type="file" id="json-file" accept=".json" class="file-input" />
          </div>

          <div id="load-status" class="status-banner status-info">
            Default question set ready (25 Chemistry & Math questions).
          </div>
        </fieldset>

        <!-- Player Setup -->
        <fieldset class="form-section">
          <legend>👥 2. Players & Teams</legend>
          <div class="input-group">
            <label for="num-players">Number of Players / Teams (2–6):</label>
            <select id="num-players">
              <option value="2">2 Players / Teams</option>
              <option value="3">3 Players / Teams</option>
              <option value="4" selected>4 Players / Teams</option>
              <option value="5">5 Players / Teams</option>
              <option value="6">6 Players / Teams</option>
            </select>
          </div>
          <div id="player-names-container" class="player-inputs-grid"></div>
        </fieldset>

        <!-- Grid & Timer Setup -->
        <fieldset class="form-section">
          <legend>⚙️ 3. Board & Turn Rules</legend>
          <div class="input-group">
            <div class="slider-header">
              <label for="grid-size">Board Tiles / Questions:</label>
              <span id="grid-size-value" class="badge">20 Tiles</span>
            </div>
            <input type="range" id="grid-size" min="16" max="25" value="20" step="1" />
          </div>

          <div class="input-group">
            <label for="timer-select">Turn Timer:</label>
            <select id="timer-select">
              <option value="60" selected>60 Seconds</option>
              <option value="120">120 Seconds</option>
              <option value="0">No Time Limit</option>
            </select>
          </div>
        </fieldset>

        <!-- Game Twists Setup -->
        <fieldset class="form-section">
          <legend>🔥 4. Classroom Twists</legend>
          
          <div class="twists-grid">
            <div class="input-group">
              <label for="heat-meter-select">Scorching Heat Meter:</label>
              <select id="heat-meter-select">
                <option value="on" selected>Enabled (🔥🔥🔥 / 🔥 / 🙂 / 😎 / 🥶)</option>
                <option value="off">Disabled</option>
              </select>
            </div>

            <div class="input-group">
              <label for="decoy-select">Decoy Bombs (+1 Bonus Point):</label>
              <select id="decoy-select">
                <option value="0">0 Decoys</option>
                <option value="1" selected>1 Decoy Bomb</option>
                <option value="2">2 Decoy Bombs</option>
              </select>
            </div>

            <div class="input-group">
              <label for="spinner-select">Defuse Spinner (When Bomb is Hit):</label>
              <select id="spinner-select">
                <option value="100" selected>100% Win (Twist Off)</option>
                <option value="75">75% Defuse Chance (25% Fail)</option>
                <option value="50">50% Defuse Chance (50% Fail)</option>
              </select>
            </div>
          </div>
        </fieldset>

        <button type="button" id="start-game-btn" class="btn btn-primary btn-large">
          🚀 Start Game
        </button>
      </form>
    </section>

    <!-- ================= GAME SCREEN ================= -->
    <section id="game-screen" class="hidden">
      <!-- Top Status Bar -->
      <header class="game-header card">
        <div class="turn-indicator">
          <span class="label">Current Turn:</span>
          <span id="current-player-display" class="player-turn-pill">Player 1</span>
        </div>
        <div id="turn-timer" class="timer-pill">⏳ 60s</div>
        <button id="restart-game-btn" class="btn btn-sm btn-outline">Quit / New Game</button>
      </header>

      <!-- Scoreboard -->
      <div id="scoreboard" class="scoreboard-container card"></div>

      <!-- Tile Grid -->
      <main class="grid-wrapper">
        <div id="tile-grid" class="tile-grid"></div>
      </main>
    </section>

    <!-- ================= QUESTION MODAL ================= -->
    <div id="question-modal" class="modal-backdrop hidden">
      <div class="modal-card">
        <div class="modal-header">
          <span id="modal-tile-label" class="badge">Tile Question</span>
          <span id="modal-timer-text" class="modal-timer">60s</span>
        </div>
        <div class="timer-progress-bg">
          <div id="modal-timer-bar" class="timer-progress-fill"></div>
        </div>

        <div id="modal-question-text" class="modal-body question-text"></div>

        <div id="modal-options" class="options-list"></div>

        <div id="modal-feedback" class="feedback-box hidden"></div>
      </div>
    </div>

    <!-- ================= DEFUSE SPINNER MODAL ================= -->
    <div id="spinner-modal" class="modal-backdrop hidden">
      <div class="modal-card text-center">
        <h2>💣 Real Bomb Triggered!</h2>
        <p class="subtitle">Spin the wheel to attempt a defuse!</p>

        <div class="wheel-outer">
          <div class="wheel-pointer">▼</div>
          <div id="spinner-wheel" class="spinner-wheel"></div>
        </div>

        <div id="spinner-feedback" class="feedback-box hidden"></div>

        <button id="spin-btn" class="btn btn-primary btn-large" style="margin-top: 20px;">
          🎯 Spin Wheel!
        </button>
      </div>
    </div>

    <!-- ================= GAME OVER / SUMMARY SCREEN ================= -->
    <section id="summary-screen" class="card summary-card hidden">
      <h1 id="summary-title">🎉 Bomb Defused!</h1>
      <p id="summary-subtitle" class="subtitle">Game Completed</p>

      <div id="summary-winner" class="winner-box"></div>

      <div class="summary-details">
        <h3>Final Standings</h3>
        <div id="final-scoreboard" class="final-scoreboard"></div>
      </div>

      <button id="play-again-btn" class="btn btn-primary btn-large" style="margin-top: 24px;">
        🔄 Play Another Game
      </button>
    </section>

  </div>

  <script src="app.js"></script>
</body>
</html>
