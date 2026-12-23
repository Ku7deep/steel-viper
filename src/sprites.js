/* Procedural crisp pixel-art sprite renderers for Steel Viper */
(function (global) {
  "use strict";

  const px = (ctx, x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  function drawBandanaTail(ctx, x, y, dir, time, color) {
    const wave1 = Math.sin(time * 16) * 1.6;
    const wave2 = Math.cos(time * 18) * 2.2;
    px(ctx, x - dir * 3, y, 4, 2, color);
    px(ctx, x - dir * 7, y + wave1, 4, 2, color);
    px(ctx, x - dir * 10, y + 1 + wave2, 3, 2, color);
  }

  /**
   * Draws the player commando.
   * Anchor (cx, bottomY) is feet center.
   */
  function drawPlayer(ctx, p, time) {
    const dir = p.facing;
    const x = Math.round(p.x + p.w / 2);
    const bottom = Math.round(p.y + p.h);
    const p2 = Boolean(p.isP2);
    const cBandana = p2 ? "#2bd4ff" : "#e63b2e";
    const cPants = p2 ? "#c73443" : "#2f7de1";
    const cPantsDark = p2 ? "#871f2a" : "#1e5191";
    const cPantsHi = p2 ? "#f06573" : "#5aa2f7";
    const cPantsMid = p2 ? "#a82a37" : "#2869ba";
    const cPantsProneHi = p2 ? "#e05866" : "#4694f5";
    const cTank = p2 ? "#f0e3c7" : "#dde5ef";
    const cTankShade = p2 ? "#c7b28f" : "#b0bfd2";
    const cJumpOuter = p2 ? "#7a1c28" : "#1c3f73";
    const cScarf = p2 ? "#5be8ff" : "#ff5b2e";

    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && !p.dead) {
      ctx.globalAlpha = 0.38;
    }

    // Barrier shimmer
    if (p.barrierTimer > 0) {
      const pulse = 0.35 + Math.sin(time * 22) * 0.2;
      ctx.strokeStyle = `rgba(110, 240, 255, ${pulse + 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, bottom - p.h / 2, 19 + Math.sin(time * 18) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(80, 225, 255, ${pulse * 0.22})`;
      ctx.fill();
    }

    if (p.dead) {
      // Knockback tumble
      ctx.translate(x, bottom - 12);
      ctx.rotate(p.deathTimer * 10 * -dir);
      px(ctx, -6, -8, 12, 16, cPants);
      px(ctx, -5, -10, 10, 6, "#f0b98d");
      px(ctx, -6, -11, 12, 3, cBandana);
      ctx.restore();
      return;
    }

    // Classic Contra spinning somersault jump!
    if (!p.onGround && !p.inWater) {
      ctx.translate(x, bottom - 14);
      ctx.rotate(p.spinAngle * dir);
      // Tucked spinning silhouette
      px(ctx, -7, -6, 14, 12, cJumpOuter);
      px(ctx, -6, -5, 12, 10, cPants);
      px(ctx, -5, -8, 10, 6, cTank);
      px(ctx, -6, -9, 12, 3, cBandana);
      px(ctx, -3, -4, 6, 4, "#f0b98d");
      // Trailing scarf flare
      px(ctx, -10, -7, 4, 2, cScarf);
      // Compact gun nub
      px(ctx, 4, -2, 7, 3, "#262d38");
      ctx.restore();
      return;
    }

    const moving = Math.abs(p.vx) > 10 && !p.locked;
    const runFrame = moving ? Math.floor(time * 13) % 6 : 0;

    // Prone / Ducking pose
    if (p.prone) {
      ctx.translate(x, bottom);
      ctx.scale(dir, 1);
      // Boots & legs lying flat
      px(ctx, -15, -5, 7, 5, "#232a33");
      px(ctx, -10, -6, 11, 5, cPantsMid);
      px(ctx, -9, -6, 8, 2, cPantsProneHi);
      // Torso
      px(ctx, -2, -8, 11, 6, cTank);
      px(ctx, 0, -7, 8, 4, cTankShade);
      // Head
      px(ctx, 7, -13, 7, 6, "#f0b98d");
      px(ctx, 6, -14, 8, 3, cBandana); // bandana
      px(ctx, -2, -13 + Math.sin(time * 16) * 0.8, 8, 2, cBandana); // tail
      px(ctx, 11, -11, 2, 2, "#1a1f28"); // eye
      // Arms + rifle forward
      px(ctx, 6, -7, 9, 3, "#f0b98d");
      px(ctx, 10, -8, 12, 3, "#222933");
      px(ctx, 19, -8, 4, 2, "#6c7b90");
      if (p.muzzleTimer > 0) {
        px(ctx, 23, -10, 6, 6, "#ffd447");
        px(ctx, 25, -9, 5, 4, "#ffffff");
      }
      ctx.restore();
      return;
    }

    // Shallow water clip (hide lower legs when standing in water)
    const waterOffset = p.inWater ? 9 : 0;

    ctx.translate(x, bottom + waterOffset);
    ctx.scale(dir, 1);

    // Legs (6-frame run cycle or planted stance)
    if (!p.inWater) {
      const legOffsets = [
        [[-5, -13, 4, 9], [1, -13, 4, 9]],
        [[-8, -13, 4, 8], [2, -12, 4, 8]],
        [[-6, -13, 4, 9], [0, -11, 4, 7]],
        [[1, -13, 4, 9], [-5, -13, 4, 9]],
        [[3, -13, 4, 8], [-7, -12, 4, 8]],
        [[1, -13, 4, 9], [-4, -11, 4, 7]]
      ];
      const legs = moving ? legOffsets[runFrame] : [[-5, -13, 4, 9], [1, -13, 4, 9]];
      // Back leg
      px(ctx, legs[0][0], legs[0][1], legs[0][2], legs[0][3], cPantsDark);
      px(ctx, legs[0][0], legs[0][1] + 8, 6, 5, "#1a2029"); // boot
      px(ctx, legs[0][0], legs[0][1] + 11, 6, 2, "#3a4556");
      // Front leg
      px(ctx, legs[1][0], legs[1][1], legs[1][2], legs[1][3], cPants);
      px(ctx, legs[1][0], legs[1][1] + 1, 2, 6, cPantsHi);
      px(ctx, legs[1][0], legs[1][1] + 8, 6, 5, "#232a35"); // boot
      px(ctx, legs[1][0], legs[1][1] + 11, 6, 2, "#4b596e");
    }

    const bob = moving ? (runFrame % 3 === 1 ? -1 : 0) : Math.sin(time * 4) * 0.4;

    // Belt
    px(ctx, -5, -15 + bob, 10, 3, "#252b36");
    px(ctx, 1, -15 + bob, 3, 2, "#ffd447"); // buckle

    // Torso (iconic commando tank + ammo strap)
    px(ctx, -5, -24 + bob, 10, 10, cTank);
    px(ctx, -5, -24 + bob, 3, 10, cTankShade);
    px(ctx, -3, -24 + bob, 3, 9, "#3d4654"); // bandolier
    px(ctx, -2, -22 + bob, 1, 2, "#d8a648");
    px(ctx, -1, -19 + bob, 1, 2, "#d8a648");

    // Head
    px(ctx, -3, -31 + bob, 8, 7, "#f0b98d");
    px(ctx, -4, -32 + bob, 9, 3, cBandana); // headband
    px(ctx, -3, -33 + bob, 7, 2, p2 ? "#593b26" : "#3b281d"); // hair
    px(ctx, 3, -29 + bob, 2, 2, "#151a22"); // eye
    px(ctx, 1, -26 + bob, 4, 1, "#b87952"); // jaw shade
    drawBandanaTail(ctx, -4, -32 + bob, 1, time, cBandana);

    // Aim angle (local coordinates, facing right)
    const adx = Math.abs(p.aimX);
    const ady = p.aimY;
    let angle = Math.atan2(ady, adx);
    if (adx === 0 && ady === 0) angle = 0;

    // Draw arm & weapon rotated around shoulder
    ctx.save();
    ctx.translate(1, -21 + bob);
    ctx.rotate(angle);
    // Muscular forearm
    px(ctx, -1, -2, 8, 4, "#f0b98d");
    px(ctx, -1, 1, 7, 1, "#c98b5f");
    // Gun body
    px(ctx, 3, -3, 13, 4, "#252c38");
    px(ctx, 4, -3, 11, 1, "#6b7b91");
    px(ctx, 7, 1, 3, 4, "#1b212b"); // magazine
    // Weapon color accent stripe
    const wCol = p.weapon === "S" ? "#ff6b35" : p.weapon === "L" ? "#3ee4ff" : p.weapon === "F" ? "#ffaa2b" : p.weapon === "M" ? "#ffd447" : "#9cb0c9";
    px(ctx, 11, -2, 4, 2, wCol);
    // Muzzle flash
    if (p.muzzleTimer > 0) {
      px(ctx, 16, -5, 6, 8, "#ffd447");
      px(ctx, 18, -3, 6, 4, "#ffffff");
    }
    ctx.restore();

    ctx.restore();

    // Water ripple ring at waist
    if (p.inWater) {
      const rw = 10 + Math.sin(time * 12) * 2;
      px(ctx, x - rw, bottom - 2, rw * 2, 2, "#8ee8ff");
      px(ctx, x - rw + 3, bottom, rw * 2 - 6, 1, "#d8f9ff");
    }
  }

  function drawEnemy(ctx, e, time) {
    const cx = Math.round(e.x + e.w / 2);
    const bottom = Math.round(e.y + e.h);
    const hit = e.flashTimer > 0;

    ctx.save();

    if (e.type === "runner" || e.type === "sniper") {
      const dir = e.facing;
      const isSniper = e.type === "sniper";
      ctx.translate(cx, bottom);
      ctx.scale(dir, 1);

      const primary = hit ? "#ffffff" : isSniper ? "#d93c32" : "#3a7d44";
      const dark = hit ? "#ffe6e6" : isSniper ? "#8f1d17" : "#214d28";
      const skin = hit ? "#ffffff" : "#e3ae83";
      const helm = hit ? "#ffffff" : isSniper ? "#2a2f3b" : "#1f3a25";

      const walk = e.type === "runner" && Math.abs(e.vx) > 5 ? Math.floor(time * 12) % 4 : 0;
      const crouch = e.crouching ? 5 : 0;

      // Legs
      if (e.crouching) {
        px(ctx, -6, -7, 11, 5, dark);
        px(ctx, 1, -5, 6, 5, "#1f242e");
      } else {
        const l1 = walk === 1 ? -6 : walk === 3 ? 2 : -4;
        const l2 = walk === 1 ? 3 : walk === 3 ? -5 : 1;
        px(ctx, l1, -11, 4, 8, dark);
        px(ctx, l1, -4, 5, 4, "#1a1f28");
        px(ctx, l2, -11, 4, 8, primary);
        px(ctx, l2, -4, 5, 4, "#1a1f28");
      }

      // Body
      px(ctx, -5, -21 + crouch, 10, 10, primary);
      px(ctx, -5, -21 + crouch, 3, 10, dark);
      px(ctx, -5, -13 + crouch, 10, 2, "#1f242e");

      // Head + helmet
      px(ctx, -3, -27 + crouch, 7, 6, skin);
      px(ctx, -4, -29 + crouch, 9, 4, helm);
      px(ctx, 3, -25 + crouch, 2, 2, "#ff4d3d"); // visor glint

      // Aimed rifle
      ctx.save();
      ctx.translate(1, -18 + crouch);
      ctx.rotate(e.aimAngle || 0);
      px(ctx, -1, -2, 6, 3, skin);
      px(ctx, 3, -2, 11, 3, "#1f252f");
      px(ctx, 4, -2, 9, 1, "#6c7a8d");
      if (e.muzzleTimer > 0) {
        px(ctx, 14, -4, 5, 6, "#ff9933");
        px(ctx, 15, -2, 4, 3, "#fff6c2");
      }
      ctx.restore();

      // Telegraph flash before sniper fires
      if (e.telegraphTimer > 0 && Math.floor(time * 24) % 2 === 0) {
        px(ctx, 11, -22 + crouch, 3, 3, "#ff3b2f");
      }
    } else if (e.type === "heavy") {
      const dir = e.facing;
      ctx.translate(cx, bottom);
      ctx.scale(dir, 1);

      const armor = hit ? "#ffffff" : "#6f2c3c";
      const armorHi = hit ? "#ffffff" : "#b84458";
      const dark = hit ? "#ffe8e8" : "#3a1b24";

      // Heavy boots
      px(ctx, -9, -12, 7, 12, dark);
      px(ctx, 2, -12, 7, 12, dark);
      px(ctx, -10, -4, 8, 4, "#242933");
      px(ctx, 2, -4, 8, 4, "#242933");

      // Bulky torso
      px(ctx, -11, -30, 22, 19, armor);
      px(ctx, -10, -29, 20, 4, armorHi);
      px(ctx, -8, -22, 16, 8, "#292f3b"); // chest plate
      px(ctx, -4, -20, 8, 4, "#ff9933"); // core vents

      // Shoulder pauldrons
      px(ctx, -13, -31, 6, 8, armorHi);
      px(ctx, 7, -31, 6, 8, armorHi);

      // Helmet
      px(ctx, -5, -38, 11, 9, "#363c4a");
      px(ctx, 0, -35, 6, 3, "#ff3b2f"); // visor

      // Heavy cannon
      px(ctx, 4, -21, 18, 6, "#202630");
      px(ctx, 5, -20, 15, 2, "#63728a");
      px(ctx, 20, -22, 4, 8, "#3e4859");
      if (e.muzzleTimer > 0) {
        px(ctx, 24, -24, 8, 12, "#ff9933");
        px(ctx, 26, -21, 6, 6, "#ffffff");
      }

      // Small health bar when damaged
      if (e.hp < e.maxHp) {
        const bw = 24;
        px(ctx, -bw / 2, -44, bw, 3, "#111");
        px(ctx, -bw / 2, -44, Math.max(1, (bw * e.hp) / e.maxHp), 3, "#ff5b2e");
      }
    } else if (e.type === "turret") {
      const cy = Math.round(e.y + e.h / 2);
      ctx.translate(cx, cy);
      // Base ring
      ctx.fillStyle = hit ? "#ffffff" : "#2e3645";
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hit ? "#fff" : "#6b7991";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating barrel
      ctx.save();
      ctx.rotate(e.angle);
      px(ctx, 0, -3, 16, 6, hit ? "#fff" : "#1c222c");
      px(ctx, 2, -2, 13, 2, hit ? "#fff" : "#8fa0b8");
      if (e.muzzleTimer > 0) {
        px(ctx, 16, -4, 6, 8, "#ffaa2b");
        px(ctx, 18, -2, 4, 4, "#fff");
      }
      ctx.restore();

      // Glowing eye dome
      ctx.fillStyle = hit ? "#ffffff" : e.telegraphTimer > 0 ? "#ffd447" : "#e6392e";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-2, -2, 2, 2);
    } else if (e.type === "pod") {
      const cy = Math.round(e.y + e.h / 2);
      ctx.translate(cx, cy);
      const wing = Math.sin(time * 20) * 5;
      // Metallic falcon wings
      ctx.fillStyle = hit ? "#fff" : "#c7d3e3";
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-14, -6 + wing);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(14, -6 + wing);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();

      // Central red capsule
      ctx.fillStyle = hit ? "#fff" : "#e63b2e";
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffd447";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(e.drop, 0, 0.5);
    } else if (e.type === "drone") {
      // Hovering Alien Bio-Drone (Stage 3!)
      const cy = Math.round(e.y + e.h / 2);
      ctx.translate(cx, cy);
      const wing = Math.sin(time * 18 + e.phase) * 5;
      // Chitin wings / tendrils
      ctx.strokeStyle = hit ? "#fff" : "#9c3d82";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(-14, -9 + wing);
      ctx.moveTo(4, -3);
      ctx.lineTo(14, -9 - wing);
      ctx.moveTo(-5, 6);
      ctx.lineTo(-8, 12 + wing * 0.4);
      ctx.moveTo(5, 6);
      ctx.lineTo(8, 12 - wing * 0.4);
      ctx.stroke();

      // Carapace dome
      ctx.fillStyle = hit ? "#fff" : "#6b235c";
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hit ? "#fff" : "#d96bc0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing acid eye
      ctx.fillStyle = hit ? "#fff" : "#9eff4a";
      ctx.beginPath();
      ctx.arc(-3, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#18101c";
      ctx.fillRect(-4, -1, 2, 2);
    } else if (e.type === "itembox") {
      const cy = Math.round(e.y + e.h / 2);
      ctx.translate(cx, cy);
      const open = Math.sin(time * 3.5 + e.x * 0.05) > 0.2;
      px(ctx, -11, -11, 22, 22, "#242c38");
      ctx.strokeStyle = open ? "#ffd447" : "#6c7b91";
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -10, 20, 20);
      // Inner core
      if (hit) {
        px(ctx, -7, -7, 14, 14, "#ffffff");
      } else {
        ctx.fillStyle = open ? "#e63b2e" : "#441e1a";
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        if (open) {
          ctx.fillStyle = "#ffd447";
          ctx.beginPath();
          ctx.arc(0, 0, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Corner rivets
      px(ctx, -9, -9, 2, 2, "#9cb0c9");
      px(ctx, 7, -9, 2, 2, "#9cb0c9");
      px(ctx, -9, 7, 2, 2, "#9cb0c9");
      px(ctx, 7, 7, 2, 2, "#9cb0c9");
    }

    ctx.restore();
  }

  function drawPowerup(ctx, p, time) {
    const cx = Math.round(p.x + p.w / 2);
    const cy = Math.round(p.y + p.h / 2);
    const pulse = Math.sin(time * 14) > 0;
    const colors = {
      S: "#ff5722",
      M: "#ffd447",
      L: "#29d8ff",
      F: "#ff9800",
      R: "#7cf24a",
      B: "#b388ff"
    };
    const bg = pulse ? colors[p.kind] || "#ff5722" : "#e63b2e";

    ctx.save();
    ctx.translate(cx, cy);
    // Capsule frame
    px(ctx, -9, -6, 18, 12, "#242c38");
    px(ctx, -10, -4, 2, 8, "#aebdd1");
    px(ctx, 8, -4, 2, 8, "#aebdd1");
    px(ctx, -7, -5, 14, 10, bg);
    px(ctx, -6, -4, 12, 2, "rgba(255,255,255,0.45)");

    ctx.fillStyle = "#0b0f14";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.kind, 0, 0.5);
    ctx.restore();
  }

  function drawBoss(ctx, boss, time) {
    if (!boss || boss.defeated) return;
    ctx.save();

    if (boss.kind === "fortress") {
      // Classic Contra Stage 1 Defense Wall Fortress!
      const x = Math.round(boss.x);
      const y = Math.round(boss.y);
      const w = boss.w;
      const h = boss.h;

      // Main armored concrete & steel wall
      px(ctx, x, y, w, h, "#2d343f");
      px(ctx, x, y, 8, h, "#465161");
      px(ctx, x + 8, y, 4, h, "#1d222a");

      // Diagonal hazard stripes along base
      for (let i = 0; i < 6; i++) {
        px(ctx, x + 2, y + h - 22 + i * 3, 24, 2, i % 2 === 0 ? "#d9a226" : "#1c2026");
      }

      // Riveted armor panels
      for (let py = y + 10; py < y + h - 24; py += 26) {
        px(ctx, x + 14, py, w - 20, 22, "#3a4352");
        px(ctx, x + 14, py, w - 20, 2, "#58667a");
        px(ctx, x + 14, py + 20, w - 20, 2, "#1c222a");
        px(ctx, x + 18, py + 5, 2, 2, "#8798b0");
        px(ctx, x + w - 12, py + 5, 2, 2, "#8798b0");
      }

      // Upper sniper deck parapet
      px(ctx, x - 6, y - 6, 36, 10, "#4b5668");
      px(ctx, x - 6, y - 6, 36, 3, "#7a8aa3");

      // Twin destructible wall cannons
      for (const t of boss.turrets) {
        const tx = Math.round(t.x);
        const ty = Math.round(t.y);
        if (t.destroyed) {
          px(ctx, tx - 9, ty - 9, 18, 18, "#171212");
          px(ctx, tx - 5, ty - 4, 10, 8, "#331a14");
          if (Math.random() < 0.35) {
            px(ctx, tx - 3 + Math.random() * 6, ty - 5, 3, 4, "#ff9933");
          }
          continue;
        }
        const hit = t.flashTimer > 0;
        px(ctx, tx - 10, ty - 10, 20, 20, hit ? "#fff" : "#222933");
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(t.angle);
        px(ctx, 0, -4, 19, 8, hit ? "#fff" : "#1c222c");
        px(ctx, 2, -3, 15, 2, hit ? "#fff" : "#97a7bf");
        if (t.muzzleTimer > 0) {
          px(ctx, 19, -5, 7, 10, "#ffaa2b");
          px(ctx, 21, -3, 5, 6, "#fff");
        }
        ctx.restore();
        ctx.fillStyle = hit ? "#fff" : "#e63b2e";
        ctx.beginPath();
        ctx.arc(tx, ty, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lower glowing Energy Core weak point
      const core = boss.core;
      const pulse = 0.7 + Math.sin(time * 12) * 0.3;
      const hitCore = core.flashTimer > 0;
      px(ctx, core.x - 16, core.y - 16, 32, 32, "#191c22");
      px(ctx, core.x - 14, core.y - 14, 28, 28, "#381c1c");
      ctx.fillStyle = hitCore ? "#ffffff" : `rgba(255, ${Math.round(65 * pulse + 40)}, 30, 1)`;
      ctx.beginPath();
      ctx.arc(core.x, core.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hitCore ? "#fff" : "#fff1a8";
      ctx.beginPath();
      ctx.arc(core.x - 2, core.y - 2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (boss.kind === "reactor") {
      // Stage 2 Omega Core Reactor Boss!
      const cx = Math.round(boss.core.x);
      const cy = Math.round(boss.core.y);
      const hitCore = boss.core.flashTimer > 0;

      // Energy cables attaching to wall
      ctx.strokeStyle = "#4d5c73";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy - 28);
      ctx.lineTo(boss.arenaRight + 20, cy - 60);
      ctx.moveTo(cx + 10, cy + 28);
      ctx.lineTo(boss.arenaRight + 20, cy + 60);
      ctx.stroke();

      // Main armored ring housing
      ctx.fillStyle = "#2b3240";
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6e7e99";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Rotating shield fins
      for (let i = 0; i < 6; i++) {
        const a = time * 1.4 + (i * Math.PI * 2) / 6;
        const fx = cx + Math.cos(a) * 38;
        const fy = cy + Math.sin(a) * 38;
        px(ctx, fx - 5, fy - 5, 10, 10, i % 2 === 0 ? "#b83b3b" : "#4f5c73");
      }

      // Twin orbiting turrets
      for (const t of boss.turrets) {
        if (t.destroyed) continue;
        const hit = t.flashTimer > 0;
        px(ctx, t.x - 10, t.y - 10, 20, 20, hit ? "#fff" : "#3b4559");
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        px(ctx, 0, -3, 16, 6, hit ? "#fff" : "#1d222b");
        ctx.restore();
        ctx.fillStyle = hit ? "#fff" : "#33e6ff";
        ctx.beginPath();
        ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner pulsing reactor eye
      const pulse = 0.65 + Math.sin(time * 15) * 0.35;
      ctx.fillStyle = hitCore ? "#ffffff" : boss.phase === 2 ? "#ff2266" : `rgba(255, ${Math.round(130 * pulse)}, 30, 1)`;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 4, 6, 0, Math.PI * 2);
      ctx.fill();

      // Laser telegraph beam
      if (boss.laserTelegraph > 0) {
        ctx.fillStyle = `rgba(255, 60, 80, ${0.3 + Math.sin(time * 40) * 0.2})`;
        ctx.fillRect(boss.arenaLeft, cy - 4, cx - boss.arenaLeft, 8);
      }
      if (boss.laserActive > 0) {
        ctx.fillStyle = "#ff2b63";
        ctx.fillRect(boss.arenaLeft, cy - 11, cx - boss.arenaLeft, 22);
        ctx.fillStyle = "#ffd6e4";
        ctx.fillRect(boss.arenaLeft, cy - 5, cx - boss.arenaLeft, 10);
      }
    } else if (boss.kind === "xenoheart") {
      // Stage 3 Final Boss: Biomechanical Xeno Heart!
      const cx = Math.round(boss.core.x);
      const cy = Math.round(boss.core.y);
      const hitCore = boss.core.flashTimer > 0;
      const beat = 1 + Math.abs(Math.sin(time * (boss.phase === 2 ? 7 : 4.2))) * 0.14;

      // Pulsing ribcage arteries connecting to hive wall
      ctx.strokeStyle = "#6e1c3f";
      ctx.lineWidth = 8;
      for (const oy of [-66, -30, 26, 62]) {
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy + oy * 0.35);
        ctx.quadraticCurveTo(cx + 52, cy + oy * 0.7, boss.arenaRight + 16, cy + oy);
        ctx.stroke();
      }
      ctx.strokeStyle = "#b8356b";
      ctx.lineWidth = 2;
      for (const oy of [-66, -30, 26, 62]) {
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy + oy * 0.35);
        ctx.quadraticCurveTo(cx + 52, cy + oy * 0.7, boss.arenaRight + 16, cy + oy);
        ctx.stroke();
      }

      // Twin destructible acid vents
      for (const t of boss.turrets) {
        if (t.destroyed) continue;
        const hit = t.flashTimer > 0;
        ctx.fillStyle = hit ? "#fff" : "#5e1c4a";
        ctx.beginPath();
        ctx.arc(t.x, t.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hit ? "#fff" : "#d957a2";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = hit ? "#fff" : "#a8ff3e";
        ctx.beginPath();
        ctx.arc(t.x - 4, t.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beating Xeno Heart body
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(beat, beat);
      ctx.fillStyle = hitCore ? "#ffffff" : "#78143b";
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hitCore ? "#fff" : "#ff4d94";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Glowing bio-chambers & core eye
      ctx.fillStyle = hitCore ? "#fff" : boss.phase === 2 ? "#ff2667" : "#ff6b35";
      ctx.beginPath();
      ctx.ellipse(-4, 0, 14, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff4a8";
      ctx.beginPath();
      ctx.arc(-6, -3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  global.SV = global.SV || {};
  global.SV.Sprites = {
    drawPlayer,
    drawEnemy,
    drawPowerup,
    drawBoss
  };
})(window);
