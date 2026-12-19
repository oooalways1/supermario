// Super Mario Bros. (1985 NES) - Complete Faithful Engine
(function () {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const Audio = window.SMBAudio;
  const Sprites = window.SMBSprites;
  const Levels = window.SMBLevels;

  const W = 256;
  const H = 240;
  const TILE = 16;
  const FIXED_DT = 1 / 60;

  // Authentic 1985 NES Super Mario Bros. physics constants (px/frame @ 60fps)
  const MAX_FALL = 4.5;
  const WALK_ACCEL = 0.072;
  const RUN_ACCEL = 0.11;
  const AIR_ACCEL = 0.068;
  const RELEASE_DECEL = 0.075;
  const SKID_DECEL = 0.16;
  const WALK_MAX = 1.5625;
  const RUN_MAX = 2.5625;
  const BOUNCE_VEL = -3.2;
  const BOUNCE_VEL_HIGH = -4.3;
  // NES Jump tiers (matched to y += vy BEFORE vy += g integration order):
  //   stand (|vx| < 1.0):   vy0 = -4.0, gHold = 0.125,     gFall = 0.4375  -> 66.0px (4.13t)
  //   walk  (|vx| < 2.25):  vy0 = -4.0, gHold = 0.1171875, gFall = 0.375   -> 70.3px (4.39t)
  //   run   (|vx| >= 2.25): vy0 = -5.0, gHold = 0.15625,   gFall = 0.5625  -> 82.5px (5.16t)
  const COYOTE_FRAMES = 5;
  const JUMP_BUFFER_FRAMES = 7;

  // Input state
  const keys = {};
  const justPressed = {};
  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;

    if (e.code === "KeyM") {
      updateMuteBtn(Audio.toggleMute());
    }
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // Classic NES Cross D-Pad + Action Buttons multi-touch engine (Samsung Internet tuned)
  const dpadEl = document.querySelector(".dpad");
  const abEl = document.querySelector(".ab-btns");
  const touchButtons = Array.from(document.querySelectorAll(".touch-controls button"));
  const touchActiveCodes = new Set();
  const controlTouchIds = new Set();

  function applyTouchCodes(nextCodes) {
    for (const btn of touchButtons) {
      const code = btn.dataset.key;
      const on = nextCodes.has(code);
      if (on && !touchActiveCodes.has(code)) {
        if (!keys[code]) justPressed[code] = true;
        keys[code] = true;
        btn.classList.add("active");
      } else if (!on && touchActiveCodes.has(code)) {
        keys[code] = false;
        btn.classList.remove("active");
      }
    }
    touchActiveCodes.clear();
    nextCodes.forEach((c) => touchActiveCodes.add(c));
  }

  function isNearRect(x, y, r, pad) {
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  }

  function sampleDpad(x, y, out) {
    if (!dpadEl) return false;
    const r = dpadEl.getBoundingClientRect();
    if (!isNearRect(x, y, r, 24)) return false;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < r.width * 0.08) return true; // tiny deadzone in center

    // Generous Left/Right zones so pressing Right never slips accidentally into Down!
    if (dx <= -r.width * 0.12) out.add("ArrowLeft");
    else if (dx >= r.width * 0.12) out.add("ArrowRight");

    // Clear vertical zones for Up (jump assist) and Down (duck/pipe)
    if (dy <= -r.height * 0.22) out.add("ArrowUp");
    else if (dy >= r.height * 0.26 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      out.delete("ArrowLeft");
      out.delete("ArrowRight");
      out.add("ArrowDown");
    }
    return true;
  }

  function sampleAB(x, y, out) {
    if (!abEl) return false;
    const rZone = abEl.getBoundingClientRect();
    if (!isNearRect(x, y, rZone, 26)) return false;
    const btnB = touchButtons.find((b) => b.dataset.key === "ShiftLeft");
    const btnA = touchButtons.find((b) => b.dataset.key === "Space");
    if (!btnB || !btnA) return false;
    const rB = btnB.getBoundingClientRect();
    const rA = btnA.getBoundingClientRect();
    const dB = Math.hypot(x - (rB.left + rB.width / 2), y - (rB.top + rB.height / 2));
    const dA = Math.hypot(x - (rA.left + rA.width / 2), y - (rA.top + rA.height / 2));
    const radB = rB.width * 0.62;
    const radA = rA.width * 0.62;
    let hit = false;
    if (dB <= radB) { out.add("ShiftLeft"); hit = true; }
    if (dA <= radA) { out.add("Space"); hit = true; }
    // Classic NES thumb-roll: touching the bridge between B and A presses BOTH
    if (!hit && x >= rB.left && x <= rA.right && y >= Math.min(rB.top, rA.top) - 10 && y <= Math.max(rB.bottom, rA.bottom) + 10) {
      if (dB < rB.width * 0.85 && dA < rA.width * 0.85) {
        out.add("ShiftLeft");
        out.add("Space");
        hit = true;
      } else if (dA <= dB) {
        out.add("Space");
        hit = true;
      } else {
        out.add("ShiftLeft");
        hit = true;
      }
    }
    return hit;
  }

  function syncDocumentTouches(e, isStart) {
    if (isStart) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const target = t.target;
        if (target && (target.closest(".top-bar") || target === canvas)) continue;
        const test = new Set();
        const inD = sampleDpad(t.clientX, t.clientY, test);
        const inAB = sampleAB(t.clientX, t.clientY, test);
        if (inD || inAB) {
          controlTouchIds.add(t.identifier);
        }
      }
    }
    let handled = false;
    const next = new Set();
    const aliveIds = new Set();
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      aliveIds.add(t.identifier);
      if (controlTouchIds.has(t.identifier)) {
        handled = true;
        sampleDpad(t.clientX, t.clientY, next);
        sampleAB(t.clientX, t.clientY, next);
      }
    }
    for (const id of Array.from(controlTouchIds)) {
      if (!aliveIds.has(id)) {
        handled = true;
        controlTouchIds.delete(id);
      }
    }
    if (handled || controlTouchIds.size === 0 && touchActiveCodes.size > 0) {
      e.preventDefault();
      Audio.init();
      applyTouchCodes(next);
    }
  }

  document.addEventListener("touchstart", (e) => syncDocumentTouches(e, true), { passive: false });
  document.addEventListener("touchmove", (e) => syncDocumentTouches(e, false), { passive: false });
  document.addEventListener("touchend", (e) => syncDocumentTouches(e, false), { passive: false });
  document.addEventListener("touchcancel", (e) => syncDocumentTouches(e, false), { passive: false });
  if (dpadEl) dpadEl.addEventListener("contextmenu", (e) => e.preventDefault());
  if (abEl) abEl.addEventListener("contextmenu", (e) => e.preventDefault());

  // Mouse fallback for desktop testing of on-screen buttons
  touchButtons.forEach((btn) => {
    const code = btn.dataset.key;
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      Audio.init();
      if (!keys[code]) justPressed[code] = true;
      keys[code] = true;
      btn.classList.add("active");
    });
    const up = () => {
      keys[code] = false;
      btn.classList.remove("active");
    };
    btn.addEventListener("mouseup", up);
    btn.addEventListener("mouseleave", up);
  });

  // Unlock Web Audio on first touch/click anywhere & tap canvas to start
  window.addEventListener("pointerdown", () => Audio.init(), { once: true });
  canvas.addEventListener("pointerdown", (e) => {
    Audio.init();
    if (mode === "title" || mode === "gameover") {
      e.preventDefault();
      justPressed["Enter"] = true;
    }
  });

  const btnMute = document.getElementById("btn-mute");
  const btnStart = document.getElementById("btn-start");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const btnRestart = document.getElementById("btn-restart");
  function updateMuteBtn(m) {
    btnMute.textContent = m ? "🔇 SOUND" : "🔊 SOUND";
  }
  btnMute.addEventListener("click", () => {
    Audio.init();
    updateMuteBtn(Audio.toggleMute());
    canvas.focus();
  });
  if (btnStart) {
    btnStart.addEventListener("click", () => {
      Audio.init();
      justPressed["Enter"] = true;
      canvas.focus();
    });
  }
  if (btnFullscreen) {
    btnFullscreen.addEventListener("click", async () => {
      Audio.init();
      try {
        if (!document.fullscreenElement) {
          const el = document.documentElement;
          if (el.requestFullscreen) await el.requestFullscreen();
          else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
          if (screen.orientation && screen.orientation.lock) {
            await screen.orientation.lock("landscape").catch(() => {});
          }
        } else {
          if (document.exitFullscreen) await document.exitFullscreen();
        }
      } catch (_) {}
      canvas.focus();
    });
    document.addEventListener("fullscreenchange", () => {
      btnFullscreen.textContent = document.fullscreenElement ? "✕ 창모드" : "⛶ 가로 전체화면";
    });
  }
  btnRestart.addEventListener("click", () => {
    Audio.init();
    startNewGame();
    canvas.focus();
  });

  function isLeft() { return keys["ArrowLeft"] || keys["KeyA"]; }
  function isRight() { return keys["ArrowRight"] || keys["KeyD"]; }
  function isDown() { return keys["ArrowDown"] || keys["KeyS"]; }
  function isRun() { return keys["ShiftLeft"] || keys["ShiftRight"] || keys["KeyX"]; }
  function isJump() { return keys["Space"] || keys["KeyZ"] || keys["ArrowUp"] || keys["KeyW"]; }
  function jumpPressed() { return justPressed["Space"] || justPressed["KeyZ"] || justPressed["ArrowUp"] || justPressed["KeyW"]; }
  function runPressed() { return justPressed["ShiftLeft"] || justPressed["ShiftRight"] || justPressed["KeyX"]; }
  function startPressed() { return justPressed["Enter"]; }

  // Game state
  let mode = "title"; // title, intro, playing, paused, gameover, clear
  let paused = false;
  let score = 0;
  let topScore = 0;
  let coins = 0;
  let lives = 3;
  let worldId = "1-1";
  let timer = 400;
  let timerAccum = 0;
  let hurried = false;
  let frameCount = 0;
  let introTimer = 0;
  let titleCursor = 0;

  let level = null;
  let camX = 0;
  let mario = null;
  let enemies = [];
  let items = [];
  let fireballs = [];
  let popCoins = [];
  let debris = [];
  let popups = [];
  let bumpedBlocks = []; // {x, y, offset, vy}
  let fireworks = [];
  let pipeSeq = null;
  let flagSeq = null;

  try {
    topScore = parseInt(localStorage.getItem("smb_top") || "0", 10) || 0;
  } catch (_) {}

  function saveTop() {
    if (score > topScore) {
      topScore = score;
      try { localStorage.setItem("smb_top", String(topScore)); } catch (_) {}
    }
  }

  function addScore(pts, x, y, label) {
    if (typeof pts === "number") {
      score += pts;
      saveTop();
    }
    if (x !== undefined && y !== undefined) {
      popups.push({ text: label || String(pts), x, y, vy: -0.7, life: 52 });
    }
  }

  function addCoin(x, y, pop) {
    coins++;
    if (coins >= 100) {
      coins -= 100;
      lives++;
      Audio.sfx1Up();
      addScore(0, x, y - 16, "1UP");
    } else {
      Audio.sfxCoin();
    }
    addScore(200);
    if (pop) {
      popCoins.push({ x, y: y - 12, vy: -4.4, life: 28 });
    }
  }

  function createMario(spawnX, spawnY, keepPower) {
    const power = keepPower && mario ? mario.power : 0;
    return {
      x: spawnX,
      y: spawnY - (power > 0 ? 16 : 0),
      w: 12,
      h: power > 0 ? 28 : 14,
      vx: 0,
      vy: 0,
      facing: 1, // 1 right, -1 left
      grounded: false,
      jumping: false,
      jumpHold: false,
      jumpMinHold: 0,
      jumpGHold: 0.125,
      jumpGFall: 0.4375,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      skidding: false,
      ducking: false,
      power, // 0 small, 1 big, 2 fire
      starTimer: 0,
      invulnTimer: 0,
      growTimer: 0,
      animTimer: 0,
      walkFrame: 0,
      dead: false,
      deathTimer: 0,
      fireCooldown: 0,
      stompCombo: 0,
      hidden: false
    };
  }

  function loadLevel(id, opts = {}) {
    worldId = id;
    level = Levels.get(id);
    camX = 0;
    enemies = level.enemies.map((e) => ({
      type: e.type,
      x: e.x,
      y: e.y,
      w: 14,
      h: e.type === "koopa" ? 20 : 14,
      vx: -0.6,
      vy: 0,
      dir: -1,
      active: false,
      state: "walk", // walk, flat, shell, sliding, dead
      timer: 0,
      grounded: false,
      shellCombo: 0
    }));
    items = [];
    fireballs = [];
    popCoins = [];
    debris = [];
    popups = [];
    bumpedBlocks = [];
    fireworks = [];
    pipeSeq = null;
    flagSeq = null;
    hurried = false;

    const sx = opts.spawnX !== undefined ? opts.spawnX : level.spawn.x;
    const sy = opts.spawnY !== undefined ? opts.spawnY : level.spawn.y;
    mario = createMario(sx, sy, opts.keepPower);

    if (!opts.keepTimer) {
      timer = level.time;
      timerAccum = 0;
    }

    // Center camera if spawning mid-level (returning from pipe)
    if (sx > 120) {
      camX = Math.max(0, Math.min(level.cols * TILE - W, sx - 80));
    }

    Audio.setTempoScale(1.0);
    if (mode === "playing") {
      Audio.playMusic(level.theme);
    }
  }

  function startNewGame() {
    score = 0;
    coins = 0;
    lives = 3;
    mario = null;
    worldId = "1-1";
    paused = false;
    mode = "intro";
    introTimer = 150;
    Audio.stopMusic();
    loadLevel("1-1", { keepPower: false, keepTimer: false });
  }

  // Tile helpers
  function getTile(tx, ty) {
    if (!level) return null;
    if (tx < 0 || tx >= level.cols || ty < 0 || ty >= level.rows) return null;
    return level.grid[ty][tx];
  }

  function isSolidTile(t) {
    if (!t) return false;
    return t.type !== "hidden";
  }

  function isSolidAt(px, py) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    return isSolidTile(getTile(tx, ty));
  }

  // Block hit logic (when Mario jumps into underside)
  function hitBlock(tx, ty) {
    const t = getTile(tx, ty);
    if (!t) return;

    // Bump animation
    const bx = tx * TILE;
    const by = ty * TILE;
    if (!bumpedBlocks.some((b) => b.x === tx && b.y === ty)) {
      bumpedBlocks.push({ x: tx, y: ty, offset: 0, vy: -2.6 });
    }

    // Kill/flip any enemies standing directly on top of this block
    for (const en of enemies) {
      if (en.state === "dead" || en.state === "flat") continue;
      if (
        en.x + en.w > bx &&
        en.x < bx + TILE &&
        Math.abs((en.y + en.h) - by) < 8
      ) {
        flipKillEnemy(en, mario.vx >= 0 ? 1 : -1);
      }
    }

    if (t.type === "question" || t.type === "hidden") {
      const item = t.item || "coin";
      t.type = "empty";
      t.item = null;
      if (item === "coin") {
        addCoin(bx + 8, by, true);
      } else if (item === "powerup") {
        spawnItem(bx, by, mario.power > 0 ? "flower" : "mushroom");
        Audio.sfxPowerupAppear();
      } else if (item === "1up") {
        spawnItem(bx, by, "1up");
        Audio.sfxPowerupAppear();
      } else if (item === "star") {
        spawnItem(bx, by, "star");
        Audio.sfxPowerupAppear();
      }
    } else if (t.type === "brick") {
      if (t.coins && t.coins > 0) {
        t.coins--;
        addCoin(bx + 8, by, true);
        if (t.coins === 0) t.type = "empty";
      } else if (t.item) {
        const it = t.item;
        t.item = null;
        t.type = "empty";
        spawnItem(bx, by, it);
        Audio.sfxPowerupAppear();
      } else if (mario.power > 0) {
        // Break brick!
        level.grid[ty][tx] = null;
        Audio.sfxBreakBlock();
        addScore(50);
        const dirs = [[-1.6, -4.6], [1.6, -4.6], [-1.3, -2.8], [1.3, -2.8]];
        dirs.forEach(([vx, vy]) => {
          debris.push({ x: bx + 4, y: by + 4, vx, vy, rot: 0 });
        });
      } else {
        Audio.sfxBump();
      }
    } else {
      Audio.sfxBump();
    }
  }

  function spawnItem(bx, by, kind) {
    items.push({
      kind, // mushroom, 1up, flower, star
      x: bx + 1,
      y: by,
      targetY: by - TILE,
      emerging: true,
      w: 14,
      h: 14,
      vx: kind === "flower" ? 0 : (kind === "star" ? 1.5 : 1.05),
      vy: 0,
      grounded: false
    });
  }

  function flipKillEnemy(en, dir) {
    en.state = "dead";
    en.vx = dir * 1.3;
    en.vy = -3.4;
    en.timer = 180;
    Audio.sfxKick();
    addScore(100, en.x, en.y);
  }

  function dieMario() {
    if (mario.dead) return;
    mario.dead = true;
    mario.deathTimer = 175;
    mario.vx = 0;
    mario.vy = -4.2;
    Audio.sfxDie();
  }

  function damageMario() {
    if (mario.invulnTimer > 0 || mario.starTimer > 0 || mario.dead) return;
    if (mario.power > 0) {
      mario.power = 0;
      mario.h = 14;
      mario.y += 14;
      mario.invulnTimer = 110;
      mario.growTimer = 18;
      Audio.sfxPowerDown();
    } else {
      dieMario();
    }
  }

  // Flagpole trigger
  function startFlagpole() {
    const poleX = level.flagpoleX;
    Audio.stopMusic();
    Audio.sfxFlagpole();

    // Score based on height on flagpole
    const relY = Math.max(0, Math.min(1, (12 * TILE - mario.y) / (9 * TILE)));
    const pts = relY > 0.85 ? 5000 : relY > 0.65 ? 2000 : relY > 0.45 ? 800 : relY > 0.25 ? 400 : 100;
    addScore(pts, poleX + 12, mario.y);

    mario.vx = 0;
    mario.vy = 0;
    mario.x = poleX - 8;
    mario.facing = 1;
    flagSeq = {
      phase: "slide", // slide -> hop -> walk -> count -> fireworks -> next
      flagY: 3.3 * TILE,
      timer: 0,
      fireworksLeft: 0
    };
  }

  // Main Update
  function update() {
    frameCount++;

    if (mode === "title") {
      if (justPressed["ArrowUp"] || justPressed["ArrowDown"] || justPressed["KeyW"] || justPressed["KeyS"]) {
        titleCursor = titleCursor === 0 ? 1 : 0;
      }
      if (startPressed() || jumpPressed()) {
        Audio.init();
        startNewGame();
      }
      clearJustPressed();
      return;
    }

    if (mode === "intro") {
      introTimer--;
      if (introTimer <= 0) {
        mode = "playing";
        Audio.playMusic(level.theme);
      }
      clearJustPressed();
      return;
    }

    if (mode === "gameover") {
      if (startPressed() || jumpPressed()) {
        mode = "title";
      }
      clearJustPressed();
      return;
    }

    // Pause toggle
    if (startPressed() && mode === "playing" && !mario.dead && !flagSeq && !pipeSeq) {
      paused = !paused;
      Audio.sfxPause();
      if (paused) Audio.stopMusic();
      else Audio.playMusic(mario.starTimer > 0 ? "star" : level.theme);
    }
    if (paused) {
      clearJustPressed();
      return;
    }

    // Pipe transition sequence
    if (pipeSeq) {
      updatePipeSeq();
      clearJustPressed();
      return;
    }

    // Flagpole victory sequence
    if (flagSeq) {
      updateFlagSeq();
      updateParticles();
      clearJustPressed();
      return;
    }

    // Timer countdown
    if (!mario.dead && mode === "playing") {
      timerAccum += FIXED_DT * 2.5; // NES timer ticks slightly faster than real seconds
      if (timerAccum >= 1) {
        timerAccum -= 1;
        timer = Math.max(0, timer - 1);
        if (timer === 100 && !hurried) {
          hurried = true;
          Audio.sfxWarning();
          setTimeout(() => {
            if (!paused && mode === "playing" && mario && !mario.dead) {
              Audio.setTempoScale(1.38);
            }
          }, 700);
        }
        if (timer === 0) {
          dieMario();
        }
      }
    }

    // Mario death sequence
    if (mario.dead) {
      mario.deathTimer--;
      if (mario.deathTimer < 145) {
        mario.vy += 0.25;
        mario.y += mario.vy;
      }
      if (mario.deathTimer <= 0) {
        lives--;
        if (lives <= 0) {
          mode = "gameover";
          Audio.sfxGameOver();
        } else {
          mode = "intro";
          introTimer = 140;
          loadLevel(worldId === "1-1-bonus" ? "1-1" : worldId, { keepPower: false, keepTimer: false });
        }
      }
      clearJustPressed();
      return;
    }

    updateMario();
    updateBumpedBlocks();
    updateItems();
    updateEnemies();
    updateFireballs();
    updateParticles();

    // Camera left-locked NES scrolling
    if (!level.isBonus) {
      const targetCam = mario.x - 108;
      if (targetCam > camX) {
        camX = Math.min(level.cols * TILE - W, targetCam);
      }
    } else {
      camX = 0;
    }

    clearJustPressed();
  }

  function clearJustPressed() {
    for (const k in justPressed) delete justPressed[k];
  }

  function updateMario() {
    if (mario.invulnTimer > 0) mario.invulnTimer--;
    if (mario.growTimer > 0) mario.growTimer--;
    if (mario.fireCooldown > 0) mario.fireCooldown--;

    if (mario.starTimer > 0) {
      mario.starTimer--;
      if (mario.starTimer === 0) {
        Audio.playMusic(level.theme);
      }
    }

    // Horizontal input
    const left = isLeft();
    const right = isRight();
    const down = isDown();
    const run = isRun();
    mario.ducking = down && mario.power > 0 && mario.grounded;

    const maxSpeed = run ? RUN_MAX : WALK_MAX;

    mario.skidding = false;
    const accelGround = run ? RUN_ACCEL : WALK_ACCEL;
    const accel = mario.grounded ? accelGround : AIR_ACCEL;
    if (!mario.ducking && right && !left) {
      if (mario.vx < -0.25 && mario.grounded) {
        mario.vx += SKID_DECEL;
        mario.skidding = true;
      } else {
        mario.vx = Math.min(maxSpeed, mario.vx + accel);
      }
      mario.facing = 1;
    } else if (!mario.ducking && left && !right) {
      if (mario.vx > 0.25 && mario.grounded) {
        mario.vx -= SKID_DECEL;
        mario.skidding = true;
      } else {
        mario.vx = Math.max(-maxSpeed, mario.vx - accel);
      }
      mario.facing = -1;
    } else {
      // Decelerate (gentle air friction keeps NES jumps controllable)
      if (mario.grounded) {
        if (Math.abs(mario.vx) <= RELEASE_DECEL) mario.vx = 0;
        else mario.vx -= Math.sign(mario.vx) * RELEASE_DECEL;
      } else if (Math.abs(mario.vx) > 0) {
        const airDecel = 0.015;
        if (Math.abs(mario.vx) <= airDecel) mario.vx = 0;
        else mario.vx -= Math.sign(mario.vx) * airDecel;
      }
    }

    // Fireball shoot
    if (mario.power === 2 && runPressed() && mario.fireCooldown === 0 && fireballs.length < 2) {
      fireballs.push({
        x: mario.x + (mario.facing === 1 ? mario.w : -6),
        y: mario.y + 8,
        vx: mario.facing * 4.2,
        vy: 0,
        frame: 0,
        life: 160
      });
      mario.fireCooldown = 14;
      Audio.sfxFireball();
    }

    // Pipe entry checks (DOWN on warp pipe)
    if (mario.grounded && down) {
      const footTx = Math.floor((mario.x + mario.w / 2) / TILE);
      const footTy = Math.floor((mario.y + mario.h + 2) / TILE);
      const tile = getTile(footTx, footTy);
      if (tile && tile.warp && tile.warp.enterDir === "down") {
        pipeSeq = {
          warp: tile.warp,
          dir: "down",
          timer: 42
        };
        Audio.sfxPipe();
        return;
      }
    }

    // Side pipe entry (RIGHT in bonus room)
    if (mario.grounded && right) {
      const sideTx = Math.floor((mario.x + mario.w + 2) / TILE);
      const sideTy = Math.floor((mario.y + mario.h / 2) / TILE);
      const tile = getTile(sideTx, sideTy);
      if (tile && tile.warp && tile.warp.enterDir === "right") {
        pipeSeq = {
          warp: tile.warp,
          dir: "right",
          timer: 38
        };
        Audio.sfxPipe();
        return;
      }
    }

    // Track coyote time & jump input buffer (feels razor-sharp on touch & keyboard)
    if (mario.grounded) mario.coyoteTimer = COYOTE_FRAMES;
    else if (mario.coyoteTimer > 0) mario.coyoteTimer--;

    if (jumpPressed()) mario.jumpBufferTimer = JUMP_BUFFER_FRAMES;
    else if (mario.jumpBufferTimer > 0) mario.jumpBufferTimer--;

    // Authentic 3-tier NES Jump launch
    if (mario.jumpBufferTimer > 0 && mario.coyoteTimer > 0) {
      const avx = Math.abs(mario.vx);
      if (avx >= 2.25) {
        mario.vy = -5.0;
        mario.jumpGHold = 0.15625;
        mario.jumpGFall = 0.5625;
      } else if (avx >= 1.0) {
        mario.vy = -4.0;
        mario.jumpGHold = 0.1171875;
        mario.jumpGFall = 0.375;
      } else {
        mario.vy = -4.0;
        mario.jumpGHold = 0.125;
        mario.jumpGFall = 0.4375;
      }
      mario.grounded = false;
      mario.jumping = true;
      mario.jumpHold = true;
      mario.jumpMinHold = 6; // ensures even a quick glass tap clears a 2-tile pipe (32px+)
      mario.coyoteTimer = 0;
      mario.jumpBufferTimer = 0;
      Audio.sfxJump(mario.power > 0);
    }

    // Horizontal move & tile collision (top, mid, bottom for Big Mario accuracy)
    mario.x += mario.vx;
    if (mario.x < camX) {
      mario.x = camX;
      mario.vx = 0;
    }
    if (mario.x + mario.w > level.cols * TILE) {
      mario.x = level.cols * TILE - mario.w;
      mario.vx = 0;
    }

    const midY = mario.y + mario.h * 0.5;
    if (mario.vx > 0) {
      const rightX = mario.x + mario.w;
      if (
        isSolidAt(rightX, mario.y + 1.5) ||
        isSolidAt(rightX, midY) ||
        isSolidAt(rightX, mario.y + mario.h - 1.5)
      ) {
        mario.x = Math.floor(rightX / TILE) * TILE - mario.w - 0.01;
        mario.vx = 0;
      }
    } else if (mario.vx < 0) {
      if (
        isSolidAt(mario.x, mario.y + 1.5) ||
        isSolidAt(mario.x, midY) ||
        isSolidAt(mario.x, mario.y + mario.h - 1.5)
      ) {
        mario.x = (Math.floor(mario.x / TILE) + 1) * TILE + 0.01;
        mario.vx = 0;
      }
    }

    // Vertical move FIRST (exact NES 6502 integration order -> exact 4.1t / 4.4t / 5.2t arcs!)
    mario.y += mario.vy;
    mario.grounded = false;

    if (mario.vy >= 0) {
      const footY = mario.y + mario.h;
      if (isSolidAt(mario.x + 1.5, footY) || isSolidAt(mario.x + mario.w - 1.5, footY)) {
        mario.y = Math.floor(footY / TILE) * TILE - mario.h;
        mario.vy = 0;
        mario.grounded = true;
        mario.jumping = false;
        mario.jumpHold = false;
        mario.stompCombo = 0;
      }
    } else {
      const leftX = mario.x + 1.5;
      const rightX = mario.x + mario.w - 1.5;
      const headX = mario.x + mario.w / 2;
      const headTx = Math.floor(headX / TILE);
      const headTy = Math.floor(mario.y / TILE);
      const headTile = getTile(headTx, headTy);
      // Hidden block activates from below when jumping up
      if (headTile && headTile.type === "hidden") {
        hitBlock(headTx, headTy);
        mario.y = (headTy + 1) * TILE;
        mario.vy = 0.25;
        mario.jumpHold = false;
      } else {
        const hitL = isSolidAt(leftX, mario.y);
        const hitC = isSolidAt(headX, mario.y);
        const hitR = isSolidAt(rightX, mario.y);
        if (hitL || hitC || hitR) {
          // NES-style corner forgiveness: nudge around 4px edge graze instead of bonking
          if (!hitC && hitL && !hitR) {
            const tileRightEdge = (Math.floor(leftX / TILE) + 1) * TILE;
            if (tileRightEdge - leftX <= 4.5) {
              mario.x = tileRightEdge - 1.5;
            } else {
              hitBlock(Math.floor(leftX / TILE), headTy);
              mario.y = (headTy + 1) * TILE;
              mario.vy = 0.25;
              mario.jumpHold = false;
            }
          } else if (!hitC && hitR && !hitL) {
            const tileLeftEdge = Math.floor(rightX / TILE) * TILE;
            if (rightX - tileLeftEdge <= 4.5) {
              mario.x = tileLeftEdge - mario.w + 1.5;
            } else {
              hitBlock(Math.floor(rightX / TILE), headTy);
              mario.y = (headTy + 1) * TILE;
              mario.vy = 0.25;
              mario.jumpHold = false;
            }
          } else {
            const hitTx = hitC ? headTx : (hitL ? Math.floor(leftX / TILE) : Math.floor(rightX / TILE));
            hitBlock(hitTx, headTy);
            mario.y = (headTy + 1) * TILE;
            mario.vy = 0.25;
            mario.jumpHold = false;
          }
        }
      }
    }

    // Apply gravity AFTER vertical move (exact NES order!)
    if (!mario.grounded) {
      if (mario.jumping && mario.jumpHold && (isJump() || mario.jumpMinHold > 0) && mario.vy < 0) {
        mario.vy += mario.jumpGHold;
        if (mario.jumpMinHold > 0) mario.jumpMinHold--;
      } else {
        mario.jumpHold = false;
        mario.jumpMinHold = 0;
        mario.vy += mario.jumpGFall;
      }
      if (mario.vy > MAX_FALL) mario.vy = MAX_FALL;
    }

    // Collect floating coins (in 1-1 bonus room & 1-2)
    for (let i = level.coins.length - 1; i >= 0; i--) {
      const c = level.coins[i];
      if (
        mario.x < c.x + 14 &&
        mario.x + mario.w > c.x + 2 &&
        mario.y < c.y + 14 &&
        mario.y + mario.h > c.y + 2
      ) {
        level.coins.splice(i, 1);
        addCoin(c.x, c.y, false);
      }
    }

    // Walk animation speed
    if (mario.grounded && Math.abs(mario.vx) > 0.15) {
      mario.animTimer += Math.abs(mario.vx) * 0.18;
      mario.walkFrame = Math.floor(mario.animTimer) % 3;
    } else {
      mario.walkFrame = 0;
    }

    // Pit death
    if (mario.y > H + 12) {
      dieMario();
    }

    // Flagpole check
    if (level.flagpoleX && mario.x + mario.w >= level.flagpoleX + 4 && mario.y < 13 * TILE) {
      startFlagpole();
    }
  }

  function updatePipeSeq() {
    pipeSeq.timer--;
    if (pipeSeq.dir === "down") {
      mario.y += 0.9;
    } else {
      mario.x += 0.9;
    }
    if (pipeSeq.timer <= 0) {
      const w = pipeSeq.warp;
      pipeSeq = null;
      loadLevel(w.to, {
        spawnX: w.spawnX,
        spawnY: w.spawnY,
        keepPower: true,
        keepTimer: true
      });
    }
  }

  function updateFlagSeq() {
    flagSeq.timer++;
    if (flagSeq.phase === "slide") {
      if (mario.y + mario.h < 12 * TILE) {
        mario.y += 2;
      }
      if (flagSeq.flagY < 11 * TILE) {
        flagSeq.flagY += 2;
      }
      if (mario.y + mario.h >= 12 * TILE && flagSeq.flagY >= 11 * TILE) {
        flagSeq.phase = "hop";
        flagSeq.timer = 0;
        mario.x = level.flagpoleX + 6;
        mario.facing = -1;
      }
    } else if (flagSeq.phase === "hop") {
      if (flagSeq.timer > 22) {
        flagSeq.phase = "walk";
        mario.facing = 1;
        mario.vx = 1.25;
      }
    } else if (flagSeq.phase === "walk") {
      mario.x += mario.vx;
      mario.animTimer += 0.22;
      mario.walkFrame = Math.floor(mario.animTimer) % 3;
      if (mario.x + mario.w >= level.castleX + 26) {
        mario.hidden = true;
        flagSeq.phase = "count";
        flagSeq.timer = 0;
      }
    } else if (flagSeq.phase === "count") {
      if (timer > 0) {
        const dec = Math.min(timer, 2);
        timer -= dec;
        addScore(dec * 50);
        if (flagSeq.timer % 4 === 0) Audio.sfxCoin();
      } else {
        const lastDigit = score % 10;
        flagSeq.fireworksLeft = (lastDigit === 1 || lastDigit === 3 || lastDigit === 6) ? lastDigit : 0;
        flagSeq.phase = flagSeq.fireworksLeft > 0 ? "fireworks" : "next";
        flagSeq.timer = 0;
      }
    } else if (flagSeq.phase === "fireworks") {
      if (flagSeq.timer % 28 === 1 && flagSeq.fireworksLeft > 0) {
        flagSeq.fireworksLeft--;
        Audio.sfxFirework();
        addScore(500);
        fireworks.push({
          x: level.castleX - 20 + Math.random() * 80,
          y: 44 + Math.random() * 44,
          life: 24
        });
      }
      if (flagSeq.fireworksLeft === 0 && flagSeq.timer > 85) {
        flagSeq.phase = "next";
        flagSeq.timer = 0;
      }
    } else if (flagSeq.phase === "next") {
      if (flagSeq.timer > 80) {
        const nextId = level.nextLevel || "1-1";
        mode = "intro";
        introTimer = 150;
        Audio.stopMusic();
        loadLevel(nextId, { keepPower: true, keepTimer: false });
      }
    }
  }

  function updateBumpedBlocks() {
    for (let i = bumpedBlocks.length - 1; i >= 0; i--) {
      const b = bumpedBlocks[i];
      b.offset += b.vy;
      b.vy += 0.52;
      if (b.offset >= 0) {
        bumpedBlocks.splice(i, 1);
      }
    }
  }

  function updateItems() {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.emerging) {
        it.y -= 0.45;
        if (it.y <= it.targetY) {
          it.y = it.targetY;
          it.emerging = false;
        }
        continue;
      }

      if (it.kind !== "flower") {
        it.vy += it.kind === "star" ? 0.24 : 0.35;
        if (it.vy > MAX_FALL) it.vy = MAX_FALL;
        it.x += it.vx;
        if (it.vx > 0 && (isSolidAt(it.x + it.w, it.y + 4) || isSolidAt(it.x + it.w, it.y + it.h - 2))) {
          it.vx *= -1;
        } else if (it.vx < 0 && (isSolidAt(it.x, it.y + 4) || isSolidAt(it.x, it.y + it.h - 2))) {
          it.vx *= -1;
        }
        it.y += it.vy;
        if (it.vy >= 0 && (isSolidAt(it.x + 2, it.y + it.h) || isSolidAt(it.x + it.w - 2, it.y + it.h))) {
          it.y = Math.floor((it.y + it.h) / TILE) * TILE - it.h;
          it.vy = it.kind === "star" ? -3.4 : 0;
        }
      }

      // Mario collects item
      if (
        mario.x < it.x + it.w &&
        mario.x + mario.w > it.x &&
        mario.y < it.y + it.h &&
        mario.y + mario.h > it.y
      ) {
        if (it.kind === "mushroom") {
          if (mario.power === 0) {
            mario.power = 1;
            mario.y -= 14;
            mario.h = 28;
            mario.growTimer = 18;
          }
          Audio.sfxPowerup();
          addScore(1000, it.x, it.y);
        } else if (it.kind === "flower") {
          if (mario.power === 0) {
            mario.y -= 14;
            mario.h = 28;
          }
          mario.power = 2;
          mario.growTimer = 18;
          Audio.sfxPowerup();
          addScore(1000, it.x, it.y);
        } else if (it.kind === "star") {
          mario.starTimer = 600;
          Audio.playMusic("star");
          addScore(1000, it.x, it.y);
        } else if (it.kind === "1up") {
          lives++;
          Audio.sfx1Up();
          addScore(0, it.x, it.y, "1UP");
        }
        items.splice(i, 1);
        continue;
      }

      if (it.y > H + 32 || it.x < camX - 48) {
        items.splice(i, 1);
      }
    }
  }

  function updateEnemies() {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];

      if (!en.active && en.x < camX + W + 24) {
        en.active = true;
      }
      if (!en.active) continue;

      if (en.state === "flat") {
        en.timer--;
        if (en.timer <= 0) enemies.splice(i, 1);
        continue;
      }

      if (en.state === "dead") {
        en.x += en.vx;
        en.y += en.vy;
        en.vy += 0.25;
        if (en.y > H + 32) enemies.splice(i, 1);
        continue;
      }

      if (en.state === "shell") {
        en.timer++;
        if (en.timer > 360) {
          en.state = "walk";
          en.h = 20;
          en.y -= 6;
          en.vx = en.dir * 0.6;
        }
      } else {
        en.x += en.vx;
        // Turn at walls
        if (en.vx > 0 && (isSolidAt(en.x + en.w, en.y + 4) || isSolidAt(en.x + en.w, en.y + en.h - 2))) {
          en.x = Math.floor((en.x + en.w) / TILE) * TILE - en.w;
          en.vx *= -1;
          en.dir = -1;
          if (en.state === "sliding") Audio.sfxBump();
        } else if (en.vx < 0 && (isSolidAt(en.x, en.y + 4) || isSolidAt(en.x, en.y + en.h - 2))) {
          en.x = (Math.floor(en.x / TILE) + 1) * TILE;
          en.vx *= -1;
          en.dir = 1;
          if (en.state === "sliding") Audio.sfxBump();
        }
      }

      // Gravity
      en.vy += 0.35;
      if (en.vy > MAX_FALL) en.vy = MAX_FALL;
      en.y += en.vy;
      if (en.vy >= 0 && (isSolidAt(en.x + 2, en.y + en.h) || isSolidAt(en.x + en.w - 2, en.y + en.h))) {
        en.y = Math.floor((en.y + en.h) / TILE) * TILE - en.h;
        en.vy = 0;
      }

      // Sliding shell kills other enemies
      if (en.state === "sliding") {
        for (let j = 0; j < enemies.length; j++) {
          if (i === j) continue;
          const o = enemies[j];
          if (o.state === "dead" || o.state === "flat") continue;
          if (
            en.x < o.x + o.w &&
            en.x + en.w > o.x &&
            en.y < o.y + o.h &&
            en.y + en.h > o.y
          ) {
            flipKillEnemy(o, Math.sign(en.vx) || 1);
            en.shellCombo++;
            const ptsTable = [500, 800, 1000, 2000, 4000, 5000, 8000];
            if (en.shellCombo <= ptsTable.length) {
              addScore(ptsTable[en.shellCombo - 1], o.x, o.y);
            } else {
              lives++;
              Audio.sfx1Up();
              addScore(0, o.x, o.y, "1UP");
            }
          }
        }
      }

      // Mario <-> Enemy collision
      if (
        mario.x + 1 < en.x + en.w &&
        mario.x + mario.w - 1 > en.x &&
        mario.y + 1 < en.y + en.h &&
        mario.y + mario.h > en.y
      ) {
        if (mario.starTimer > 0) {
          flipKillEnemy(en, mario.facing);
          continue;
        }

        const stomping = mario.vy > 0 && (mario.y + mario.h - mario.vy) <= en.y + en.h * 0.72;
        if (stomping) {
          if (isJump()) {
            mario.vy = BOUNCE_VEL_HIGH;
            mario.jumping = true;
            mario.jumpHold = true;
            mario.jumpGHold = 0.14;
            mario.jumpGFall = 0.42;
          } else {
            mario.vy = BOUNCE_VEL;
            mario.jumping = false;
            mario.jumpHold = false;
          }
          if (en.type === "goomba") {
            en.state = "flat";
            en.timer = 26;
            mario.stompCombo++;
            Audio.sfxStomp();
            const pts = [100, 200, 400, 500, 800, 1000, 2000, 4000, 5000, 8000];
            addScore(pts[Math.min(mario.stompCombo - 1, pts.length - 1)], en.x, en.y);
          } else if (en.type === "koopa") {
            if (en.state === "walk" || en.state === "sliding") {
              en.state = "shell";
              en.h = 14;
              en.y += 6;
              en.vx = 0;
              en.timer = 0;
              en.shellCombo = 0;
              Audio.sfxStomp();
              addScore(100, en.x, en.y);
            } else {
              // Kick stationary shell
              en.state = "sliding";
              en.vx = (mario.x + mario.w / 2 < en.x + en.w / 2) ? 3.5 : -3.5;
              Audio.sfxKick();
              addScore(400, en.x, en.y);
            }
          }
        } else if (en.state === "shell") {
          // Kick shell from side
          en.state = "sliding";
          en.vx = mario.x < en.x ? 3.5 : -3.5;
          mario.x += mario.x < en.x ? -2 : 2;
          Audio.sfxKick();
          addScore(400, en.x, en.y);
        } else {
          damageMario();
        }
      }

      if (en.y > H + 40 || en.x < camX - 80) {
        enemies.splice(i, 1);
      }
    }
  }

  function updateFireballs() {
    for (let i = fireballs.length - 1; i >= 0; i--) {
      const f = fireballs[i];
      f.life--;
      f.frame++;
      f.x += f.vx;
      f.vy += 0.34;
      f.y += f.vy;

      // Wall hit
      if (isSolidAt(f.x + 3, f.y + 3)) {
        Audio.sfxBump();
        fireballs.splice(i, 1);
        continue;
      }
      // Floor bounce
      if (f.vy > 0 && isSolidAt(f.x + 3, f.y + 6)) {
        f.y = Math.floor((f.y + 6) / TILE) * TILE - 6;
        f.vy = -2.8;
      }

      // Enemy hit
      let hit = false;
      for (const en of enemies) {
        if (en.state === "dead" || en.state === "flat") continue;
        if (f.x < en.x + en.w && f.x + 6 > en.x && f.y < en.y + en.h && f.y + 6 > en.y) {
          flipKillEnemy(en, Math.sign(f.vx) || 1);
          hit = true;
          break;
        }
      }

      if (hit || f.life <= 0 || f.x > camX + W + 16 || f.x < camX - 16 || f.y > H + 16) {
        fireballs.splice(i, 1);
      }
    }
  }

  function updateParticles() {
    for (let i = popCoins.length - 1; i >= 0; i--) {
      const c = popCoins[i];
      c.y += c.vy;
      c.vy += 0.32;
      c.life--;
      if (c.life <= 0) popCoins.splice(i, 1);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.32;
      d.rot += 0.25;
      if (d.y > H + 20) debris.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) popups.splice(i, 1);
    }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      fireworks[i].life--;
      if (fireworks[i].life <= 0) fireworks.splice(i, 1);
    }
  }

  // Rendering
  function render() {
    ctx.fillStyle = level ? level.sky : "#5C94FC";
    ctx.fillRect(0, 0, W, H);

    if (mode === "intro") {
      renderIntro();
      return;
    }
    if (mode === "gameover") {
      renderGameOver();
      return;
    }

    // World
    ctx.save();
    ctx.translate(-Math.floor(camX), 0);

    if (level.theme === "overworld") {
      renderScenery();
    }

    if (level.flagpoleX) {
      renderFlagpole();
    }
    if (level.castleX) {
      renderCastle();
    }

    // Draw Mario behind pipe when descending
    if (pipeSeq) {
      renderMario();
    }

    renderTiles();
    renderCoins();
    renderItems();
    renderEnemies();
    renderFireballs();

    if (!pipeSeq && !mario.hidden) {
      renderMario();
    }

    renderParticles();
    ctx.restore();

    // HUD always on top
    renderHUD();

    if (mode === "title") {
      renderTitleOverlay();
    } else if (paused) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, 0, W, H);
      drawText("PAUSE", 104, 114, "#FCFCFC");
    }
  }

  function renderScenery() {
    // Clouds
    for (const c of level.scenery.clouds) {
      const x = c.x * TILE;
      const y = c.y * TILE + 8;
      if (x + 80 < camX || x > camX + W) continue;
      ctx.fillStyle = "#FCFCFC";
      const w = 16 + c.len * 16;
      ctx.fillRect(x + 4, y + 6, w - 8, 10);
      for (let i = 0; i < c.len; i++) {
        ctx.fillRect(x + 8 + i * 16, y, 12, 8);
      }
      ctx.fillStyle = "#3CBCFC";
      ctx.fillRect(x + 6, y + 14, w - 12, 2);
    }

    // Hills
    for (const h of level.scenery.hills) {
      const x = h.x * TILE;
      const y = 13 * TILE;
      if (x + 96 < camX || x > camX + W) continue;
      const hw = h.big ? 80 : 48;
      const hh = h.big ? 36 : 20;
      ctx.fillStyle = "#00A800";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + hw / 2 - 4, y - hh);
      ctx.lineTo(x + hw / 2 + 4, y - hh);
      ctx.lineTo(x + hw, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1;
      ctx.stroke();
      // Hill dark spots
      ctx.fillStyle = "#005800";
      ctx.fillRect(x + hw / 2 - 8, y - hh + 12, 4, 8);
      ctx.fillRect(x + hw / 2 + 4, y - hh + 16, 4, 6);
    }

    // Bushes
    for (const b of level.scenery.bushes) {
      const x = b.x * TILE;
      const y = 13 * TILE;
      if (x + 80 < camX || x > camX + W) continue;
      const bw = b.len * 16 + 16;
      ctx.fillStyle = "#80D010";
      ctx.fillRect(x + 4, y - 10, bw - 8, 10);
      ctx.fillRect(x + 10, y - 15, bw - 20, 6);
      ctx.fillStyle = "#00A800";
      ctx.fillRect(x + 6, y - 8, bw - 12, 8);
    }
  }

  function renderFlagpole() {
    const px = level.flagpoleX;
    // Pole
    ctx.fillStyle = "#80D010";
    ctx.fillRect(px + 6, 3 * TILE, 3, 9 * TILE);
    // Gold finial ball
    ctx.fillStyle = "#FCBC3C";
    ctx.fillRect(px + 4, 3 * TILE - 6, 7, 7);
    // Flag triangle
    const fy = flagSeq ? flagSeq.flagY : 3.3 * TILE;
    ctx.fillStyle = "#00A800";
    ctx.beginPath();
    ctx.moveTo(px + 6, fy);
    ctx.lineTo(px - 10, fy + 7);
    ctx.lineTo(px + 6, fy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FCFCFC";
    ctx.fillRect(px - 1, fy + 5, 4, 4);
  }

  function renderCastle() {
    const cx = level.castleX;
    const base = 13 * TILE;
    // Main tower
    ctx.fillStyle = "#C84C0C";
    ctx.fillRect(cx + 16, base - 80, 48, 40);
    // Base keep
    ctx.fillRect(cx, base - 48, 80, 48);
    // Battlements
    ctx.fillStyle = "#000";
    for (let i = 0; i < 3; i++) ctx.fillRect(cx + 22 + i * 16, base - 82, 8, 6);
    for (let i = 0; i < 5; i++) ctx.fillRect(cx + 6 + i * 16, base - 50, 8, 6);
    // Windows
    ctx.fillRect(cx + 28, base - 64, 8, 12);
    ctx.fillRect(cx + 44, base - 64, 8, 12);
    // Door arch
    ctx.fillRect(cx + 32, base - 26, 16, 26);
    ctx.fillRect(cx + 34, base - 30, 12, 6);
    // Brick horizontal lines
    ctx.fillStyle = "#000";
    for (let y = base - 44; y < base; y += 8) {
      ctx.fillRect(cx, y, 80, 1);
    }
  }

  function renderTiles() {
    const startCol = Math.max(0, Math.floor(camX / TILE));
    const endCol = Math.min(level.cols - 1, Math.ceil((camX + W) / TILE));
    const ug = level.theme === "underground";
    const qFrame = Math.floor(frameCount / 10) % 3;

    for (let ty = 0; ty < level.rows; ty++) {
      for (let tx = startCol; tx <= endCol; tx++) {
        const t = level.grid[ty][tx];
        if (!t || t.type === "hidden") continue;

        let dy = 0;
        const bump = bumpedBlocks.find((b) => b.x === tx && b.y === ty);
        if (bump) dy = bump.offset;

        const x = tx * TILE;
        const y = ty * TILE + dy;

        if (t.type === "ground") {
          ctx.drawImage(ug ? Sprites.tiles.groundUG : Sprites.tiles.ground, x, y);
        } else if (t.type === "brick") {
          ctx.drawImage(ug ? Sprites.tiles.brickUG : Sprites.tiles.brick, x, y);
        } else if (t.type === "hard") {
          ctx.drawImage(ug ? Sprites.tiles.hardUG : Sprites.tiles.hard, x, y);
        } else if (t.type === "question") {
          ctx.drawImage(Sprites.tiles.question[qFrame], x, y);
        } else if (t.type === "empty") {
          ctx.drawImage(ug ? Sprites.tiles.emptyUG : Sprites.tiles.empty, x, y);
        } else if (t.type === "pipeTopL") {
          ctx.drawImage(Sprites.tiles.pipeTop, x, y);
        } else if (t.type === "pipeBodyL") {
          ctx.drawImage(Sprites.tiles.pipeBody, x, y);
        }
      }
    }
  }

  function renderCoins() {
    const cf = Math.floor(frameCount / 8) % 4;
    for (const c of level.coins) {
      ctx.drawImage(Sprites.coin[cf], c.x, c.y);
    }
  }

  function renderItems() {
    for (const it of items) {
      let spr = Sprites.mushroom;
      if (it.kind === "1up") spr = Sprites.oneUp;
      else if (it.kind === "flower") spr = Sprites.flower;
      else if (it.kind === "star") spr = Sprites.star;
      ctx.drawImage(spr, Math.floor(it.x), Math.floor(it.y));
    }
  }

  function renderEnemies() {
    const wf = Math.floor(frameCount / 10) % 2;
    for (const en of enemies) {
      if (!en.active) continue;
      const x = Math.floor(en.x);
      const y = Math.floor(en.y);

      if (en.type === "goomba") {
        if (en.state === "flat") {
          ctx.drawImage(Sprites.goomba[2], x - 1, y - 2);
        } else if (en.state === "dead") {
          ctx.save();
          ctx.translate(x + 7, y + 7);
          ctx.scale(1, -1);
          ctx.drawImage(Sprites.goomba[0], -8, -8);
          ctx.restore();
        } else {
          ctx.drawImage(Sprites.goomba[wf], x - 1, y - 2);
        }
      } else if (en.type === "koopa") {
        if (en.state === "shell" || en.state === "sliding") {
          ctx.drawImage(Sprites.koopa.shell, x - 1, y - 2);
        } else if (en.state === "dead") {
          ctx.save();
          ctx.translate(x + 7, y + 8);
          ctx.scale(1, -1);
          ctx.drawImage(Sprites.koopa.shell, -8, -8);
          ctx.restore();
        } else {
          const dirIdx = en.dir === -1 ? 0 : 1;
          ctx.drawImage(Sprites.koopa.walk[dirIdx][wf], x - 1, y - 1);
        }
      }
    }
  }

  function renderFireballs() {
    const ff = Math.floor(frameCount / 4) % 2;
    for (const f of fireballs) {
      ctx.drawImage(Sprites.fireball[ff], Math.floor(f.x), Math.floor(f.y));
    }
  }

  function renderMario() {
    // Flicker during invulnerability frames
    if (mario.invulnTimer > 0 && Math.floor(frameCount / 2) % 2 === 0) return;

    let palName = "normal";
    if (mario.starTimer > 0) {
      const idx = Math.floor(frameCount / 3) % 4;
      palName = ["star1", "star2", "star3", "normal"][idx];
    } else if (mario.power === 2) {
      palName = "fire";
    }

    const set = Sprites.mario[palName][mario.power > 0 ? "big" : "small"];
    const dirIdx = mario.facing === 1 ? 0 : 1;

    let spr = set.idle[dirIdx];
    if (mario.dead) {
      spr = Sprites.mario.normal.small.die[0];
    } else if (mario.ducking && mario.power > 0) {
      spr = set.duck[dirIdx];
    } else if (!mario.grounded) {
      spr = set.jump[dirIdx];
    } else if (mario.skidding) {
      spr = set.skid[dirIdx];
    } else if (Math.abs(mario.vx) > 0.15) {
      spr = set.walk[dirIdx][mario.walkFrame];
    }

    const drawX = Math.floor(mario.x - 2);
    const drawY = Math.floor(mario.y + mario.h - spr.height);
    ctx.drawImage(spr, drawX, drawY);
  }

  function renderParticles() {
    const cf = Math.floor(frameCount / 3) % 4;
    for (const c of popCoins) {
      ctx.drawImage(Sprites.coin[cf], Math.floor(c.x - 8), Math.floor(c.y));
    }
    for (const d of debris) {
      ctx.drawImage(Sprites.debris, Math.floor(d.x), Math.floor(d.y));
    }
    for (const p of popups) {
      drawText(p.text, Math.floor(p.x), Math.floor(p.y), "#FCFCFC", 6);
    }
    for (const fw of fireworks) {
      const r = (24 - fw.life) * 0.9;
      ctx.fillStyle = fw.life % 4 < 2 ? "#FCFCFC" : "#FCBC3C";
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.fillRect(fw.x + Math.cos(ang) * r, fw.y + Math.sin(ang) * r, 3, 3);
      }
    }
  }

  function drawText(text, x, y, color = "#FCFCFC", size = 8) {
    ctx.font = `bold ${size}px "Courier New", monospace`;
    ctx.textBaseline = "top";
    ctx.fillStyle = "#000";
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function renderHUD() {
    const pad6 = (n) => String(Math.floor(n)).padStart(6, "0");
    const pad2 = (n) => String(n).padStart(2, "0");
    const pad3 = (n) => String(n).padStart(3, "0");

    drawText("MARIO", 24, 10);
    drawText(pad6(score), 24, 19);

    // Blinking coin icon
    const cf = Math.floor(frameCount / 10) % 4;
    ctx.drawImage(Sprites.coin[cf], 88, 16, 10, 10);
    drawText(`x${pad2(coins)}`, 100, 19);

    drawText("WORLD", 144, 10);
    drawText(level ? level.name : "1-1", 152, 19);

    drawText("TIME", 204, 10);
    if (mode !== "title") {
      drawText(pad3(timer), 208, 19);
    }
  }

  function renderTitleOverlay() {
    // Classic NES red/tan title plaque
    ctx.fillStyle = "#000";
    ctx.fillRect(39, 43, 178, 86);
    ctx.fillStyle = "#C84C0C";
    ctx.fillRect(40, 44, 176, 84);
    ctx.fillStyle = "#FCE4A0";
    ctx.fillRect(42, 46, 172, 2);
    ctx.fillRect(42, 46, 2, 80);
    // Corner bolts
    ctx.fillStyle = "#000";
    [[45,49],[207,49],[45,120],[207,120]].forEach(([bx,by]) => ctx.fillRect(bx, by, 3, 3));

    // Title typography
    ctx.font = 'bold 26px "Courier New", monospace';
    ctx.textBaseline = "top";
    ctx.fillStyle = "#000";
    ctx.fillText("SUPER", 66, 54);
    ctx.fillText("MARIO BROS.", 47, 84);
    ctx.fillStyle = "#FC9838";
    ctx.fillText("SUPER", 64, 52);
    ctx.fillStyle = "#FCE4A0";
    ctx.fillText("MARIO BROS.", 45, 82);

    drawText("©1985 NINTENDO", 104, 132, "#FCE4A0", 7);

    // Menu cursor
    const optY = [150, 166];
    drawText("1 PLAYER GAME", 88, optY[0], "#FCFCFC", 8);
    drawText("2 PLAYER GAME", 88, optY[1], "#FCFCFC", 8);
    ctx.drawImage(Sprites.mushroom, 68, optY[titleCursor] - 3, 12, 12);

    drawText(`TOP- ${String(topScore).padStart(6, "0")}`, 86, 188, "#FCFCFC", 8);
    if (Math.floor(frameCount / 28) % 2 === 0) {
      drawText("PRESS ENTER OR SPACE", 72, 206, "#FCE4A0", 7);
    }
  }

  function renderIntro() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    renderHUD();
    drawText(`WORLD  ${level ? level.name : worldId}`, 88, 92, "#FCFCFC", 9);
    ctx.drawImage(Sprites.mario.normal.small.idle[0], 96, 118);
    drawText(`x  ${lives}`, 124, 122, "#FCFCFC", 9);
  }

  function renderGameOver() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    renderHUD();
    drawText("GAME OVER", 92, 116, "#FCFCFC", 9);
    if (Math.floor(frameCount / 30) % 2 === 0) {
      drawText("PRESS ENTER", 92, 144, "#FC9838", 7);
    }
  }

  // Fixed timestep game loop
  let lastTime = performance.now();
  let acc = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    acc += dt;
    while (acc >= FIXED_DT) {
      update();
      acc -= FIXED_DT;
    }
    render();
    requestAnimationFrame(loop);
  }

  // Boot into title screen with live World 1-1 background
  loadLevel("1-1");
  requestAnimationFrame(loop);
})();
