/**
 * Super Mario Clone - Cocos2d-JS JSB Port
 * SMGameLayer.js - Main game layer with 10-stage progression
 * Renderer: cc.DrawNode (JSB / Win32 simulator compatible)
 * NO canvas API, NO ctx, NO document, NO requestAnimationFrame
 */

// =========================================================
//  STAGE CONFIGURATION  (placed before SMGameLayer)
// =========================================================
// Each stage defines colors, cloud visibility, and level layout data.
// Layout arrays: platforms = [[x, y, tileCount], ...]
//                bricks    = [[x, y, tileCount], ...]
//                questionBlocks = [[x, y], ...]
//                pipes     = [[x, y, w, h], ...]
//                enemies   = [[x, y], ...]
//                coins     = [[x, y], ...]
// All y values are expressed as (GROUND_Y - offset) — the actual
// GROUND_Y is substituted at runtime inside _buildLevel().

var SM_STAGES = (function () {
    // Sentinel values replaced at runtime with GROUND_Y
    // We store offsets; _buildLevel() adds them to the real GROUND_Y.
    // Format: positive offset means ABOVE ground (subtract from GROUND_Y).
    // Tiles are 32 px.  T = TILE = 32.

    // ------------------------------------------------------------------
    // Stage 1 – Day  (original layout preserved)
    // ------------------------------------------------------------------
    var s1 = {
        name: "World 1 - Day",
        skyTopC:       cc.color(91,  163, 217),
        skyBotC:       cc.color(135, 206, 235),
        grassC:        cc.color(93,  170, 50),
        dirtC:         cc.color(139, 94,  60),
        groundBorderC: cc.color(107, 58,  31),
        platformC:     cc.color(78,  159, 61),
        platformTopC:  cc.color(118, 196, 66),
        platformBotC:  cc.color(45,  106, 45),
        cloudC:        cc.color(255, 255, 255, 210),
        showClouds: true,
        // [x, groundY_offset, tileCount]
        platforms: [
            [300,  96,  3], [500,  128, 4], [750,  96,  3],
            [1000, 160, 5], [1300, 96,  3], [1550, 128, 4],
            [1820, 96,  3], [2100, 160, 5], [2400, 96,  3],
            [2650, 128, 4], [2950, 96,  3], [3200, 160, 4],
            [3500, 96,  3], [3750, 128, 5], [4000, 96,  3],
            [4300, 160, 4], [4600, 96,  3]
        ],
        // [x, tileRow]  tileRow = number of tiles above ground (5 = 5*TILE above ground)
        bricks: [
            [400,  5, 3], [600,  5, 2], [850,  5, 3],
            [1100, 5, 2], [1400, 5, 3], [1700, 5, 2],
            [2000, 5, 3], [2300, 5, 2], [2600, 5, 3],
            [2900, 5, 2], [3100, 5, 3], [3400, 5, 2],
            [3700, 5, 3], [4100, 5, 2], [4500, 5, 3]
        ],
        questionBlocks: [
            [432,  5], [700,  5], [920,  5],
            [1150, 5], [1450, 5], [1750, 5],
            [2050, 5], [2350, 5], [2700, 5],
            [3050, 5], [3450, 5], [3800, 5],
            [4150, 5], [4550, 5]
        ],
        // [x, y_offset_from_ground, w, h]
        pipes: [
            [650,  64, 48, 64], [1250, 80, 48, 80], [1900, 64, 48, 64],
            [2500, 80, 48, 80], [3300, 64, 48, 64], [3900, 80, 48, 80],
            [4400, 64, 48, 64]
        ],
        // [x, y_offset_from_ground]  positive = above ground
        enemies: [
            [500,  32], [870,  32], [1200, 32],
            [1600, 32], [2000, 32], [2400, 32],
            [2800, 32], [3100, 32], [3500, 32],
            [3900, 32], [4200, 32], [4600, 32],
            [310,  128], [520, 160], [1010, 192], [2110, 192], [3210, 192]
        ],
        // [x, y_offset_from_ground]
        coins: [
            [310,  144], [780,  208], [1050, 208],
            [1560, 176], [2200, 208], [2760, 208],
            [3260, 208], [3760, 176], [4310, 208],
            [4660, 208]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 2 – Night
    // ------------------------------------------------------------------
    var s2 = {
        name: "World 2 - Night",
        skyTopC:       cc.color(10,  10,  40),
        skyBotC:       cc.color(20,  20,  70),
        grassC:        cc.color(40,  80,  40),
        dirtC:         cc.color(30,  30,  50),
        groundBorderC: cc.color(20,  20,  35),
        platformC:     cc.color(35,  75,  35),
        platformTopC:  cc.color(55,  110, 55),
        platformBotC:  cc.color(20,  50,  20),
        cloudC:        cc.color(180, 180, 220, 130),
        showClouds: true,
        platforms: [
            [350,  96,  3], [650,  160, 3], [950,  96,  4],
            [1200, 128, 3], [1500, 160, 3], [1800, 96,  4],
            [2200, 128, 3], [2550, 96,  3], [2900, 160, 4],
            [3300, 96,  3], [3600, 128, 3], [4000, 160, 4],
            [4400, 96,  3]
        ],
        bricks: [
            [450,  5, 3], [700,  5, 2], [1000, 5, 3],
            [1300, 5, 2], [1600, 5, 3], [2000, 5, 2],
            [2400, 5, 3], [2800, 5, 2], [3200, 5, 3],
            [3700, 5, 2], [4200, 5, 3]
        ],
        questionBlocks: [
            [482,  5], [750,  5], [1050, 5],
            [1350, 5], [1650, 5], [2100, 5],
            [2500, 5], [2900, 5], [3350, 5],
            [3800, 5], [4300, 5]
        ],
        pipes: [
            [800,  64, 48, 64], [1700, 80, 48, 80],
            [3000, 64, 48, 64], [4100, 80, 48, 80]
        ],
        enemies: [
            [550,  32], [900,  32], [1250, 32],
            [1700, 32], [2100, 32], [2500, 32],
            [2900, 32], [3200, 32], [3600, 32],
            [3950, 32], [4300, 32], [4650, 32],
            [370, 128], [660, 192], [1210, 160],
            [2220, 160], [3320, 192], [4020, 192]
        ],
        coins: [
            [380,  144], [900,  208], [1250, 160],
            [1820, 208], [2250, 208], [2600, 144],
            [3020, 208], [3620, 160], [4020, 208],
            [4460, 144]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 3 – Forest  (high platforms, many enemies on platforms)
    // ------------------------------------------------------------------
    var s3 = {
        name: "World 3 - Forest",
        skyTopC:       cc.color(20,  60,  20),
        skyBotC:       cc.color(40,  100, 40),
        grassC:        cc.color(34,  85,  34),
        dirtC:         cc.color(80,  50,  20),
        groundBorderC: cc.color(50,  30,  10),
        platformC:     cc.color(60,  110, 30),
        platformTopC:  cc.color(90,  150, 50),
        platformBotC:  cc.color(30,  70,  15),
        cloudC:        cc.color(200, 240, 200, 160),
        showClouds: true,
        platforms: [
            [200,  64,  4], [450,  128, 3], [700,  192, 4],
            [1000, 96,  3], [1200, 160, 5], [1500, 224, 3],
            [1800, 96,  4], [2050, 192, 3], [2300, 128, 5],
            [2700, 224, 3], [2950, 96,  4], [3200, 160, 3],
            [3500, 224, 4], [3800, 96,  3], [4050, 160, 5],
            [4400, 96,  3], [4700, 192, 4]
        ],
        bricks: [
            [300,  7, 3], [550,  5, 2], [800,  7, 3],
            [1100, 5, 2], [1350, 7, 3], [1650, 5, 2],
            [1950, 7, 3], [2200, 5, 2], [2500, 7, 3],
            [2800, 5, 2], [3050, 7, 3], [3350, 5, 2],
            [3650, 7, 3], [4000, 5, 2], [4300, 7, 3]
        ],
        questionBlocks: [
            [330,  7], [600,  5], [850,  7],
            [1150, 5], [1400, 7], [1700, 5],
            [2000, 7], [2250, 5], [2600, 7],
            [2850, 5], [3100, 7], [3400, 5],
            [3700, 7], [4050, 5], [4350, 7]
        ],
        pipes: [
            [600,  80, 48, 80], [1400, 96, 48, 96],
            [2600, 80, 48, 80], [3800, 96, 48, 96]
        ],
        enemies: [
            [480,  160], [730,  224], [1020, 128],
            [1250, 192], [1530, 256], [1830, 128],
            [2080, 224], [2380, 160], [2730, 256],
            [2980, 128], [3250, 192], [3550, 256],
            [3850, 128], [4100, 192], [4450, 128],
            [4750, 224], [1020, 32],  [2380, 32],
            [3250, 32],  [4100, 32]
        ],
        coins: [
            [250,  96],  [500,  160], [750,  224],
            [1050, 128], [1250, 192], [1550, 256],
            [1900, 128], [2100, 224], [2400, 160],
            [2800, 256], [3050, 128], [3800, 128],
            [4100, 192], [4500, 128]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 4 – Underground / Cave  (dark, no pipes, many bricks)
    // ------------------------------------------------------------------
    var s4 = {
        name: "World 4 - Underground",
        skyTopC:       cc.color(15,  10,  5),
        skyBotC:       cc.color(30,  20,  10),
        grassC:        cc.color(80,  60,  40),
        dirtC:         cc.color(60,  40,  20),
        groundBorderC: cc.color(40,  25,  10),
        platformC:     cc.color(90,  70,  50),
        platformTopC:  cc.color(120, 100, 70),
        platformBotC:  cc.color(60,  45,  30),
        cloudC:        cc.color(60,  50,  40, 80),
        showClouds: false,
        platforms: [
            [250,  80,  4], [550,  160, 3], [800,  80,  4],
            [1100, 120, 5], [1450, 80,  3], [1700, 160, 4],
            [2000, 80,  3], [2300, 120, 5], [2650, 80,  4],
            [3000, 160, 3], [3250, 80,  4], [3550, 120, 3],
            [3900, 80,  4], [4200, 160, 3], [4550, 80,  4]
        ],
        bricks: [
            [350,  5, 4], [650,  5, 3], [900,  5, 4],
            [1200, 5, 3], [1500, 5, 4], [1800, 5, 3],
            [2100, 5, 4], [2450, 5, 3], [2750, 5, 4],
            [3100, 5, 3], [3400, 5, 4], [3700, 5, 3],
            [4000, 5, 4], [4300, 5, 3], [4650, 5, 4]
        ],
        questionBlocks: [
            [390,  5], [690,  5], [950,  5],
            [1250, 5], [1550, 5], [1850, 5],
            [2200, 5], [2500, 5], [2850, 5],
            [3200, 5], [3500, 5], [4100, 5],
            [4400, 5], [4700, 5]
        ],
        pipes: [],
        enemies: [
            [400,  32], [700,  32], [1000, 32],
            [1350, 32], [1650, 32], [1950, 32],
            [2250, 32], [2600, 32], [2950, 32],
            [3300, 32], [3550, 32], [3900, 32],
            [4200, 32], [4600, 32],
            [270,  112], [570,  192], [820,  112],
            [1150, 152], [2050, 112], [2650, 112],
            [3300, 32],  [3950, 112]
        ],
        coins: [
            [300,  112], [600,  192], [850,  112],
            [1150, 152], [1480, 112], [1750, 192],
            [2050, 112], [2380, 152], [2700, 112],
            [3050, 192], [3350, 112], [3650, 152],
            [3950, 112], [4250, 192], [4600, 112]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 5 – Desert  (wide gaps, many enemies)
    // ------------------------------------------------------------------
    var s5 = {
        name: "World 5 - Desert",
        skyTopC:       cc.color(210, 160, 80),
        skyBotC:       cc.color(240, 200, 120),
        grassC:        cc.color(180, 140, 60),
        dirtC:         cc.color(160, 120, 40),
        groundBorderC: cc.color(140, 100, 30),
        platformC:     cc.color(200, 150, 70),
        platformTopC:  cc.color(230, 185, 100),
        platformBotC:  cc.color(160, 115, 45),
        cloudC:        cc.color(255, 230, 170, 160),
        showClouds: true,
        platforms: [
            [300,  96,  3], [700,  160, 3], [1100, 96,  4],
            [1600, 128, 3], [2000, 96,  3], [2500, 160, 4],
            [3000, 96,  3], [3500, 128, 3], [4000, 160, 4],
            [4500, 96,  3]
        ],
        bricks: [
            [500,  5, 2], [900,  5, 3], [1300, 5, 2],
            [1800, 5, 3], [2200, 5, 2], [2800, 5, 3],
            [3200, 5, 2], [3800, 5, 3], [4300, 5, 2]
        ],
        questionBlocks: [
            [532,  5], [940,  5], [1340, 5],
            [1840, 5], [2250, 5], [2840, 5],
            [3250, 5], [3840, 5], [4340, 5]
        ],
        pipes: [
            [800,  80, 48, 80], [1800, 96, 48, 96],
            [3100, 80, 48, 80], [4300, 96, 48, 96]
        ],
        enemies: [
            [400,  32], [750,  32], [1100, 32],
            [1500, 32], [1850, 32], [2200, 32],
            [2600, 32], [3000, 32], [3350, 32],
            [3700, 32], [4100, 32], [4500, 32],
            [320,  128], [720,  192], [1120, 128],
            [2020, 128], [2520, 192], [3520, 160],
            [4020, 192], [4550, 128]
        ],
        coins: [
            [360,  128], [760,  192], [1150, 128],
            [1650, 160], [2050, 128], [2550, 192],
            [3050, 128], [3550, 160], [4050, 192],
            [4550, 128]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 6 – Snow  (slippery look, harder layout)
    // ------------------------------------------------------------------
    var s6 = {
        name: "World 6 - Snow",
        skyTopC:       cc.color(200, 220, 240),
        skyBotC:       cc.color(220, 235, 255),
        grassC:        cc.color(180, 210, 240),
        dirtC:         cc.color(140, 180, 220),
        groundBorderC: cc.color(110, 150, 195),
        platformC:     cc.color(190, 220, 245),
        platformTopC:  cc.color(230, 245, 255),
        platformBotC:  cc.color(150, 190, 225),
        cloudC:        cc.color(255, 255, 255, 180),
        showClouds: true,
        platforms: [
            [200,  96,  2], [450,  160, 3], [750,  96,  2],
            [1050, 192, 3], [1400, 96,  2], [1700, 160, 3],
            [2000, 224, 2], [2300, 96,  3], [2650, 160, 2],
            [2950, 224, 3], [3300, 96,  2], [3600, 160, 3],
            [4000, 96,  2], [4300, 192, 3], [4650, 96,  2]
        ],
        bricks: [
            [350,  5, 2], [600,  5, 3], [900,  5, 2],
            [1200, 5, 3], [1550, 5, 2], [1850, 5, 3],
            [2150, 5, 2], [2450, 5, 3], [2800, 5, 2],
            [3100, 5, 3], [3450, 5, 2], [3750, 5, 3],
            [4150, 5, 2], [4500, 5, 3]
        ],
        questionBlocks: [
            [380,  5], [640,  5], [940,  5],
            [1250, 5], [1580, 5], [1900, 5],
            [2200, 5], [2500, 5], [2840, 5],
            [3150, 5], [3500, 5], [3800, 5],
            [4200, 5], [4550, 5]
        ],
        pipes: [
            [700,  80, 48, 80], [1650, 96, 48, 96],
            [3000, 80, 48, 80], [4450, 96, 48, 96]
        ],
        enemies: [
            [300,  32], [600,  32], [900,  32],
            [1200, 32], [1550, 32], [1850, 32],
            [2100, 32], [2400, 32], [2750, 32],
            [3050, 32], [3400, 32], [3700, 32],
            [4100, 32], [4500, 32],
            [220,  128], [470,  192], [770,  128],
            [1070, 224], [1720, 192], [2350, 128],
            [3350, 128], [4050, 128], [4700, 128]
        ],
        coins: [
            [240,  128], [490,  192], [790,  128],
            [1090, 224], [1450, 128], [1750, 192],
            [2050, 256], [2350, 128], [2700, 192],
            [3000, 256], [3350, 128], [3650, 192],
            [4050, 128], [4350, 224], [4700, 128]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 7 – Sunset / Dusk  (harder platforms, many enemies)
    // ------------------------------------------------------------------
    var s7 = {
        name: "World 7 - Sunset",
        skyTopC:       cc.color(180, 80,  20),
        skyBotC:       cc.color(220, 140, 60),
        grassC:        cc.color(100, 60,  30),
        dirtC:         cc.color(80,  40,  20),
        groundBorderC: cc.color(60,  25,  10),
        platformC:     cc.color(120, 75,  30),
        platformTopC:  cc.color(160, 110, 50),
        platformBotC:  cc.color(80,  45,  15),
        cloudC:        cc.color(255, 170, 100, 160),
        showClouds: true,
        platforms: [
            [250,  80,  2], [500,  160, 2], [800,  240, 3],
            [1100, 96,  2], [1400, 192, 3], [1700, 80,  2],
            [2000, 256, 2], [2300, 128, 3], [2650, 80,  2],
            [2950, 224, 3], [3300, 96,  2], [3650, 160, 2],
            [4000, 240, 3], [4350, 96,  2], [4700, 160, 2]
        ],
        bricks: [
            [380,  5, 2], [650,  5, 3], [1000, 5, 2],
            [1300, 5, 3], [1600, 5, 2], [1900, 5, 3],
            [2200, 5, 2], [2550, 5, 3], [2850, 5, 2],
            [3200, 5, 3], [3550, 5, 2], [3900, 5, 3],
            [4200, 5, 2], [4600, 5, 3]
        ],
        questionBlocks: [
            [412,  5], [690,  5], [1040, 5],
            [1340, 5], [1640, 5], [1940, 5],
            [2240, 5], [2590, 5], [2890, 5],
            [3240, 5], [3590, 5], [3940, 5],
            [4240, 5], [4640, 5]
        ],
        pipes: [
            [600,  96, 48, 96], [1500, 80, 48, 80],
            [2800, 96, 48, 96], [4100, 80, 48, 80]
        ],
        enemies: [
            [350,  32], [650,  32], [950,  32],
            [1250, 32], [1550, 32], [1850, 32],
            [2150, 32], [2500, 32], [2800, 32],
            [3100, 32], [3450, 32], [3750, 32],
            [4050, 32], [4400, 32], [4700, 32],
            [270,  112], [520,  192], [820,  272],
            [1120, 128], [1720, 224], [2050, 288],
            [2350, 160], [2700, 112], [3320, 128],
            [4050, 272], [4400, 128]
        ],
        coins: [
            [280,  112], [530,  192], [830,  272],
            [1130, 128], [1450, 224], [1750, 112],
            [2050, 288], [2360, 160], [2710, 112],
            [3010, 256], [3360, 128], [3700, 192],
            [4060, 272], [4410, 128], [4750, 192]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 8 – Underwater  (dense vertical platforms, no clouds)
    // ------------------------------------------------------------------
    var s8 = {
        name: "World 8 - Underwater",
        skyTopC:       cc.color(0,   60,  120),
        skyBotC:       cc.color(0,   90,  160),
        grassC:        cc.color(0,   120, 100),
        dirtC:         cc.color(0,   80,  70),
        groundBorderC: cc.color(0,   55,  50),
        platformC:     cc.color(0,   100, 130),
        platformTopC:  cc.color(0,   140, 170),
        platformBotC:  cc.color(0,   70,  100),
        cloudC:        cc.color(100, 180, 220, 90),
        showClouds: false,
        platforms: [
            [150,  64,  5], [150,  160, 5], [150,  256, 5],
            [500,  96,  4], [500,  192, 4],
            [900,  64,  5], [900,  160, 5], [900,  256, 5],
            [1300, 96,  4], [1300, 192, 4],
            [1700, 64,  5], [1700, 160, 5], [1700, 256, 5],
            [2100, 96,  4], [2100, 192, 4],
            [2500, 64,  5], [2500, 160, 5], [2500, 256, 5],
            [2900, 96,  4], [2900, 192, 4],
            [3300, 64,  5], [3300, 160, 5], [3300, 256, 5],
            [3700, 96,  4], [3700, 192, 4],
            [4100, 64,  5], [4100, 160, 5], [4100, 256, 5],
            [4500, 96,  4], [4500, 192, 4]
        ],
        bricks: [
            [350,  4, 3], [750,  4, 3], [1150, 4, 3],
            [1550, 4, 3], [1950, 4, 3], [2350, 4, 3],
            [2750, 4, 3], [3150, 4, 3], [3550, 4, 3],
            [3950, 4, 3], [4350, 4, 3]
        ],
        questionBlocks: [
            [382,  4], [782,  4], [1182, 4],
            [1582, 4], [1982, 4], [2382, 4],
            [2782, 4], [3182, 4], [3582, 4],
            [3982, 4], [4382, 4]
        ],
        pipes: [],
        enemies: [
            [300,  32], [700,  32], [1100, 32],
            [1500, 32], [1900, 32], [2300, 32],
            [2700, 32], [3100, 32], [3500, 32],
            [3900, 32], [4300, 32], [4700, 32],
            [200,  96],  [200,  192], [200,  288],
            [950,  96],  [950,  192], [950,  288],
            [1750, 96],  [1750, 192], [1750, 288],
            [2550, 96],  [2550, 288], [3350, 192]
        ],
        coins: [
            [250,  96],  [250,  192], [250,  288],
            [650,  128], [1050, 96],  [1050, 192],
            [1050, 288], [1450, 128], [1850, 96],
            [1850, 192], [2250, 128], [2650, 96],
            [2650, 288], [3050, 192], [3450, 96],
            [3450, 288], [3850, 128], [4250, 192],
            [4650, 128]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 9 – Volcano  (many enemies, sparse platforms)
    // ------------------------------------------------------------------
    var s9 = {
        name: "World 9 - Volcano",
        skyTopC:       cc.color(120, 20,  0),
        skyBotC:       cc.color(180, 50,  0),
        grassC:        cc.color(60,  30,  10),
        dirtC:         cc.color(40,  20,  10),
        groundBorderC: cc.color(25,  10,  5),
        platformC:     cc.color(80,  40,  15),
        platformTopC:  cc.color(110, 60,  20),
        platformBotC:  cc.color(55,  25,  8),
        cloudC:        cc.color(180, 80,  30, 130),
        showClouds: true,
        platforms: [
            [350,  96,  2], [750,  192, 2], [1200, 96,  2],
            [1700, 224, 2], [2200, 96,  2], [2700, 160, 2],
            [3200, 224, 2], [3700, 96,  2], [4200, 192, 2],
            [4600, 96,  2]
        ],
        bricks: [
            [500,  5, 2], [1000, 5, 2], [1500, 5, 2],
            [2000, 5, 2], [2500, 5, 2], [3000, 5, 2],
            [3500, 5, 2], [4000, 5, 2], [4500, 5, 2]
        ],
        questionBlocks: [
            [532,  5], [1032, 5], [1532, 5],
            [2032, 5], [2532, 5], [3032, 5],
            [3532, 5], [4032, 5], [4532, 5]
        ],
        pipes: [
            [850,  96, 48, 96], [2000, 80, 48, 80],
            [3500, 96, 48, 96], [4700, 80, 48, 80]
        ],
        enemies: [
            [400,  32], [650,  32], [900,  32],
            [1150, 32], [1400, 32], [1650, 32],
            [1900, 32], [2150, 32], [2400, 32],
            [2650, 32], [2900, 32], [3150, 32],
            [3400, 32], [3650, 32], [3900, 32],
            [4150, 32], [4400, 32], [4650, 32],
            [370,  128], [770,  224], [1220, 128],
            [1720, 256], [2220, 128], [2720, 192],
            [3220, 256], [3720, 128], [4220, 224],
            [4650, 128]
        ],
        coins: [
            [400,  128], [800,  224], [1250, 128],
            [1750, 256], [2250, 128], [2750, 192],
            [3250, 256], [3750, 128], [4250, 224],
            [4650, 128]
        ]
    };

    // ------------------------------------------------------------------
    // Stage 10 – Castle / Final  (hardest, most enemies)
    // ------------------------------------------------------------------
    var s10 = {
        name: "World 10 - Castle",
        skyTopC:       cc.color(30,  30,  40),
        skyBotC:       cc.color(50,  50,  70),
        grassC:        cc.color(80,  80,  90),
        dirtC:         cc.color(60,  60,  70),
        groundBorderC: cc.color(40,  40,  55),
        platformC:     cc.color(100, 100, 115),
        platformTopC:  cc.color(140, 140, 155),
        platformBotC:  cc.color(65,  65,  80),
        cloudC:        cc.color(140, 140, 160, 120),
        showClouds: true,
        platforms: [
            [200,  96,  3], [450,  192, 2], [700,  96,  3],
            [1000, 256, 2], [1200, 128, 3], [1500, 192, 2],
            [1800, 96,  3], [2100, 256, 2], [2400, 128, 3],
            [2750, 192, 2], [3050, 96,  3], [3350, 256, 2],
            [3650, 128, 3], [3950, 192, 2], [4250, 96,  3],
            [4550, 256, 2], [4800, 128, 2]
        ],
        bricks: [
            [350,  5, 3], [600,  5, 2], [850,  5, 3],
            [1100, 5, 2], [1350, 5, 3], [1650, 5, 2],
            [1950, 5, 3], [2250, 5, 2], [2600, 5, 3],
            [2900, 5, 2], [3150, 5, 3], [3450, 5, 2],
            [3750, 5, 3], [4050, 5, 2], [4400, 5, 3],
            [4700, 5, 2]
        ],
        questionBlocks: [
            [382,  5], [636,  5], [882,  5],
            [1132, 5], [1382, 5], [1682, 5],
            [1982, 5], [2282, 5], [2636, 5],
            [2932, 5], [3182, 5], [3482, 5],
            [3782, 5], [4082, 5], [4432, 5],
            [4732, 5]
        ],
        pipes: [
            [550,  80, 48, 80], [1100, 96, 48, 96],
            [2000, 80, 48, 80], [3000, 96, 48, 96],
            [4100, 80, 48, 80]
        ],
        enemies: [
            [300,  32], [500,  32], [700,  32],
            [900,  32], [1100, 32], [1300, 32],
            [1500, 32], [1700, 32], [1900, 32],
            [2100, 32], [2300, 32], [2500, 32],
            [2700, 32], [2900, 32], [3100, 32],
            [3300, 32], [3500, 32], [3700, 32],
            [3900, 32], [4100, 32], [4300, 32],
            [4500, 32], [4700, 32],
            [220,  128], [470,  224], [720,  128],
            [1020, 288], [1250, 160], [1550, 224],
            [1850, 128], [2150, 288], [2450, 160],
            [2800, 224], [3100, 128], [3400, 288],
            [3700, 160], [4000, 224], [4300, 128],
            [4600, 288], [4850, 160]
        ],
        coins: [
            [250,  128], [500,  224], [750,  128],
            [1050, 288], [1250, 160], [1550, 224],
            [1850, 128], [2150, 288], [2450, 160],
            [2800, 224], [3100, 128], [3400, 288],
            [3700, 160], [4000, 224], [4300, 128],
            [4600, 288], [4850, 160]
        ]
    };

    return [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10];
}());

// =========================================================
//  PIXEL-ART FONT  (3 wide × 5 tall, dùng cho score popups)
//  Mỗi glyph là mảng 15 phần tử (row-major): 1 = sáng, 0 = tối.
//  Không dùng fillText vì JSB DrawNode không hỗ trợ — vẽ bằng _fr.
// =========================================================
var SM_GLYPHS = {
    '0': [1,1,1, 1,0,1, 1,0,1, 1,0,1, 1,1,1],
    '1': [0,1,0, 1,1,0, 0,1,0, 0,1,0, 1,1,1],
    '2': [1,1,1, 0,0,1, 0,1,1, 1,0,0, 1,1,1],
    '3': [1,1,1, 0,0,1, 0,1,1, 0,0,1, 1,1,1],
    '4': [1,0,1, 1,0,1, 1,1,1, 0,0,1, 0,0,1],
    '5': [1,1,1, 1,0,0, 1,1,1, 0,0,1, 1,1,1],
    '6': [1,1,1, 1,0,0, 1,1,1, 1,0,1, 1,1,1],
    '7': [1,1,1, 0,0,1, 0,1,0, 0,1,0, 0,1,0],
    '8': [1,1,1, 1,0,1, 1,1,1, 1,0,1, 1,1,1],
    '9': [1,1,1, 1,0,1, 1,1,1, 0,0,1, 1,1,1],
    '+': [0,0,0, 0,1,0, 1,1,1, 0,1,0, 0,0,0],
    'U': [1,0,1, 1,0,1, 1,0,1, 1,0,1, 1,1,1],
    'P': [1,1,0, 1,0,1, 1,1,0, 1,0,0, 1,0,0],
    'x': [1,0,1, 0,1,0, 0,1,0, 0,1,0, 1,0,1]
};

// Màu nổ từng bậc chuỗi đạp đầu địch (chain stomp burst colors)
var SM_CHAIN_COLORS = [
    cc.color(255,  80,  80),  // 1st stomp: đỏ
    cc.color(255, 140,   0),  // 2nd: cam
    cc.color(255, 215,   0),  // 3rd: vàng
    cc.color( 80, 255,  80),  // 4th: xanh lá
    cc.color(255, 255, 255)   // 5th+: trắng
];

// =========================================================
//  MAIN GAME LAYER
// =========================================================
var SMGameLayer = cc.Layer.extend({

    // ==================== CONSTANTS ====================
    WORLD_WIDTH:  5200,
    TILE:         32,
    GRAVITY:      0.55,
    MAX_FALL:     14,
    JUMP_FORCE:   -12.5,
    PLAYER_SPEED: 4.2,

    // --- Feel constants (platformer sống chết ở đây) ---
    // SM_COYOTE: số frame được phép nhảy SAU KHI bước ra khỏi mép bệ.
    // SM_JUMPBUF: số frame lệnh nhảy được nhớ TRƯỚC KHI chạm đất.
    // SM_JUMPCUT_G: lực kéo xuống thêm khi thả nút nhảy sớm (nhảy ngắn vs giữ = nhảy cao).
    SM_COYOTE:    8,
    SM_JUMPBUF:   10,
    SM_JUMPCUT_G: 0.72,    // gia tốc phụ khi thả nút; + với GRAVITY = 1.27 tổng

    // --- Gia tốc ngang: thay vì gán tức thời cho cảm giác "có trọng lượng" ---
    SM_ACCEL:     0.30,    // lerp hệ số khi di chuyển trên mặt đất
    SM_AIR_ACCEL: 0.18,    // lerp trong không khí — ít điều khiển hơn
    SM_DECEL:     0.78,    // decel trên mặt đất khi thả nút
    SM_AIR_DECEL: 0.94,    // decel trong không khí (trượt hơn)

    // --- Camera ---
    SM_CAM_LERP:  0.10,    // tốc độ camera đuổi theo player (0=dừng, 1=snap ngay)

    // --- Chuỗi đạp đầu địch ---
    // Điểm tăng lũy tiến: +200, +400, +800, +1600, +3200
    SM_CHAIN_SCORES: [200, 400, 800, 1600, 3200],

    // --- Extra life ---
    SM_COINS_LIFE: 100,    // số xu cộng thêm một mạng

    // ==================== STATE ====================
    _gameState:       'playing', // 'playing' | 'stageclear' | 'gameover' | 'win' | 'waitad'
    // Đang chờ quảng cáo của cú "TAP TO PLAY AGAIN" (xem _replayFromOverlay).
    //
    // Cờ RIÊNG chứ không mượn _gameState = 'waitad': _updateUI tắt lớp phủ ở trạng
    // thái đó (nó vốn dành cho lúc popup hồi sinh đang mở). Mượn nó ở đây là bảng
    // GAME OVER biến mất, để lộ màn chơi đứng hình trong khoảnh khắc quảng cáo chưa
    // kịp trùm lên — nhìn như game vừa tự thoát ra.
    _replayWait:      false,
    // Layer sắp chết (đã rời cảnh). Callback quảng cáo về muộn phải đọc cờ này chứ
    // không được dựng lại ván trên một layer không còn được vẽ nữa.
    _leaving:         false,
    _score:           0,
    _coins:           0,
    _lives:           3,
    _respawnTimer:    0,
    _cameraX:         0,
    _stage:           0,         // current stage index (0-9)
    _stageTransition: 0,         // countdown frames for stage-clear screen

    // --- Feel state ---
    _coyoteFrames: 0,   // đếm ngược coyote time (cho phép nhảy sau khi rời mép)
    _jumpBuffer:   0,   // đếm ngược jump buffer (nhớ lệnh nhảy trước khi chạm đất)
    _stompChain:   0,   // số lần đạp đầu địch liên tiếp trong không khí (tăng điểm)

    // --- Score popups (pixel-art nổi lên khi ăn xu / đạp địch) ---
    _scorePopups: null,   // [{x,y,vy,life,maxLife,str,color}]

    // ==================== VICTORY SCREEN ====================
    _celebTick:  0,    // animation tick for victory screen rainbow / firework timing
    _fireworks:  null, // array of active firework particles

    // ==================== OBJECTS ====================
    _player:        null,
    _platforms:     null,
    _bricks:        null,
    _questionBlocks: null,
    _enemies:       null,
    _coinItems:     null,
    _pipes:         null,
    _flagPole:      null,
    _particles:     null,

    // ==================== INPUT ====================
    _keys: null,

    // ==================== TOUCH CONTROLLER ====================
    _btnLeft:      false,
    _btnRight:     false,
    _btnJump:      false,
    _activeTouches: null,  // { touchId: 'left'|'right'|'jump' }
    _BTNS:         null,   // button rect definitions (canvas coords)

    // ==================== DIMENSIONS ====================
    _W: 0, _H: 0, _GROUND_Y: 0,

    // ==================== JSB RENDER NODES ====================
    _dn:          null,   // cc.DrawNode – clears & redraws every frame
    _lblScore:    null,
    _lblCoins:    null,
    _lblLives:    null,
    _lblStage:    null,   // center HUD: "WORLD X-1"
    _overlayBg:   null,
    _lblTitle:    null,
    _lblSub:      null,
    _lblFinalScore: null,
    _lblRestart:  null,

    // ==================== ANIMATION TIMER ====================
    _animTick: 0,  // incremented each update(), used instead of Date.now()

    // =========================================================
    //  INIT
    // =========================================================
    ctor: function () {
        this._super();
        this.init();
    },

    init: function () {
        this._super();

        var size      = cc.winSize;
        this._W       = size.width;
        this._H       = size.height;
        this._GROUND_Y = this._H - 140; // leave 140px at bottom for touch controls

        // --- DrawNode for ALL primitive graphics ---
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 0);

        // --- UI bar background ---
        var uiBg = new cc.LayerColor(cc.color(0, 0, 0, 140), this._W, 36);
        uiBg.setPosition(0, this._H - 36);
        this.addChild(uiBg, 5);

        // --- HUD labels ---
        this._lblScore = new ccui.Text("SCORE: 0", res.FONT_GAME, 14);
        this._lblScore.setColor(cc.color(255, 215, 0));
        this._lblScore.setAnchorPoint(cc.p(0, 0.5));
        this._lblScore.setPosition(12, this._H - 18);
        this.addChild(this._lblScore, 10);

        // Stage label – centered in HUD bar
        this._lblStage = new ccui.Text("WORLD 1-1", res.FONT_GAME, 14);
        this._lblStage.setColor(cc.color(255, 215, 0));
        this._lblStage.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblStage.setPosition(this._W / 2, this._H - 18);
        this.addChild(this._lblStage, 10);

        this._lblCoins = new ccui.Text("COINS: 0", res.FONT_GAME, 14);
        this._lblCoins.setColor(cc.color(255, 215, 0));
        this._lblCoins.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblCoins.setPosition(this._W * 0.75, this._H - 18);
        this.addChild(this._lblCoins, 10);

        this._lblLives = new ccui.Text("LIVES: 3", res.FONT_GAME, 14);
        this._lblLives.setColor(cc.color(255, 215, 0));
        this._lblLives.setAnchorPoint(cc.p(1, 0.5));
        this._lblLives.setPosition(this._W - 12, this._H - 18);
        this.addChild(this._lblLives, 10);

        // --- Game-over / win / stage-clear overlay ---
        this._overlayBg = new cc.LayerColor(cc.color(0, 0, 0, 210), this._W, this._H);
        this._overlayBg.setPosition(0, 0);
        this._overlayBg.setVisible(false);
        this.addChild(this._overlayBg, 15);

        this._lblTitle = new ccui.Text("", res.FONT_GAME, 52);
        this._lblTitle.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblTitle.setPosition(this._W / 2, this._H / 2 + 60);
        this._lblTitle.setVisible(false);
        this.addChild(this._lblTitle, 20);

        this._lblSub = new ccui.Text("", res.FONT_GAME, 18);
        this._lblSub.setColor(cc.color(200, 200, 200));
        this._lblSub.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSub.setPosition(this._W / 2, this._H / 2 + 10);
        this._lblSub.setVisible(false);
        this.addChild(this._lblSub, 20);

        this._lblFinalScore = new ccui.Text("", res.FONT_GAME, 22);
        this._lblFinalScore.setColor(cc.color(255, 215, 0));
        this._lblFinalScore.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblFinalScore.setPosition(this._W / 2, this._H / 2 - 30);
        this._lblFinalScore.setVisible(false);
        this.addChild(this._lblFinalScore, 20);

        // Nhãn nói việc mà NGƯỜI CHƠI TRÊN ĐIỆN THOẠI làm được. Bản gốc ghi
        // "[ Press ENTER to play again ]" — trên máy không bàn phím đó là một chỉ dẫn
        // bất khả thi, và vì đường chạm chưa hề tồn tại nên bảng GAME OVER thành ngõ
        // cụt: hết đường chơi lại, chỉ còn nút BACK. Phím ENTER vẫn chạy như cũ (xem
        // onEnter), chỉ là nó không còn là đường DUY NHẤT nữa nên không cần nhắc.
        this._lblRestart = new ccui.Text("TAP TO PLAY AGAIN", res.FONT_GAME, 16);
        this._lblRestart.setColor(cc.color(255, 215, 0));
        this._lblRestart.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblRestart.setPosition(this._W / 2, this._H / 2 - 80);
        this._lblRestart.setVisible(false);
        this.addChild(this._lblRestart, 20);

        // --- Game state ---
        this._keys            = {};
        this._particles       = [];
        this._scorePopups     = [];
        this._gameState       = 'playing';
        this._score           = 0;
        this._coins           = 0;
        this._lives           = 3;
        this._respawnTimer    = 0;
        this._cameraX         = 0;
        this._animTick        = 0;
        this._stage           = 0;
        this._stageTransition = 0;

        // Feel state
        this._coyoteFrames = 0;
        this._jumpBuffer   = 0;
        this._stompChain   = 0;

        // Victory screen state
        this._fireworks  = [];
        this._celebTick  = 0;

        // Touch button rects (canvas coords: top-left origin, y down)
        var btnSize = 80;
        var btnY    = this._H - btnSize - 20; // near bottom
        this._BTNS = {
            left:  { x: 20,                    y: btnY, w: btnSize, h: btnSize },
            right: { x: 20 + btnSize + 16,     y: btnY, w: btnSize, h: btnSize },
            jump:  { x: this._W - btnSize - 20, y: btnY, w: btnSize, h: btnSize }
        };
        this._activeTouches = {};
        this._btnLeft  = false;
        this._btnRight = false;
        this._btnJump  = false;

        this._player = this._createPlayer();
        this._buildLevel();
        this._setupInput();
        this._setupTouchInput();
        this.scheduleUpdate();

        SMSound.init();
        _addBackButton(this);
        return true;
    },

    // =========================================================
    //  RENDERING HELPERS  (canvas-coord → Cocos-coord)
    // =========================================================

    /**
     * Convert a canvas Y + height to Cocos Y (bottom-left origin).
     * For a rect: cocos_y = H - canvasY - rectH
     * For a point: cocos_y = H - canvasY
     */
    _cy: function (canvasY, h) {
        return this._H - canvasY - (h || 0);
    },

    /**
     * Parse CSS hex color (#RRGGBB) into cc.color.
     * alpha: 0.0-1.0 float (default 1.0)
     */
    _cc: function (hex, alpha) {
        var a = (alpha === undefined) ? 255 : Math.round(alpha * 255);
        hex = hex.replace('#', '');
        return cc.color(
            parseInt(hex.substr(0, 2), 16),
            parseInt(hex.substr(2, 2), 16),
            parseInt(hex.substr(4, 2), 16),
            a
        );
    },

    /**
     * Filled solid rect — canvas coordinates.
     * DrawNode.drawSolidRect expects bottom-left + top-right in Cocos coords.
     */
    _fr: function (x, y, w, h, color) {
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x, cy), cc.p(x + w, cy + h), color);
    },

    /**
     * Stroke rect approximated as 4 thin filled rects — canvas coordinates.
     */
    _sr: function (x, y, w, h, color, lw) {
        lw = lw || 1.5;
        var cy = this._cy(y, h);
        // top edge (in cocos: highest y)
        this._dn.drawSolidRect(cc.p(x,     cy + h - lw), cc.p(x + w, cy + h), color);
        // bottom edge
        this._dn.drawSolidRect(cc.p(x,     cy),          cc.p(x + w, cy + lw), color);
        // left edge
        this._dn.drawSolidRect(cc.p(x,     cy),          cc.p(x + lw, cy + h), color);
        // right edge
        this._dn.drawSolidRect(cc.p(x + w - lw, cy),    cc.p(x + w, cy + h), color);
    },

    /**
     * Filled circle — canvas coordinates.
     * cx/cy are the circle center in canvas space.
     */
    _fc: function (cx, cy, r, color) {
        this._dn.drawSolidCircle(cc.p(cx, this._H - cy), r, 0, 20, color);
    },

    // =========================================================
    //  INPUT
    // =========================================================
    _setupInput: function () {
        var self = this;
        var listener = cc.EventListener.create({
            event:       cc.EventListener.KEYBOARD,
            onKeyPressed:  function (keyCode) { self._keys[keyCode] = true;  },
            onKeyReleased: function (keyCode) { self._keys[keyCode] = false; }
        });
        cc.eventManager.addListener(listener, this);
    },

    _isLeft:  function () { return this._keys[37] || this._keys[65]  || this._btnLeft;  },
    _isRight: function () { return this._keys[39] || this._keys[68]  || this._btnRight; },
    _isJump:  function () { return this._keys[32] || this._keys[38] || this._keys[87] || this._btnJump; },

    // =========================================================
    //  TOUCH INPUT
    // =========================================================
    _setupTouchInput: function () {
        var self = this;
        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                // Bảng kết thúc (thua hoặc phá đảo) nuốt trọn cú chạm và biến nó thành
                // "chơi lại". Không lọc theo ô nút nào cả: cả màn hình lúc này là lớp
                // phủ đen, dưới nó không có gì để bấm, mà bắt người chơi tìm đúng một
                // vùng nhỏ thì lại đúng cái ngõ cụt vừa gỡ.
                //
                // Nút "< BACK" không bị cướp mất: nó nghe TOUCH_ONE_BY_ONE có
                // swallowTouches, mà listener kiểu đó được gọi TRƯỚC và cú chạm nó
                // nuốt sẽ bị gỡ khỏi danh sách truyền xuống đây.
                if (self._gameState === 'gameover' || self._gameState === 'win') {
                    self._replayFromOverlay();
                    return;
                }
                // Đang chờ quảng cáo: rơi vào khoảng không, đừng để cú chạm thứ hai
                // xin thêm một quảng cáo nữa (xem _replayFromOverlay).
                if (self._gameState === 'waitad' || self._replayWait) return;

                touches.forEach(function (t) {
                    var loc = t.getLocation();
                    self._onTouchDown(t.getID(), loc.x, self._H - loc.y);
                });
            },
            onTouchesMoved: function (touches) {
                // Chặn y như trên, và ở đây là chặn một thứ khó thấy hơn: ngón tay
                // trượt qua ô nút TRONG LÚC quảng cáo đang che màn sẽ bật cờ nút, còn
                // cú nhả tay thì rơi vào quảng cáo và không bao giờ về tới layer. Ván
                // mới bắt đầu với một nút bị giữ cứng — Mario tự chạy.
                if (self._gameState === 'gameover' || self._gameState === 'win' ||
                    self._gameState === 'waitad'   || self._replayWait) return;

                touches.forEach(function (t) {
                    var loc = t.getLocation();
                    self._onTouchDown(t.getID(), loc.x, self._H - loc.y);
                });
            },
            onTouchesEnded: function (touches) {
                touches.forEach(function (t) { self._onTouchUp(t.getID()); });
            },
            onTouchesCancelled: function (touches) {
                touches.forEach(function (t) { self._onTouchUp(t.getID()); });
            }
        });
        cc.eventManager.addListener(listener, this);
    },

    _inRect: function (cx, cy, r) {
        return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
    },

    _onTouchDown: function (id, cx, cy) {
        // Release previous assignment for this touch (finger moved)
        this._onTouchUp(id);
        var b = this._BTNS;
        var name = null;
        if      (this._inRect(cx, cy, b.left))  name = 'left';
        else if (this._inRect(cx, cy, b.right)) name = 'right';
        else if (this._inRect(cx, cy, b.jump))  name = 'jump';
        if (!name) return;
        this._activeTouches[id] = name;
        if (name === 'left')  this._btnLeft  = true;
        if (name === 'right') this._btnRight = true;
        if (name === 'jump')  this._btnJump  = true;
    },

    _onTouchUp: function (id) {
        var name = this._activeTouches[id];
        if (!name) return;
        delete this._activeTouches[id];
        // Only release if no other finger still holds the same button
        var held = false;
        for (var tid in this._activeTouches) {
            if (this._activeTouches[tid] === name) { held = true; break; }
        }
        if (!held) {
            if (name === 'left')  this._btnLeft  = false;
            if (name === 'right') this._btnRight = false;
            if (name === 'jump')  this._btnJump  = false;
        }
    },

    // =========================================================
    //  PLAYER
    // =========================================================
    _createPlayer: function () {
        return {
            x: 80, y: this._GROUND_Y - this.TILE,
            w: 28, h: 32,
            vx: 0, vy: 0,
            onGround: false,
            dead: false, deadTimer: 0,
            facing: 1,
            animFrame: 0, animTimer: 0,
            jumpHeld: false,
            invincible: 0
        };
    },

    // =========================================================
    //  PARTICLES
    // =========================================================
    _spawnParticle: function (x, y, color, txt) {
        // Nếu có chuỗi điểm, đẩy vào _scorePopups để vẽ dạng pixel-art số.
        // Bản cũ đẩy vào _particles với trường txt nhưng không vẽ được (JSB DrawNode
        // không có fillText). Bây giờ tách riêng để luôn hiển thị điểm.
        if (txt) {
            var c = (typeof color === 'string') ? this._cc(color) : color;
            if (!this._scorePopups) this._scorePopups = [];
            this._scorePopups.push({ x: x - 8, y: y, vy: -1.1, life: 55, maxLife: 55, str: txt, color: c });
            return;
        }
        this._particles.push({ x: x, y: y, vy: -2.5, life: 60, color: color, txt: null });
    },

    // Tạo burst hạt màu khi đạp đầu địch — juice bổ sung ngoài chỉ flat goomba.
    // chainIdx xác định màu (0=đỏ → 4=trắng) để phản ánh bậc chuỗi.
    _spawnStompBurst: function (x, y, chainIdx) {
        var col = SM_CHAIN_COLORS[Math.min(chainIdx, SM_CHAIN_COLORS.length - 1)];
        for (var i = 0; i < 8; i++) {
            var angle = (i / 8) * Math.PI * 2;
            var speed = 1.8 + Math.random() * 2.4;
            this._particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 0.8,
                life: 22, color: col,
                isStompBurst: true, w: 5, h: 5
            });
        }
    },

    _spawnBrickParticles: function (x, y) {
        for (var i = 0; i < 6; i++) {
            this._particles.push({
                x: x + Math.random() * 32, y: y,
                vx: (Math.random() - 0.5) * 5,
                vy: -Math.random() * 6 - 2,
                life: 40, color: '#CC3300', txt: null, isBrick: true,
                w: 8, h: 6
            });
        }
    },

    // =========================================================
    //  LEVEL BUILD  (reads from SM_STAGES[this._stage])
    // =========================================================
    _buildLevel: function () {
        var GROUND_Y = this._GROUND_Y;
        var TILE     = this.TILE;
        var self     = this;
        var cfg      = SM_STAGES[this._stage];

        this._platforms      = [];
        this._bricks         = [];
        this._questionBlocks = [];
        this._enemies        = [];
        this._coinItems      = [];
        this._pipes          = [];

        // --- PLATFORMS ---
        // cfg.platforms: [x, groundOffset, tileCount]
        cfg.platforms.forEach(function (d) {
            var py = GROUND_Y - d[1];
            for (var i = 0; i < d[2]; i++) {
                self._platforms.push({ x: d[0] + i * TILE, y: py, w: TILE, h: TILE });
            }
        });

        // --- BRICKS ---
        // cfg.bricks: [x, tileRowAboveGround, tileCount]
        cfg.bricks.forEach(function (d) {
            var by = GROUND_Y - d[1] * TILE;
            for (var i = 0; i < d[2]; i++) {
                self._bricks.push({ x: d[0] + i * TILE, y: by, w: TILE, h: TILE, broken: false, hitAnim: 0 });
            }
        });

        // --- QUESTION BLOCKS ---
        // cfg.questionBlocks: [x, tileRowAboveGround]
        cfg.questionBlocks.forEach(function (d) {
            var qy = GROUND_Y - d[1] * TILE;
            self._questionBlocks.push({ x: d[0], y: qy, w: TILE, h: TILE, used: false, hitAnim: 0 });
        });

        // --- PIPES ---
        // cfg.pipes: [x, heightAboveGround, w, h]
        cfg.pipes.forEach(function (d) {
            self._pipes.push({ x: d[0], y: GROUND_Y - d[1], w: d[2], h: d[3] });
        });

        // --- ENEMIES ---
        // cfg.enemies: [x, offsetAboveGround]
        cfg.enemies.forEach(function (d) {
            self._enemies.push({
                x: d[0], y: GROUND_Y - d[1],
                w: 28, h: 28,
                vx: -1.5, vy: 0,
                dead: false, deadTimer: 0,
                onGround: false,
                animFrame: 0, animTimer: 0
            });
        });

        // --- COINS ---
        // cfg.coins: [x, offsetAboveGround]
        cfg.coins.forEach(function (d) {
            self._coinItems.push({ x: d[0], y: GROUND_Y - d[1], w: 16, h: 16, collected: false, animY: 0, animDir: 1 });
        });

        // --- FLAG POLE (always at WORLD_WIDTH - 200) ---
        this._flagPole = {
            x:      this.WORLD_WIDTH - 200,
            y:      this._GROUND_Y - 240,
            poleH:  240, w: 8,
            flagW:  40,  flagH: 28,
            touched: false
        };
    },

    // =========================================================
    //  COLLISION HELPERS
    // =========================================================
    _rectOverlap: function (a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x &&
               a.y < b.y + b.h && a.y + a.h > b.y;
    },

    _resolveAABB: function (entity, tile) {
        var overlapX = Math.min(entity.x + entity.w, tile.x + tile.w) - Math.max(entity.x, tile.x);
        var overlapY = Math.min(entity.y + entity.h, tile.y + tile.h) - Math.max(entity.y, tile.y);
        if (overlapX <= 0 || overlapY <= 0) return null;
        if (overlapX < overlapY) {
            return entity.x < tile.x
                ? { side: 'right', overlap: overlapX }
                : { side: 'left',  overlap: overlapX };
        } else {
            return entity.y < tile.y
                ? { side: 'bottom', overlap: overlapY }
                : { side: 'top',    overlap: overlapY };
        }
    },

    _applyGravity: function (entity) {
        entity.vy += this.GRAVITY;
        if (entity.vy > this.MAX_FALL) entity.vy = this.MAX_FALL;
    },

    _getSolidTiles: function () {
        var solid = [];
        this._platforms.forEach(function (p) { solid.push(p); });
        this._bricks.forEach(function (b)    { if (!b.broken) solid.push(b); });
        this._questionBlocks.forEach(function (q) { solid.push(q); });
        this._pipes.forEach(function (p)     { solid.push(p); });
        return solid;
    },

    // =========================================================
    //  UPDATE PLAYER
    // =========================================================
    /** Dựng lại Mario ở đầu màn sau khi mất một mạng. */
    _respawnPlayer: function () {
        this._player            = this._createPlayer();
        this._player.invincible = 120;
        this._cameraX           = 0;
        this._particles         = [];
        this._scorePopups       = [];
        this._coyoteFrames      = 0;
        this._jumpBuffer        = 0;
        this._stompChain        = 0;
    },

    /**
     * Hết mạng cuối. Mời xem quảng cáo hồi sinh trước khi chốt ván.
     *
     * 'waitad' không khớp nhánh nào trong update nên màn hình tự đứng yên; lớp phủ
     * kết thúc cũng tắt, xem _updateHUD.
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "bỏ qua" của nó đi thẳng vào roundEnded — bấm NO trên popup hồi sinh là
     * quảng cáo bật lên NGAY, cắt ngang đúng lúc người chơi đang chờ xem mình được
     * bao nhiêu điểm. Tệ hơn: cú chiếu đó đóng dấu mốc cho van giãn cách 60 giây bên
     * Java (minAdIntervalSeconds, đo bằng elapsedRealtime — lần chiếu ĐẦU khoá mọi
     * lần xin trong một phút sau đó), nên đến lúc người chơi CHỦ ĐỘNG bấm TAP TO PLAY
     * AGAIN — nhịp chuyển tự nhiên, chỗ duy nhất họ đang chờ sẵn — thì không còn gì
     * để chiếu. Cả ván giờ chỉ còn MỘT cú chiếu, nằm ở _replayFromOverlay.
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà
     * giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. KHÔNG chép
     * phần đếm suất hồi sinh sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup,
     * bấm WATCH sẽ không có gì chiếu.
     */
    _askRevive: function () {
        var self = this;
        this._gameState = 'waitad';

        var onRevive = function () {
            self._lives = 1;
            self._gameState = 'playing';
            self._respawnPlayer();
        };
        var onEnd = function () {
            self._gameState = 'gameover';
            SMSound.gameOver();
        };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    _updatePlayer: function () {
        var p       = this._player;
        var W       = this._W;
        var H       = this._H;
        var GROUND_Y = this._GROUND_Y;

        if (p.dead) {
            p.deadTimer++;
            if (this._respawnTimer === 0) {
                p.vy += this.GRAVITY;
                p.y  += p.vy;
            }
            if (p.y > H + 50 && this._respawnTimer === 0) {
                this._respawnTimer = 1;
            }
            if (this._respawnTimer > 0) {
                this._respawnTimer++;
                if (this._respawnTimer >= 60) {
                    this._respawnTimer = 0;
                    this._lives--;
                    if (this._lives <= 0) this._askRevive();
                    else                  this._respawnPlayer();
                }
            }
            return;
        }

        if (p.invincible > 0) p.invincible--;

        var left  = this._isLeft();
        var right = this._isRight();
        var jump  = this._isJump();

        // --- Gia tốc ngang với momentum ---
        // Lerp đến tốc độ mục tiêu thay vì gán ngay. Trên không khí ít điều khiển hơn.
        var targetVx = 0;
        if      (left)  { targetVx = -this.PLAYER_SPEED; p.facing = -1; }
        else if (right) { targetVx =  this.PLAYER_SPEED; p.facing =  1; }

        if (targetVx !== 0) {
            var accel = p.onGround ? this.SM_ACCEL : this.SM_AIR_ACCEL;
            p.vx += (targetVx - p.vx) * accel;
        } else {
            var decel = p.onGround ? this.SM_DECEL : this.SM_AIR_DECEL;
            p.vx *= decel;
            if (Math.abs(p.vx) < 0.15) p.vx = 0;
        }

        // --- Đệm lệnh nhảy (jump buffer) ---
        // Người chơi ấn nhảy ngay trước khi chạm đất thường bị miss. Buffer nhớ lệnh
        // SM_JUMPBUF frame, kích hoạt ngay khi điều kiện nhảy thoả.
        if (jump && !p.jumpHeld) this._jumpBuffer = this.SM_JUMPBUF;
        if (!jump) p.jumpHeld = false;
        if (this._jumpBuffer > 0) this._jumpBuffer--;

        // --- Coyote time + jump buffer: điều kiện kích hoạt nhảy ---
        // canJump = đang đứng trên mặt ĐỀU có trong coyote window SAU KHI bước ra mép.
        var canJump = p.onGround || this._coyoteFrames > 0;
        if (this._jumpBuffer > 0 && canJump && !p.jumpHeld) {
            p.vy          = this.JUMP_FORCE;
            p.onGround    = false;
            p.jumpHeld    = true;
            this._jumpBuffer   = 0;
            this._coyoteFrames = 0;
            SMSound.jump();
        }

        // --- Nhảy cao thấp theo thời gian giữ nút ---
        // Thả nút khi đang lên → thêm lực kéo xuống → nhảy thấp (tap = hop, giữ = full jump).
        // SM_JUMPCUT_G = 0.72 → tổng decel lên = 0.55+0.72 = 1.27, xuống vẫn = 0.55.
        if (!jump && p.vy < 0) {
            p.vy += this.SM_JUMPCUT_G;
        }

        this._applyGravity(p);

        // Move X
        p.x += p.vx;
        p.x  = Math.max(0, p.x);

        var wasOnGround = p.onGround;  // lưu trước khi reset cho coyote detection

        var solids = this._getSolidTiles();
        var i, tile, res;
        for (i = 0; i < solids.length; i++) {
            tile = solids[i];
            if (this._rectOverlap(p, tile)) {
                res = this._resolveAABB(p, tile);
                if (res && (res.side === 'left' || res.side === 'right')) {
                    if (res.side === 'right') p.x -= res.overlap;
                    else                      p.x += res.overlap;
                    p.vx = 0;
                }
            }
        }

        // Move Y
        p.y      += p.vy;
        p.onGround = false;

        for (i = 0; i < solids.length; i++) {
            tile = solids[i];
            if (this._rectOverlap(p, tile)) {
                res = this._resolveAABB(p, tile);
                if (res && (res.side === 'top' || res.side === 'bottom')) {
                    if (res.side === 'bottom') {
                        p.y -= res.overlap;
                        if (p.vy > 0) { p.vy = 0; p.onGround = true; }
                    } else {
                        p.y += res.overlap;
                        p.vy = 1;
                        this._hitBlockFromBelow(tile);
                    }
                }
            }
        }

        if (p.y + p.h >= GROUND_Y) {
            p.y = GROUND_Y - p.h;
            p.vy = 0;
            p.onGround = true;
        }

        // --- Cuyote timer update ---
        // Khi vừa bước ra khỏi mép (wasOnGround && !onGround, chưa nhảy): bật đếm ngược.
        // Khi chạm đất: xoá timer VÀ reset chuỗi đạp đầu địch.
        if (p.onGround) {
            this._coyoteFrames = 0;
            this._stompChain   = 0;  // chuỗi vỡ khi đáp xuống đất
        } else if (wasOnGround && !p.jumpHeld) {
            if (this._coyoteFrames === 0) this._coyoteFrames = this.SM_COYOTE;
        } else {
            if (this._coyoteFrames > 0) this._coyoteFrames--;
        }

        if (p.y > H + 50) this._killPlayer();

        p.animTimer++;
        if (p.animTimer > 8) { p.animFrame = (p.animFrame + 1) % 4; p.animTimer = 0; }

        // --- Camera lerp: cuộn mượt về phía trước, không bao giờ giật ngược ---
        // forwardTarget: target phải ≥ vị trí hiện tại (camera 1 chiều).
        // Lerp SM_CAM_LERP=0.10 → mất ~10 frame để bắt kịp đột biến tốc độ player.
        var targetCam     = p.x - W * 0.35;
        var forwardTarget = Math.max(this._cameraX, targetCam);
        forwardTarget     = Math.min(forwardTarget, this.WORLD_WIDTH - W);
        forwardTarget     = Math.max(0, forwardTarget);
        this._cameraX    += (forwardTarget - this._cameraX) * this.SM_CAM_LERP;

        // Flag pole touch
        var fp       = this._flagPole;
        var flagRect = { x: fp.x - 20, y: fp.y, w: fp.w + 60, h: fp.poleH };
        if (!fp.touched && this._rectOverlap(p, flagRect)) {
            fp.touched = true;
            this._score += 500;
            if (this._stage < 9) {
                // More stages remain – show stage-clear screen then advance
                this._stageTransition = 180; // 3 seconds at 60fps
                this._gameState = 'stageclear';
                SMSound.stageClear();
            } else {
                // Final stage cleared – game complete
                this._gameState = 'win';
                this._celebTick = 0;
                this._fireworks = [];
                SMSound.victory();
            }
        }
    },

    _hitBlockFromBelow: function (tile) {
        var i, brick = null;
        for (i = 0; i < this._bricks.length; i++) {
            if (this._bricks[i] === tile && !this._bricks[i].broken) {
                brick = this._bricks[i]; break;
            }
        }
        if (brick) {
            this._spawnBrickParticles(brick.x - this._cameraX, brick.y);
            brick.broken = true;
            this._score += 10;
            SMSound.brick();
            return;
        }
        var qBlock = null;
        for (i = 0; i < this._questionBlocks.length; i++) {
            if (this._questionBlocks[i] === tile && !this._questionBlocks[i].used) {
                qBlock = this._questionBlocks[i]; break;
            }
        }
        if (qBlock) {
            qBlock.used    = true;
            qBlock.hitAnim = 10;
            // coin-pop particle (txt only – rendered as nothing, but kept for score logic)
            this._particles.push({
                x: qBlock.x + qBlock.w / 2 - 8,
                y: qBlock.y - this.TILE - 8,
                vy: -5, life: 50,
                color: '#FFD700', txt: '+100',
                isCoinPop: true
            });
            this._coins++;
            this._score += 100;
            SMSound.coin();
        }
    },

    _killPlayer: function () {
        var p = this._player;
        if (p.invincible > 0 || p.dead) return;
        p.dead     = true;
        p.deadTimer = 0;
        p.vx       = 0;
        p.vy       = -7;
        SMSound.die();
    },

    // =========================================================
    //  UPDATE ENEMIES
    // =========================================================
    _updateEnemies: function () {
        var self     = this;
        var solids   = this._getSolidTiles();
        var GROUND_Y = this._GROUND_Y;
        var p        = this._player;

        this._enemies.forEach(function (en) {
            if (en.dead) { en.deadTimer++; return; }

            self._applyGravity(en);
            en.x += en.vx;

            var hitWallX = false, i, tile, res;
            for (i = 0; i < solids.length; i++) {
                tile = solids[i];
                if (self._rectOverlap(en, tile)) {
                    res = self._resolveAABB(en, tile);
                    if (res && (res.side === 'left' || res.side === 'right')) {
                        if (res.side === 'right') en.x -= res.overlap;
                        else                      en.x += res.overlap;
                        hitWallX = true;
                    }
                }
            }
            if (hitWallX) en.vx *= -1;

            if (en.x < 0) { en.x = 0; en.vx = Math.abs(en.vx); }
            if (en.x + en.w > self.WORLD_WIDTH) { en.x = self.WORLD_WIDTH - en.w; en.vx = -Math.abs(en.vx); }

            en.y     += en.vy;
            en.onGround = false;
            for (i = 0; i < solids.length; i++) {
                tile = solids[i];
                if (self._rectOverlap(en, tile)) {
                    res = self._resolveAABB(en, tile);
                    if (res && (res.side === 'top' || res.side === 'bottom')) {
                        if (res.side === 'bottom') {
                            en.y -= res.overlap;
                            if (en.vy > 0) { en.vy = 0; en.onGround = true; }
                        } else { en.y += res.overlap; en.vy = 1; }
                    }
                }
            }

            if (en.y + en.h >= GROUND_Y) {
                en.y = GROUND_Y - en.h;
                en.vy = 0;
                en.onGround = true;
            }

            // Edge detection – turn around before walking off ledge
            if (en.onGround) {
                var checkX = en.vx > 0 ? en.x + en.w + 2 : en.x - 2;
                var checkY = en.y + en.h + 4;
                var hasGround = checkY >= GROUND_Y;
                if (!hasGround) {
                    for (i = 0; i < solids.length; i++) {
                        tile = solids[i];
                        if (checkX >= tile.x && checkX <= tile.x + tile.w &&
                            checkY >= tile.y && checkY <= tile.y + tile.h) {
                            hasGround = true; break;
                        }
                    }
                }
                if (!hasGround) en.vx *= -1;
            }

            en.animTimer++;
            if (en.animTimer > 12) { en.animFrame = (en.animFrame + 1) % 2; en.animTimer = 0; }

            // Player collision
            if (!p.dead && p.invincible <= 0 && self._rectOverlap(p, en)) {
                if (p.y + p.h <= en.y + 6 + 10 && p.vy >= 0) {
                    en.dead = true; en.deadTimer = 0;

                    // Chuỗi đạp đầu địch: mỗi lần không chạm đất giữa các stomp
                    // thì điểm tăng lũy tiến (200→400→800→1600→3200).
                    var chainIdx = Math.min(self._stompChain, self.SM_CHAIN_SCORES.length - 1);
                    var pts = self.SM_CHAIN_SCORES[chainIdx];
                    self._stompChain++;
                    self._score += pts;

                    // Bounce cao hơn một chút ở chain cao để dễ tiếp tục chuỗi
                    p.vy = self._stompChain > 2 ? -8.5 : -7;

                    var sx = en.x - self._cameraX + en.w / 2;
                    self._spawnParticle(sx, en.y - 14, SM_CHAIN_COLORS[chainIdx], '+' + pts);
                    self._spawnStompBurst(sx, en.y + en.h / 2, chainIdx);
                    SMSound.stomp();
                } else {
                    self._killPlayer();
                }
            }
        });

        this._enemies = this._enemies.filter(function (en) {
            return !(en.dead && en.deadTimer > 40);
        });
    },

    // =========================================================
    //  UPDATE COINS
    // =========================================================
    _updateCoins: function () {
        var self = this;
        var p    = this._player;
        this._coinItems.forEach(function (c) {
            if (c.collected) return;
            c.animY += c.animDir * 0.5;
            if (Math.abs(c.animY) > 4) c.animDir *= -1;
            var coinRect = { x: c.x, y: c.y + c.animY, w: c.w, h: c.h };
            if (!p.dead && self._rectOverlap(p, coinRect)) {
                c.collected = true;
                var prevCoinMilestone = Math.floor(self._coins / self.SM_COINS_LIFE);
                self._coins++;
                self._score += 100;
                var cx2 = c.x - self._cameraX + c.w / 2;
                self._spawnParticle(cx2, c.y - 8, cc.color(255, 215, 0), '+100');
                SMSound.coin();

                // Extra life khi đạt mỗi 100 xu
                if (Math.floor(self._coins / self.SM_COINS_LIFE) > prevCoinMilestone) {
                    self._lives++;
                    self._spawnParticle(cx2, c.y - 28, cc.color(100, 255, 100), '1UP');
                    SMSound.oneUp();
                }
            }
        });
    },

    // =========================================================
    //  UPDATE PARTICLES
    // =========================================================
    _updateParticles: function () {
        this._particles.forEach(function (p) {
            p.y  += p.vy;
            if (p.isBrick)       { p.x += p.vx; p.vy += 0.40; }  // vảnh gạch vỡ rơi xuống
            if (p.isStompBurst)  { p.x += p.vx; p.vy += 0.22; }  // nổ đạp đầu địch
            p.life--;
        });
        this._particles = this._particles.filter(function (p) { return p.life > 0; });

        // Score popups trôi lên và mờ dần
        if (this._scorePopups) {
            this._scorePopups.forEach(function (p) { p.y += p.vy; p.life--; });
            this._scorePopups = this._scorePopups.filter(function (p) { return p.life > 0; });
        }
    },

    // =========================================================
    //  MAIN UPDATE LOOP
    // =========================================================
    update: function (dt) {
        this._animTick++;

        if (this._gameState === 'playing') {
            this._updatePlayer();
            this._updateEnemies();
            this._updateCoins();
            this._updateParticles();
        } else if (this._gameState === 'stageclear') {
            // Countdown then load next stage
            this._stageTransition--;
            if (this._stageTransition <= 0) {
                this._stage++;
                this._cameraX      = 0;
                this._particles    = [];
                this._scorePopups  = [];
                this._coyoteFrames = 0;
                this._jumpBuffer   = 0;
                this._stompChain   = 0;
                this._player       = this._createPlayer();
                this._buildLevel();
                this._gameState = 'playing';
            }
        } else if (this._gameState === 'win') {
            this._updateVictory();
        }

        // Redraw everything via DrawNode each frame
        this._dn.clear();
        this._drawAll();
        this._updateUI();
    },

    // =========================================================
    //  UI UPDATE  (LabelTTF + LayerColor overlay)
    // =========================================================
    _updateUI: function () {
        var worldNum = this._stage + 1;
        this._lblScore.setString("SCORE: " + this._score);
        this._lblCoins.setString("COINS: " + this._coins);
        this._lblLives.setString("LIVES: " + this._lives);
        this._lblStage.setString("WORLD " + worldNum + "-1");

        var isWin        = (this._gameState === 'win');
        var isStageClear = (this._gameState === 'stageclear');
        var isGameOver   = (this._gameState === 'gameover');
        // Liệt kê thẳng ba trạng thái thay vì "khác playing": còn trạng thái 'waitad'
        // (đang chờ quảng cáo hồi sinh), lúc đó lớp phủ phải TẮT để nhường chỗ cho
        // popup, và mấy nhãn dưới đây cũng không có nội dung nào đúng để hiện.
        var isOver       = (isWin || isStageClear || isGameOver);

        this._overlayBg.setVisible(isOver);
        this._lblTitle.setVisible(isOver);
        this._lblSub.setVisible(isOver);
        this._lblFinalScore.setVisible(isOver);
        // Hide restart prompt during stage-clear transition
        this._lblRestart.setVisible(isGameOver || isWin);

        if (isStageClear) {
            this._lblTitle.setString("STAGE CLEAR!");
            this._lblTitle.setColor(cc.color(255, 215, 0));
            var nextStage = SM_STAGES[this._stage + 1];
            var nextName  = nextStage ? nextStage.name : "";
            this._lblSub.setString("Next: " + nextName);
            this._lblFinalScore.setString("Score: " + this._score);
        } else if (isWin) {
            // Rainbow color cycling for title label
            var rainbowColors = [
                cc.color(255, 80,  80),
                cc.color(255, 165, 0),
                cc.color(255, 255, 0),
                cc.color(80,  255, 80),
                cc.color(80,  200, 255),
                cc.color(200, 80,  255)
            ];
            var rainbowIdx = Math.floor(this._celebTick / 8) % rainbowColors.length;
            this._lblTitle.setString("*** CONGRATULATIONS ***");
            this._lblTitle.setColor(rainbowColors[rainbowIdx]);
            this._lblSub.setString("You completed all 10 worlds!");
            this._lblFinalScore.setString(
                "Final Score: " + this._score + "  |  Coins: " + this._coins
            );
        } else if (isGameOver) {
            this._lblTitle.setString("GAME OVER");
            this._lblTitle.setColor(cc.color(255, 68, 68));
            this._lblSub.setString("Out of lives!");
            this._lblFinalScore.setString("Final Score: " + this._score);
        }
    },

    // =========================================================
    //  DRAW DISPATCH
    // =========================================================
    _drawAll: function () {
        this._drawBackground();
        this._drawPlatforms();
        this._drawPipes();
        this._drawBricks();
        this._drawQuestionBlocks();
        this._drawFlagPole();
        this._drawCoins();
        this._drawEnemies();
        this._drawPlayer();
        this._drawParticles();
        this._drawController();
        // Victory-specific overlays (drawn on top of everything else)
        if (this._gameState === 'win') {
            this._drawTrophy();
            this._drawFireworks();
        }
    },

    // =========================================================
    //  DRAW: BACKGROUND  (reads colors from current stage config)
    // =========================================================
    _drawBackground: function () {
        var W   = this._W;
        var H   = this._H;
        var cfg = SM_STAGES[this._stage];

        // Sky – two-tone vertical split
        this._fr(0, 0,       W, H * 0.55, cfg.skyTopC);
        this._fr(0, H * 0.55, W, H * 0.45, cfg.skyBotC);

        // Clouds (parallax scroll at 30% camera speed) — only when showClouds is true
        if (cfg.showClouds) {
            var cloudColor  = cfg.cloudC;
            var cloudOffsets = [0, 600, 1200, 1800, 2400, 3000, 3600, 4200, 4800];
            var self = this;
            cloudOffsets.forEach(function (ox) {
                var cx = ((ox - self._cameraX * 0.3) % (self.WORLD_WIDTH + 200)) - 100;
                self._drawCloud(cx, 60,  cloudColor);
                self._drawCloud(cx + 300, 100, cloudColor);
            });
        }

        // Ground strip
        var GROUND_Y = this._GROUND_Y;
        var TILE     = this.TILE;
        var grassC   = cfg.grassC;
        var dirtC    = cfg.dirtC;
        var borderC  = cfg.groundBorderC;

        for (var tx = Math.floor(this._cameraX / TILE) - 1;
             tx < (this._cameraX + W) / TILE + 1; tx++) {
            var sx = tx * TILE - this._cameraX;
            // Grass top strip
            this._fr(sx, GROUND_Y,      TILE, 10,              grassC);
            // Dirt body
            this._fr(sx, GROUND_Y + 10, TILE, H - GROUND_Y - 10, dirtC);
            // Tile border
            this._sr(sx, GROUND_Y,      TILE, H - GROUND_Y,    borderC, 0.5);
        }
    },

    // Draw a cloud using 3 filled circles (canvas coords, y increases downward)
    _drawCloud: function (x, y, color) {
        // Left puff
        this._fc(x + 30, y + 15, 20, color);
        // Middle large puff
        this._fc(x + 55, y + 8,  28, color);
        // Right puff
        this._fc(x + 85, y + 15, 20, color);
        // Base rectangle to fill gap between circles
        this._fr(x + 10, y + 15, 95, 15, color);
    },

    // =========================================================
    //  DRAW: PLATFORMS  (reads colors from current stage config)
    // =========================================================
    _drawPlatforms: function () {
        var W    = this._W;
        var cfg  = SM_STAGES[this._stage];
        var self = this;
        this._platforms.forEach(function (p) {
            var sx = p.x - self._cameraX;
            if (sx > W + 10 || sx + p.w < -10) return;

            // Body
            self._fr(sx, p.y, p.w, p.h, cfg.platformC);
            // Top highlight
            self._fr(sx, p.y, p.w, 8,   cfg.platformTopC);
            // Bottom shadow strip
            self._fr(sx, p.y + p.h - 4, p.w, 4, cfg.platformBotC);
            // Border
            self._sr(sx, p.y, p.w, p.h, cfg.platformBotC, 1);
        });
    },

    // =========================================================
    //  DRAW: BRICKS
    // =========================================================
    _drawBricks: function () {
        var W    = this._W;
        var self = this;
        this._bricks.forEach(function (b) {
            if (b.broken) return;
            var sx = b.x - self._cameraX;
            if (sx > W + 10 || sx + b.w < -10) return;

            var dy = b.hitAnim > 0 ? -Math.sin(b.hitAnim * 0.5) * 4 : 0;
            if (b.hitAnim > 0) b.hitAnim--;

            var by = b.y + dy;
            // Base brick color
            self._fr(sx, by, b.w, b.h, cc.color(204, 51, 0));
            // Mortar highlights
            self._fr(sx + 2,             by + 2,            b.w / 2 - 3, b.h / 2 - 3, cc.color(255, 85, 51));
            self._fr(sx + b.w / 2 + 1,  by + b.h / 2 + 1,  b.w / 2 - 3, b.h / 2 - 3, cc.color(255, 85, 51));
            // Outline
            self._sr(sx, by, b.w, b.h, cc.color(153, 17, 0), 1.5);
        });
    },

    // =========================================================
    //  DRAW: QUESTION BLOCKS
    // =========================================================
    _drawQuestionBlocks: function () {
        var W         = this._W;
        var self      = this;
        var t = self._animTick / 10;

        this._questionBlocks.forEach(function (q) {
            var sx = q.x - self._cameraX;
            if (sx > W + 10 || sx + q.w < -10) return;

            var dy = q.hitAnim > 0 ? -Math.sin(q.hitAnim * 0.6) * 5 : 0;
            if (q.hitAnim > 0) q.hitAnim--;

            if (q.used) {
                // Exhausted block – grey
                self._fr(sx, q.y + dy, q.w, q.h, cc.color(136, 136, 136));
                self._sr(sx, q.y + dy, q.w, q.h, cc.color(85,  85,  85),  1.5);
            } else {
                var bounce = Math.sin(t + q.x * 0.01) * 2;
                var qy     = q.y + dy + bounce;
                // Gold body
                self._fr(sx, qy, q.w, q.h, cc.color(255, 215, 0));
                // Orange stripe top
                self._fr(sx + 2, qy + 2,          q.w - 4, 3, cc.color(255, 165, 0));
                // Orange stripe bottom
                self._fr(sx + 2, qy + q.h - 5,    q.w - 4, 3, cc.color(255, 165, 0));
                // Outline
                self._sr(sx, qy, q.w, q.h, cc.color(204, 136, 0), 1.5);
                // "?" mark approximation
                var mx = sx + q.w / 2;
                var my = qy + 6;
                self._fr(mx - 4, my,     8, 4, cc.color(255, 255, 255));
                self._fr(mx,     my + 4, 4, 4, cc.color(255, 255, 255));
                self._fr(mx - 1, my + 11, 3, 3, cc.color(255, 255, 255));
            }
        });
    },

    // =========================================================
    //  DRAW: PIPES
    // =========================================================
    _drawPipes: function () {
        var W    = this._W;
        var self = this;
        this._pipes.forEach(function (p) {
            var sx = p.x - self._cameraX;
            if (sx > W + 10 || sx + p.w < -10) return;

            // Pipe shaft – dark green base
            self._fr(sx + 4, p.y + 16, p.w - 8, p.h - 16, cc.color(26, 122, 26));
            // Shaft highlight strip
            self._fr(sx + 6, p.y + 18, 6,       p.h - 20, cc.color(77, 175, 80));
            // Pipe cap – slightly wider and lighter
            self._fr(sx,     p.y,      p.w,     16,        cc.color(26, 122, 26));
            // Cap highlight strip
            self._fr(sx + 2, p.y + 2,  4,       12,        cc.color(93, 191, 93));
            // Shaft outline
            self._sr(sx + 4, p.y + 16, p.w - 8, p.h - 16, cc.color(13, 77, 13), 1.5);
            // Cap outline
            self._sr(sx,     p.y,      p.w,     16,        cc.color(13, 77, 13), 1.5);
        });
    },

    // =========================================================
    //  DRAW: FLAG POLE
    // =========================================================
    _drawFlagPole: function () {
        var W  = this._W;
        var fp = this._flagPole;
        var sx = fp.x - this._cameraX;
        if (sx > W + 10 || sx < -60) return;

        // Pole shaft
        this._fr(sx, fp.y, fp.w, fp.poleH, cc.color(153, 153, 153));
        // Gold ball on top (approximated as small rect)
        this._fr(sx - 3, fp.y - 6, fp.w + 6, 8, cc.color(255, 215, 0));
        // Flag body – green
        this._fr(sx + fp.w, fp.y + 4,  fp.flagW,     fp.flagH, cc.color(0, 170, 0));
        // Flag highlight strip
        this._fr(sx + fp.w, fp.y + 4,  fp.flagW,     8,        cc.color(0, 204, 0));
        // Base block
        this._fr(sx - 8, this._GROUND_Y, 24, 16, cc.color(119, 119, 119));
    },

    // =========================================================
    //  DRAW: COINS
    // =========================================================
    _drawCoins: function () {
        var W    = this._W;
        var self = this;
        var t = self._animTick / 15;

        this._coinItems.forEach(function (c) {
            if (c.collected) return;
            var sx = c.x - self._cameraX;
            if (sx > W + 10 || sx + c.w < -10) return;

            var sy    = c.y + c.animY;
            var scaleX = Math.abs(Math.cos(t + c.x * 0.05));
            var halfW  = Math.max(1, (c.w / 2) * scaleX);
            var cx     = sx + c.w / 2;

            // Outer gold circle (approximated as rect with scaled width)
            self._fr(cx - halfW, sy,          halfW * 2, c.h, cc.color(255, 215, 0));
            // Inner lighter circle
            var iHalfW = Math.max(0, halfW - 3);
            if (iHalfW > 0)
                self._fr(cx - iHalfW, sy + 2, iHalfW * 2, c.h - 4, cc.color(255, 228, 77));
        });
    },

    // =========================================================
    //  DRAW: ENEMIES  (Goomba-style)
    // =========================================================
    _drawEnemies: function () {
        var W    = this._W;
        var self = this;
        this._enemies.forEach(function (en) {
            var sx = en.x - self._cameraX;
            if (sx > W + 10 || sx + en.w < -10) return;

            if (en.dead) {
                // Squished flat – fades out
                var alpha = 1 - en.deadTimer / 40;
                var ac    = Math.round(alpha * 255);
                self._fr(sx,     en.y + en.h - 8, en.w,     8, cc.color(139, 69, 19,  ac));
                self._fr(sx + 4, en.y + en.h - 7, 5,        3, cc.color(0,   0,  0,   ac));
                self._fr(sx + en.w - 9, en.y + en.h - 7, 5, 3, cc.color(0,   0,  0,   ac));
                return;
            }

            var legOffset = (en.animFrame === 0) ? 3 : -3;
            var legC      = cc.color(92, 40, 0);

            self._fr(sx + 4,           en.y + en.h - 6,             8, 6, legC);
            self._fr(sx + en.w - 12,   en.y + en.h - 6 - legOffset, 8, 6, legC);

            self._fr(sx,     en.y + 4, en.w, en.h - 8, cc.color(160, 82, 45));
            self._fr(sx + 2, en.y + en.h - 12, en.w - 4, 8, cc.color(0, 0, 0, 38));
            self._sr(sx,     en.y + 4, en.w, en.h - 8, cc.color(92, 40, 0), 1);

            self._fr(sx + 4,          en.y + 8, 10, 3, cc.color(44, 16, 0));
            self._fr(sx + en.w - 14,  en.y + 8, 10, 3, cc.color(44, 16, 0));
            self._fr(sx + 4,          en.y + 10, 10, 7, cc.color(255, 255, 255));
            self._fr(sx + en.w - 14,  en.y + 10, 10, 7, cc.color(255, 255, 255));
            self._fr(sx + 7,          en.y + 12, 5, 5, cc.color(0, 0, 0));
            self._fr(sx + en.w - 12,  en.y + 12, 5, 5, cc.color(0, 0, 0));
            self._fr(sx + 5,          en.y + en.h - 13, 5, 4, cc.color(255, 255, 255));
            self._fr(sx + en.w - 10,  en.y + en.h - 13, 5, 4, cc.color(255, 255, 255));
        });
    },

    // =========================================================
    //  DRAW: PLAYER  (Mario-style)
    // =========================================================
    _drawPlayer: function () {
        var p = this._player;
        // Invincibility blink – skip drawing on every other 4-frame interval
        if (p.invincible > 0 && Math.floor(p.invincible / 4) % 2 === 0) return;

        var sx  = p.x - this._cameraX;
        var sy  = p.y;
        var f   = p.facing;  // 1 = right, -1 = left

        var flip = (f === -1);
        var pw   = p.w;

        var px = function (localX) {
            return flip ? sx + (pw - localX) : sx + localX;
        };
        var pr = function (localX, w) {
            return flip ? sx + (pw - localX - w) : sx + localX;
        };

        // --- LEGS / SHOES ---
        var shoeC = cc.color(204, 0, 0);
        if (p.onGround && Math.abs(p.vx) > 0.5) {
            var legA = Math.sin(p.animFrame * Math.PI / 2) * 4;
            this._fr(pr(4,    8), sy + p.h - 8,         8, 8, shoeC);
            this._fr(pr(pw-12,8), sy + p.h - 8 - legA,  8, 8, shoeC);
        } else {
            this._fr(pr(4,    8), sy + p.h - 8, 8, 8, shoeC);
            this._fr(pr(pw-12,8), sy + p.h - 8, 8, 8, shoeC);
        }

        // --- BODY (red shirt) ---
        this._fr(sx + 2, sy + 12, pw - 4, p.h - 16, cc.color(204, 0, 0));

        // --- OVERALLS (blue) ---
        this._fr(sx + 3, sy + 18, pw - 6, p.h - 24, cc.color(30, 144, 255));

        // --- FACE (skin) ---
        this._fr(sx + 2, sy + 2, pw - 4, 16, cc.color(255, 204, 153));
        this._sr(sx + 2, sy + 2, pw - 4, 16, cc.color(204, 153, 102), 1);

        // --- HAT (red cap) ---
        this._fr(sx + 4, sy,     pw - 8, 8,  cc.color(204, 0, 0));
        this._fr(sx,     sy + 6, pw,     6,  cc.color(204, 0, 0));

        // --- EYE ---
        this._fr(pr(pw - 12, 5), sy + 6, 5, 4, cc.color(51, 51, 51));

        // --- MOUSTACHE ---
        this._fr(sx + 6, sy + 13, pw - 8, 3, cc.color(139, 69, 19));
    },

    // =========================================================
    //  DRAW: PIXEL-ART POPUP STRING
    //  Vẽ chuỗi ký tự theo bảng SM_GLYPHS với pixel size 2×2.
    //  Không dùng fillText (cấm bởi ràng buộc JSB) — chỉ dùng _fr.
    // =========================================================
    _drawPopupStr: function (str, x, y, color) {
        var PS  = 2;   // cạnh mỗi pixel (px)
        var GAP = 1;   // khoảng cách giữa ký tự (pixel units)
        var dx  = 0;
        for (var ci = 0; ci < str.length; ci++) {
            var glyph = SM_GLYPHS[str[ci]];
            if (!glyph) { dx += (3 + GAP) * PS; continue; }
            for (var row = 0; row < 5; row++) {
                for (var col = 0; col < 3; col++) {
                    if (glyph[row * 3 + col]) {
                        this._fr(x + dx + col * PS, y + row * PS, PS, PS, color);
                    }
                }
            }
            dx += (3 + GAP) * PS;
        }
    },

    // =========================================================
    //  DRAW: PARTICLES  (brick fragments, stomp burst, score popups)
    // =========================================================
    _drawParticles: function () {
        var self = this;
        this._particles.forEach(function (p) {
            if (p.isBrick) {
                var alpha = Math.max(0, p.life / 40);
                var ac    = Math.round(alpha * 255);
                self._fr(p.x, p.y, p.w || 8, p.h || 6, cc.color(204, 51, 0, ac));
            }
            if (p.isStompBurst) {
                var a2  = Math.max(0, p.life / 22);
                var ac2 = Math.round(a2 * 255);
                var bc  = cc.color(p.color.r, p.color.g, p.color.b, ac2);
                self._fr(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, bc);
            }
        });

        // Score popups: số nổi lên từ vị trí sự kiện (vẽ sau để nằm trên hạt)
        if (this._scorePopups) {
            this._scorePopups.forEach(function (p) {
                var alpha = Math.max(0, p.life / p.maxLife);
                var ac    = Math.round(alpha * 255);
                var c     = cc.color(p.color.r, p.color.g, p.color.b, ac);
                self._drawPopupStr(p.str, Math.round(p.x), Math.round(p.y), c);
            });
        }
    },

    // =========================================================
    //  DRAW: TOUCH CONTROLLER
    // =========================================================
    _drawController: function () {
        var b     = this._BTNS;

        var self  = this;
        var drawBtn = function (rect, pressed, drawIcon) {
            var fillA  = pressed ? 200 : 100;
            var rimC   = cc.color(255, 255, 255, pressed ? 220 : 140);
            var fillC  = cc.color(255, 255, 255, fillA);

            self._fr(rect.x,     rect.y,     rect.w, rect.h, cc.color(0, 0, 0, pressed ? 120 : 60));
            self._sr(rect.x,     rect.y,     rect.w, rect.h, rimC, 3);
            drawIcon(rect.x, rect.y, rect.w, rect.h, fillC);
        };

        // Left arrow icon ( left )
        drawBtn(b.left, this._btnLeft, function (rx, ry, rw, rh, c) {
            var cx = rx + rw / 2;
            var cy = ry + rh / 2;
            self._fr(cx + 4,  cy - 12, 8, 24, c);
            self._fr(cx - 4,  cy - 8,  8, 16, c);
            self._fr(cx - 12, cy - 4,  8,  8, c);
        });

        // Right arrow icon ( right )
        drawBtn(b.right, this._btnRight, function (rx, ry, rw, rh, c) {
            var cx = rx + rw / 2;
            var cy = ry + rh / 2;
            self._fr(cx - 12, cy - 12, 8, 24, c);
            self._fr(cx - 4,  cy - 8,  8, 16, c);
            self._fr(cx + 4,  cy - 4,  8,  8, c);
        });

        // Jump button ( up arrow )
        drawBtn(b.jump, this._btnJump, function (rx, ry, rw, rh, c) {
            var cx = rx + rw / 2;
            var cy = ry + rh / 2;
            self._fr(cx - 16, cy + 6,  32, 8,  c);
            self._fr(cx - 10, cy - 2,  20, 8,  c);
            self._fr(cx - 4,  cy - 10, 8,  8,  c);
        });
    },

    // =========================================================
    //  VICTORY: FIREWORKS PARTICLE SYSTEM
    // =========================================================

    /**
     * Spawn a burst of 20 firework particles at world position (x, y).
     * Particles use canvas coordinates (y increases downward).
     */
    _spawnFirework: function (x, y) {
        var colors = [
            cc.color(255, 80,  80),
            cc.color(255, 200, 0),
            cc.color(80,  255, 80),
            cc.color(80,  200, 255),
            cc.color(255, 80,  255),
            cc.color(255, 255, 255)
        ];
        for (var i = 0; i < 20; i++) {
            var angle = (i / 20) * Math.PI * 2;
            var speed = 2 + Math.random() * 3;
            this._fireworks.push({
                x:       x,
                y:       y,
                vx:      Math.cos(angle) * speed,
                vy:      Math.sin(angle) * speed - 2,
                life:    60 + Math.random() * 40,
                maxLife: 100,
                color:   colors[Math.floor(Math.random() * colors.length)],
                size:    4 + Math.random() * 4
            });
        }
    },

    /**
     * Advance firework simulation and spawn new bursts every 40 frames.
     * Called from update() only when gameState === 'win'.
     */
    _updateVictory: function () {
        this._celebTick++;

        // Spawn a new firework burst every 40 frames at a random screen position
        if (this._celebTick % 40 === 0) {
            var fx = 100 + Math.random() * (this._W - 200);
            var fy = 80  + Math.random() * (this._H * 0.5);
            this._spawnFirework(fx, fy);
            SMSound.coin(); // short chime per burst — festive audio feedback
        }

        // Integrate particle physics
        var self = this;
        this._fireworks.forEach(function (p) {
            p.x  += p.vx;
            p.y  += p.vy;
            p.vy += 0.1; // gravity pulls particles downward
            p.life--;
        });

        // Remove expired particles
        this._fireworks = this._fireworks.filter(function (p) {
            return p.life > 0;
        });
    },

    // =========================================================
    //  DRAW: FIREWORKS
    // =========================================================

    /**
     * Draw all active firework particles.
     * Each particle fades out as its life decreases.
     * Uses _fr() (canvas coords) for JSB compatibility.
     */
    _drawFireworks: function () {
        var self = this;
        this._fireworks.forEach(function (p) {
            var alpha = Math.round((p.life / p.maxLife) * 255);
            var c     = cc.color(p.color.r, p.color.g, p.color.b, alpha);
            var half  = p.size / 2;
            self._fr(p.x - half, p.y - half, p.size, p.size, c);
        });
    },

    // =========================================================
    //  DRAW: TROPHY (shown at center during victory screen)
    // =========================================================

    /**
     * Draw a pixel-art trophy using filled rects.
     * Centered horizontally, positioned slightly above center vertically.
     */
    _drawTrophy: function () {
        var cx   = this._W / 2;
        var cy   = this._H / 2 - 80; // above screen center
        var gold = cc.color(255, 215, 0);
        var dark = cc.color(180, 140, 0);

        // Cup body — approximated as three stacked rects (trapezoid shape)
        this._fr(cx - 30, cy,      60, 10, gold); // top rim
        this._fr(cx - 25, cy + 10, 50, 30, gold); // upper cup
        this._fr(cx - 18, cy + 40, 36, 15, gold); // lower cup narrowing

        // Stem
        this._fr(cx - 8,  cy + 55, 16, 15, gold);

        // Base plate
        this._fr(cx - 28, cy + 70, 56, 10, gold);

        // Handles (dark gold to give depth)
        this._fr(cx - 40, cy + 8,  10, 20, dark);
        this._fr(cx + 30, cy + 8,  10, 20, dark);

        // Star / ornament on top (cross + corner squares)
        var starY = cy - 16;
        var starC = cc.color(255, 255, 100);
        this._fr(cx - 2,  starY,     4,  12, starC); // vertical bar
        this._fr(cx - 6,  starY + 4, 12, 4,  starC); // horizontal bar
        this._fr(cx - 4,  starY + 1, 4,  4,  starC); // top-left fill
        this._fr(cx,      starY + 1, 4,  4,  starC); // top-right fill
    },

    // =========================================================
    //  RESTART  (resets to stage 0)
    // =========================================================
    /**
     * Chạm "TAP TO PLAY AGAIN" ở bảng kết thúc: xin một quảng cáo chèn TRƯỚC, ván mới
     * dựng trong callback.
     *
     * Đây là chỗ chiếu DUY NHẤT của cả ván, và nó cố tình nằm ở cú tap chủ động chứ
     * không ở giây vừa chết — xem chú thích dài trong _askRevive về van 60 giây.
     *
     * showThen chứ không roundEnded, cùng khuôn với nút chơi lại của 2048 và
     * Minesweeper. Hôm nay hai đường như nhau (ROUNDS_PER_AD = 1, van đếm ván mở
     * suốt); nếu sau này con số đó lên 2-3 thì cân nhắc lại chỗ này, vì bấm chơi lại
     * sau khi thua ĐÚNG là một ván đã kết thúc.
     *
     * Hai lớp chốt, cùng lý do với Minesweeper._requestRestart:
     *   1. _replayWait chặn bấm chồng. showThen mất một nhịp mới bật được quảng cáo
     *      lên; không có cờ này thì mấy cú chạm sốt ruột thành mấy lần xin quảng cáo,
     *      và cái sau chạy callback lên một ván vừa dựng lại xong.
     *   2. _leaving + isRunning() trong callback. Người chơi bấm BACK ra danh sách game
     *      trong lúc quảng cáo che màn (hoặc Android dựng lại màn) thì lúc callback về,
     *      layer này đã rời cây node — dựng ván mới trên nó là thao tác lên một cái xác.
     *
     * Cờ KHÔNG hạ ở hai nhánh chết: layer đó không còn được dùng nữa, hạ cờ chỉ mở
     * đường cho một cú chạm muộn lọt vào.
     */
    _replayFromOverlay: function () {
        if (this._replayWait) return;
        if (this._gameState !== 'gameover' && this._gameState !== 'win') return;
        this._replayWait = true;

        var self = this;
        CasualAds.showThen('sm_restart', function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._replayWait = false;
            self._restart();
        });
    },

    _restart: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        // Dọn cờ nút bấm trước khi vào ván mới. Ngón tay đang giữ "phải" lúc Mario
        // chết thì cú nhả tay rơi vào lúc popup hồi sinh / quảng cáo đang trùm lên
        // màn, sự kiện đó không về tới layer nữa và cờ kẹt lại ở true — ván mới mở ra
        // với Mario tự chạy sang phải, không ai bấm gì cả.
        this._activeTouches = {};
        this._btnLeft  = false;
        this._btnRight = false;
        this._btnJump  = false;
        this._replayWait = false;

        this._score           = 0;
        this._coins           = 0;
        this._lives           = 3;
        this._respawnTimer    = 0;
        this._gameState       = 'playing';
        this._cameraX         = 0;
        this._particles       = [];
        this._scorePopups     = [];
        this._stage           = 0;
        this._stageTransition = 0;
        this._fireworks       = [];
        this._celebTick       = 0;
        this._coyoteFrames    = 0;
        this._jumpBuffer      = 0;
        this._stompChain      = 0;
        this._player          = this._createPlayer();
        this._buildLevel();
    },

    // =========================================================
    //  LIFECYCLE
    // =========================================================
    onEnter: function () {
        this._super();
        var self = this;
        var restartListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (keyCode) {
                // Enter = 13: restart only from gameover or win screens.
                //
                // GIỮ đường này cho bản chạy máy tính (không có màn cảm ứng) và nó cố
                // tình KHÔNG đi qua quảng cáo — bản đó không có SDK quảng cáo nào để
                // chiếu. Chỉ thêm chốt _replayWait: nếu cú tap trên máy đã xin quảng
                // cáo rồi thì ENTER không được dựng ván mới ngang lưng nó.
                if (keyCode === 13 && !self._replayWait &&
                    (self._gameState === 'gameover' || self._gameState === 'win')) {
                    self._restart();
                }
            },
            onKeyReleased: function () {}
        });
        cc.eventManager.addListener(restartListener, this);
    },

    onExit: function () {
        // Đóng cửa cho mọi callback quảng cáo còn treo ở ngoài. Game này không có hàm
        // "về sảnh" riêng để đặt cờ — nút BACK đi qua _showExitPopup rồi
        // GameUtils.backToMainScene, tức đường ra duy nhất kết thúc ở đây. Đặt cờ
        // TRƯỚC this._super(): sau nó layer đã rời cảnh.
        this._leaving = true;

        this._super();
        cc.eventManager.removeListeners(cc.EventListener.KEYBOARD);
    }
});
