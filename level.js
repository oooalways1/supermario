// Authentic Super Mario Bros. (1985) World 1-1 (+ Secret Coin Room) & World 1-2
// Grid: 16x16 tiles, 15 rows high (240px), row 13 & 14 are ground level.
(function () {
  const ROWS = 15;

  function createGrid(cols) {
    const g = [];
    for (let y = 0; y < ROWS; y++) {
      g.push(new Array(cols).fill(null));
    }
    return g;
  }

  function setTile(grid, x, y, type, meta) {
    if (y >= 0 && y < ROWS && x >= 0 && x < grid[0].length) {
      grid[y][x] = meta ? { type, ...meta } : { type };
    }
  }

  function fillRect(grid, x, y, w, h, type) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        setTile(grid, x + dx, y + dy, type);
      }
    }
  }

  function addPipe(grid, x, topY, height, warp) {
    // 2 tiles wide pipe top + body
    setTile(grid, x, topY, "pipeTopL", warp ? { warp } : null);
    setTile(grid, x + 1, topY, "pipeTopR", warp ? { warp } : null);
    for (let i = 1; i < height; i++) {
      setTile(grid, x, topY + i, "pipeBodyL");
      setTile(grid, x + 1, topY + i, "pipeBodyR");
    }
  }

  function buildWorld1_1() {
    const cols = 212;
    const grid = createGrid(cols);

    // Ground segments (gaps match authentic SMB 1-1)
    fillRect(grid, 0, 13, 69, 2, "ground");
    fillRect(grid, 71, 13, 15, 2, "ground");
    fillRect(grid, 89, 13, 64, 2, "ground");
    fillRect(grid, 155, 13, 57, 2, "ground");

    // First ? block & brick cluster
    setTile(grid, 16, 9, "question", { item: "coin" });
    setTile(grid, 20, 9, "brick");
    setTile(grid, 21, 9, "question", { item: "powerup" });
    setTile(grid, 22, 9, "brick");
    setTile(grid, 23, 9, "question", { item: "coin" });
    setTile(grid, 24, 9, "brick");
    setTile(grid, 22, 5, "question", { item: "coin" });

    // 4 Pipes (4th pipe warps to secret underground coin room!)
    addPipe(grid, 28, 11, 2);
    addPipe(grid, 38, 10, 3);
    addPipe(grid, 46, 9, 4);
    addPipe(grid, 57, 9, 4, { to: "1-1-bonus", enterDir: "down" });

    // Hidden 1-UP Mushroom block (just before first pit)
    setTile(grid, 64, 8, "hidden", { item: "1up" });

    // Over the first pit: brick/question platform
    setTile(grid, 77, 9, "brick");
    setTile(grid, 78, 9, "question", { item: "powerup" });
    setTile(grid, 79, 9, "brick");

    // High brick row
    fillRect(grid, 80, 5, 8, 1, "brick");

    // Next brick cluster with 10-coin brick
    fillRect(grid, 91, 5, 3, 1, "brick");
    setTile(grid, 94, 5, "question", { item: "coin" });
    setTile(grid, 94, 9, "brick", { coins: 10 });

    // Brick + Starman brick
    setTile(grid, 100, 9, "brick");
    setTile(grid, 101, 9, "brick", { item: "star" });

    // Three ? blocks + high ? block
    setTile(grid, 106, 9, "question", { item: "coin" });
    setTile(grid, 109, 9, "question", { item: "coin" });
    setTile(grid, 112, 9, "question", { item: "coin" });
    setTile(grid, 109, 5, "question", { item: "powerup" });

    // Brick bridge area
    setTile(grid, 118, 9, "brick");
    fillRect(grid, 121, 5, 3, 1, "brick");
    setTile(grid, 128, 5, "brick");
    setTile(grid, 129, 5, "question", { item: "coin" });
    setTile(grid, 130, 5, "question", { item: "coin" });
    setTile(grid, 131, 5, "brick");
    setTile(grid, 129, 9, "brick");
    setTile(grid, 130, 9, "brick");

    // First pyramid stairs (left & right with 2-tile gap)
    for (let i = 0; i < 4; i++) {
      fillRect(grid, 134 + i, 12 - i, 1, i + 1, "hard");
    }
    for (let i = 0; i < 4; i++) {
      fillRect(grid, 140 + i, 9 + i, 1, 4 - i, "hard");
    }

    // Second pyramid stairs across pit 3
    for (let i = 0; i < 4; i++) {
      fillRect(grid, 148 + i, 12 - i, 1, i + 1, "hard");
    }
    fillRect(grid, 152, 9, 1, 4, "hard");
    for (let i = 0; i < 4; i++) {
      fillRect(grid, 155 + i, 9 + i, 1, 4 - i, "hard");
    }

    // Return pipe from secret coin room!
    addPipe(grid, 163, 11, 2);

    // Late brick + ? block row
    setTile(grid, 168, 9, "brick");
    setTile(grid, 169, 9, "brick");
    setTile(grid, 170, 9, "question", { item: "coin" });
    setTile(grid, 171, 9, "brick");

    // Exit pipe
    addPipe(grid, 179, 11, 2);

    // Final grand staircase to flagpole
    for (let i = 0; i < 8; i++) {
      fillRect(grid, 181 + i, 12 - i, 1, i + 1, "hard");
    }
    fillRect(grid, 189, 5, 1, 8, "hard");

    // Flagpole base
    setTile(grid, 198, 12, "hard");

    // Enemies (authentic placements)
    const enemies = [
      { type: "goomba", x: 22 * 16, y: 12 * 16 },
      { type: "goomba", x: 40 * 16, y: 12 * 16 },
      { type: "goomba", x: 51 * 16, y: 12 * 16 },
      { type: "goomba", x: 52.5 * 16, y: 12 * 16 },
      { type: "goomba", x: 80 * 16, y: 4 * 16 },
      { type: "goomba", x: 82 * 16, y: 4 * 16 },
      { type: "goomba", x: 97 * 16, y: 12 * 16 },
      { type: "goomba", x: 98.5 * 16, y: 12 * 16 },
      { type: "koopa", x: 107 * 16, y: 11.5 * 16 },
      { type: "goomba", x: 114 * 16, y: 12 * 16 },
      { type: "goomba", x: 115.5 * 16, y: 12 * 16 },
      { type: "goomba", x: 124 * 16, y: 12 * 16 },
      { type: "goomba", x: 125.5 * 16, y: 12 * 16 },
      { type: "goomba", x: 128 * 16, y: 12 * 16 },
      { type: "goomba", x: 129.5 * 16, y: 12 * 16 },
      { type: "goomba", x: 174 * 16, y: 12 * 16 },
      { type: "goomba", x: 175.5 * 16, y: 12 * 16 }
    ];

    // Background scenery (hills, bushes, clouds)
    const scenery = {
      hills: [
        { x: 0, big: true }, { x: 16, big: false },
        { x: 48, big: true }, { x: 64, big: false },
        { x: 96, big: true }, { x: 112, big: false },
        { x: 144, big: true }, { x: 160, big: false },
        { x: 192, big: true }
      ],
      bushes: [
        { x: 11, len: 3 }, { x: 23, len: 1 }, { x: 41, len: 2 },
        { x: 59, len: 3 }, { x: 71, len: 1 }, { x: 89, len: 2 },
        { x: 107, len: 3 }, { x: 119, len: 1 }, { x: 137, len: 2 },
        { x: 155, len: 3 }, { x: 167, len: 1 }, { x: 185, len: 2 }
      ],
      clouds: [
        { x: 8, y: 2, len: 1 }, { x: 19, y: 1, len: 1 }, { x: 27, y: 2, len: 3 },
        { x: 36, y: 1, len: 2 }, { x: 56, y: 2, len: 1 }, { x: 67, y: 1, len: 1 },
        { x: 75, y: 2, len: 3 }, { x: 84, y: 1, len: 2 }, { x: 104, y: 2, len: 1 },
        { x: 115, y: 1, len: 1 }, { x: 123, y: 2, len: 3 }, { x: 132, y: 1, len: 2 },
        { x: 152, y: 2, len: 1 }, { x: 163, y: 1, len: 1 }, { x: 171, y: 2, len: 3 },
        { x: 180, y: 1, len: 2 }, { x: 200, y: 2, len: 1 }
      ]
    };

    return {
      id: "1-1",
      name: "1-1",
      theme: "overworld",
      sky: "#5C94FC",
      time: 400,
      cols,
      rows: ROWS,
      grid,
      enemies,
      coins: [],
      scenery,
      spawn: { x: 40, y: 12 * 16 },
      flagpoleX: 198 * 16,
      castleX: 202 * 16,
      nextLevel: "1-2"
    };
  }

  function buildWorld1_1Bonus() {
    const cols = 16;
    const grid = createGrid(cols);

    // Underground walls & floor
    fillRect(grid, 0, 13, cols, 2, "ground");
    fillRect(grid, 0, 2, 1, 11, "brick");
    fillRect(grid, 4, 2, 7, 1, "brick");
    fillRect(grid, 4, 10, 7, 3, "brick");

    // Exit pipe to right wall (walks right into it)
    addPipe(grid, 13, 11, 2, { to: "1-1", spawnX: 163.5 * 16, spawnY: 9.5 * 16, enterDir: "right" });
    fillRect(grid, 15, 2, 1, 11, "brick");

    // Classic 19 floating coins in 3 rows!
    const coins = [];
    for (let x = 4; x <= 10; x++) {
      coins.push({ x: x * 16, y: 9 * 16 });
      coins.push({ x: x * 16, y: 7 * 16 });
      if (x >= 5 && x <= 9) coins.push({ x: x * 16, y: 5 * 16 });
    }

    return {
      id: "1-1-bonus",
      name: "1-1",
      theme: "underground",
      sky: "#000000",
      time: 400,
      cols,
      rows: ROWS,
      grid,
      enemies: [],
      coins,
      scenery: { hills: [], bushes: [], clouds: [] },
      spawn: { x: 24, y: 40 },
      flagpoleX: null,
      castleX: null,
      nextLevel: "1-1",
      isBonus: true
    };
  }

  function buildWorld1_2() {
    const cols = 190;
    const grid = createGrid(cols);

    // Ceiling
    fillRect(grid, 6, 2, 156, 1, "brick");
    // Left wall
    fillRect(grid, 0, 0, 1, 13, "brick");

    // Ground with pits
    fillRect(grid, 0, 13, 80, 2, "ground");
    fillRect(grid, 83, 13, 37, 2, "ground");
    fillRect(grid, 123, 13, 22, 2, "ground");
    fillRect(grid, 148, 13, 42, 2, "ground");

    // ? block cluster at start
    setTile(grid, 10, 9, "question", { item: "powerup" });
    setTile(grid, 11, 9, "question", { item: "coin" });
    setTile(grid, 12, 9, "question", { item: "coin" });
    setTile(grid, 13, 9, "question", { item: "coin" });
    setTile(grid, 14, 9, "question", { item: "coin" });

    // Early steps
    fillRect(grid, 17, 12, 1, 1, "hard");
    fillRect(grid, 19, 11, 1, 2, "hard");
    fillRect(grid, 21, 10, 1, 3, "hard");
    fillRect(grid, 23, 9, 1, 4, "hard");
    fillRect(grid, 25, 9, 1, 4, "hard");
    fillRect(grid, 27, 10, 1, 3, "hard");

    // Brick alcove with coins
    fillRect(grid, 39, 9, 1, 4, "brick");
    fillRect(grid, 40, 9, 5, 1, "brick");
    fillRect(grid, 44, 9, 1, 4, "brick");
    setTile(grid, 41, 8, "brick");
    setTile(grid, 42, 8, "brick", { coins: 8 });

    // Floating brick platforms
    fillRect(grid, 58, 7, 5, 1, "brick");
    fillRect(grid, 66, 9, 4, 1, "brick");
    fillRect(grid, 72, 6, 4, 1, "brick");

    // Mid pipes
    addPipe(grid, 103, 10, 3);
    addPipe(grid, 109, 9, 4);
    addPipe(grid, 115, 11, 2);

    // Brick bridge & powerup
    fillRect(grid, 126, 9, 6, 1, "brick");
    setTile(grid, 128, 9, "question", { item: "powerup" });
    setTile(grid, 130, 9, "brick", { item: "star" });

    // High exit wall & stairs
    for (let i = 0; i < 6; i++) {
      fillRect(grid, 165 + i, 12 - i, 1, i + 1, "hard");
    }
    fillRect(grid, 171, 7, 1, 6, "hard");

    // Flagpole & Castle
    setTile(grid, 178, 12, "hard");

    const coins = [];
    for (let x = 40; x <= 43; x++) coins.push({ x: x * 16, y: 12 * 16 });
    for (let x = 58; x <= 62; x++) coins.push({ x: x * 16, y: 6 * 16 });
    for (let x = 66; x <= 69; x++) coins.push({ x: x * 16, y: 8 * 16 });
    for (let x = 83; x <= 87; x++) coins.push({ x: x * 16, y: 11 * 16 });

    const enemies = [
      { type: "goomba", x: 14 * 16, y: 12 * 16 },
      { type: "goomba", x: 15.5 * 16, y: 12 * 16 },
      { type: "goomba", x: 29 * 16, y: 12 * 16 },
      { type: "koopa", x: 46 * 16, y: 11.5 * 16 },
      { type: "goomba", x: 60 * 16, y: 12 * 16 },
      { type: "goomba", x: 61.5 * 16, y: 12 * 16 },
      { type: "koopa", x: 75 * 16, y: 11.5 * 16 },
      { type: "goomba", x: 96 * 16, y: 12 * 16 },
      { type: "goomba", x: 98 * 16, y: 12 * 16 },
      { type: "goomba", x: 132 * 16, y: 12 * 16 },
      { type: "goomba", x: 134 * 16, y: 12 * 16 }
    ];

    return {
      id: "1-2",
      name: "1-2",
      theme: "underground",
      sky: "#000000",
      time: 400,
      cols,
      rows: ROWS,
      grid,
      enemies,
      coins,
      scenery: { hills: [], bushes: [], clouds: [] },
      spawn: { x: 40, y: 12 * 16 },
      flagpoleX: 178 * 16,
      castleX: 182 * 16,
      nextLevel: "1-1"
    };
  }

  window.SMBLevels = {
    get(id) {
      if (id === "1-1") return buildWorld1_1();
      if (id === "1-1-bonus") return buildWorld1_1Bonus();
      if (id === "1-2") return buildWorld1_2();
      return buildWorld1_1();
    }
  };
})();
