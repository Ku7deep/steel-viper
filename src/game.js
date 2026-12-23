/* Core Game Loop, Physics, 1P/2P Co-Op, Rendering & State Machine for Steel Viper */
(function (global) {
  "use strict";

  const W = 480;
  const H = 270;
  const FIXED_DT = 1 / 60;
  const GRAVITY = 860;
  const PLAYER_SPEED = 118;
  const JUMP_VEL = -305;
  const HI_SCORE_KEY = "steel_viper_hi_score_v1";

  const { SoundEngine, InputManager, Sprites, Levels, Entities } = global.SV;

  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function circleRect(cx, cy, cr, r) {
    const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
    const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy <= cr * cr;
  }

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.ctx.imageSmoothingEnabled = false;

      this.sound = new SoundEngine();
      this.input = new InputManager(
        canvas,
        () => this.sound.unlock(),
        () => this.onKonamiCode()
      );

      this.time = 0;
      this.state = "TITLE"; // TITLE | STAGE_INTRO | PLAYING | STAGE_CLEAR | VICTORY | GAME_OVER | PAUSED
      this.prevState = "PLAYING";
      this.stateTimer = 0;

      this.coop = false;
      this.selectedStage = 1;
      this.score = 0;
      this.hiScore = this._loadHiScore();
      this.stageIdx = 1;
      this.konamiBonus = false;
      this.konamiBannerTimer = 0;

      this.comboCount = 0;
      this.comboTimer = 0;
      this.checkpointReached = false;

      this.stage = null;
      this.players = [];
      this.player = null;
      this.camX = 0;
      this.bossActive = false;
      this.bossWarningTimer = 0;

      this.enemies = [];
      this.spawnedSet = new Set();
      this.playerBullets = [];
      this.enemyBullets = [];
      this.powerups = [];
      this.particles = [];
      this.floatingTexts = [];

      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.hitstopTimer = 0;
      this.crtEnabled = true;

      this._bindUI();
      this._loadStage(1, false);
      this.state = "TITLE";
      this.lastFrame = performance.now();
      this.accum = 0;
      requestAnimationFrame((now) => this._loop(now));
    }

    _loadHiScore() {
      try {
        const val = parseInt(localStorage.getItem(HI_SCORE_KEY), 10);
        return Number.isFinite(val) ? val : 0;
      } catch {
        return 0;
      }
    }

    _saveHiScore() {
      if (this.score > this.hiScore) {
        this.hiScore = this.score;
        try {
          localStorage.setItem(HI_SCORE_KEY, String(this.hiScore));
        } catch {
          // ignore storage failures
        }
      }
    }

    _bindUI() {
      this.btnMute = document.getElementById("btn-mute");
      this.btnCrt = document.getElementById("btn-crt");
      this.btnPause = document.getElementById("btn-pause");
      this.scanlines = document.getElementById("scanlines");

      if (this.btnMute) {
        this.btnMute.addEventListener("click", () => {
          this.sound.unlock();
          this.toggleMute();
          this.btnMute.blur();
        });
      }
      if (this.btnCrt) {
        this.btnCrt.addEventListener("click", () => {
          this.toggleCRT();
          this.btnCrt.blur();
        });
      }
      if (this.btnPause) {
        this.btnPause.addEventListener("click", () => {
          this.sound.unlock();
          this.togglePause();
          this.btnPause.blur();
        });
      }

      // Title screen interactive clickable pills (1P/2P toggle & stage select)
      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.state !== "TITLE") return;
        const rect = this.canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * W;
        const cy = ((e.clientY - rect.top) / rect.height) * H;
        // Mode buttons row (y: 132..152)
        if (cy >= 132 && cy <= 152) {
          if (cx >= 122 && cx <= 232) {
            this.coop = false;
            this.sound.pause();
            this.input.canvasClicked = false;
          } else if (cx >= 248 && cx <= 358) {
            this.coop = true;
            this.sound.pause();
            this.input.canvasClicked = false;
          }
        }
        // Stage select pills row (y: 158..176)
        if (cy >= 158 && cy <= 176) {
          if (cx >= 120 && cx <= 194) {
            this.selectedStage = 1;
            this._loadStage(1, false);
            this.state = "TITLE";
            this.sound.enemyHit();
            this.input.canvasClicked = false;
          } else if (cx >= 203 && cx <= 277) {
            this.selectedStage = 2;
            this._loadStage(2, false);
            this.state = "TITLE";
            this.sound.enemyHit();
            this.input.canvasClicked = false;
          } else if (cx >= 286 && cx <= 360) {
            this.selectedStage = 3;
            this._loadStage(3, false);
            this.state = "TITLE";
            this.sound.enemyHit();
            this.input.canvasClicked = false;
          }
        }
      });
    }

    toggleMute() {
      const muted = this.sound.toggleMute();
      if (this.btnMute) {
        this.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
        this.btnMute.classList.toggle("off", muted);
      }
    }

    toggleCRT() {
      this.crtEnabled = !this.crtEnabled;
      if (this.scanlines) {
        this.scanlines.classList.toggle("enabled", this.crtEnabled);
      }
      if (this.btnCrt) {
        this.btnCrt.textContent = this.crtEnabled ? "CRT ON" : "CRT OFF";
        this.btnCrt.classList.toggle("off", !this.crtEnabled);
      }
    }

    togglePause() {
      if (this.state === "PLAYING") {
        this.prevState = this.state;
        this.state = "PAUSED";
        this.sound.setPaused(true);
        this.sound.pause();
        if (this.btnPause) this.btnPause.textContent = "RESUME";
      } else if (this.state === "PAUSED") {
        this.state = this.prevState;
        this.sound.setPaused(false);
        if (this.btnPause) this.btnPause.textContent = "PAUSE";
      }
    }

    onKonamiCode() {
      if (this.state === "TITLE" || this.state === "GAME_OVER") {
        this.konamiBonus = true;
        this.konamiBannerTimer = 2.6;
        this.sound.konami();
      }
    }

    startNewGame() {
      this.score = 0;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.sound.setPaused(false);
      if (this.btnPause) this.btnPause.textContent = "PAUSE";

      const baseLives = this.konamiBonus ? 30 : 3;
      this.players = [this._makePlayerState(1, 64, 178, baseLives)];
      if (this.coop) {
        this.players.push(this._makePlayerState(2, 34, 178, baseLives));
      }
      this.player = this.players[0];

      this._loadStage(this.selectedStage, false);
      this.state = "STAGE_INTRO";
      this.stateTimer = 1.65;
      this.sound.setMusic(this.stage.theme);
    }

    _makePlayerState(id, x, y, lives) {
      const p = Entities.createPlayer(x, y, id);
      p.lives = lives;
      p.score = 0;
      p.nextExtraLife = 10000;
      p.outOfGame = false;
      return p;
    }

    _loadStage(index, keepPlayers) {
      this.stageIdx = index;
      this.stage = Levels.createStage(index);
      this.checkpointReached = false;

      if (keepPlayers && this.players.length > 0) {
        this.players.forEach((p, idx) => {
          const prevW = p.weapon;
          const prevR = p.rapid;
          const prevLives = Math.max(p.outOfGame ? 1 : p.lives, 1);
          const prevScore = p.score;
          const prevNext = p.nextExtraLife;
          const fresh = Entities.createPlayer(idx === 0 ? 64 : 34, 178, idx + 1);
          Object.assign(p, fresh);
          p.weapon = prevW;
          p.rapid = prevR;
          p.lives = prevLives;
          p.score = prevScore;
          p.nextExtraLife = prevNext;
          p.outOfGame = false;
          p.invulnTimer = 1.8;
        });
      } else if (this.players.length === 0) {
        this.players = [this._makePlayerState(1, 64, 178, 3)];
      }
      this.player = this.players[0];

      this.camX = 0;
      this.bossActive = false;
      this.bossWarningTimer = 0;
      this.enemies = [];
      this.spawnedSet = new Set();
      this.playerBullets = [];
      this.enemyBullets = [];
      this.powerups = [];
      this.particles = [];
      this.floatingTexts = [];
      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.hitstopTimer = 0;
    }

    _loop(now) {
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.accum += dt;

      while (this.accum >= FIXED_DT) {
        this._update(FIXED_DT);
        this.accum -= FIXED_DT;
      }

      this._render();
      requestAnimationFrame((t) => this._loop(t));
    }

    _addScore(pts, x, y, ownerPlayer) {
      const mult = this.comboCount >= 5 ? 2.5 : this.comboCount >= 3 ? 2 : this.comboCount >= 2 ? 1.5 : 1;
      const total = Math.round(pts * mult);
      this.score += total;
      this._saveHiScore();

      const p = ownerPlayer || this.players[0];
      if (p) {
        p.score += total;
        if (p.score >= p.nextExtraLife) {
          p.lives = Math.min(30, p.lives + 1);
          p.nextExtraLife += 15000;
          this.sound.extraLife();
          this.floatingTexts.push({
            x: p.x + 8,
            y: p.y - 16,
            text: p.isP2 ? "P2 1UP!" : "1UP!",
            color: "#7cf24a",
            life: 1.2
          });
        }
      }

      if (x !== undefined && y !== undefined) {
        const label = mult > 1 ? `${total} x${mult}` : String(total);
        this.floatingTexts.push({
          x,
          y,
          text: label,
          color: mult > 1 ? "#ffd447" : "#fff4b8",
          life: 0.72
        });
      }
    }

    _registerKill() {
      this.comboCount++;
      this.comboTimer = 2.0;
    }

    _addShake(mag) {
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    _update(dt) {
      this.input.beginFrame();
      this.time += dt;

      if (this.input.mutePressed) this.toggleMute();
      if (this.input.crtPressed) this.toggleCRT();
      if (this.input.pausePressed && (this.state === "PLAYING" || this.state === "PAUSED")) {
        this.togglePause();
      }

      if (this.konamiBannerTimer > 0) this.konamiBannerTimer -= dt;
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.comboCount = 0;
      }
      this.shakeMag = Math.max(0, this.shakeMag - dt * 26);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);

      if (this.state === "PAUSED") {
        this.input.endFrame();
        return;
      }

      this.sound.update(dt);

      if (this.state === "TITLE") {
        if (this.input.tabPressed) {
          this.coop = !this.coop;
          this.sound.pause();
        }
        if (this.input.onePressed) {
          this.selectedStage = 1;
          this._loadStage(1, false);
          this.state = "TITLE";
          this.sound.enemyHit();
        }
        if (this.input.twoPressed) {
          this.selectedStage = 2;
          this._loadStage(2, false);
          this.state = "TITLE";
          this.sound.enemyHit();
        }
        if (this.input.threePressed) {
          this.selectedStage = 3;
          this._loadStage(3, false);
          this.state = "TITLE";
          this.sound.enemyHit();
        }
        if (this.input.startPressed) {
          this.startNewGame();
        }
        this.input.endFrame();
        return;
      }

      if (this.state === "STAGE_INTRO") {
        this.stateTimer -= dt;
        this._updateParticles(dt);
        if (this.stateTimer <= 0) {
          this.state = "PLAYING";
        }
        this.input.endFrame();
        return;
      }

      if (this.state === "GAME_OVER" || this.state === "VICTORY") {
        this.stateTimer -= dt;
        this._updateParticles(dt);
        this._updateFloatingTexts(dt);
        if (this.stateTimer <= 0 && this.input.startPressed) {
          this.konamiBonus = false;
          this.selectedStage = 1;
          this.startNewGame();
        }
        this.input.endFrame();
        return;
      }

      if (this.state === "STAGE_CLEAR") {
        this.stateTimer -= dt;
        this._updateParticles(dt);
        this._updateFloatingTexts(dt);
        if (this.stateTimer <= 0) {
          if (this.stageIdx < Levels.TOTAL_STAGES) {
            this._loadStage(this.stageIdx + 1, true);
            this.state = "STAGE_INTRO";
            this.stateTimer = 1.8;
            this.sound.setMusic(this.stage.theme);
          } else {
            this.state = "VICTORY";
            this.stateTimer = 1.0;
            this.sound.stopMusic();
            this.sound.victory();
          }
        }
        this.input.endFrame();
        return;
      }

      // Hitstop freeze frame for juicy impacts
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.input.endFrame();
        return;
      }

      // PLAYING state
      for (const p of this.players) {
        this._updatePlayer(p, dt);
      }
      this._checkCheckpoint();
      this._updateCamera();
      this._updateBridges(dt);
      this._updateSpawns();
      this._updateEnemies(dt);
      this._updateBoss(dt);
      this._updateBullets(dt);
      this._updatePowerups(dt);
      this._updateParticles(dt);
      this._updateFloatingTexts(dt);

      if (this.bossWarningTimer > 0) {
        this.bossWarningTimer -= dt;
      }

      this.input.endFrame();
    }

    _getWalkablePlatforms() {
      const list = this.stage.platforms.slice();
      for (const br of this.stage.bridges) {
        for (const seg of br.segments) {
          if (!seg.broken) {
            list.push(seg);
          }
        }
      }
      return list;
    }

    _getAliveTarget(fromX, fromY) {
      let best = null;
      let bestD = Infinity;
      for (const p of this.players) {
        if (p.dead || p.outOfGame) continue;
        const d = Math.hypot(p.x + p.w / 2 - fromX, p.y + p.h / 2 - fromY);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return best || this.players[0];
    }

    _checkCheckpoint() {
      if (this.checkpointReached || !this.stage.checkpointX) return;
      for (const p of this.players) {
        if (!p.dead && !p.outOfGame && p.x >= this.stage.checkpointX) {
          this.checkpointReached = true;
          this.sound.powerup();
          this.floatingTexts.push({
            x: this.stage.checkpointX,
            y: 146,
            text: "CHECKPOINT!",
            color: "#7cf24a",
            life: 1.4
          });
          break;
        }
      }
    }

    _updatePlayer(p, dt) {
      if (p.outOfGame) return;

      if (p.invulnTimer > 0) p.invulnTimer -= dt;
      if (p.barrierTimer > 0) p.barrierTimer -= dt;
      if (p.muzzleTimer > 0) p.muzzleTimer -= dt;
      if (p.fireTimer > 0) p.fireTimer -= dt;
      if (p.dropTimer > 0) p.dropTimer -= dt;

      if (p.dead) {
        p.deathTimer += dt;
        p.vy += GRAVITY * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          if (p.lives <= 0) {
            p.outOfGame = true;
            const anyLeft = this.players.some((pl) => !pl.outOfGame);
            if (!anyLeft) {
              this.state = "GAME_OVER";
              this.stateTimer = 0.8;
              this.sound.stopMusic();
              this._saveHiScore();
            }
          } else {
            p.dead = false;
            p.x = this.camX + (p.isP2 ? 96 : 64);
            p.y = 48;
            p.vx = 0;
            p.vy = 0;
            p.onGround = false;
            p.inWater = false;
            p.invulnTimer = 2.6;
            p.weapon = "N";
            p.rapid = false;
          }
        }
        return;
      }

      const inp = this.input.getPlayerControls(p.id, this.coop);
      const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const aimYInput = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);

      p.locked = inp.lock && p.onGround;
      p.prone = p.onGround && !p.inWater && inp.down && moveX === 0 && !p.locked;

      if (moveX !== 0) p.facing = moveX;

      if (p.prone) {
        p.aimX = p.facing;
        p.aimY = 0;
      } else if (moveX !== 0 && aimYInput !== 0) {
        p.aimX = moveX;
        p.aimY = aimYInput;
      } else if (inp.up && moveX === 0) {
        p.aimX = 0;
        p.aimY = -1;
      } else if (inp.down && !p.onGround && moveX === 0) {
        p.aimX = 0;
        p.aimY = 1;
      } else {
        p.aimX = p.facing;
        p.aimY = 0;
      }

      if (p.locked || p.prone) {
        p.vx = 0;
      } else {
        p.vx = moveX * (p.inWater ? PLAYER_SPEED * 0.78 : PLAYER_SPEED);
      }

      if (p.onGround) {
        p.coyoteTimer = 0.1;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (inp.jumpPressed) {
        if (inp.down && p.onGround && !p.inWater && this._isStandingOnOneWay(p)) {
          p.dropTimer = 0.24;
          p.onGround = false;
          p.y += 4;
          p.vy = 45;
          p.coyoteTimer = 0;
        } else {
          p.jumpBufferTimer = 0.12;
        }
      } else {
        p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      }

      if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
        p.vy = p.inWater ? JUMP_VEL * 0.92 : JUMP_VEL;
        p.onGround = false;
        p.inWater = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.spinAngle = 0;
        this.sound.jump();
      }

      p.vy += GRAVITY * dt;
      if (p.vy > 420) p.vy = 420;

      if (!p.onGround && !p.inWater) {
        p.spinAngle += dt * 13.5;
      }

      const prevBottom = p.y + p.h;
      const wasInWater = p.inWater;

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const minX = this.camX + 4;
      const maxX = this.bossActive ? this.stage.bossLockX + W - 96 : Math.min(this.camX + W - 26, this.stage.length - 40);
      if (p.x < minX) p.x = minX;
      if (p.x > maxX) p.x = maxX;

      p.onGround = false;
      p.inWater = false;
      const platforms = this._getWalkablePlatforms();

      if (p.vy >= 0) {
        for (const pl of platforms) {
          const overlapX = p.x + p.w - 3 > pl.x && p.x + 3 < pl.x + pl.w;
          if (!overlapX) continue;
          const isOneWay = pl.type === "oneway" || pl.type === "oneway_steel" || pl.type === "oneway_bio";
          if (isOneWay && p.dropTimer > 0) continue;

          if (prevBottom <= pl.y + 8 && p.y + p.h >= pl.y) {
            p.y = pl.y - p.h;
            p.vy = 0;
            p.onGround = true;
            if (pl.type === "water") {
              p.inWater = true;
              if (!wasInWater) {
                this.sound.splash();
                Entities.createSplash(this.particles, p.x + p.w / 2, pl.y, 10);
              }
            }
            break;
          }
        }
      }

      if (p.y > H + 18) {
        this._killPlayer(p, true);
        return;
      }

      if (inp.shoot && p.fireTimer <= 0) {
        this._firePlayerWeapon(p);
      }
    }

    _isStandingOnOneWay(p) {
      const footY = p.y + p.h;
      for (const pl of this.stage.platforms) {
        if (pl.type !== "oneway" && pl.type !== "oneway_steel" && pl.type !== "oneway_bio") continue;
        if (p.x + p.w - 3 > pl.x && p.x + 3 < pl.x + pl.w && Math.abs(footY - pl.y) < 4) {
          return true;
        }
      }
      return false;
    }

    _firePlayerWeapon(p) {
      const wDef = Entities.WEAPONS[p.weapon] || Entities.WEAPONS.N;
      const rateMult = p.rapid ? 0.68 : 1.0;
      p.fireTimer = wDef.rate * rateMult;
      p.muzzleTimer = 0.055;

      const angle = Math.atan2(p.aimY, p.aimX);
      const shoulderX = p.x + p.w / 2;
      const shoulderY = p.prone ? p.y + p.h - 8 : p.inWater ? p.y + p.h - 14 : !p.onGround ? p.y + p.h / 2 : p.y + p.h - 21;
      const mx = shoulderX + Math.cos(angle) * 14;
      const my = shoulderY + Math.sin(angle) * 14;

      this.sound.shoot(p.weapon);
      Entities.createShell(this.particles, shoulderX, shoulderY - 2, p.facing);

      const spawnBullet = (ang, speed, dmg, radius, color, extra = {}) => {
        if (this.playerBullets.length >= 44) return;
        this.playerBullets.push({
          x: mx,
          y: my,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          baseAng: ang,
          speed,
          dmg,
          radius,
          color: p.isP2 && p.weapon === "N" ? "#8cf0ff" : color,
          age: 0,
          weapon: p.weapon,
          owner: p,
          pierce: Boolean(extra.pierce),
          spiral: Boolean(extra.spiral),
          hitIds: extra.pierce ? new Set() : null
        });
      };

      if (p.weapon === "S") {
        const offsets = [-0.34, -0.17, 0, 0.17, 0.34];
        for (const off of offsets) {
          spawnBullet(angle + off, wDef.speed, wDef.dmg, wDef.radius, wDef.color);
        }
        this._addShake(1.6);
      } else if (p.weapon === "L") {
        spawnBullet(angle, wDef.speed, wDef.dmg, wDef.radius, wDef.color, { pierce: true });
        spawnBullet(angle, wDef.speed * 0.94, wDef.dmg * 0.5, wDef.radius - 1, "#ffffff", { pierce: true });
        this._addShake(1.1);
      } else if (p.weapon === "F") {
        spawnBullet(angle, wDef.speed, wDef.dmg, wDef.radius, wDef.color, { spiral: true });
        this._addShake(1.0);
      } else {
        spawnBullet(angle, wDef.speed, wDef.dmg, wDef.radius, wDef.color);
      }
    }

    _killPlayer(p, fromPit = false) {
      if (p.dead || p.outOfGame) return;
      if (!fromPit && (p.invulnTimer > 0 || p.barrierTimer > 0)) return;

      p.dead = true;
      p.deathTimer = 0;
      p.respawnTimer = 1.45;
      p.vx = -p.facing * 55;
      p.vy = -215;
      p.lives = Math.max(0, p.lives - 1);
      this.sound.playerDie();
      this._addShake(7);
      Entities.createExplosion(this.particles, p.x + p.w / 2, p.y + p.h / 2, 1.15);
    }

    _updateCamera() {
      let leadX = this.camX;
      for (const p of this.players) {
        if (!p.outOfGame && !p.dead && p.x > leadX) {
          leadX = p.x;
        }
      }
      const target = Math.max(this.camX, leadX - W * 0.38);
      if (!this.bossActive) {
        this.camX = Math.min(this.stage.bossLockX, this.camX + (target - this.camX) * 0.22);
        if (this.camX >= this.stage.bossLockX - 2) {
          this.camX = this.stage.bossLockX;
          this.bossActive = true;
          this.bossWarningTimer = 2.2;
          this.sound.bossAlarm();
          this.sound.setMusic("boss");
        }
      } else {
        this.camX = this.stage.bossLockX;
      }
    }

    _updateBridges(dt) {
      for (const br of this.stage.bridges) {
        if (!br.active) {
          for (const p of this.players) {
            if (!p.outOfGame && p.x > br.triggerX) {
              br.active = true;
              br.timer = 0.08;
              break;
            }
          }
        }
        if (br.active && br.nextIdx < br.segments.length) {
          br.timer -= dt;
          if (br.timer <= 0) {
            const seg = br.segments[br.nextIdx];
            seg.broken = true;
            br.nextIdx++;
            br.timer = 0.48;
            this.sound.bridgeBlast();
            this._addShake(4.2);
            Entities.createExplosion(this.particles, seg.x + seg.w / 2, seg.y + 4, 1.35);
          }
        }
      }
    }

    _updateSpawns() {
      for (let i = 0; i < this.stage.spawns.length; i++) {
        if (this.spawnedSet.has(i)) continue;
        const s = this.stage.spawns[i];
        if (this.camX + W * 0.55 >= s.x) {
          this.spawnedSet.add(i);
          const e = Entities.spawnEnemyFromDef(s);
          if (e) {
            if (s.type === "pod") {
              e.x = this.camX - 24;
            }
            this.enemies.push(e);
          }
        }
      }
    }

    _updateEnemies(dt) {
      const platforms = this._getWalkablePlatforms();

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.flashTimer > 0) e.flashTimer -= dt;
        if (e.muzzleTimer > 0) e.muzzleTimer -= dt;
        if (e.telegraphTimer > 0) e.telegraphTimer -= dt;

        const ecx = e.x + e.w / 2;
        const ecy = e.y + e.h / 2;
        const target = this._getAliveTarget(ecx, ecy);
        const pcx = target.x + target.w / 2;
        const pcy = target.y + target.h / 2;
        const hasTarget = !target.dead && !target.outOfGame;

        if (e.type === "pod") {
          e.phase += dt * 4.5;
          e.x += e.vx * dt;
          e.y = e.baseY + Math.sin(e.phase) * 18;
          if (e.x > this.camX + W + 60) {
            this.enemies.splice(i, 1);
            continue;
          }
        } else if (e.type === "drone") {
          e.phase += dt * 4.0;
          e.x += e.vx * dt;
          e.y = e.baseY + Math.sin(e.phase) * 26;
          if (ecx > this.camX + 12 && ecx < this.camX + W - 12 && hasTarget) {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0) {
              e.fireTimer = 1.9 + Math.random() * 0.7;
              const ang = Math.atan2(pcy - ecy, pcx - ecx);
              this._fireEnemyBullet(ecx, ecy, ang, 134, 3.6);
            }
          }
          if (e.x < this.camX - 70) {
            this.enemies.splice(i, 1);
            continue;
          }
        } else if (e.type === "runner") {
          e.vy += GRAVITY * dt;
          const prevB = e.y + e.h;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.facing = e.vx < 0 ? -1 : 1;

          let grounded = false;
          for (const pl of platforms) {
            if (e.x + e.w > pl.x && e.x < pl.x + pl.w && prevB <= pl.y + 8 && e.y + e.h >= pl.y && e.vy >= 0) {
              e.y = pl.y - e.h;
              e.vy = 0;
              grounded = true;
              break;
            }
          }
          if (grounded) {
            let groundAhead = false;
            const probeX = e.vx < 0 ? e.x - 6 : e.x + e.w + 6;
            for (const pl of platforms) {
              if (probeX > pl.x && probeX < pl.x + pl.w && Math.abs(e.y + e.h - pl.y) < 10) {
                groundAhead = true;
                break;
              }
            }
            if (!groundAhead && Math.random() < 0.7) {
              e.vy = -255;
            }
          }

          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && ecx > this.camX + 10 && ecx < this.camX + W - 10 && hasTarget) {
            e.fireTimer = 1.9 + Math.random() * 1.1;
            const ang = Math.atan2(pcy - ecy, pcx - ecx);
            this._fireEnemyBullet(ecx, ecy - 4, ang, 128);
            e.muzzleTimer = 0.08;
          }

          if (e.y > H + 40 || e.x < this.camX - 80 || e.x > this.camX + W + 160) {
            this.enemies.splice(i, 1);
            continue;
          }
        } else if (e.type === "sniper") {
          e.facing = pcx < ecx ? -1 : 1;
          const dx = Math.abs(pcx - ecx);
          const dy = pcy - ecy;
          e.aimAngle = Math.atan2(dy, Math.max(8, dx));

          if (ecx > this.camX - 10 && ecx < this.camX + W + 10 && hasTarget) {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0.38 && e.fireTimer > 0) e.telegraphTimer = 0.1;
            if (e.fireTimer <= 0) {
              e.fireTimer = 1.85 + Math.random() * 0.6;
              const ang = Math.atan2(pcy - (e.y + 12), pcx - ecx);
              this._fireEnemyBullet(ecx + e.facing * 8, e.y + 12, ang, 148);
              e.muzzleTimer = 0.1;
            }
          }
        } else if (e.type === "heavy") {
          e.facing = pcx < ecx ? -1 : 1;
          if (ecx > this.camX && ecx < this.camX + W + 10 && hasTarget) {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0 && e.burstLeft <= 0) {
              e.burstLeft = 3;
              e.burstTimer = 0;
              e.fireTimer = 2.4;
            }
            if (e.burstLeft > 0) {
              e.burstTimer -= dt;
              if (e.burstTimer <= 0) {
                e.burstLeft--;
                e.burstTimer = 0.16;
                const spread = (e.burstLeft - 1) * 0.14;
                const baseAng = e.facing < 0 ? Math.PI : 0;
                this._fireEnemyBullet(ecx + e.facing * 16, e.y + 19, baseAng + spread, 152, 4);
                e.muzzleTimer = 0.08;
              }
            }
          }
        } else if (e.type === "turret") {
          const targetAng = Math.atan2(pcy - ecy, pcx - ecx);
          let diff = targetAng - e.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          e.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));

          if (ecx > this.camX + 6 && ecx < this.camX + W - 6 && hasTarget) {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0.35 && e.fireTimer > 0) e.telegraphTimer = 0.1;
            if (e.fireTimer <= 0) {
              e.fireTimer = 1.9 + Math.random() * 0.5;
              this._fireEnemyBullet(
                ecx + Math.cos(e.angle) * 14,
                ecy + Math.sin(e.angle) * 14,
                e.angle,
                142
              );
              e.muzzleTimer = 0.1;
            }
          }
        }

        if (e.type !== "pod" && e.type !== "itembox") {
          for (const p of this.players) {
            if (!p.dead && !p.outOfGame && aabb(p, e)) {
              this._killPlayer(p, false);
            }
          }
        }

        if (e.x < this.camX - 120 && e.type !== "pod") {
          this.enemies.splice(i, 1);
        }
      }
    }

    _updateBoss(dt) {
      const b = this.stage.boss;
      if (!b || !this.bossActive || b.defeated) return;

      const target = this._getAliveTarget(b.core.x, b.core.y);
      const pcx = target.x + target.w / 2;
      const pcy = target.y + target.h / 2;
      const hasTarget = !target.dead && !target.outOfGame;

      if (b.core.hp <= 0) {
        if (b.deathSeqTimer === 0) {
          b.deathSeqTimer = 2.0;
          this.hitstopTimer = 0.09;
          this.flashAlpha = 0.75;
          this._addScore(5000, b.core.x, b.core.y - 20);
          this.enemyBullets = [];
        }
        b.deathSeqTimer -= dt;
        if (Math.random() < 0.45) {
          const ex = b.core.x + (Math.random() - 0.5) * 76;
          const ey = b.core.y + (Math.random() - 0.5) * 90;
          Entities.createExplosion(this.particles, ex, ey, 1.3 + Math.random() * 0.8);
          this.sound.explosion(1.2);
          this._addShake(6);
        }
        if (b.deathSeqTimer <= 0) {
          b.defeated = true;
          this.flashAlpha = 0.9;
          Entities.createExplosion(this.particles, b.core.x, b.core.y, 2.4);
          this.sound.explosion(2.0);
          this.sound.stopMusic();
          this.sound.stageClear();
          this.state = "STAGE_CLEAR";
          this.stateTimer = 2.9;
        }
        return;
      }

      if (b.core.flashTimer > 0) b.core.flashTimer -= dt;

      if (b.kind === "fortress") {
        for (const t of b.turrets) {
          if (t.destroyed) continue;
          if (t.flashTimer > 0) t.flashTimer -= dt;
          if (t.muzzleTimer > 0) t.muzzleTimer -= dt;
          t.angle = Math.atan2(pcy - t.y, pcx - t.x);
          t.fireTimer -= dt;
          if (t.fireTimer <= 0 && hasTarget) {
            t.fireTimer = 1.65 + Math.random() * 0.65;
            this._fireEnemyBullet(t.x + Math.cos(t.angle) * 16, t.y + Math.sin(t.angle) * 16, t.angle, 145, 3.8);
            t.muzzleTimer = 0.12;
          }
        }
        b.coreFireTimer -= dt;
        if (b.coreFireTimer <= 0 && hasTarget) {
          b.coreFireTimer = 2.4;
          for (const off of [-0.26, 0, 0.26]) {
            this._fireEnemyBullet(b.core.x - 14, b.core.y, Math.PI + off, 132, 4.5);
          }
        }
        b.spawnTimer -= dt;
        if (b.spawnTimer <= 0 && this.enemies.length < 3) {
          b.spawnTimer = 4.6;
          this.enemies.push(Entities.spawnEnemyFromDef({
            type: "runner",
            ex: b.arenaRight - 10,
            ey: 188
          }));
        }
      } else if (b.kind === "reactor") {
        b.bobPhase += dt * (b.phase === 2 ? 2.1 : 1.25);
        b.phase = b.core.hp <= b.core.maxHp * 0.5 ? 2 : 1;
        b.core.y = b.baseY + Math.sin(b.bobPhase) * 34;

        for (let idx = 0; idx < b.turrets.length; idx++) {
          const t = b.turrets[idx];
          if (t.destroyed) continue;
          t.y = b.core.y + (idx === 0 ? -42 : 42);
          t.x = b.core.x - 36;
          if (t.flashTimer > 0) t.flashTimer -= dt;
          if (t.muzzleTimer > 0) t.muzzleTimer -= dt;
          t.angle = Math.atan2(pcy - t.y, pcx - t.x);
          t.fireTimer -= dt;
          if (t.fireTimer <= 0 && hasTarget) {
            t.fireTimer = b.phase === 2 ? 1.2 : 1.65;
            this._fireEnemyBullet(t.x + Math.cos(t.angle) * 14, t.y + Math.sin(t.angle) * 14, t.angle, 160, 4);
            t.muzzleTimer = 0.1;
          }
        }

        if (b.laserActive > 0) {
          b.laserActive -= dt;
          this._addShake(2.2);
          for (const p of this.players) {
            if (!p.dead && !p.outOfGame && Math.abs(p.y + p.h / 2 - b.core.y) < 15 && p.x + p.w / 2 < b.core.x) {
              this._killPlayer(p, false);
            }
          }
        } else if (b.laserTelegraph > 0) {
          b.laserTelegraph -= dt;
          if (b.laserTelegraph <= 0) {
            b.laserActive = 0.72;
            this.sound.shoot("L");
          }
        } else {
          b.laserTimer -= dt;
          if (b.laserTimer <= 0) {
            b.laserTelegraph = 0.9;
            b.laserTimer = b.phase === 2 ? 3.1 : 4.2;
          }
        }

        b.spawnTimer -= dt;
        if (b.spawnTimer <= 0 && this.enemies.length < 2) {
          b.spawnTimer = 5.4;
          this.enemies.push(Entities.spawnEnemyFromDef({
            type: "runner",
            ex: b.arenaLeft - 10,
            ey: 188
          }));
        }
      } else if (b.kind === "xenoheart") {
        b.bobPhase += dt * (b.phase === 2 ? 1.9 : 1.1);
        b.phase = b.core.hp <= b.core.maxHp * 0.5 ? 2 : 1;
        b.core.y = b.baseY + Math.sin(b.bobPhase) * 28;

        for (let idx = 0; idx < b.turrets.length; idx++) {
          const t = b.turrets[idx];
          if (t.destroyed) continue;
          t.y = b.core.y + (idx === 0 ? -48 : 48);
          if (t.flashTimer > 0) t.flashTimer -= dt;
          t.fireTimer -= dt;
          if (t.fireTimer <= 0 && hasTarget) {
            t.fireTimer = b.phase === 2 ? 1.25 : 1.8;
            const ang = Math.atan2(pcy - t.y, pcx - t.x);
            this._fireEnemyBullet(t.x - 10, t.y, ang, 146, 4.2);
          }
        }

        // Radial spore burst from the beating Xeno Heart
        b.ringTimer -= dt;
        if (b.ringTimer <= 0 && hasTarget) {
          b.ringTimer = b.phase === 2 ? 1.85 : 2.65;
          const count = b.phase === 2 ? 7 : 5;
          for (let k = 0; k < count; k++) {
            const ang = Math.PI - 0.85 + (k / (count - 1)) * 1.7;
            this._fireEnemyBullet(b.core.x - 20, b.core.y, ang, 122, 4.2);
          }
        }

        b.spawnTimer -= dt;
        if (b.spawnTimer <= 0 && this.enemies.length < 3) {
          b.spawnTimer = b.phase === 2 ? 3.8 : 5.0;
          this.enemies.push(Entities.spawnEnemyFromDef({
            type: "drone",
            ex: b.arenaRight - 10,
            ey: 80 + Math.random() * 80
          }));
        }
      }
    }

    _fireEnemyBullet(x, y, ang, speed, radius = 3.2) {
      this.enemyBullets.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        radius
      });
      this.sound.enemyShoot();
    }

    _updateBullets(dt) {
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const bl = this.playerBullets[i];
        bl.age += dt;
        if (bl.spiral) {
          const perp = bl.baseAng + Math.PI / 2;
          const wave = Math.cos(bl.age * 28) * 115;
          bl.x += (Math.cos(bl.baseAng) * bl.speed + Math.cos(perp) * wave) * dt;
          bl.y += (Math.sin(bl.baseAng) * bl.speed + Math.sin(perp) * wave) * dt;
        } else {
          bl.x += bl.vx * dt;
          bl.y += bl.vy * dt;
        }

        if (bl.x < this.camX - 24 || bl.x > this.camX + W + 24 || bl.y < -24 || bl.y > H + 24) {
          this.playerBullets.splice(i, 1);
          continue;
        }

        let consumed = false;

        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (bl.hitIds && bl.hitIds.has(e)) continue;
          if (circleRect(bl.x, bl.y, bl.radius, e)) {
            e.hp -= bl.dmg;
            e.flashTimer = 0.08;
            Entities.createSpark(this.particles, bl.x, bl.y, bl.color, 4);

            if (e.hp <= 0) {
              this._destroyEnemy(e, j, bl.owner);
            } else {
              this.sound.enemyHit();
            }

            if (bl.pierce) {
              bl.hitIds.add(e);
            } else {
              consumed = true;
              break;
            }
          }
        }

        if (!consumed && this.bossActive && this.stage.boss && !this.stage.boss.defeated && this.stage.boss.core.hp > 0) {
          const b = this.stage.boss;
          for (const t of b.turrets) {
            if (t.destroyed) continue;
            const tr = { x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 };
            if (circleRect(bl.x, bl.y, bl.radius, tr)) {
              t.hp -= bl.dmg;
              t.flashTimer = 0.08;
              Entities.createSpark(this.particles, bl.x, bl.y, "#ffd447", 5);
              if (t.hp <= 0) {
                t.destroyed = true;
                this.hitstopTimer = 0.04;
                this._addShake(5);
                this.sound.explosion(1.3);
                Entities.createExplosion(this.particles, t.x, t.y, 1.3);
                this._addScore(1000, t.x, t.y - 12, bl.owner);
              } else {
                this.sound.enemyHit();
              }
              consumed = !bl.pierce;
              break;
            }
          }
          if (!consumed) {
            const cr = { x: b.core.x - b.core.r, y: b.core.y - b.core.r, w: b.core.r * 2, h: b.core.r * 2 };
            if (circleRect(bl.x, bl.y, bl.radius, cr)) {
              b.core.hp -= bl.dmg;
              b.core.flashTimer = 0.08;
              this.sound.enemyHit();
              Entities.createSpark(this.particles, bl.x, bl.y, "#ff772b", 5);
              consumed = true;
            }
          }
        }

        if (consumed) {
          this.playerBullets.splice(i, 1);
        }
      }

      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const eb = this.enemyBullets[i];
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        if (eb.x < this.camX - 20 || eb.x > this.camX + W + 20 || eb.y < -20 || eb.y > H + 20) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
        for (const p of this.players) {
          if (p.dead || p.outOfGame) continue;
          const pHurt = { x: p.x + 3, y: p.prone ? p.y + 18 : p.y + 4, w: p.w - 6, h: p.prone ? 10 : p.h - 6 };
          if (circleRect(eb.x, eb.y, eb.radius, pHurt)) {
            this.enemyBullets.splice(i, 1);
            this._killPlayer(p, false);
            break;
          }
        }
      }
    }

    _destroyEnemy(e, idx, owner) {
      this.enemies.splice(idx, 1);
      const ecx = e.x + e.w / 2;
      const ecy = e.y + e.h / 2;
      this._registerKill();
      this._addScore(e.score, ecx, ecy - 8, owner);

      if (e.type === "pod" || e.type === "itembox") {
        this.powerups.push(Entities.createPowerup(ecx, ecy, e.drop));
        this.sound.explosion(0.75);
        Entities.createExplosion(this.particles, ecx, ecy, 0.7);
      } else {
        const scale = e.type === "heavy" || e.type === "turret" ? 1.2 : 0.85;
        this.sound.explosion(scale);
        Entities.createExplosion(this.particles, ecx, ecy, scale);
        this._addShake(scale * 2.5);
      }
    }

    _updatePowerups(dt) {
      const platforms = this._getWalkablePlatforms();

      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pu = this.powerups[i];
        pu.life -= dt;
        pu.vy += GRAVITY * 0.75 * dt;
        const prevB = pu.y + pu.h;
        pu.x += pu.vx * dt;
        pu.y += pu.vy * dt;

        for (const pl of platforms) {
          if (pu.x + pu.w > pl.x && pu.x < pl.x + pl.w && prevB <= pl.y + 8 && pu.y + pu.h >= pl.y && pu.vy >= 0) {
            pu.y = pl.y - pu.h;
            pu.vy = -125;
            pu.vx *= 0.82;
            if (Math.abs(pu.vx) < 10) pu.vx = 0;
            break;
          }
        }

        let picked = false;
        for (const p of this.players) {
          if (!p.dead && !p.outOfGame && aabb(p, pu)) {
            this.powerups.splice(i, 1);
            this._applyPowerup(p, pu.kind, pu.x, pu.y);
            picked = true;
            break;
          }
        }
        if (picked) continue;

        if (pu.life <= 0 || pu.y > H + 30) {
          this.powerups.splice(i, 1);
        }
      }
    }

    _applyPowerup(p, kind, x, y) {
      this.sound.powerup();
      let label = kind;
      if (kind === "R") {
        p.rapid = true;
        label = "RAPID!";
      } else if (kind === "B") {
        p.barrierTimer = 8.0;
        label = "SHIELD!";
      } else {
        p.weapon = kind;
        label = Entities.WEAPONS[kind] ? Entities.WEAPONS[kind].name : kind;
      }
      this._addScore(500, undefined, undefined, p);
      this.floatingTexts.push({ x, y: y - 6, text: label, color: "#ffd447", life: 1.0 });
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.gravity) pt.vy += pt.gravity * dt;
        if (pt.kind === "ring") {
          pt.size = pt.maxSize * (1 - pt.life / pt.maxLife);
        }
      }
    }

    _updateFloatingTexts(dt) {
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    /* ================= RENDERING ================= */

    _render() {
      const ctx = this.ctx;
      const sx = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
      const sy = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));

      const cam = this.state === "TITLE" ? Math.sin(this.time * 0.22) * 180 + 260 : this.camX;

      if (this.stage.theme === "jungle") {
        this._drawJungleBackdrop(ctx, cam);
      } else if (this.stage.theme === "fortress") {
        this._drawFortressBackdrop(ctx, cam);
      } else {
        this._drawAlienBackdrop(ctx, cam);
      }

      ctx.save();
      ctx.translate(-Math.round(cam), 0);

      this._drawPlatforms(ctx, cam);
      this._drawBridges(ctx);
      this._drawCheckpointFlag(ctx);

      if (this.state !== "TITLE") {
        Sprites.drawBoss(ctx, this.stage.boss, this.time);

        for (const pu of this.powerups) {
          Sprites.drawPowerup(ctx, pu, this.time);
        }
        for (const e of this.enemies) {
          Sprites.drawEnemy(ctx, e, this.time);
        }
        for (const p of this.players) {
          if (!p.outOfGame) {
            Sprites.drawPlayer(ctx, p, this.time);
          }
        }
        this._drawBullets(ctx);
      }

      this._drawParticles(ctx);
      this._drawFloatingTexts(ctx);

      ctx.restore();

      if (this.flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${this.flashAlpha})`;
        ctx.fillRect(0, 0, W, H);
      }

      if (this.btnPause) {
        const canPause = this.state === "PLAYING" || this.state === "PAUSED";
        this.btnPause.disabled = !canPause;
      }

      if (this.state === "TITLE") {
        this._drawTitleOverlay(ctx);
      } else {
        this._drawHUD(ctx);
        if (this.state === "STAGE_INTRO") this._drawBanner(ctx, this.stage.name, this.coop ? "2P CO-OP — LOCK & LOAD!" : "LOCK & LOAD!");
        if (this.state === "PAUSED") this._drawBanner(ctx, "PAUSED", "PRESS P / ESC OR CLICK RESUME");
        if (this.state === "STAGE_CLEAR") this._drawBanner(ctx, "STAGE CLEAR!", "+5000 BONUS");
        if (this.state === "VICTORY") this._drawVictoryOverlay(ctx);
        if (this.state === "GAME_OVER") this._drawGameOverOverlay(ctx);
        if (this.bossWarningTimer > 0 && this.state === "PLAYING" && Math.floor(this.time * 8) % 2 === 0) {
          this._drawWarningBadge(ctx, this.stage.boss.name);
        }
      }

      ctx.restore();
    }

    _drawCheckpointFlag(ctx) {
      if (!this.stage.checkpointX) return;
      const x = Math.round(this.stage.checkpointX);
      const baseY = 204;
      ctx.fillStyle = "#c7d3e3";
      ctx.fillRect(x, baseY - 40, 3, 40);
      const wave = Math.sin(this.time * 8) * 2;
      ctx.fillStyle = this.checkpointReached ? "#7cf24a" : "#e63b2e";
      ctx.beginPath();
      ctx.moveTo(x + 3, baseY - 40);
      ctx.lineTo(x + 22, baseY - 34 + wave);
      ctx.lineTo(x + 3, baseY - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd447";
      ctx.fillRect(x - 1, baseY - 43, 5, 4);
    }

    _drawJungleBackdrop(ctx, cam) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#102138");
      sky.addColorStop(0.45, "#2b4560");
      sky.addColorStop(0.76, "#c26d48");
      sky.addColorStop(1, "#334d3e");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      const sunX = 335 - (cam * 0.02) % 80;
      ctx.fillStyle = "rgba(255, 198, 102, 0.25)";
      ctx.beginPath();
      ctx.arc(sunX, 92, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffcf73";
      ctx.beginPath();
      ctx.arc(sunX, 92, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#1d3142";
      const mOff = -(cam * 0.12) % 160;
      for (let x = mOff - 160; x < W + 160; x += 160) {
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.lineTo(x + 42, 118);
        ctx.lineTo(x + 92, 152);
        ctx.lineTo(x + 128, 102);
        ctx.lineTo(x + 160, H);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = "#193a2e";
      const hOff = -(cam * 0.28) % 120;
      for (let x = hOff - 120; x < W + 120; x += 120) {
        ctx.beginPath();
        ctx.arc(x + 30, 195, 58, Math.PI, 0);
        ctx.arc(x + 90, 200, 52, Math.PI, 0);
        ctx.lineTo(x + 145, H);
        ctx.lineTo(x - 30, H);
        ctx.closePath();
        ctx.fill();
      }

      for (const wf of this.stage.waterfalls) {
        const wx = Math.round(wf.x - cam);
        if (wx + wf.w < -40 || wx > W + 40) continue;

        ctx.fillStyle = "#1f2e2b";
        ctx.fillRect(wx - 16, 128, wf.w + 32, H - 128);
        ctx.fillStyle = "#2b3e36";
        ctx.fillRect(wx - 12, 134, 14, H - 134);
        ctx.fillRect(wx + wf.w - 2, 134, 14, H - 134);
        ctx.fillStyle = "#15211f";
        ctx.fillRect(wx - 8, 152, 6, 18);
        ctx.fillRect(wx + wf.w + 3, 174, 7, 22);
        ctx.fillStyle = "#1e6e31";
        ctx.fillRect(wx - 20, 122, wf.w + 40, 9);
        ctx.fillStyle = "#3ba84a";
        ctx.fillRect(wx - 20, 122, wf.w + 40, 3);

        const wg = ctx.createLinearGradient(wx, 128, wx + wf.w, 128);
        wg.addColorStop(0, "#15598a");
        wg.addColorStop(0.18, "#2986bf");
        wg.addColorStop(0.5, "#389ed6");
        wg.addColorStop(0.82, "#2986bf");
        wg.addColorStop(1, "#15598a");
        ctx.fillStyle = wg;
        ctx.fillRect(wx, 128, wf.w, H - 128);

        ctx.fillStyle = "#d8f6ff";
        for (let cx = 0; cx < wf.w; cx += 9) {
          const h = 4 + Math.sin(this.time * 12 + cx * 0.7) * 2;
          ctx.fillRect(wx + cx, 127, 7, h);
        }

        const s1 = (this.time * 110) % 44;
        const s2 = (this.time * 145) % 52;
        ctx.fillStyle = "rgba(145, 228, 255, 0.75)";
        for (let i = 0; i < Math.floor(wf.w / 10); i++) {
          const sx = wx + 4 + i * 10 + ((i * 7) % 3);
          const off = (i % 2 === 0 ? s1 : s2) + (i * 13) % 40;
          for (let sy = 128 + (off % 44) - 24; sy < 238; sy += 44) {
            const top = Math.max(129, sy);
            const len = Math.min(20 + (i % 3) * 6, 238 - top);
            if (len > 0) ctx.fillRect(sx, top, i % 3 === 0 ? 3 : 2, len);
          }
        }
        ctx.fillStyle = "rgba(235, 252, 255, 0.65)";
        for (let i = 0; i < Math.floor(wf.w / 18); i++) {
          const sx = wx + 9 + i * 18;
          const sy = 132 + ((this.time * 170 + i * 31) % 98);
          ctx.fillRect(sx, sy, 2, 16);
        }

        ctx.fillStyle = "rgba(180, 235, 255, 0.45)";
        for (let fx = -6; fx < wf.w + 6; fx += 12) {
          const r = 9 + Math.sin(this.time * 7 + fx * 0.4) * 3;
          ctx.beginPath();
          ctx.arc(wx + fx + 6, 234, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(235, 251, 255, 0.85)";
        for (let fx = 0; fx < wf.w; fx += 10) {
          const r = 5 + Math.sin(this.time * 11 + fx) * 2.2;
          ctx.beginPath();
          ctx.arc(wx + fx + 5, 237, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const pOff = -(cam * 0.55) % 140;
      for (let x = pOff - 140; x < W + 140; x += 140) {
        const px = Math.round(x + 48);
        const sway = Math.sin(this.time * 1.9 + x * 0.05) * 3.5;
        const lean = ((Math.round(x / 140) % 2 === 0) ? 1 : -1) * 5;
        for (let s = 0; s < 14; s++) {
          const t = s / 13;
          const tx = px + lean * t * t + sway * t * 0.5;
          const ty = 240 - s * 9;
          const tw = 9 - t * 3;
          ctx.fillStyle = s % 2 === 0 ? "#2a1d14" : "#3a291d";
          ctx.fillRect(Math.round(tx - tw / 2), ty - 9, Math.round(tw), 10);
        }
        const topX = px + lean + sway * 0.5;
        const topY = 114;
        for (const [fx, fy] of [[-34, -4], [-24, -18], [-4, -24], [18, -20], [34, -6], [20, 4], [-22, 6]]) {
          ctx.fillStyle = "#194d2f";
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.quadraticCurveTo(topX + fx * 0.55, topY + fy - 9, topX + fx, topY + fy * 0.4 + 8);
          ctx.lineTo(topX + fx * 0.45, topY + fy * 0.25 + 6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#2d7c46";
          ctx.beginPath();
          ctx.moveTo(topX, topY - 1);
          ctx.quadraticCurveTo(topX + fx * 0.5, topY + fy - 9, topX + fx * 0.85, topY + fy * 0.25 + 2);
          ctx.lineTo(topX + fx * 0.4, topY + fy * 0.15);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = "#5c3b20";
        ctx.fillRect(Math.round(topX - 4), topY + 2, 3, 3);
        ctx.fillRect(Math.round(topX + 1), topY + 3, 3, 3);
      }
    }

    _drawFortressBackdrop(ctx, cam) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#120c14");
      sky.addColorStop(0.5, "#3b1721");
      sky.addColorStop(1, "#181d26");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < 3; i++) {
        const baseX = 90 + i * 165;
        const ang = Math.sin(this.time * 0.8 + i * 2.1) * 0.45 - Math.PI / 2;
        ctx.save();
        ctx.translate(baseX, H);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(255, 190, 120, 0.08)";
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-42, -320);
        ctx.lineTo(42, -320);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = "#201721";
      const tOff = -(cam * 0.18) % 160;
      for (let x = tOff - 160; x < W + 160; x += 160) {
        ctx.fillRect(x + 12, 84, 52, 190);
        ctx.fillRect(x + 76, 114, 70, 160);
        ctx.fillStyle = "#ff4040";
        ctx.fillRect(x + 22, 102, 8, 4);
        ctx.fillRect(x + 42, 102, 8, 4);
        ctx.fillRect(x + 90, 134, 40, 4);
        ctx.fillStyle = "#201721";
      }

      const gOff = -(cam * 0.42) % 96;
      ctx.fillStyle = "#272e3a";
      for (let x = gOff - 96; x < W + 96; x += 96) {
        ctx.fillRect(x, 0, 10, H);
        ctx.fillRect(x + 10, 44, 86, 6);
        if (Math.floor(this.time * 4 + x) % 2 === 0) {
          ctx.fillStyle = "#ff3b2f";
          ctx.fillRect(x + 3, 42, 4, 4);
          ctx.fillStyle = "#272e3a";
        }
      }
    }

    _drawAlienBackdrop(ctx, cam) {
      // Bio-organic deep violet/crimson cavern
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#140717");
      sky.addColorStop(0.5, "#2b0d29");
      sky.addColorStop(1, "#1c0b18");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Pulsing alien bio-veins
      const pulse = 0.25 + Math.sin(this.time * 3.5) * 0.12;
      ctx.strokeStyle = `rgba(214, 65, 130, ${pulse})`;
      ctx.lineWidth = 3;
      const vOff = -(cam * 0.2) % 120;
      for (let x = vOff - 120; x < W + 120; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x + 20, 0);
        ctx.bezierCurveTo(x + 55, 80, x - 10, 160, x + 40, H);
        ctx.stroke();
      }

      // Hanging stalactites & egg sacs
      const cOff = -(cam * 0.45) % 90;
      for (let x = cOff - 90; x < W + 90; x += 90) {
        ctx.fillStyle = "#3a1630";
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 22, 42 + ((x * 3) % 18));
        ctx.lineTo(x + 48, 0);
        ctx.closePath();
        ctx.fill();
        // Glowing egg sac
        const glow = 0.5 + Math.sin(this.time * 5 + x) * 0.3;
        ctx.fillStyle = `rgba(160, 255, 70, ${glow * 0.65})`;
        ctx.beginPath();
        ctx.arc(x + 66, 224, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Acid fog at cavern floor
      ctx.fillStyle = "rgba(128, 255, 64, 0.16)";
      ctx.fillRect(0, 232, W, 38);
    }

    _drawPlatforms(ctx, cam) {
      for (const pl of this.stage.platforms) {
        if (pl.x + pl.w < cam - 20 || pl.x > cam + W + 20) continue;

        if (pl.type === "ground") {
          ctx.fillStyle = "#4d3523";
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          for (let rx = pl.x + 4; rx < pl.x + pl.w - 14; rx += 22) {
            const h1 = ((rx * 13) % 7) + 6;
            const y1 = pl.y + 13 + ((rx * 7) % 9);
            ctx.fillStyle = "#382518";
            ctx.fillRect(rx, y1, 14 + ((rx * 3) % 8), h1);
            ctx.fillStyle = "#61442d";
            ctx.fillRect(rx + 1, y1, 10, 2);
            const y2 = pl.y + 32 + ((rx * 11) % 10);
            ctx.fillStyle = "#2b1c12";
            ctx.fillRect(rx + 5, y2, 16, 10);
          }
          ctx.fillStyle = "#267d34";
          ctx.fillRect(pl.x, pl.y, pl.w, 8);
          ctx.fillStyle = "#5ed158";
          ctx.fillRect(pl.x, pl.y, pl.w, 3);
          ctx.fillStyle = "#267d34";
          for (let gx = pl.x + 4; gx < pl.x + pl.w - 6; gx += 12) {
            ctx.fillRect(gx, pl.y + 8, 5, ((gx * 5) % 4) + 2);
          }
        } else if (pl.type === "oneway") {
          ctx.fillStyle = "#4b3626";
          ctx.fillRect(pl.x, pl.y + 4, pl.w, pl.h - 4);
          ctx.fillStyle = "#31993e";
          ctx.fillRect(pl.x, pl.y, pl.w, 5);
          ctx.fillStyle = "#6ce362";
          ctx.fillRect(pl.x, pl.y, pl.w, 2);
          ctx.fillStyle = "#256e31";
          for (let vx = pl.x + 10; vx < pl.x + pl.w - 8; vx += 26) {
            ctx.fillRect(vx, pl.y + pl.h, 2, 7);
          }
        } else if (pl.type === "water") {
          ctx.fillStyle = "rgba(32, 138, 204, 0.78)";
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          const wave = Math.sin(this.time * 8) * 3;
          ctx.fillStyle = "#8ce9ff";
          for (let wx = pl.x; wx < pl.x + pl.w; wx += 18) {
            ctx.fillRect(wx + wave, pl.y, 10, 3);
          }
        } else if (pl.type === "steel") {
          ctx.fillStyle = "#2b3342";
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = "#5e6d85";
          ctx.fillRect(pl.x, pl.y, pl.w, 5);
          for (let hx = pl.x; hx < pl.x + pl.w - 6; hx += 12) {
            ctx.fillStyle = Math.floor((hx - pl.x) / 12) % 2 === 0 ? "#d9a226" : "#1c222b";
            ctx.fillRect(hx, pl.y + 5, 10, 3);
          }
          ctx.fillStyle = "#1d222c";
          for (let rx = pl.x + 16; rx < pl.x + pl.w; rx += 32) {
            ctx.fillRect(rx, pl.y + 10, 3, pl.h - 10);
          }
        } else if (pl.type === "oneway_steel") {
          ctx.fillStyle = "#3a4557";
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = "#8899b3";
          ctx.fillRect(pl.x, pl.y, pl.w, 3);
          ctx.fillStyle = "#ff5b2e";
          for (let rx = pl.x + 4; rx < pl.x + pl.w - 4; rx += 16) {
            ctx.fillRect(rx, pl.y + 6, 4, 2);
          }
        } else if (pl.type === "bio") {
          ctx.fillStyle = "#3d1633";
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = "#7a2c61";
          ctx.fillRect(pl.x, pl.y, pl.w, 6);
          ctx.fillStyle = "#b84f91";
          ctx.fillRect(pl.x, pl.y, pl.w, 2);
          for (let bx = pl.x + 6; bx < pl.x + pl.w - 10; bx += 22) {
            ctx.fillStyle = "#260b21";
            ctx.fillRect(bx, pl.y + 14 + ((bx * 3) % 8), 14, 10);
            ctx.fillStyle = "#7ae63e";
            ctx.fillRect(bx + 4, pl.y + 8, 4, 2);
          }
        } else if (pl.type === "oneway_bio") {
          ctx.fillStyle = "#5c214a";
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = "#d966ad";
          ctx.fillRect(pl.x, pl.y, pl.w, 3);
          ctx.fillStyle = "#8ff542";
          for (let vx = pl.x + 8; vx < pl.x + pl.w - 8; vx += 24) {
            ctx.fillRect(vx, pl.y + pl.h, 2, 6);
          }
        }
      }
    }

    _drawBridges(ctx) {
      for (const br of this.stage.bridges) {
        for (const seg of br.segments) {
          if (seg.broken) continue;
          const x = Math.round(seg.x);
          const y = Math.round(seg.y);
          ctx.fillStyle = this.stage.theme === "alien" ? "#5c1f48" : "#38291d";
          ctx.fillRect(x, y - 10, seg.w, 2);
          ctx.fillRect(x + 2, y - 10, 2, 10);
          ctx.fillRect(x + seg.w - 4, y - 10, 2, 10);
          ctx.fillStyle = this.stage.theme === "alien" ? "#7c2e64" : "#8a5a32";
          ctx.fillRect(x, y, seg.w, 7);
          ctx.fillStyle = this.stage.theme === "alien" ? "#cc66aa" : "#ba8049";
          ctx.fillRect(x, y, seg.w, 2);
          ctx.fillStyle = this.stage.theme === "alien" ? "#3b112c" : "#4d2f18";
          ctx.fillRect(x, y + 7, seg.w, 5);
          if (br.active && seg.id === br.nextIdx && Math.floor(this.time * 24) % 2 === 0) {
            ctx.fillStyle = "#ff5b2e";
            ctx.fillRect(x + seg.w / 2 - 3, y + 2, 6, 6);
          }
        }
      }
    }

    _drawBullets(ctx) {
      for (const bl of this.playerBullets) {
        ctx.save();
        if (bl.weapon === "L") {
          const ang = Math.atan2(bl.vy, bl.vx);
          ctx.translate(bl.x, bl.y);
          ctx.rotate(ang);
          ctx.fillStyle = "#3ee4ff";
          ctx.fillRect(-10, -2.5, 20, 5);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-8, -1, 16, 2);
        } else if (bl.weapon === "S") {
          ctx.fillStyle = "#ff4518";
          ctx.beginPath();
          ctx.arc(bl.x, bl.y, bl.radius + 1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff1a8";
          ctx.beginPath();
          ctx.arc(bl.x - 1, bl.y - 1, bl.radius * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = bl.color;
          ctx.beginPath();
          ctx.arc(bl.x, bl.y, bl.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(bl.x, bl.y, bl.radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const eb of this.enemyBullets) {
        const pulse = Math.floor(this.time * 22) % 2 === 0;
        ctx.fillStyle = pulse ? (this.stage.theme === "alien" ? "#9eff4a" : "#ff2b4b") : "#ff9b29";
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.radius + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawParticles(ctx) {
      for (const pt of this.particles) {
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.save();
        ctx.globalAlpha = pt.kind === "shell" ? 1 : alpha;
        if (pt.kind === "ring") {
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.fillRect(Math.round(pt.x - pt.size / 2), Math.round(pt.y - pt.size / 2), Math.ceil(pt.size), Math.ceil(pt.size));
        }
        ctx.restore();
      }
    }

    _drawFloatingTexts(ctx) {
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      for (const ft of this.floatingTexts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.6));
        ctx.fillStyle = "#000";
        ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      }
      ctx.globalAlpha = 1;
    }

    _drawPlayerHUDBlock(ctx, p, x, label, accent) {
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = accent;
      ctx.fillText(label, x, 15);
      ctx.fillStyle = "#fff";
      ctx.fillText(String(p.score).padStart(6, "0"), x + 16, 15);

      if (p.outOfGame) {
        ctx.fillStyle = "#ff4d4d";
        ctx.fillText("OUT", x, 27);
        return;
      }

      if (p.lives <= 5) {
        for (let i = 0; i < p.lives; i++) {
          const lx = x + i * 9;
          ctx.fillStyle = accent;
          ctx.fillRect(lx, 20, 6, 3);
          ctx.fillStyle = "#ffd447";
          ctx.fillRect(lx + 1, 23, 4, 5);
        }
      } else {
        ctx.fillStyle = accent;
        ctx.fillRect(x, 20, 6, 3);
        ctx.fillStyle = "#ffd447";
        ctx.fillRect(x + 1, 23, 4, 5);
        ctx.fillStyle = "#fff";
        ctx.fillText(`x${p.lives}`, x + 9, 28);
      }

      const wDef = Entities.WEAPONS[p.weapon] || Entities.WEAPONS.N;
      ctx.fillStyle = "#18202c";
      ctx.fillRect(x + 50, 19, 44, 10);
      ctx.strokeStyle = wDef.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 50.5, 19.5, 43, 9);
      ctx.fillStyle = wDef.color;
      ctx.textAlign = "center";
      ctx.fillText(p.rapid ? `${wDef.code}+R` : wDef.name.slice(0, 6), x + 72, 26.5);
    }

    _drawHUD(ctx) {
      const boxW = this.coop ? 286 : 244;
      ctx.fillStyle = "rgba(6, 10, 16, 0.58)";
      ctx.fillRect(6, 6, boxW, 28);

      this._drawPlayerHUDBlock(ctx, this.players[0], 11, "P1", "#ffd447");

      if (this.coop && this.players[1]) {
        this._drawPlayerHUDBlock(ctx, this.players[1], 114, "P2", "#3ee4ff");
        ctx.font = "bold 8px monospace";
        ctx.textAlign = "left";
        ctx.fillStyle = "#b8cce6";
        ctx.fillText(`STG ${this.stageIdx}/${Levels.TOTAL_STAGES}`, 216, 15);
        ctx.fillStyle = "#ff8552";
        ctx.fillText(`HI ${String(this.hiScore).padStart(6, "0")}`, 216, 26.5);
      } else {
        ctx.font = "bold 8px monospace";
        ctx.textAlign = "left";
        ctx.fillStyle = "#95a8c2";
        ctx.fillText("HI", 112, 15);
        ctx.fillStyle = "#ff8552";
        ctx.fillText(String(this.hiScore).padStart(7, "0"), 126, 15);
        ctx.fillStyle = "#b8cce6";
        ctx.fillText(`STG ${this.stageIdx}/${Levels.TOTAL_STAGES}`, 112, 26.5);
        if (this.players[0].barrierTimer > 0) {
          ctx.fillStyle = "#101824";
          ctx.fillRect(162, 21, 50, 5);
          ctx.fillStyle = "#48e5ff";
          ctx.fillRect(163, 22, 48 * Math.min(1, this.players[0].barrierTimer / 8), 3);
        }
      }

      // Combo badge
      if (this.comboCount >= 2 && this.state === "PLAYING") {
        ctx.fillStyle = "rgba(255, 91, 46, 0.85)";
        ctx.fillRect(6, 38, 62, 13);
        ctx.fillStyle = "#fff4b8";
        ctx.font = "bold 8px monospace";
        ctx.textAlign = "center";
        ctx.fillText(`COMBO x${this.comboCount}`, 37, 47);
      }

      if (this.bossActive && this.stage.boss && !this.stage.boss.defeated) {
        const b = this.stage.boss;
        const bw = 240;
        const bx = (W - bw) / 2;
        const by = H - 20;
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.fillRect(bx - 4, by - 11, bw + 8, 21);
        ctx.font = "bold 8px monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ff5b2e";
        ctx.fillText(b.name, W / 2, by - 3);
        ctx.fillStyle = "#2b1619";
        ctx.fillRect(bx, by, bw, 6);
        const ratio = Math.max(0, b.core.hp / b.core.maxHp);
        ctx.fillStyle = ratio > 0.35 ? "#ff4e2b" : "#ff1f5a";
        ctx.fillRect(bx, by, bw * ratio, 6);
        ctx.strokeStyle = "#ffd447";
        ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, 7);
      }

      if (!this.bossActive && this.enemies.length === 0 && this.state === "PLAYING" && Math.floor(this.time * 4) % 2 === 0) {
        ctx.fillStyle = "#ffd447";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "right";
        ctx.fillText("GO >>", W - 12, 54);
      }
    }

    _drawTitleOverlay(ctx) {
      ctx.fillStyle = "rgba(6, 10, 18, 0.44)";
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.textAlign = "center";

      ctx.font = "italic 900 40px 'Impact', 'Arial Black', sans-serif";
      ctx.fillStyle = "#0b0e14";
      ctx.fillText("STEEL VIPER", W / 2 + 4, 92 + 4);

      const grad = ctx.createLinearGradient(0, 50, 0, 96);
      grad.addColorStop(0, "#fff2b2");
      grad.addColorStop(0.45, "#ff7b29");
      grad.addColorStop(1, "#c91c22");
      ctx.fillStyle = grad;
      ctx.fillText("STEEL VIPER", W / 2, 92);
      ctx.strokeStyle = "#141014";
      ctx.lineWidth = 2;
      ctx.strokeText("STEEL VIPER", W / 2, 92);

      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#d9e6f7";
      ctx.fillText("3 STAGES • 1P / 2P CO-OP • RUN & GUN ARCADE", W / 2, 110);

      // 1P / 2P Co-Op Mode Selector Pills
      const drawPill = (x, y, w, h, label, active, activeCol) => {
        ctx.fillStyle = active ? activeCol : "rgba(18,24,36,0.85)";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = active ? "#fff" : "#4b5a73";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        ctx.fillStyle = active ? "#0b0f14" : "#b8c7dc";
        ctx.font = "bold 9px monospace";
        ctx.fillText(label, x + w / 2, y + h / 2 + 3);
      };

      drawPill(122, 132, 110, 19, "1P SOLO", !this.coop, "#ffd447");
      drawPill(248, 132, 110, 19, "2P CO-OP", this.coop, "#3ee4ff");

      // Stage Select Pills
      drawPill(120, 158, 74, 17, "1: JUNGLE", this.selectedStage === 1, "#5ed158");
      drawPill(203, 158, 74, 17, "2: BASE", this.selectedStage === 2, "#ff7b29");
      drawPill(286, 158, 74, 17, "3: HIVE", this.selectedStage === 3, "#e066ff");

      if (Math.floor(this.time * 2.4) % 2 === 0) {
        ctx.font = "bold 12px monospace";
        ctx.fillStyle = "#ffd447";
        ctx.fillText("PRESS ENTER / CLICK TO START", W / 2, 198);
      }

      if (this.coop) {
        ctx.font = "bold 8px monospace";
        ctx.fillStyle = "#8ce9ff";
        ctx.fillText("P1: WASD + SPACE + F   |   P2: ARROWS + K/NUM0 + L/NUM1", W / 2, 218);
      } else {
        const items = [
          ["M", "MACHINE", "#ffd447"],
          ["S", "SPREAD", "#ff6b35"],
          ["L", "LASER", "#3ee4ff"],
          ["F", "FIRE", "#ffaa2b"],
          ["B", "SHIELD", "#b388ff"]
        ];
        const startX = 112;
        items.forEach(([code, label, col], idx) => {
          const ix = startX + idx * 64;
          ctx.fillStyle = "#1a2230";
          ctx.fillRect(ix - 10, 212, 20, 14);
          ctx.strokeStyle = col;
          ctx.strokeRect(ix - 9.5, 212.5, 19, 13);
          ctx.fillStyle = col;
          ctx.font = "bold 9px monospace";
          ctx.fillText(code, ix, 222);
          ctx.fillStyle = "#b8c7dc";
          ctx.font = "bold 7px monospace";
          ctx.fillText(label, ix, 234);
        });
      }

      ctx.font = "bold 8px monospace";
      ctx.fillStyle = "#93a8c4";
      ctx.fillText(`HIGH SCORE: ${String(this.hiScore).padStart(7, "0")}   •   TAB: 1P/2P   •   1/2/3: STAGE`, W / 2, 254);

      if (this.konamiBannerTimer > 0) {
        ctx.fillStyle = "#7cf24a";
        ctx.font = "bold 11px monospace";
        ctx.fillText("★ 30 LIVES CODE ACTIVATED! ★", W / 2, 125);
      }

      ctx.restore();
    }

    _drawBanner(ctx, title, sub) {
      ctx.fillStyle = "rgba(6, 10, 18, 0.62)";
      ctx.fillRect(0, 96, W, 74);
      ctx.strokeStyle = "#ff5b2e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 96);
      ctx.lineTo(W, 96);
      ctx.moveTo(0, 170);
      ctx.lineTo(W, 170);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = "bold 20px monospace";
      ctx.fillStyle = "#ffd447";
      ctx.fillText(title, W / 2, 130);
      ctx.font = "bold 10px monospace";
      ctx.fillStyle = "#e6eef8";
      ctx.fillText(sub, W / 2, 150);
    }

    _drawWarningBadge(ctx, bossName) {
      ctx.fillStyle = "rgba(180, 20, 24, 0.8)";
      ctx.fillRect(W / 2 - 110, 52, 220, 24);
      ctx.strokeStyle = "#ffd447";
      ctx.strokeRect(W / 2 - 110, 52, 220, 24);
      ctx.textAlign = "center";
      ctx.font = "bold 10px monospace";
      ctx.fillStyle = "#fff";
      ctx.fillText(`WARNING: ${bossName}`, W / 2, 67.5);
    }

    _drawGameOverOverlay(ctx) {
      ctx.fillStyle = "rgba(8, 6, 10, 0.72)";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.font = "bold 30px monospace";
      ctx.fillStyle = "#ff3b2f";
      ctx.fillText("GAME OVER", W / 2, 118);
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(`FINAL SCORE: ${String(this.score).padStart(7, "0")}`, W / 2, 146);
      ctx.fillStyle = "#ffd447";
      ctx.fillText(`HIGH SCORE:  ${String(this.hiScore).padStart(7, "0")}`, W / 2, 164);
      if (Math.floor(this.time * 2.5) % 2 === 0) {
        ctx.fillStyle = "#7cf24a";
        ctx.fillText("PRESS ENTER / CLICK TO RETRY", W / 2, 198);
      }
    }

    _drawVictoryOverlay(ctx) {
      ctx.fillStyle = "rgba(8, 12, 20, 0.74)";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.font = "bold 26px monospace";
      ctx.fillStyle = "#ffd447";
      ctx.fillText("MISSION COMPLETE!", W / 2, 106);
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = "#7cf24a";
      ctx.fillText("THE XENO HEART HAS BEEN DESTROYED", W / 2, 132);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(`FINAL SCORE: ${String(this.score).padStart(7, "0")}`, W / 2, 158);
      if (Math.floor(this.time * 2.5) % 2 === 0) {
        ctx.fillStyle = "#ffd447";
        ctx.fillText("PRESS ENTER / CLICK TO PLAY AGAIN", W / 2, 196);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("gameCanvas");
    if (canvas) {
      global.SV.game = new Game(canvas);
    }
  });
})(window);
