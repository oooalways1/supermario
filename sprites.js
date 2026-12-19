// Pixel-accurate NES Super Mario Bros. (1985) Sprite & Tile Renderer
(function () {
  // Authentic NES palette colors
  const P = {
    ".": null,
    // Mario colors
    R: "#B81D13", // Hat/shirt red (normal)
    B: "#6B5400", // Hair/brown/shoes (NES olive-brown)
    S: "#FCA044", // Skin peach
    // Alternate Mario palettes (fire / star)
    W: "#FCFCFC", // White
    K: "#000000", // Black
    G: "#00A800", // Green
    L: "#80D010", // Light green
    D: "#005800", // Dark green
    O: "#C84C0C", // Brick orange/brown
    E: "#FC9838", // Light orange / highlight
    Y: "#FCE4A0", // Pale yellow / coin highlight
    C: "#FCBC3C", // Gold / question / coin
    T: "#A45400", // Dark gold / shadow
    N: "#0078F8", // Blue
    U: "#3CBCFC", // Light blue / underground accent
    A: "#004058", // Dark teal (underground brick/ground)
    M: "#008088", // Teal (underground)
    V: "#A8E4FC", // Very light blue
    P: "#F83800", // Bright red-orange
    Z: "#747474"  // Gray
  };

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function renderMatrix(matrix, paletteOverride) {
    const h = matrix.length;
    const w = matrix[0].length;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    for (let y = 0; y < h; y++) {
      const row = matrix[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        const color = (paletteOverride && paletteOverride[ch] !== undefined)
          ? paletteOverride[ch]
          : P[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // Flip horizontally
  function flipX(canvas) {
    const c = makeCanvas(canvas.width, canvas.height);
    const ctx = c.getContext("2d");
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0);
    return c;
  }

  // Small Mario (16x16)
  const SMALL_IDLE = [
    ".....RRRRR......",
    "....RRRRRRRRR...",
    "....BBBSSBS.....",
    "...BSBSSSBBSS...",
    "...BSBBSSSBBB...",
    "...BBSSSSBBBB...",
    ".....SSSSSSS....",
    "....BBRBBBB.....",
    "...BBBRBBRBB....",
    "..BBBBRRRRBBB...",
    "..SSBRCRRCBSS...",
    "..SSSRRRRRSSS...",
    "..SSRRRRRRSSS...",
    "....RRR..RRR....",
    "...BBB....BBB...",
    "..BBBB....BBBB.."
  ];

  const SMALL_WALK1 = [
    ".....RRRRR......",
    "....RRRRRRRRR...",
    "....BBBSSBS.....",
    "...BSBSSSBBSS...",
    "...BSBBSSSBBB...",
    "...BBSSSSBBBB...",
    ".....SSSSSSS....",
    "....BBRBBBR.....",
    "...BBBRRBBBRSS..",
    "..SSBBRRRRBBS...",
    "..SSSRCRRRBB....",
    ".....RRRRRR.....",
    "....RRRRRRRR....",
    "...RRR...BBB....",
    "..BBB.....BBB...",
    "..BBB..........."
  ];

  const SMALL_WALK2 = [
    ".....RRRRR......",
    "....RRRRRRRRR...",
    "....BBBSSBS.....",
    "...BSBSSSBBSS...",
    "...BSBBSSSBBB...",
    "...BBSSSSBBBB...",
    ".....SSSSSSS....",
    "....BBRBBBS.....",
    "...BBBRBBSS.....",
    "...BBRRRRBB.....",
    "...BBRRCRRR.....",
    "....RRRRRRR.....",
    "....RRRRRR......",
    ".....BBBRR......",
    "....BBBBBB......",
    "....BBBB........"
  ];

  const SMALL_JUMP = [
    ".....RRRRR...SSS",
    "....RRRRRRRRRSSS",
    "....BBBSSBS..BBB",
    "...BSBSSSBBSSBB.",
    "...BSBBSSSBBBBB.",
    "...BBSSSSBBBB...",
    ".....SSSSSSS....",
    "...BBBRBBRBB....",
    "..BBBBRRRRBB....",
    ".SSBBBRCRRR.....",
    ".SS..RRRRRR..BB.",
    ".....RRRRRRBBBB.",
    "...RRRRRRRRBBBB.",
    "..BBBRRR..BBBB..",
    ".BBBB...........",
    ".BBB............"
  ];

  const SMALL_SKID = [
    ".....RRRRR......",
    "....RRRRRRRRR...",
    "...BSSBSSBBB....",
    "..SSBBSSSBBSB...",
    "..BBBBSSSBBSB...",
    "..BBBBSSSSBB....",
    "....SSSSSSS.....",
    "...BBRRRBBSS....",
    "..BBBRRRRBSSS...",
    "..BBBRRRRBSS....",
    "...BRRCRRRBB....",
    "....RRRRRRR.....",
    "...RRRRRRRRR....",
    "..RRR...BBB.....",
    "..BBB....BBB....",
    ".BBBB..........."
  ];

  const SMALL_DIE = [
    ".....RRRRR......",
    "....RRRRRRRRR...",
    "....BBBSSBS.....",
    "...BSBSSSBSS....",
    "...BSBSSSBSB....",
    "SS.BBSSSSBB..SS.",
    "SSS..SSSSS..SSS.",
    ".SBBRRRRBRRRBS..",
    "..BBBRRRRRBBB...",
    "...RRRRRRRRR....",
    "...RRCRRRCRR....",
    "...RRRRRRRRR....",
    "...RRRRRRRRR....",
    "..RRR.....RRR...",
    "..BBB.....BBB...",
    ".BBBB.....BBBB.."
  ];

  // Big Mario (16x32)
  const BIG_IDLE = [
    "......RRRRR.....",
    ".....RRRRRRRRR..",
    ".....BBBSSBS....",
    "....BSBSSSBBSS..",
    "....BSBBSSSBBB..",
    "....BBSSSSBBBB..",
    "......SSSSSSS...",
    ".....BBBRBBB....",
    "....BBBRBRBBB...",
    "...BBBBRBRBBBB..",
    "...BBBBRRRRBBB..",
    "...BBBRCRRRBBB..",
    "...SSBRRRRRBSS..",
    "...SSSRRRRRSSS..",
    "...SSRRRRRRSSS..",
    "....RRRRRRRRR...",
    "....RRRRRRRRR...",
    "....RRRRRRRRR...",
    "...RRRR...RRRR..",
    "...RRR.....RRR..",
    "...RRR.....RRR..",
    "...RRR.....RRR..",
    "...BBB.....BBB..",
    "..BBBB.....BBBB.",
    "..BBBB.....BBBB.",
    "..BBBB.....BBBB.",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................"
  ].slice(0, 26);

  // Align big Mario cleanly to 16x32 (bottom-aligned)
  function padTop(mat, totalH) {
    const empty = ".".repeat(mat[0].length);
    const out = [];
    while (out.length + mat.length < totalH) out.push(empty);
    return out.concat(mat);
  }

  const BIG_IDLE_32 = padTop([
    "......RRRRR.....",
    ".....RRRRRRRRR..",
    ".....BBBSSBS....",
    "....BSBSSSBBSS..",
    "....BSBBSSSBBB..",
    "....BBSSSSBBBB..",
    "......SSSSSSS...",
    ".....BBRBBBB....",
    "....BBBRBBRBB...",
    "...BBBBRBRBBBB..",
    "...BBBRRRRBBBB..",
    "...BBRCRRRCRBB..",
    "...SSRRRRRRRSS..",
    "...SSSRRRRRSSS..",
    "...SSRRRRRRSSS..",
    "....RRRRRRRRR...",
    "....RRRRRRRRR...",
    "...RRRRRRRRRRR..",
    "...RRRR...RRRR..",
    "...RRR.....RRR..",
    "...RRR.....RRR..",
    "...RRR.....RRR..",
    "...RRR.....RRR..",
    "...BBB.....BBB..",
    "..BBBB.....BBBB.",
    "..BBBB.....BBBB."
  ], 32);

  const BIG_WALK1_32 = padTop([
    "......RRRRR.....",
    ".....RRRRRRRRR..",
    ".....BBBSSBS....",
    "....BSBSSSBBSS..",
    "....BSBBSSSBBB..",
    "....BBSSSSBBBB..",
    "......SSSSSSS...",
    ".....BBRBBBB....",
    "....BBBRBBRBB...",
    "...BBBBRBRBBBSS.",
    "..SSBBBRRRRBBSS.",
    "..SSSRCRRRRBB...",
    ".....RRRRRRR....",
    "....RRRRRRRRR...",
    "...RRRRRRRRRRR..",
    "...RRRR...RRRR..",
    "...RRR.....RRR..",
    "..RRRR.....RRR..",
    "..BBB.......BBB.",
    "..BBB.......BBB.",
    "..BBBB......BBBB",
    "................"
  ], 32);

  const BIG_WALK2_32 = padTop([
    "......RRRRR.....",
    ".....RRRRRRRRR..",
    ".....BBBSSBS....",
    "....BSBSSSBBSS..",
    "....BSBBSSSBBB..",
    "....BBSSSSBBBB..",
    "......SSSSSSS...",
    ".....BBRBBB.....",
    "....BBBRBBRB....",
    "...BBBBRBRBBS...",
    "...BBBBRRRRSS...",
    "...BBRCRRRRRS...",
    "....RRRRRRRR....",
    "....RRRRRRRR....",
    "....RRRRRRRR....",
    "....RRRRRRRR....",
    ".....RRRRRR.....",
    ".....BBBRRR.....",
    "....BBBBBBB.....",
    "....BBBBBBB.....",
    "....BBBB........"
  ], 32);

  const BIG_JUMP_32 = padTop([
    "......RRRRR..SSS",
    ".....RRRRRRRRSSS",
    ".....BBBSSBS.BBB",
    "....BSBSSSBBSSBB",
    "....BSBBSSSBBBB.",
    "....BBSSSSBBBB..",
    "......SSSSSSS...",
    "....BBBRBBRBB...",
    "...BBBBRRRRBB...",
    "..SSBBBRCRRR....",
    "..SS.RRRRRRR.BB.",
    ".....RRRRRRRBBBB",
    "....RRRRRRRRBBBB",
    "...RRRRRRRRRBBBB",
    "..RRRR..RRRRBBB.",
    "..BBB...BBBB....",
    ".BBBB...BBB.....",
    ".BBB............"
  ], 32);

  const BIG_DUCK_32 = padTop([
    "......RRRRR.....",
    ".....RRRRRRRRR..",
    ".....BBBSSBS....",
    "....BSBSSSBBSS..",
    "....BSBBSSSBBB..",
    "....BBSSSSBBBB..",
    ".....BBRBBB.....",
    "....BBBRBBRBB...",
    "...BBBRRRRRBBB..",
    "...SSRRRRRRRSS..",
    "....RRCRRRRCRR..",
    "....RRRRRRRRRR..",
    "....BBBBBBBBBB..",
    "...BBBB....BBBB.",
    "...BBB......BBB."
  ], 32);

  // Build Mario palette variants
  const FIRE_PAL = { R: "#FCFCFC", B: "#B81D13", S: "#FCA044", C: "#FCBC3C" };
  const STAR_PAL_1 = { R: "#00A800", B: "#B81D13", S: "#FC9838", C: "#FCFCFC" };
  const STAR_PAL_2 = { R: "#B81D13", B: "#0078F8", S: "#FCFCFC", C: "#FCE4A0" };
  const STAR_PAL_3 = { R: "#FC9838", B: "#005800", S: "#FCE4A0", C: "#00A800" };

  function buildMarioSet(pal) {
    const idleS = renderMatrix(SMALL_IDLE, pal);
    const w1S = renderMatrix(SMALL_WALK1, pal);
    const w2S = renderMatrix(SMALL_WALK2, pal);
    const jmpS = renderMatrix(SMALL_JUMP, pal);
    const skdS = renderMatrix(SMALL_SKID, pal);
    const dieS = renderMatrix(SMALL_DIE, pal);

    const idleB = renderMatrix(BIG_IDLE_32, pal);
    const w1B = renderMatrix(BIG_WALK1_32, pal);
    const w2B = renderMatrix(BIG_WALK2_32, pal);
    const jmpB = renderMatrix(BIG_JUMP_32, pal);
    const duckB = renderMatrix(BIG_DUCK_32, pal);

    return {
      small: {
        idle: [idleS, flipX(idleS)],
        walk: [[w1S, w2S, idleS], [flipX(w1S), flipX(w2S), flipX(idleS)]],
        jump: [jmpS, flipX(jmpS)],
        skid: [skdS, flipX(skdS)],
        die: [dieS, dieS]
      },
      big: {
        idle: [idleB, flipX(idleB)],
        walk: [[w1B, w2B, idleB], [flipX(w1B), flipX(w2B), flipX(idleB)]],
        jump: [jmpB, flipX(jmpB)],
        skid: [w1B, flipX(w1B)],
        duck: [duckB, flipX(duckB)]
      }
    };
  }

  // Goomba (16x16)
  const GOOMBA_1 = [
    "......OOOO......",
    ".....OOOOOO.....",
    "....OOOOOOOO....",
    "...OOOOOOOOOO...",
    "..OKKOOKKOOKKO..",
    "..OKWOOOKKOWKO..",
    ".OOKWKKOOKKKWOO.",
    ".OOKWKKOOKKKWOO.",
    "OOOWWWOOOOOWWWOO",
    "OOOOOOOOOOOOOOOO",
    ".OOOOOOOOOOOOOO.",
    "....YYYYYYYY....",
    "...YYYYYYYYYY...",
    "..KKKKYYYYYYYY..",
    "..KKKKK...KKKK..",
    "...KKKK...KKKK.."
  ];
  const GOOMBA_2 = [
    "......OOOO......",
    ".....OOOOOO.....",
    "....OOOOOOOO....",
    "...OOOOOOOOOO...",
    "..OKKOOKKOOKKO..",
    "..OKWOOOKKOWKO..",
    ".OOKWKKOOKKKWOO.",
    ".OOKWKKOOKKKWOO.",
    "OOOWWWOOOOOWWWOO",
    "OOOOOOOOOOOOOOOO",
    ".OOOOOOOOOOOOOO.",
    "....YYYYYYYY....",
    "...YYYYYYYYYY...",
    "..YYYYYYYYKKKK..",
    "..KKKK...KKKKK..",
    "..KKKK...KKKK..."
  ];
  const GOOMBA_FLAT = [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "....OOOOOOOO....",
    "..OOOOOOOOOOOO..",
    ".OOKKKOOOOKKKOO.",
    "OOKKWKOOOOOKWKKO",
    "OOOOOOOOOOOOOOOO",
    "..YYYYYYYYYYYY..",
    "..KKKK....KKKK..",
    "................"
  ];

  // Koopa Troopa (16x24)
  const KOOPA_1 = [
    "........YYYY....",
    ".......YWKYY....",
    ".......YWKYY....",
    ".......YYYYYY...",
    "......YYYYYKY...",
    "......YYYYYYYY..",
    ".......YYYYYY...",
    "....GGGG..YYY...",
    "...GGLGGG.YYY...",
    "..GGLGGGLGYYY...",
    "..GLLGLLGLGYY...",
    "..GGGLGLGGYYY...",
    "..GGLGGGLGYY....",
    "..GGGGGGGGYY....",
    "...YYYYYYYYY....",
    "..YYYYYYYYY.....",
    "..YYY..YYY......",
    ".YYYY..YYY......",
    ".YYYY..YYYY.....",
    "................",
    "................",
    "................",
    "................",
    "................"
  ];
  const KOOPA_2 = [
    "........YYYY....",
    ".......YWKYY....",
    ".......YWKYY....",
    ".......YYYYYY...",
    "......YYYYYKY...",
    "......YYYYYYYY..",
    ".......YYYYYY...",
    "....GGGG..YYY...",
    "...GGLGGG.YYY...",
    "..GGLGGGLGYYY...",
    "..GLLGLLGLGYY...",
    "..GGGLGLGGYYY...",
    "..GGLGGGLGYY....",
    "..GGGGGGGGYY....",
    "...YYYYYYYYY....",
    "...YYYYYYYY.....",
    "....YY...YYY....",
    "....YYY..YYYY...",
    "....YYYY..YYY...",
    "................",
    "................",
    "................",
    "................",
    "................"
  ];
  const SHELL = [
    "................",
    "................",
    "................",
    ".....GGGGGG.....",
    "...GGGGLLGGGG...",
    "..GGLLGGGGLLGG..",
    ".GGLGGLGGLGGLGG.",
    ".GGLLGGLLGGLLGG.",
    "GGGGGGGGGGGGGGGG",
    "GGLGGGGGGGGGLGGG",
    "GGGGGGGGGGGGGGGG",
    ".WWWWWWWWWWWWWW.",
    "..WWWWWWWWWWWW..",
    "..WW..WWWW..WW..",
    "................",
    "................"
  ];

  // Items
  const MUSHROOM_SUPER = [
    ".....RRRRRR.....",
    "...RRRRRRRRRR...",
    "..RRWWWRRWWWRR..",
    ".RRWWWWWWWWWWRR.",
    ".RRWWWWRRWWWWRR.",
    "RRRWWWRRRRWWWRRR",
    "RRRRRRRRRRRRRRRR",
    "RRRRWWRRRRWWRRRR",
    "RWRRWWRRRRWWRRWR",
    "RWWWRRRRRRRRWWWR",
    "RWWWRRRRRRRRWWWR",
    ".KKKYYYYYYYYKKK.",
    "...YYKYYYYKYY...",
    "...YYKYYYYKYY...",
    "...YYYYYYYYYY...",
    "....YYYYYYYY...."
  ];

  const MUSHROOM_1UP = MUSHROOM_SUPER.map(r => r.replace(/R/g, "G"));

  const FIRE_FLOWER = [
    "................",
    ".....WWWWWW.....",
    "...WWPPPPPPWW...",
    "..WWPPEEEEPPWW..",
    ".WWPPEWWWWCPPWW.",
    ".WWPPECWWCEPPWW.",
    "..WWPPEEEEPPWW..",
    "...WWPPPPPPWW...",
    ".....WWGGWW.....",
    ".......GG.......",
    "..GG...GG...GG..",
    ".GLGGG.GG.GGGLG.",
    ".GGLLGGGGGGLLGG.",
    "..GGGGGGGGGGGG..",
    "....GGGGGGGG....",
    "................"
  ];

  const STARMAN = [
    ".......WW.......",
    ".......WW.......",
    "......WWWW......",
    "......WWWW......",
    "WWWWWWWWWWWWWWWW",
    ".WWWWWWKKWWWWWW.",
    "..WWWWKWWKWWWW..",
    "...WWWKWWKWWW...",
    "...WWWWWWWWWW...",
    "...WWWWWWWWWW...",
    "..WWWWWWWWWWWW..",
    "..WWWWWWWWWWWW..",
    ".WWWWW....WWWWW.",
    ".WWWW......WWWW.",
    ".WW..........WW.",
    "................"
  ];

  const COIN_FRAME = [
    ".....CCCCCC.....",
    "....CCYYYYCC....",
    "...CCYYCCYYCC...",
    "...CCYCTTYCYC...",
    "..CCYCT..YCYCC..",
    "..CCYCT..YCYCC..",
    "..CCYCT..YCYCC..",
    "..CCYCT..YCYCC..",
    "..CCYCT..YCYCC..",
    "..CCYCT..YCYCC..",
    "...CCYCTTYCYC...",
    "...CCYYCCYYCC...",
    "....CCYYYYCC....",
    ".....CCCCCC.....",
    "................",
    "................"
  ];
  const COIN_SPIN_1 = [
    "......CCCC......",
    ".....CYYYYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYCTYC.....",
    ".....CYYYYC.....",
    "......CCCC......",
    "................",
    "................"
  ];
  const COIN_SPIN_2 = [
    ".......CC.......",
    "......CYYC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYTC......",
    "......CYYC......",
    ".......CC.......",
    "................",
    "................"
  ];

  const FIREBALL_1 = [
    "..PP..",
    ".PEEP.",
    "PEWWEC",
    "PEWWEC",
    ".PEEP.",
    "..PP.."
  ];
  const FIREBALL_2 = [
    "..CC..",
    ".CPPC.",
    "CPWWPC",
    "CPWWPC",
    ".CPPC.",
    "..CC.."
  ];

  // Tiles (16x16)
  function makeGroundTile(underground) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext("2d");
    const base = underground ? "#008088" : "#C84C0C";
    const light = underground ? "#A8E4FC" : "#FC9838";
    const dark = underground ? "#000000" : "#000000";
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 16, 16);
    // Highlight top & mortar
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(1, 1, 7, 1);
    ctx.fillRect(10, 1, 5, 1);
    ctx.fillRect(0, 9, 10, 1);
    ctx.fillRect(12, 9, 4, 1);
    // Dark cracks
    ctx.fillStyle = dark;
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(9, 0, 1, 9);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(4, 9, 1, 7);
    ctx.fillRect(13, 9, 1, 7);
    // Inner bevel dots
    ctx.fillStyle = dark;
    ctx.fillRect(15, 1, 1, 7);
    ctx.fillRect(8, 1, 1, 7);
    return c;
  }

  function makeBrickTile(underground) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext("2d");
    const mortar = underground ? "#000000" : "#000000";
    const fill = underground ? "#008088" : "#C84C0C";
    const top = underground ? "#A8E4FC" : "#FC9838";
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = fill;
    // row 1
    ctx.fillRect(0, 1, 7, 3);
    ctx.fillRect(8, 1, 8, 3);
    // row 2
    ctx.fillRect(0, 5, 3, 3);
    ctx.fillRect(4, 5, 7, 3);
    ctx.fillRect(12, 5, 4, 3);
    // row 3
    ctx.fillRect(0, 9, 7, 3);
    ctx.fillRect(8, 9, 8, 3);
    // row 4
    ctx.fillRect(0, 13, 3, 2);
    ctx.fillRect(4, 13, 7, 2);
    ctx.fillRect(12, 13, 4, 2);
    // highlights
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 4, 16, 1);
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(0, 12, 16, 1);
    return c;
  }

  function makeHardBlock(underground) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext("2d");
    ctx.fillStyle = underground ? "#008088" : "#C84C0C";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = underground ? "#A8E4FC" : "#FC9838";
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = underground ? "#008088" : "#C84C0C";
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = underground ? "#A8E4FC" : "#FC9838";
    ctx.fillRect(5, 5, 5, 1);
    ctx.fillRect(5, 5, 1, 5);
    return c;
  }

  function makeQuestionTile(frame) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext("2d");
    const bgColors = ["#E48800", "#C86800", "#983800"];
    const bg = bgColors[frame % 3];
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = bg;
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = "#FCBC3C";
    ctx.fillRect(1, 1, 13, 1);
    ctx.fillRect(1, 1, 1, 13);
    // Corner rivets
    ctx.fillStyle = "#000";
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(13, 2, 1, 1);
    ctx.fillRect(2, 13, 1, 1);
    ctx.fillRect(13, 13, 1, 1);
    // Question mark shadow
    const qShadow = [
      [5,4,6,2],[4,5,2,3],[9,5,2,3],[7,7,3,2],[7,9,2,1],[7,11,2,2]
    ];
    ctx.fillStyle = "#000";
    qShadow.forEach(([x,y,w,h]) => ctx.fillRect(x+1, y+1, w, h));
    // Question mark highlight
    ctx.fillStyle = "#FCE4A0";
    qShadow.forEach(([x,y,w,h]) => ctx.fillRect(x, y, w, h));
    return c;
  }

  function makeEmptyBlock(underground) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = underground ? "#008088" : "#A45400";
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = underground ? "#A8E4FC" : "#C86800";
    ctx.fillRect(1, 1, 13, 1);
    ctx.fillRect(1, 1, 1, 13);
    ctx.fillStyle = "#000";
    ctx.fillRect(2, 2, 1, 1);
    ctx.fillRect(13, 2, 1, 1);
    ctx.fillRect(2, 13, 1, 1);
    ctx.fillRect(13, 13, 1, 1);
    return c;
  }

  // Pipe sections (32px wide, 16px tall)
  function makePipeTop() {
    const c = makeCanvas(32, 16);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 32, 16);
    ctx.fillStyle = "#00A800";
    ctx.fillRect(1, 1, 30, 14);
    ctx.fillStyle = "#80D010";
    ctx.fillRect(2, 2, 6, 12);
    ctx.fillRect(1, 1, 30, 2);
    ctx.fillRect(10, 2, 2, 12);
    ctx.fillStyle = "#005800";
    ctx.fillRect(22, 2, 9, 12);
    ctx.fillRect(1, 13, 30, 1);
    return c;
  }

  function makePipeBody() {
    const c = makeCanvas(32, 16);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(2, 0, 28, 16);
    ctx.fillStyle = "#00A800";
    ctx.fillRect(3, 0, 26, 16);
    ctx.fillStyle = "#80D010";
    ctx.fillRect(4, 0, 5, 16);
    ctx.fillRect(11, 0, 2, 16);
    ctx.fillStyle = "#005800";
    ctx.fillRect(22, 0, 7, 16);
    return c;
  }

  function makeBrickDebris() {
    const c = makeCanvas(8, 8);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, 8, 8);
    ctx.fillStyle = "#C84C0C";
    ctx.fillRect(1, 1, 6, 6);
    ctx.fillStyle = "#FC9838";
    ctx.fillRect(1, 1, 3, 2);
    return c;
  }

  // Build Mario sprite lookup
  const marioSets = {
    normal: buildMarioSet(null),
    fire: buildMarioSet(FIRE_PAL),
    star1: buildMarioSet(STAR_PAL_1),
    star2: buildMarioSet(STAR_PAL_2),
    star3: buildMarioSet(STAR_PAL_3)
  };

  const goomba1 = renderMatrix(GOOMBA_1);
  const goomba2 = renderMatrix(GOOMBA_2);
  const goombaFlat = renderMatrix(GOOMBA_FLAT);
  const koopa1 = renderMatrix(KOOPA_1);
  const koopa2 = renderMatrix(KOOPA_2);
  const shell = renderMatrix(SHELL);

  window.SMBSprites = {
    mario: marioSets,
    goomba: [goomba1, goomba2, goombaFlat],
    koopa: {
      walk: [[koopa1, koopa2], [flipX(koopa1), flipX(koopa2)]],
      shell: shell
    },
    mushroom: renderMatrix(MUSHROOM_SUPER),
    oneUp: renderMatrix(MUSHROOM_1UP),
    flower: renderMatrix(FIRE_FLOWER),
    star: renderMatrix(STARMAN),
    coin: [renderMatrix(COIN_FRAME), renderMatrix(COIN_SPIN_1), renderMatrix(COIN_SPIN_2), renderMatrix(COIN_SPIN_1)],
    fireball: [renderMatrix(FIREBALL_1), renderMatrix(FIREBALL_2)],
    debris: makeBrickDebris(),
    tiles: {
      ground: makeGroundTile(false),
      groundUG: makeGroundTile(true),
      brick: makeBrickTile(false),
      brickUG: makeBrickTile(true),
      hard: makeHardBlock(false),
      hardUG: makeHardBlock(true),
      question: [makeQuestionTile(0), makeQuestionTile(1), makeQuestionTile(2)],
      empty: makeEmptyBlock(false),
      emptyUG: makeEmptyBlock(true),
      pipeTop: makePipeTop(),
      pipeBody: makePipeBody()
    }
  };
})();
