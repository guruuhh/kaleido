(() => {
  const canvas = document.getElementById("game-canvas");
  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 608;
  const PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 2);
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  canvas.width = Math.round(CANVAS_WIDTH * PIXEL_RATIO);
  canvas.height = Math.round(CANVAS_HEIGHT * PIXEL_RATIO);
  const ctx = canvas.getContext("2d");
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);

  const COLS = 11;
  const ROWS = 7;
  const TILE = 76;
  const BOARD_X = Math.floor((CANVAS_WIDTH - COLS * TILE) / 2);
  const BOARD_Y = Math.floor((CANVAS_HEIGHT - ROWS * TILE) / 2);

  // Directions: 0=N, 1=E, 2=S, 3=W
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const OPP = [2, 3, 0, 1];
  const MIRROR_DIR = [0, 3, 2, 1];
  const BEST_STATS_KEY = "kaleidoAnemometer.bestStats";
  const KEY_DIRECTIONS = {
    w: [0, -1],
    ArrowUp: [0, -1],
    s: [0, 1],
    ArrowDown: [0, 1],
    a: [-1, 0],
    ArrowLeft: [-1, 0],
    d: [1, 0],
    ArrowRight: [1, 0],
  };

  const UI = {
    canvas,
    subtitle: document.getElementById("level-subtitle"),
    targetSpeed: document.getElementById("target-speed"),
    symmetryStatus: document.getElementById("symmetry-status"),
    symmetryPill: document.getElementById("symmetry-pill"),
    towersStatus: document.getElementById("towers-status"),
    towersPill: document.getElementById("towers-pill"),
    levelSelect: document.getElementById("level-select"),
    resetBtn: document.getElementById("reset-btn"),
    undoBtn: document.getElementById("undo-btn"),
    hintBtn: document.getElementById("hint-btn"),
    soundBtn: document.getElementById("sound-btn"),
    moveButtons: document.querySelectorAll("[data-move]"),
    helpBtn: document.getElementById("help-btn"),
    toast: document.getElementById("toast"),
    victoryOverlay: document.getElementById("victory-overlay"),
    victoryTitle: document.getElementById("victory-title"),
    victoryDesc: document.getElementById("victory-desc"),
    victoryStats: document.getElementById("victory-stats"),
    nextLevelBtn: document.getElementById("next-level-btn"),
    replayBtn: document.getElementById("replay-btn"),
    helpOverlay: document.getElementById("help-overlay"),
    closeHelpBtn: document.getElementById("close-help-btn"),
  };

  // Level Definitions
  // Legend for map rows: '.' = solid glass, '#' = void/pillar, 'U' = unstable glass (2.0s)
  const LEVELS = [
    {
      name: "LEVEL 1 – STAINED GLASS",
      targetSpeed: 30,
      axisX: 5,
      playerStart: { x: 5, y: 5 },
      map: [
        "#.........#",
        "#.........#",
        "#....U....#",
        "#.....U...#",
        "#.....U...#",
        "#.........#",
        "###########",
      ],
      generators: [{ x: 5, y: 1, dir: 2, power: 60 }],
      towers: [
        { x: 2, y: 5, label: "WEST" },
        { x: 8, y: 5, label: "EAST" },
      ],
      shards: [
        { x: 5, y: 3, type: "splitter", rot: 1, movable: false, symPair: 0 },
        { x: 2, y: 3, type: "bend", rot: 0, movable: false, symPair: 1 },
        { x: 7, y: 4, type: "bend", rot: 3, movable: true, symPair: 1 },
      ],
    },
    {
      name: "LEVEL 2 – ROSE SYMMETRY",
      targetSpeed: 20,
      axisX: 5,
      playerStart: { x: 5, y: 3 },
      map: [
        "#.........#",
        "#.........#",
        "#....U....#",
        "#.....U...#",
        "#.....U...#",
        "#.........#",
        "###########",
      ],
      generators: [
        { x: 1, y: 1, dir: 1, power: 40 },
        { x: 9, y: 1, dir: 3, power: 20 },
      ],
      towers: [
        { x: 1, y: 5, label: "WEST" },
        { x: 5, y: 5, label: "CENTER" },
        { x: 9, y: 5, label: "EAST" },
      ],
      shards: [
        { x: 3, y: 1, type: "splitter", rot: 0, movable: false, symPair: 0 },
        { x: 5, y: 1, type: "bend", rot: 0, movable: false, symPair: 0 },
        { x: 3, y: 5, type: "bend", rot: 0, movable: false, symPair: 1 },
        { x: 7, y: 5, type: "bend", rot: 2, movable: false, symPair: 1 },
        { x: 7, y: 3, type: "bend", rot: 0, movable: true, symPair: 0 },
      ],
    },
    {
      name: "LEVEL 3 – GRAND CATHEDRAL",
      targetSpeed: 15,
      axisX: 5,
      playerStart: { x: 5, y: 4 },
      map: [
        "###.....###",
        "#.........#",
        "#...U.U...#",
        "#.........#",
        "#...U.U...#",
        "#.........#",
        "###########",
      ],
      generators: [{ x: 5, y: 0, dir: 2, power: 60 }],
      towers: [
        { x: 1, y: 5, label: "NW" },
        { x: 3, y: 5, label: "SW" },
        { x: 7, y: 5, label: "SE" },
        { x: 9, y: 5, label: "NE" },
      ],
      shards: [
        { x: 5, y: 1, type: "splitter", rot: 1, movable: false, symPair: 0 },
        { x: 3, y: 1, type: "splitter", rot: 0, movable: false, symPair: 1 },
        { x: 7, y: 1, type: "splitter", rot: 3, movable: false, symPair: 1 },
        { x: 2, y: 3, type: "bend", rot: 0, movable: true, symPair: 2 },
        { x: 8, y: 3, type: "bend", rot: 3, movable: true, symPair: 2 },
      ],
    },
  ];

  // Runtime State
  let currentLevelIdx = 0;
  let state = null;
  let lastTime = performance.now();
  let animTime = 0;
  let toastTimer = 0;
  let hoverTile = null;
  let animationFrameId = null;
  let previousFocus = null;
  let playerAnimation = null;
  let undoSnapshot = null;
  let audioContext = null;
  let soundEnabled = false;
  const completedLevels = new Set();

  function getShardPorts(type, rot) {
    const r = ((rot % 4) + 4) % 4;
    if (type === "straight") {
      return r % 2 === 0 ? [0, 2] : [1, 3];
    }
    if (type === "bend") {
      return [r, (r + 1) % 4];
    }
    if (type === "splitter") {
      return [(r + 3) % 4, r, (r + 1) % 4];
    }
    return [];
  }

  function playTone(frequency, duration = 0.1, type = "sine") {
    if (!soundEnabled || !audioContext || audioContext.state !== "running") return;
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  async function toggleSound() {
    if (soundEnabled) {
      soundEnabled = false;
      UI.soundBtn.textContent = "Sound: Off";
      UI.soundBtn.setAttribute("aria-pressed", "false");
      return;
    }
    if (typeof window.AudioContext !== "function") {
      showToast("Sound effects are not supported by this browser.", 3);
      return;
    }

    try {
      audioContext = audioContext || new window.AudioContext();
      await audioContext.resume();
      soundEnabled = true;
      UI.soundBtn.textContent = "Sound: On";
      UI.soundBtn.setAttribute("aria-pressed", "true");
      playTone(660, 0.12, "triangle");
    } catch (error) {
      soundEnabled = false;
      UI.soundBtn.textContent = "Sound: Off";
      UI.soundBtn.setAttribute("aria-pressed", "false");
      console.error("Unable to enable sound effects.", error);
      showToast("Sound effects could not be enabled.", 3);
    }
  }

  function openOverlay(overlay, focusTarget) {
    previousFocus = document.activeElement;
    overlay.classList.remove("hidden");
    focusTarget.focus();
  }

  function closeOverlay(overlay) {
    overlay.classList.add("hidden");
    const target = previousFocus;
    previousFocus = null;
    if (target && target.isConnected) target.focus();
  }

  function validateLevelDefinition(def, idx) {
    const invalid = (reason) => {
      throw new Error(`Invalid level ${idx + 1}: ${reason}`);
    };
    if (!def || typeof def.name !== "string" || !def.name) {
      invalid("a name is required");
    }
    if (!Array.isArray(def.map) || def.map.length !== ROWS) {
      invalid(`map must contain ${ROWS} rows`);
    }
    for (const [y, row] of def.map.entries()) {
      if (typeof row !== "string" || row.length !== COLS || /[^.#U]/.test(row)) {
        invalid(`map row ${y + 1} must be ${COLS} tiles of ., #, or U`);
      }
    }
    if (!Number.isInteger(def.axisX) || def.axisX < 0 || def.axisX >= COLS) {
      invalid("symmetry axis is outside the board");
    }
    if (!Number.isFinite(def.targetSpeed) || def.targetSpeed <= 0) {
      invalid("target speed must be positive");
    }

    const occupied = new Set();
    const validatePosition = (piece, label) => {
      if (
        !piece ||
        !Number.isInteger(piece.x) ||
        !Number.isInteger(piece.y) ||
        piece.x < 0 ||
        piece.x >= COLS ||
        piece.y < 0 ||
        piece.y >= ROWS
      ) {
        invalid(`${label} position is outside the board`);
      }
      if (def.map[piece.y][piece.x] === "#") {
        invalid(`${label} is placed on a blocked tile`);
      }
      const key = `${piece.x},${piece.y}`;
      if (occupied.has(key)) invalid(`multiple pieces occupy ${key}`);
      occupied.add(key);
    };

    validatePosition(def.playerStart, "player");
    if (!Array.isArray(def.generators) || !def.generators.length) {
      invalid("at least one generator is required");
    }
    for (const [i, generator] of def.generators.entries()) {
      validatePosition(generator, `generator ${i + 1}`);
      if (
        !Number.isInteger(generator.dir) ||
        generator.dir < 0 ||
        generator.dir > 3 ||
        !Number.isFinite(generator.power) ||
        generator.power <= 0
      ) {
        invalid(`generator ${i + 1} has invalid direction or power`);
      }
    }
    if (!Array.isArray(def.towers) || !def.towers.length) {
      invalid("at least one tower is required");
    }
    for (const [i, tower] of def.towers.entries()) {
      validatePosition(tower, `tower ${i + 1}`);
      if (typeof tower.label !== "string" || !tower.label) {
        invalid(`tower ${i + 1} requires a label`);
      }
    }
    if (!Array.isArray(def.shards)) invalid("shards must be an array");
    const pairCounts = new Map();
    for (const [i, shard] of def.shards.entries()) {
      validatePosition(shard, `shard ${i + 1}`);
      if (
        !["straight", "bend", "splitter"].includes(shard.type) ||
        !Number.isInteger(shard.rot) ||
        shard.rot < 0 ||
        shard.rot > 3 ||
        typeof shard.movable !== "boolean" ||
        !Number.isInteger(shard.symPair) ||
        shard.symPair < 0
      ) {
        invalid(`shard ${i + 1} has invalid configuration`);
      }
      if (shard.symPair > 0) {
        pairCounts.set(shard.symPair, (pairCounts.get(shard.symPair) || 0) + 1);
      }
    }
    for (const [pair, count] of pairCounts) {
      if (count !== 2) invalid(`symmetry pair ${pair} must contain exactly two shards`);
    }
  }

  function loadLevel(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= LEVELS.length) {
      throw new RangeError(`Unknown level index: ${idx}`);
    }
    const def = LEVELS[idx];
    validateLevelDefinition(def, idx);
    currentLevelIdx = idx;
    UI.levelSelect.value = String(idx);
    UI.subtitle.textContent = def.name;
    UI.targetSpeed.textContent = `${def.targetSpeed} kt`;
    const victoryWasOpen = !UI.victoryOverlay.classList.contains("hidden");
    UI.victoryOverlay.classList.add("hidden");
    if (victoryWasOpen) {
      const target = previousFocus;
      previousFocus = null;
      (target && target.isConnected ? target : UI.canvas).focus();
    }

    const grid = [];
    for (let y = 0; y < ROWS; y++) {
      const row = [];
      for (let x = 0; x < COLS; x++) {
        const ch = def.map[y][x];
        row.push({
          base: ch,
          unstableState: ch === "U" ? "intact" : null,
          unstableTimer: ch === "U" ? 2.0 : 0,
        });
      }
      grid.push(row);
    }

    state = {
      def,
      grid,
      player: { ...def.playerStart },
      generators: def.generators.map((g) => ({ ...g })),
      towers: def.towers.map((t) => ({ ...t, speed: 0, angle: 0 })),
      shards: def.shards.map((s, i) => ({ ...s, id: i, rotationAnimation: null })),
      windSegments: [],
      symmetryAligned: false,
      won: false,
      moves: 0,
      clicks: 0,
      elapsed: 0,
    };
    undoSnapshot = null;
    UI.undoBtn.disabled = true;
    playerAnimation = null;

    recomputeWindAndSymmetry();
    showToast(`${def.name} — Balance all towers to ${def.targetSpeed} kt!`);
  }

  function showToast(msg, duration = 2.6) {
    UI.toast.textContent = msg;
    UI.toast.classList.remove("hidden");
    toastTimer = duration;
  }

  function isWalkableFloor(x, y) {
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return false;
    const cell = state.grid[y][x];
    if (cell.base === "#") return false;
    if (cell.base === "U" && cell.unstableState === "crumbled") return false;
    return true;
  }

  function getTowerAt(x, y) {
    return state.towers.find((t) => t.x === x && t.y === y) || null;
  }

  function getGeneratorAt(x, y) {
    return state.generators.find((g) => g.x === x && g.y === y) || null;
  }

  function getShardAt(x, y) {
    return state.shards.find((s) => s.x === x && s.y === y) || null;
  }

  function isEmptyFloor(x, y) {
    return (
      isWalkableFloor(x, y) &&
      !getTowerAt(x, y) &&
      !getGeneratorAt(x, y) &&
      !getShardAt(x, y)
    );
  }

  function checkSymmetry() {
    const axisX = state.def.axisX;
    const pairIds = [...new Set(state.shards.map((s) => s.symPair).filter((p) => p > 0))];
    if (pairIds.length === 0) return true;

    for (const pid of pairIds) {
      const pair = state.shards.filter((s) => s.symPair === pid);
      if (pair.length !== 2) return false;
      const [a, b] = pair;
      if (a.type !== b.type) return false;
      if (a.y !== b.y || a.x + b.x !== axisX * 2) return false;

      const portsA = getShardPorts(a.type, a.rot).map((d) => MIRROR_DIR[d]).sort();
      const portsB = getShardPorts(b.type, b.rot).slice().sort();
      if (portsA.length !== portsB.length) return false;
      for (let i = 0; i < portsA.length; i++) {
        if (portsA[i] !== portsB[i]) return false;
      }
    }
    return true;
  }

  function recomputeWindAndSymmetry() {
    for (const t of state.towers) t.speed = 0;
    state.windSegments = [];

    for (const gen of state.generators) {
      const queue = [
        {
          x: gen.x + DX[gen.dir],
          y: gen.y + DY[gen.dir],
          inDir: OPP[gen.dir],
          fromX: gen.x,
          fromY: gen.y,
          speed: gen.power,
          path: new Set(),
        },
      ];

      let queueHead = 0;
      while (queueHead < queue.length) {
        const beam = queue[queueHead++];
        let { x, y, inDir, fromX, fromY, speed, path } = beam;
        const outDir = OPP[inDir];

        // March through empty air until hitting a boundary or component
        while (true) {
          const key = `${x},${y},${inDir}`;
          if (path.has(key)) break;
          path.add(key);

          if (x < 0 || x >= COLS || y < 0 || y >= ROWS) break;
          const cell = state.grid[y][x];
          if (cell.base === "#" || (cell.base === "U" && cell.unstableState === "crumbled")) {
            break;
          }

          state.windSegments.push({ x1: fromX, y1: fromY, x2: x, y2: y, speed });

          const tower = getTowerAt(x, y);
          if (tower) {
            tower.speed += speed;
            break;
          }

          if (getGeneratorAt(x, y)) {
            break;
          }

          const shard = getShardAt(x, y);
          if (shard) {
            const ports = getShardPorts(shard.type, shard.rot);
            if (!ports.includes(inDir)) break;
            const nextSpeed = shard.type === "splitter" ? Math.floor(speed / 2) : speed;
            if (nextSpeed <= 0) break;

            for (const p of ports) {
              if (p === inDir) continue;
              queue.push({
                x: x + DX[p],
                y: y + DY[p],
                inDir: OPP[p],
                fromX: x,
                fromY: y,
                speed: nextSpeed,
                path: new Set(path),
              });
            }
            break;
          }

          // Empty walkable air: continue straight
          fromX = x;
          fromY = y;
          x += DX[outDir];
          y += DY[outDir];
        }
      }
    }

    state.symmetryAligned = checkSymmetry();

    // Update HUD
    const target = state.def.targetSpeed;
    const balancedCount = state.towers.filter((t) => t.speed === target).length;
    UI.towersStatus.textContent = `${balancedCount} / ${state.towers.length}`;
    UI.towersPill.classList.toggle("ok", balancedCount === state.towers.length);

    UI.symmetryStatus.textContent = state.symmetryAligned ? "ALIGNED" : "MISALIGNED";
    UI.symmetryPill.classList.toggle("ok", state.symmetryAligned);
    UI.symmetryPill.classList.toggle("warn", !state.symmetryAligned);

    if (!state.won && balancedCount === state.towers.length && state.symmetryAligned) {
      triggerVictory();
    }
  }

  function rotateShard(shard) {
    saveUndoSnapshot();
    shard.rot = (shard.rot + 1) % 4;
    shard.rotationAnimation = motionPreference.matches
      ? null
      : { elapsed: 0, duration: 0.16 };
    state.clicks += 1;
    recomputeWindAndSymmetry();
    showToast("Shard rotated 90° clockwise.", 1.2);
    playTone(520, 0.09, "triangle");
  }

  function saveUndoSnapshot() {
    undoSnapshot = {
      player: { ...state.player },
      shards: state.shards.map(({ x, y, rot }) => ({ x, y, rot })),
      unstable: state.grid.map((row) =>
        row.map(({ unstableState, unstableTimer }) => ({ unstableState, unstableTimer })),
      ),
      moves: state.moves,
      clicks: state.clicks,
      won: state.won,
    };
    UI.undoBtn.disabled = false;
  }

  function undoLastAction() {
    if (!undoSnapshot) {
      showToast("There is no move to undo.", 1.5);
      return false;
    }

    const snapshot = undoSnapshot;
    undoSnapshot = null;
    state.player = { ...snapshot.player };
    state.shards.forEach((shard, index) => {
      shard.x = snapshot.shards[index].x;
      shard.y = snapshot.shards[index].y;
      shard.rot = snapshot.shards[index].rot;
      shard.rotationAnimation = null;
    });
    state.grid.forEach((row, y) => {
      row.forEach((cell, x) => {
        cell.unstableState = snapshot.unstable[y][x].unstableState;
        cell.unstableTimer = snapshot.unstable[y][x].unstableTimer;
      });
    });
    state.moves = snapshot.moves;
    state.clicks = snapshot.clicks;
    state.won = snapshot.won;
    playerAnimation = null;
    UI.undoBtn.disabled = true;
    if (!UI.victoryOverlay.classList.contains("hidden")) {
      UI.victoryOverlay.classList.add("hidden");
      previousFocus = null;
      UI.canvas.focus();
    }
    recomputeWindAndSymmetry();
    showToast("Last action undone.", 1.5);
    return true;
  }

  function showHint() {
    if (!state || state.won) return;
    if (!state.symmetryAligned) {
      showToast("Hint: mirror each rose-shard pair across the center axis.", 4);
      return;
    }

    const tower = state.towers.find((candidate) => candidate.speed !== state.def.targetSpeed);
    if (!tower) {
      showToast("Hint: check the rose-shard pairs along the symmetry axis.", 4);
      return;
    }
    const direction = tower.speed < state.def.targetSpeed ? "needs more wind" : "has too much wind";
    showToast(
      `Hint: ${tower.label} ${direction} (${tower.speed}/${state.def.targetSpeed} kt). Redirect a beam to correct it.`,
      4,
    );
  }

  function saveBestResult(levelIdx, elapsed, moves) {
    if (
      !Number.isInteger(levelIdx) ||
      levelIdx < 0 ||
      levelIdx >= LEVELS.length ||
      !Number.isFinite(elapsed) ||
      elapsed < 0 ||
      !Number.isInteger(moves) ||
      moves < 0
    ) {
      throw new RangeError("Cannot save invalid completion statistics.");
    }

    const records = readBestRecords();
    if (!records) return null;

    const previous = records[levelIdx];
    const best = {
      time: previous && Number.isFinite(previous.time)
        ? Math.min(previous.time, elapsed)
        : elapsed,
      moves: previous && Number.isInteger(previous.moves)
        ? Math.min(previous.moves, moves)
        : moves,
    };
    records[levelIdx] = best;

    try {
      window.localStorage.setItem(BEST_STATS_KEY, JSON.stringify(records));
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      console.error("Unable to save best results.", error);
      return null;
    }
    return best;
  }

  function readBestRecords() {
    let records;
    try {
      const serialized = window.localStorage.getItem(BEST_STATS_KEY);
      records = serialized ? JSON.parse(serialized) : {};
    } catch (error) {
      if (!(error instanceof DOMException) && !(error instanceof SyntaxError)) throw error;
      console.error("Unable to read saved best results.", error);
      return null;
    }
    if (!records || typeof records !== "object" || Array.isArray(records)) {
      console.error("Saved best results have an invalid format.");
      return null;
    }
    return records;
  }

  function updateLevelOptionLabels() {
    for (let idx = 0; idx < LEVELS.length; idx++) {
      const option = UI.levelSelect.options[idx];
      if (!option.dataset.baseLabel) option.dataset.baseLabel = option.textContent;
      const completed = completedLevels.has(idx);
      option.textContent = `${option.dataset.baseLabel}${completed ? " (Complete)" : ""}`;
    }
  }

  function refreshLevelCompletion() {
    const records = readBestRecords();
    if (!records) return;
    completedLevels.clear();
    for (let idx = 0; idx < LEVELS.length; idx++) {
      const record = records[idx];
      if (record && (Number.isFinite(record.time) || Number.isInteger(record.moves))) {
        completedLevels.add(idx);
      }
    }
    updateLevelOptionLabels();
  }

  function triggerVictory() {
    state.won = true;
    UI.victoryTitle.textContent = `${state.def.name} Complete!`;
    UI.victoryDesc.textContent = `All ${state.towers.length} tower anemometers equalized at ${state.def.targetSpeed} kt with perfect stained-glass symmetry.`;
    const best = saveBestResult(currentLevelIdx, state.elapsed, state.moves);
    if (best) {
      completedLevels.add(currentLevelIdx);
      updateLevelOptionLabels();
    }
    const bestSummary = best
      ? `Best time: ${best.time.toFixed(1)}s  •  Fewest steps: ${best.moves}`
      : "Personal best could not be saved in browser storage.";
    UI.victoryStats.textContent = `Time: ${state.elapsed.toFixed(1)}s  •  Steps: ${state.moves}  •  Rotations: ${state.clicks}  •  ${bestSummary}`;
    playTone(760, 0.18, "sine");
    UI.nextLevelBtn.style.display = currentLevelIdx < LEVELS.length - 1 ? "inline-block" : "none";
    openOverlay(
      UI.victoryOverlay,
      currentLevelIdx < LEVELS.length - 1 ? UI.nextLevelBtn : UI.replayBtn,
    );
  }

  function tryMovePlayer(dx, dy) {
    if (state.won) return;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (!isWalkableFloor(nx, ny)) return;
    if (getTowerAt(nx, ny) || getGeneratorAt(nx, ny)) return;

    const shard = getShardAt(nx, ny);
    if (shard) {
      if (!shard.movable) {
        showToast("Fixed shard — click it to rotate, or push gold-framed shards!", 1.8);
        return;
      }
      const px = nx + dx;
      const py = ny + dy;
      if (!isEmptyFloor(px, py)) {
        showToast("Blocked! Cannot push shard there.", 1.5);
        return;
      }
      saveUndoSnapshot();
      shard.x = px;
      shard.y = py;
    } else {
      saveUndoSnapshot();
    }

    const from = getPlayerRenderPosition();
    state.player.x = nx;
    state.player.y = ny;
    playerAnimation = motionPreference.matches
      ? null
      : { from, to: { x: nx, y: ny }, elapsed: 0, duration: 0.14 };
    state.moves += 1;
    playTone(360, 0.06);

    const cell = state.grid[ny][nx];
    if (cell.base === "U" && cell.unstableState === "intact") {
      cell.unstableState = "cracking";
      cell.unstableTimer = 2.0;
    }

    recomputeWindAndSymmetry();
  }

  function getPlayerRenderPosition() {
    if (!playerAnimation) return { ...state.player };
    const progress = Math.min(playerAnimation.elapsed / playerAnimation.duration, 1);
    const eased = progress * progress * (3 - 2 * progress);
    return {
      x: playerAnimation.from.x + (playerAnimation.to.x - playerAnimation.from.x) * eased,
      y: playerAnimation.from.y + (playerAnimation.to.y - playerAnimation.from.y) * eased,
    };
  }

  function resetUnstableAndPlayer() {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = state.grid[y][x];
        if (cell.base === "U") {
          cell.unstableState = "intact";
          cell.unstableTimer = 2.0;
        }
      }
    }
    state.player = { ...state.def.playerStart };
    playerAnimation = null;
    recomputeWindAndSymmetry();
    showToast("Unstable glass crumbled! Returned to tower entrance.", 2.4);
  }

  // Input Handlers
  window.addEventListener("keydown", (e) => {
    const activeOverlay = !UI.helpOverlay.classList.contains("hidden")
      ? UI.helpOverlay
      : !UI.victoryOverlay.classList.contains("hidden")
        ? UI.victoryOverlay
        : null;
    if (activeOverlay) {
      if (e.key === "Tab") {
        const focusable = activeOverlay.querySelectorAll(
          "button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])",
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      } else if (activeOverlay === UI.helpOverlay && e.key === "Escape") {
        closeOverlay(UI.helpOverlay);
      }
      return;
    }
    const k = e.key.toLowerCase();
    const direction = KEY_DIRECTIONS[k] || KEY_DIRECTIONS[e.key];
    if (direction) {
      e.preventDefault();
      const now = performance.now();
      if (!e.repeat || now - lastKeyboardMoveAt >= 130) {
        tryMovePlayer(...direction);
        lastKeyboardMoveAt = now;
      }
      return;
    }
    if (k === "r") {
      loadLevel(currentLevelIdx);
    } else if (k === "z") {
      undoLastAction();
    }
  });

  for (const button of UI.moveButtons) {
    button.addEventListener("click", () => {
      tryMovePlayer(...button.dataset.move.split(",").map(Number));
    });
  }

  function canvasToGrid(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;
    const gx = Math.floor((cx - BOARD_X) / TILE);
    const gy = Math.floor((cy - BOARD_Y) / TILE);
    if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) return null;
    return { x: gx, y: gy };
  }

  canvas.addEventListener("mousemove", (e) => {
    hoverTile = canvasToGrid(e.clientX, e.clientY);
  });

  canvas.addEventListener("mouseleave", () => {
    hoverTile = null;
  });

  canvas.addEventListener("click", (e) => {
    if (state.won) return;
    const pos = canvasToGrid(e.clientX, e.clientY);
    if (!pos) return;
    const shard = getShardAt(pos.x, pos.y);
    if (shard) {
      rotateShard(shard);
    }
  });

  UI.levelSelect.addEventListener("change", (e) => {
    loadLevel(Number(e.target.value));
  });
  UI.resetBtn.addEventListener("click", () => loadLevel(currentLevelIdx));
  UI.undoBtn.addEventListener("click", undoLastAction);
  UI.hintBtn.addEventListener("click", showHint);
  UI.soundBtn.addEventListener("click", toggleSound);
  UI.replayBtn.addEventListener("click", () => loadLevel(currentLevelIdx));
  UI.nextLevelBtn.addEventListener("click", () => {
    if (currentLevelIdx < LEVELS.length - 1) loadLevel(currentLevelIdx + 1);
  });
  UI.helpBtn.addEventListener("click", () => openOverlay(UI.helpOverlay, UI.closeHelpBtn));
  UI.closeHelpBtn.addEventListener("click", () => closeOverlay(UI.helpOverlay));

  // Rendering Helpers
  function tileCenter(gx, gy) {
    return {
      cx: BOARD_X + gx * TILE + TILE / 2,
      cy: BOARD_Y + gy * TILE + TILE / 2,
    };
  }

  function drawBackgroundRose() {
    const cx = BOARD_X + state.def.axisX * TILE + TILE / 2;
    const cy = BOARD_Y + (ROWS * TILE) / 2;

    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 460);
    grad.addColorStop(0, "rgba(78, 226, 236, 0.14)");
    grad.addColorStop(0.5, "rgba(233, 84, 181, 0.08)");
    grad.addColorStop(1, "rgba(9, 11, 20, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle rotating stained-glass mandala behind the board
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(animTime * 0.04);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.11)";
    ctx.lineWidth = 1.5;
    for (let r of [140, 230, 320]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
      ctx.lineTo(Math.cos(a) * 320, Math.sin(a) * 320);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTiles() {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = state.grid[y][x];
        const px = BOARD_X + x * TILE;
        const py = BOARD_Y + y * TILE;

        if (cell.base === "#" || (cell.base === "U" && cell.unstableState === "crumbled")) {
          // Void / Stained-glass frame border
          ctx.fillStyle = "rgba(7, 9, 18, 0.72)";
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
          ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
          continue;
        }

        // Solid or Unstable stained-glass tile
        const isEven = (x + y) % 2 === 0;
        if (cell.base === "U") {
          const tRatio = Math.max(0, cell.unstableTimer / 2.0);
          ctx.fillStyle =
            cell.unstableState === "cracking"
              ? `rgba(255, ${Math.floor(110 * tRatio + 50)}, 75, 0.32)`
              : "rgba(255, 184, 77, 0.18)";
        } else {
          ctx.fillStyle = isEven ? "rgba(33, 44, 84, 0.78)" : "rgba(25, 34, 68, 0.78)";
        }
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);

        // Lead came border
        ctx.strokeStyle =
          cell.base === "U" ? "rgba(255, 184, 77, 0.7)" : "rgba(212, 175, 55, 0.25)";
        ctx.lineWidth = cell.base === "U" ? 2 : 1;
        ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);

        // Unstable cracks & countdown
        if (cell.base === "U") {
          ctx.save();
          ctx.strokeStyle =
            cell.unstableState === "cracking" ? "#ff5c6c" : "rgba(255, 184, 77, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px + 12, py + 14);
          ctx.lineTo(px + 34, py + 36);
          ctx.lineTo(px + 24, py + 58);
          ctx.moveTo(px + 34, py + 36);
          ctx.lineTo(px + 60, py + 26);
          ctx.stroke();

          if (cell.unstableState === "cracking") {
            ctx.fillStyle = "#ffe0e5";
            ctx.font = "bold 12px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(`${cell.unstableTimer.toFixed(1)}s`, px + TILE / 2, py + TILE - 10);
          }
          ctx.restore();
        }

        // Hover highlight for clickable shards
        if (hoverTile && hoverTile.x === x && hoverTile.y === y && getShardAt(x, y)) {
          ctx.strokeStyle = "#4ee2ec";
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
        }
      }
    }
  }

  function drawSymmetryAxis() {
    const axisPx = BOARD_X + state.def.axisX * TILE + TILE / 2;
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = -animTime * 18;
    ctx.strokeStyle = state.symmetryAligned
      ? "rgba(68, 227, 151, 0.75)"
      : "rgba(233, 84, 181, 0.65)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(axisPx, BOARD_Y - 12);
    ctx.lineTo(axisPx, BOARD_Y + ROWS * TILE + 12);
    ctx.stroke();
    ctx.restore();
  }

  function drawWindFlows() {
    for (const seg of state.windSegments) {
      const p1 = tileCenter(seg.x1, seg.y1);
      const p2 = tileCenter(seg.x2, seg.y2);

      // Glowing wind ribbon
      ctx.save();
      ctx.strokeStyle = "rgba(78, 226, 236, 0.35)";
      ctx.lineWidth = Math.min(14, 4 + seg.speed / 6);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p1.cx, p1.cy);
      ctx.lineTo(p2.cx, p2.cy);
      ctx.stroke();

      // Animated wind particles
      const flowSpeed = 1.4 + seg.speed / 28;
      for (let i = 0; i < 2; i++) {
        const t = (animTime * flowSpeed + i * 0.5) % 1;
        const px = p1.cx + (p2.cx - p1.cx) * t;
        const py = p1.cy + (p2.cy - p1.cy) * t;
        ctx.fillStyle = "#b5fbff";
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawGenerators() {
    for (const gen of state.generators) {
      const { cx, cy } = tileCenter(gen.x, gen.y);
      ctx.save();
      ctx.translate(cx, cy);

      // Housing
      ctx.fillStyle = "#19284c";
      ctx.strokeStyle = "#4ee2ec";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spinning turbine blades
      ctx.save();
      ctx.rotate(animTime * 4.2);
      ctx.strokeStyle = "#9ef7ff";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(17, 5);
        ctx.stroke();
      }
      ctx.restore();

      // Output nozzle arrow
      const a = (gen.dir - 1) * (Math.PI / 2);
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = "#4ee2ec";
      ctx.beginPath();
      ctx.moveTo(31, 0);
      ctx.lineTo(20, -7);
      ctx.lineTo(20, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Power badge
      ctx.fillStyle = "#0b1020";
      ctx.fillRect(-20, 14, 40, 16);
      ctx.strokeStyle = "#4ee2ec";
      ctx.lineWidth = 1;
      ctx.strokeRect(-20, 14, 40, 16);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${gen.power}kt`, 0, 26);

      ctx.restore();
    }
  }

  function drawTowers() {
    const target = state.def.targetSpeed;
    for (const t of state.towers) {
      const { cx, cy } = tileCenter(t.x, t.y);
      const matched = t.speed === target;
      const over = t.speed > target;

      ctx.save();
      ctx.translate(cx, cy);

      // Tower rose halo
      ctx.fillStyle = matched ? "rgba(68, 227, 151, 0.22)" : "rgba(212, 175, 55, 0.14)";
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#161d38";
      ctx.strokeStyle = matched ? "#44e397" : over ? "#ff5c6c" : "#d4af37";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spinning anemometer cups
      ctx.save();
      ctx.rotate(t.angle);
      ctx.strokeStyle = matched ? "#44e397" : "#f8e6a0";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(15, 0);
        ctx.stroke();
        ctx.fillStyle = matched ? "#44e397" : "#4ee2ec";
        ctx.beginPath();
        ctx.arc(16, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Live gauge readout
      ctx.fillStyle = "rgba(8, 11, 22, 0.92)";
      ctx.fillRect(-28, 16, 56, 18);
      ctx.strokeStyle = matched ? "#44e397" : over ? "#ff5c6c" : "#d4af37";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-28, 16, 56, 18);

      ctx.fillStyle = matched ? "#44e397" : over ? "#ff8b97" : "#f4f1ea";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${t.speed}/${target}kt`, 0, 29);

      ctx.restore();
    }
  }

  function drawShards() {
    for (const s of state.shards) {
      const { cx, cy } = tileCenter(s.x, s.y);
      const ports = getShardPorts(s.type, s.rot);

      ctx.save();
      ctx.translate(cx, cy);

      // Symmetry-pair rose halo
      if (s.symPair > 0) {
        ctx.strokeStyle = state.symmetryAligned ? "#44e397" : "#e954b5";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Movable gold pedestal vs fixed crystal pedestal
      ctx.fillStyle = s.movable ? "#2e2412" : "#18213f";
      ctx.strokeStyle = s.movable ? "#ffb84d" : "#7a8cc4";
      ctx.lineWidth = s.movable ? 2.5 : 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const r = 23;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shard crystal channels
      ctx.save();
      if (s.rotationAnimation) {
        const progress = Math.min(
          s.rotationAnimation.elapsed / s.rotationAnimation.duration,
          1,
        );
        ctx.rotate(-((1 - progress) * Math.PI) / 2);
      }
      ctx.strokeStyle = "#6ff3ff";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      for (const p of ports) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(DX[p] * 21, DY[p] * 21);
        ctx.stroke();
      }
      ctx.restore();

      // Center gem
      ctx.fillStyle = s.type === "splitter" ? "#e954b5" : "#4ee2ec";
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawPlayer() {
    const position = getPlayerRenderPosition();
    const { cx, cy } = tileCenter(position.x, position.y);
    ctx.save();
    ctx.translate(cx, cy);

    // Cloak shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Windkeeper cloak
    ctx.fillStyle = "#f8e6a0";
    ctx.strokeStyle = "#0b0d17";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner sapphire crest
    ctx.fillStyle = "#2d8f9e";
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function update(dt) {
    if (!motionPreference.matches) animTime += dt;
    if (!state) return;
    if (playerAnimation) {
      playerAnimation.elapsed += dt;
      if (playerAnimation.elapsed >= playerAnimation.duration) playerAnimation = null;
    }
    for (const shard of state.shards) {
      if (shard.rotationAnimation) {
        shard.rotationAnimation.elapsed += dt;
        if (shard.rotationAnimation.elapsed >= shard.rotationAnimation.duration) {
          shard.rotationAnimation = null;
        }
      }
    }

    if (!state.won) {
      state.elapsed += dt;
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) {
        UI.toast.classList.add("hidden");
      }
    }

    // Spin tower anemometers proportional to wind speed
    if (!motionPreference.matches) {
      for (const t of state.towers) {
        t.angle += (0.4 + t.speed * 0.14) * dt;
      }
    }

    // Update cracking unstable tiles
    let fell = false;
    let crumbledAny = false;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = state.grid[y][x];
        if (cell.base === "U" && cell.unstableState === "cracking") {
          cell.unstableTimer -= dt;
          if (cell.unstableTimer <= 0) {
            cell.unstableState = "crumbled";
            cell.unstableTimer = 0;
            crumbledAny = true;
            if (state.player.x === x && state.player.y === y) {
              fell = true;
            }
          }
        }
      }
    }

    if (fell) {
      resetUnstableAndPlayer();
    } else if (crumbledAny) {
      recomputeWindAndSymmetry();
    }
  }

  function render() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (!state) return;

    drawBackgroundRose();
    drawTiles();
    drawSymmetryAxis();
    drawWindFlows();
    drawGenerators();
    drawTowers();
    drawShards();
    drawPlayer();
  }

  function loop(now) {
    if (document.hidden) {
      animationFrameId = null;
      return;
    }
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    animationFrameId = requestAnimationFrame(loop);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
      return;
    }
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(loop);
  });

  if (new URLSearchParams(window.location.search).has("test")) {
    window.KaleidoTest = Object.freeze({
      getState: () => state,
      getLevelCount: () => LEVELS.length,
      getAnimationTime: () => animTime,
      getPlayerRenderPosition,
      showHint,
      getToastText: () => UI.toast.textContent,
      undoLastAction,
      saveBestResult,
      getBestStatsKey: () => BEST_STATS_KEY,
      refreshLevelCompletion,
      getSoundEnabled: () => soundEnabled,
      toggleSound,
      validateLevelDefinition,
      loadLevel,
      move: tryMovePlayer,
      rotateAt(x, y) {
        const shard = getShardAt(x, y);
        if (!shard) return false;
        rotateShard(shard);
        return true;
      },
      update,
    });
  }

  loadLevel(0);
  refreshLevelCompletion();
  if (!document.hidden) animationFrameId = requestAnimationFrame(loop);
})();
