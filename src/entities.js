/* Entity factories & weapon definitions for Steel Viper */
(function (global) {
  "use strict";

  const WEAPONS = {
    N: { code: "N", name: "RIFLE", rate: 0.16, speed: 340, dmg: 1, radius: 2.5, color: "#fff1a8" },
    M: { code: "M", name: "MACHINE", rate: 0.085, speed: 390, dmg: 1.2, radius: 3.0, color: "#ffd447" },
    S: { code: "S", name: "SPREAD", rate: 0.22, speed: 315, dmg: 1.35, radius: 4.5, color: "#ff6b35" },
    L: { code: "L", name: "LASER", rate: 0.20, speed: 460, dmg: 2.4, radius: 4.0, color: "#3ee4ff", pierce: true },
    F: { code: "F", name: "FIRE", rate: 0.24, speed: 245, dmg: 2.1, radius: 5.0, color: "#ffaa2b", spiral: true }
  };

  function createPlayer(x, y, id = 1) {
    return {
      id,
      isP2: id === 2,
      x,
      y,
      w: 16,
      h: 30,
      vx: 0,
      vy: 0,
      facing: 1,
      aimX: 1,
      aimY: 0,
      onGround: false,
      inWater: false,
      prone: false,
      locked: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      dropTimer: 0,
      spinAngle: 0,
      weapon: "N",
      rapid: false,
      fireTimer: 0,
      muzzleTimer: 0,
      invulnTimer: 2.0,
      barrierTimer: 0,
      dead: false,
      deathTimer: 0,
      respawnTimer: 0
    };
  }

  function spawnEnemyFromDef(def) {
    if (def.type === "runner") {
      return {
        type: "runner",
        x: def.ex,
        y: def.ey,
        w: 14,
        h: 28,
        vx: -62,
        vy: 0,
        hp: 1,
        maxHp: 1,
        facing: -1,
        onGround: false,
        fireTimer: 0.9 + Math.random() * 1.1,
        muzzleTimer: 0,
        telegraphTimer: 0,
        flashTimer: 0,
        aimAngle: 0,
        crouching: false,
        score: 100
      };
    }
    if (def.type === "sniper") {
      return {
        type: "sniper",
        x: def.ex,
        y: def.ey,
        w: 14,
        h: 28,
        vx: 0,
        vy: 0,
        hp: 2,
        maxHp: 2,
        facing: -1,
        onGround: true,
        fireTimer: 1.0 + Math.random() * 0.6,
        muzzleTimer: 0,
        telegraphTimer: 0,
        flashTimer: 0,
        aimAngle: 0,
        crouching: Math.random() < 0.35,
        score: 200
      };
    }
    if (def.type === "heavy") {
      return {
        type: "heavy",
        x: def.ex,
        y: def.ey,
        w: 24,
        h: 38,
        vx: 0,
        vy: 0,
        hp: 8,
        maxHp: 8,
        facing: -1,
        onGround: true,
        fireTimer: 1.1,
        burstLeft: 0,
        burstTimer: 0,
        muzzleTimer: 0,
        flashTimer: 0,
        score: 500
      };
    }
    if (def.type === "turret") {
      return {
        type: "turret",
        x: def.ex - 12,
        y: def.ey - 12,
        w: 24,
        h: 24,
        vx: 0,
        vy: 0,
        hp: 6,
        maxHp: 6,
        angle: Math.PI,
        fireTimer: 1.2 + Math.random() * 0.5,
        muzzleTimer: 0,
        telegraphTimer: 0,
        flashTimer: 0,
        score: 400
      };
    }
    if (def.type === "pod") {
      return {
        type: "pod",
        x: def.x - 16,
        y: def.y,
        baseY: def.y,
        w: 28,
        h: 18,
        vx: 105,
        vy: 0,
        hp: 1,
        maxHp: 1,
        phase: Math.random() * Math.PI * 2,
        drop: def.drop || "S",
        flashTimer: 0,
        score: 300
      };
    }
    if (def.type === "drone") {
      return {
        type: "drone",
        x: def.ex,
        y: def.ey,
        baseY: def.ey,
        w: 22,
        h: 18,
        vx: -54,
        vy: 0,
        hp: 3,
        maxHp: 3,
        phase: Math.random() * Math.PI * 2,
        fireTimer: 1.4 + Math.random() * 0.8,
        flashTimer: 0,
        score: 350
      };
    }
    if (def.type === "itembox") {
      return {
        type: "itembox",
        x: def.ex - 11,
        y: def.ey - 11,
        w: 22,
        h: 22,
        vx: 0,
        vy: 0,
        hp: 2,
        maxHp: 2,
        drop: def.drop || "M",
        flashTimer: 0,
        score: 250
      };
    }
    return null;
  }

  function createPowerup(x, y, kind) {
    return {
      x: x - 9,
      y: y - 6,
      w: 18,
      h: 12,
      vx: 44,
      vy: -175,
      kind,
      life: 12,
      onGround: false
    };
  }

  function createExplosion(particles, x, y, scale = 1) {
    const count = Math.floor(8 + scale * 8);
    // Core flash puff
    particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 12 * scale,
      maxSize: 18 * scale,
      life: 0.14,
      maxLife: 0.14,
      color: "#ffffff",
      kind: "ring"
    });
    const palette = ["#fff4b8", "#ffd447", "#ff772b", "#e63b2e", "#554c4a"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (25 + Math.random() * 95) * Math.sqrt(scale);
      particles.push({
        x: x + (Math.random() - 0.5) * 8 * scale,
        y: y + (Math.random() - 0.5) * 8 * scale,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 15,
        size: (2.5 + Math.random() * 5) * scale,
        life: 0.24 + Math.random() * 0.36,
        maxLife: 0.55,
        color: palette[Math.floor(Math.random() * palette.length)],
        gravity: 90,
        kind: "puff"
      });
    }
  }

  function createSpark(particles, x, y, color = "#ffd447", count = 5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.5 + Math.random() * 1.5,
        life: 0.12 + Math.random() * 0.14,
        maxLife: 0.26,
        color,
        gravity: 160,
        kind: "spark"
      });
    }
  }

  function createSplash(particles, x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y,
        vx: (Math.random() - 0.5) * 75,
        vy: -65 - Math.random() * 75,
        size: 2 + Math.random() * 2,
        life: 0.28 + Math.random() * 0.18,
        maxLife: 0.45,
        color: i % 2 === 0 ? "#8ee8ff" : "#ffffff",
        gravity: 340,
        kind: "spark"
      });
    }
  }

  function createShell(particles, x, y, dir) {
    particles.push({
      x,
      y,
      vx: -dir * (28 + Math.random() * 28),
      vy: -70 - Math.random() * 35,
      size: 2,
      life: 0.55,
      maxLife: 0.55,
      color: "#ffd447",
      gravity: 420,
      kind: "shell"
    });
  }

  global.SV = global.SV || {};
  global.SV.Entities = {
    WEAPONS,
    createPlayer,
    spawnEnemyFromDef,
    createPowerup,
    createExplosion,
    createSpark,
    createSplash,
    createShell
  };
})(window);
