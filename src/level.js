/* Level definitions for Steel Viper (Stage 1: Jungle & Bridge, Stage 2: Red Steel Base) */
(function (global) {
  "use strict";

  function bridgeSegments(startX, y, count, segW = 32) {
    const segs = [];
    for (let i = 0; i < count; i++) {
      segs.push({
        id: i,
        x: startX + i * segW,
        y,
        w: segW,
        h: 12,
        type: "bridge",
        broken: false,
        blastTimer: 0
      });
    }
    return segs;
  }

  function createStage1() {
    const platforms = [
      // Starting jungle cliff (solid ground)
      { x: -40, y: 218, w: 390, h: 64, type: "ground" },
      // Elevated canopy platforms
      { x: 185, y: 174, w: 96, h: 12, type: "oneway" },
      { x: 300, y: 140, w: 112, h: 12, type: "oneway" },

      // Shallow river crossing (player walks in water!)
      { x: 350, y: 236, w: 220, h: 46, type: "water" },
      { x: 420, y: 192, w: 80, h: 12, type: "oneway" },

      // Mid-cliff approach before Bridge #1
      { x: 570, y: 204, w: 190, h: 78, type: "ground" },
      { x: 615, y: 158, w: 92, h: 12, type: "oneway" },

      // Exploding Bridge #1 (x: 760..984)
      // 7 segments * 32 = 224px over deep gorge!

      // Post-bridge jungle plateau
      { x: 984, y: 204, w: 356, h: 78, type: "ground" },
      { x: 1050, y: 162, w: 110, h: 12, type: "oneway" },
      { x: 1170, y: 126, w: 120, h: 12, type: "oneway" },

      // Waterfall tiered cliffs
      { x: 1340, y: 224, w: 210, h: 58, type: "ground" },
      { x: 1375, y: 176, w: 86, h: 12, type: "oneway" },
      { x: 1475, y: 140, w: 115, h: 12, type: "oneway" },
      { x: 1550, y: 198, w: 160, h: 84, type: "ground" },
      { x: 1615, y: 152, w: 90, h: 12, type: "oneway" },
      { x: 1710, y: 204, w: 150, h: 78, type: "ground" },

      // Exploding Bridge #2 (x: 1860..2084)

      // Bunker approach & shallow moat
      { x: 2084, y: 204, w: 180, h: 78, type: "ground" },
      { x: 2135, y: 160, w: 95, h: 12, type: "oneway" },
      { x: 2264, y: 234, w: 156, h: 48, type: "water" },
      { x: 2290, y: 184, w: 106, h: 12, type: "oneway" },

      // Boss Arena Ground (x: 2420..3080, camera locks at 2560..3040)
      { x: 2420, y: 218, w: 680, h: 64, type: "ground" },
      // Tactical arena platforms for dodging boss shots & hitting upper turrets
      { x: 2610, y: 172, w: 84, h: 12, type: "oneway" },
      { x: 2715, y: 138, w: 92, h: 12, type: "oneway" },
      { x: 2645, y: 102, w: 72, h: 12, type: "oneway" }
    ];

    const bridges = [
      {
        triggerX: 748,
        segments: bridgeSegments(760, 204, 7, 32),
        active: false,
        timer: 0,
        nextIdx: 0
      },
      {
        triggerX: 1848,
        segments: bridgeSegments(1860, 204, 7, 32),
        active: false,
        timer: 0,
        nextIdx: 0
      }
    ];

    const spawns = [
      // Early action + quick Spread Gun pod!
      { x: 280, type: "pod", y: 74, drop: "S" },
      { x: 310, type: "runner", ex: 450, ey: 204 },
      { x: 340, type: "runner", ex: 510, ey: 204 },
      { x: 375, type: "sniper", ex: 455, ey: 154 },
      { x: 520, type: "itembox", ex: 660, ey: 140, drop: "M" },
      { x: 540, type: "turret", ex: 695, ey: 186 },
      { x: 640, type: "runner", ex: 840, ey: 176 },
      { x: 700, type: "pod", y: 66, drop: "R" },

      // Bridge #1 battle
      { x: 780, type: "sniper", ex: 1010, ey: 174 },
      { x: 850, type: "runner", ex: 1080, ey: 174 },
      { x: 960, type: "heavy", ex: 1180, ey: 162 },
      { x: 1020, type: "turret", ex: 1225, ey: 106 },
      { x: 1060, type: "itembox", ex: 1260, ey: 190, drop: "L" },
      { x: 1140, type: "runner", ex: 1320, ey: 174 },

      // Waterfall cliffs
      { x: 1260, type: "sniper", ex: 1410, ey: 146 },
      { x: 1300, type: "pod", y: 70, drop: "F" },
      { x: 1360, type: "turret", ex: 1515, ey: 120 },
      { x: 1420, type: "runner", ex: 1620, ey: 168 },
      { x: 1470, type: "heavy", ex: 1650, ey: 158 },
      { x: 1550, type: "sniper", ex: 1660, ey: 122 },
      { x: 1620, type: "itembox", ex: 1775, ey: 172, drop: "S" },

      // Bridge #2 & final approach
      { x: 1780, type: "pod", y: 64, drop: "B" },
      { x: 1850, type: "runner", ex: 2110, ey: 174 },
      { x: 1960, type: "heavy", ex: 2170, ey: 164 },
      { x: 2040, type: "sniper", ex: 2180, ey: 130 },
      { x: 2140, type: "turret", ex: 2335, ey: 166 },
      { x: 2220, type: "runner", ex: 2450, ey: 188 },
      { x: 2300, type: "pod", y: 68, drop: "M" },
      { x: 2360, type: "sniper", ex: 2515, ey: 188 }
    ];

    const waterfalls = [
      { x: 380, w: 72 },
      { x: 1360, w: 124 },
      { x: 2275, w: 94 }
    ];

    return {
      index: 1,
      name: "STAGE 1: JUNGLE BRIDGE",
      theme: "jungle",
      length: 3040,
      checkpointX: 1380,
      platforms,
      bridges,
      spawns,
      waterfalls,
      bossLockX: 2560,
      boss: {
        kind: "fortress",
        name: "IRON GATE WALL",
        x: 2948,
        y: 86,
        w: 94,
        h: 134,
        arenaLeft: 2560,
        arenaRight: 3040,
        core: { x: 2962, y: 184, r: 16, hp: 36, maxHp: 36, flashTimer: 0 },
        turrets: [
          { x: 2956, y: 112, r: 12, hp: 16, maxHp: 16, destroyed: false, angle: Math.PI, fireTimer: 1.0, muzzleTimer: 0, flashTimer: 0 },
          { x: 2956, y: 146, r: 12, hp: 16, maxHp: 16, destroyed: false, angle: Math.PI, fireTimer: 1.8, muzzleTimer: 0, flashTimer: 0 }
        ],
        spawnTimer: 3.0,
        coreFireTimer: 2.2,
        defeated: false,
        deathSeqTimer: 0
      }
    };
  }

  function createStage2() {
    const platforms = [
      // Landing deck
      { x: -40, y: 218, w: 420, h: 64, type: "steel" },
      { x: 170, y: 172, w: 110, h: 12, type: "oneway_steel" },
      { x: 300, y: 136, w: 110, h: 12, type: "oneway_steel" },

      // Gap 1 (50px) -> Steel catwalk sector
      { x: 430, y: 210, w: 280, h: 72, type: "steel" },
      { x: 470, y: 162, w: 110, h: 12, type: "oneway_steel" },
      { x: 600, y: 126, w: 120, h: 12, type: "oneway_steel" },

      // High-altitude girders (exploding bridge #1)
      // x: 710..934 (7 segs * 32)
      { x: 934, y: 196, w: 260, h: 86, type: "steel" },
      { x: 990, y: 148, w: 130, h: 12, type: "oneway_steel" },

      // Twin path sector
      { x: 1244, y: 218, w: 300, h: 64, type: "steel" },
      { x: 1270, y: 170, w: 100, h: 12, type: "oneway_steel" },
      { x: 1390, y: 130, w: 130, h: 12, type: "oneway_steel" },

      // Elevated jump bridges
      { x: 1594, y: 196, w: 140, h: 86, type: "steel" },
      { x: 1782, y: 176, w: 140, h: 106, type: "steel" },
      { x: 1970, y: 204, w: 220, h: 78, type: "steel" },
      { x: 2030, y: 154, w: 120, h: 12, type: "oneway_steel" },

      // Reactor Approach Bridge (x: 2190..2382)
      // 6 segs * 32 = 192px

      // Omega Core Boss Arena (camera locks at 2480..2960)
      { x: 2382, y: 218, w: 620, h: 64, type: "steel" },
      { x: 2530, y: 172, w: 90, h: 12, type: "oneway_steel" },
      { x: 2660, y: 136, w: 96, h: 12, type: "oneway_steel" },
      { x: 2550, y: 98, w: 80, h: 12, type: "oneway_steel" }
    ];

    const bridges = [
      {
        triggerX: 700,
        segments: bridgeSegments(710, 196, 7, 32),
        active: false,
        timer: 0,
        nextIdx: 0
      },
      {
        triggerX: 2178,
        segments: bridgeSegments(2190, 204, 6, 32),
        active: false,
        timer: 0,
        nextIdx: 0
      }
    ];

    const spawns = [
      { x: 250, type: "pod", y: 68, drop: "L" },
      { x: 300, type: "heavy", ex: 485, ey: 170 },
      { x: 350, type: "sniper", ex: 510, ey: 132 },
      { x: 430, type: "turret", ex: 650, ey: 108 },
      { x: 500, type: "itembox", ex: 660, ey: 178, drop: "S" },
      { x: 560, type: "runner", ex: 740, ey: 172 },
      { x: 640, type: "pod", y: 62, drop: "R" },

      { x: 820, type: "heavy", ex: 1030, ey: 156 },
      { x: 880, type: "turret", ex: 1055, ey: 130 },
      { x: 960, type: "runner", ex: 1140, ey: 166 },
      { x: 1040, type: "sniper", ex: 1315, ey: 140 },
      { x: 1120, type: "heavy", ex: 1390, ey: 178 },
      { x: 1180, type: "itembox", ex: 1455, ey: 110, drop: "F" },
      { x: 1260, type: "turret", ex: 1480, ey: 196 },

      { x: 1440, type: "pod", y: 66, drop: "B" },
      { x: 1500, type: "sniper", ex: 1660, ey: 166 },
      { x: 1610, type: "turret", ex: 1852, ey: 156 },
      { x: 1700, type: "runner", ex: 1880, ey: 146 },
      { x: 1840, type: "heavy", ex: 2050, ey: 164 },
      { x: 1920, type: "itembox", ex: 2090, ey: 132, drop: "S" },
      { x: 2040, type: "runner", ex: 2220, ey: 172 },
      { x: 2220, type: "pod", y: 72, drop: "L" },
      { x: 2290, type: "sniper", ex: 2430, ey: 188 }
    ];

    return {
      index: 2,
      name: "STAGE 2: RED STEEL BASE",
      theme: "fortress",
      length: 2960,
      checkpointX: 1320,
      platforms,
      bridges,
      spawns,
      waterfalls: [],
      bossLockX: 2480,
      boss: {
        kind: "reactor",
        name: "OMEGA CORE",
        x: 2820,
        y: 80,
        w: 90,
        h: 120,
        arenaLeft: 2480,
        arenaRight: 2960,
        baseY: 136,
        core: { x: 2856, y: 136, r: 24, hp: 56, maxHp: 56, flashTimer: 0 },
        turrets: [
          { x: 2816, y: 94, r: 11, hp: 18, maxHp: 18, destroyed: false, angle: Math.PI, fireTimer: 0.9, muzzleTimer: 0, flashTimer: 0 },
          { x: 2816, y: 178, r: 11, hp: 18, maxHp: 18, destroyed: false, angle: Math.PI, fireTimer: 1.5, muzzleTimer: 0, flashTimer: 0 }
        ],
        phase: 1,
        bobPhase: 0,
        laserTimer: 4.0,
        laserTelegraph: 0,
        laserActive: 0,
        spawnTimer: 4.2,
        defeated: false,
        deathSeqTimer: 0
      }
    };
  }

  function createStage3() {
    const platforms = [
      // Organic hive cavern floor
      { x: -40, y: 218, w: 380, h: 64, type: "bio" },
      { x: 150, y: 174, w: 96, h: 12, type: "oneway_bio" },
      { x: 270, y: 138, w: 100, h: 12, type: "oneway_bio" },

      // Chitin island chain
      { x: 390, y: 208, w: 260, h: 74, type: "bio" },
      { x: 430, y: 162, w: 110, h: 12, type: "oneway_bio" },
      { x: 560, y: 124, w: 110, h: 12, type: "oneway_bio" },

      // Acid pit with bio-bridge (x: 650..874)
      { x: 874, y: 204, w: 300, h: 78, type: "bio" },
      { x: 930, y: 156, w: 120, h: 12, type: "oneway_bio" },
      { x: 1070, y: 126, w: 100, h: 12, type: "oneway_bio" },

      // Hive chamber (checkpoint ~1260)
      { x: 1224, y: 218, w: 340, h: 64, type: "bio" },
      { x: 1270, y: 170, w: 110, h: 12, type: "oneway_bio" },
      { x: 1410, y: 134, w: 110, h: 12, type: "oneway_bio" },

      // Elevated hive ridges
      { x: 1612, y: 196, w: 150, h: 86, type: "bio" },
      { x: 1810, y: 178, w: 160, h: 104, type: "bio" },
      { x: 2018, y: 204, w: 210, h: 78, type: "bio" },
      { x: 2060, y: 154, w: 110, h: 12, type: "oneway_bio" },

      // Xeno Heart Boss Arena (camera locks at 2380..2860)
      { x: 2278, y: 218, w: 620, h: 64, type: "bio" },
      { x: 2430, y: 172, w: 92, h: 12, type: "oneway_bio" },
      { x: 2560, y: 136, w: 98, h: 12, type: "oneway_bio" },
      { x: 2445, y: 100, w: 80, h: 12, type: "oneway_bio" }
    ];

    const bridges = [
      {
        triggerX: 640,
        segments: bridgeSegments(650, 204, 7, 32),
        active: false,
        timer: 0,
        nextIdx: 0
      }
    ];

    const spawns = [
      { x: 240, type: "pod", y: 68, drop: "S" },
      { x: 290, type: "drone", ex: 490, ey: 112 },
      { x: 350, type: "drone", ex: 560, ey: 148 },
      { x: 420, type: "sniper", ex: 590, ey: 96 },
      { x: 490, type: "itembox", ex: 620, ey: 184, drop: "L" },
      { x: 560, type: "turret", ex: 635, ey: 144 },
      { x: 640, type: "runner", ex: 890, ey: 174 },
      { x: 720, type: "drone", ex: 980, ey: 100 },
      { x: 800, type: "heavy", ex: 1010, ey: 166 },
      { x: 880, type: "pod", y: 62, drop: "R" },
      { x: 960, type: "turret", ex: 1110, ey: 108 },
      { x: 1040, type: "drone", ex: 1270, ey: 120 },
      { x: 1140, type: "itembox", ex: 1340, ey: 146, drop: "F" },
      { x: 1240, type: "heavy", ex: 1420, ey: 180 },
      { x: 1340, type: "drone", ex: 1580, ey: 108 },
      { x: 1440, type: "sniper", ex: 1660, ey: 166 },
      { x: 1540, type: "pod", y: 64, drop: "B" },
      { x: 1640, type: "drone", ex: 1880, ey: 114 },
      { x: 1720, type: "heavy", ex: 1890, ey: 140 },
      { x: 1840, type: "turret", ex: 2110, ey: 136 },
      { x: 1940, type: "drone", ex: 2210, ey: 118 },
      { x: 2040, type: "pod", y: 68, drop: "S" },
      { x: 2120, type: "runner", ex: 2330, ey: 188 }
    ];

    return {
      index: 3,
      name: "STAGE 3: XENO LAIR",
      theme: "alien",
      length: 2860,
      checkpointX: 1260,
      platforms,
      bridges,
      spawns,
      waterfalls: [],
      bossLockX: 2380,
      boss: {
        kind: "xenoheart",
        name: "XENO HEART",
        x: 2740,
        y: 80,
        w: 84,
        h: 130,
        arenaLeft: 2380,
        arenaRight: 2860,
        baseY: 138,
        core: { x: 2762, y: 138, r: 28, hp: 72, maxHp: 72, flashTimer: 0 },
        turrets: [
          { x: 2716, y: 92, r: 12, hp: 20, maxHp: 20, destroyed: false, angle: Math.PI, fireTimer: 1.0, muzzleTimer: 0, flashTimer: 0 },
          { x: 2716, y: 184, r: 12, hp: 20, maxHp: 20, destroyed: false, angle: Math.PI, fireTimer: 1.6, muzzleTimer: 0, flashTimer: 0 }
        ],
        phase: 1,
        bobPhase: 0,
        ringTimer: 2.6,
        spawnTimer: 4.5,
        defeated: false,
        deathSeqTimer: 0
      }
    };
  }

  function createStage(index) {
    if (index === 2) return createStage2();
    if (index === 3) return createStage3();
    return createStage1();
  }

  global.SV = global.SV || {};
  global.SV.Levels = { createStage, TOTAL_STAGES: 3 };
})(window);
