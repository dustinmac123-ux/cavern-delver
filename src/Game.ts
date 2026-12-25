import { AudioEngine } from './engine/Audio';
import { Camera } from './engine/Camera';
import { GHOST_SPAWN_SECONDS, GRAVITY, MAX_FALL_SPEED, TILE_SIZE, VIEW_H, VIEW_W } from './engine/Constants';
import { Input } from './engine/Input';
import { TouchControls } from './engine/TouchControls';
import { aabbOverlap, moveBody } from './engine/Physics';
import {
  createEnemy,
  createOlmec,
  createShopkeeper,
  EnemyEntity,
  GhostEntity,
  OlmecBoss,
  ShopkeeperEntity,
  updateEnemy,
  updateGhost,
  updateOlmec,
  updateShopkeeper,
} from './entities/Enemies';
import {
  BombEntity,
  BoulderEntity,
  createBomb,
  createPickup,
  createRope,
  CrushTrapEntity,
  getTreasureValue,
  isAutoCollectTreasure,
  isCarryableKind,
  LandmineEntity,
  PickupEntity,
  ProjectileEntity,
  RopeEntity,
  updateBomb,
  updateRope,
} from './entities/Objects';
import { Player } from './entities/Player';
import { LightingSystem } from './graphics/Lighting';
import { ParticleSystem } from './graphics/Particles';
import { LightSource, SpriteRenderer } from './graphics/SpriteAtlas';
import { HUD } from './systems/HUD';
import { createNewRun, HighScore, loadHighScore, RunState, saveHighScore } from './systems/RunState';
import { RNG } from './utils/RNG';
import { BIOMES, getBiomeForStage, getStageLabel } from './world/Biomes';
import { GeneratedLevel, generateLevel } from './world/LevelGenerator';
import { Tile } from './world/TileMap';

type ScreenMode = 'title' | 'playing' | 'paused' | 'level_clear' | 'game_over' | 'victory';

export class Game {
  private input = new Input();
  private audio = new AudioEngine();
  private camera = new Camera();
  private particles = new ParticleSystem();
  private lighting = new LightingSystem();

  private mode: ScreenMode = 'title';
  private seed = RNG.randomSeed();
  private highScore: HighScore = loadHighScore();
  private run: RunState = createNewRun(this.seed);

  private level!: GeneratedLevel;
  private player!: Player;
  private enemies: EnemyEntity[] = [];
  private pickups: PickupEntity[] = [];
  private bombs: BombEntity[] = [];
  private ropes: RopeEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private boulders: BoulderEntity[] = [];
  private crushTraps: CrushTrapEntity[] = [];
  private landmines: LandmineEntity[] = [];
  private shopkeeper: ShopkeeperEntity | null = null;
  private ghost: GhostEntity = { x: 0, y: 0, active: false };
  private olmec: OlmecBoss | null = null;

  private idolTriggered = false;
  private altarIntact = true;
  private time = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private mouseX = -1;
  private mouseY = -1;

  constructor(canvas?: HTMLCanvasElement) {
    if (canvas) {
      new TouchControls(this.input, canvas);
      canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        this.mouseX = ((e.clientX - rect.left) / rect.width) * VIEW_W;
        this.mouseY = ((e.clientY - rect.top) / rect.height) * VIEW_H;
      });
      canvas.addEventListener('mouseleave', () => {
        this.mouseX = -1;
        this.mouseY = -1;
      });
    }
    const stuckBtn = document.getElementById('stuck-btn');
    if (stuckBtn) {
      const onStuck = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        this.unstuckPlayer();
      };
      stuckBtn.addEventListener('click', onStuck);
      stuckBtn.addEventListener('touchstart', onStuck, { passive: false });
    }
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        this.audio.muted = !this.audio.muted;
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        this.unstuckPlayer();
      }
    });
  }

  public unstuckPlayer(): void {
    if ((this.mode !== 'playing' && this.mode !== 'paused') || !this.player || !this.player.alive) return;
    if (this.mode === 'paused') this.mode = 'playing';

    this.player.x = this.level.entrance.x;
    this.player.y = this.level.entrance.y - 8;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.climbing = false;
    this.player.ledgeGrabbing = false;
    this.player.wallClinging = false;
    this.player.stunTimer = 0;
    this.player.wasFalling = false;
    this.player.invulnTimer = 1.5;

    // If completely out of both ropes and bombs, grant an emergency rope so you can keep going
    if (this.run.ropes === 0 && this.run.bombs === 0) {
      this.run.ropes = 1;
      this.particles.popup(this.player.x, this.player.y - 18, '+1 EMERGENCY ROPE', '#73e06b');
    }

    this.particles.burst(this.player.x, this.player.y, 14, ['#ffe566', '#6ec8ff', '#ffffff'], 2.4, 0.2);
    this.particles.popup(this.player.x, this.player.y - 10, 'WARPED TO ENTRANCE!', '#ffe566');
    this.camera.snapTo(this.player.x, this.player.y, this.level.map.worldW, this.level.map.worldH);
    this.audio.door();
  }

  private startNewRun(keepSeed = false): void {
    if (!keepSeed) {
      this.seed = RNG.randomSeed();
    }
    this.run = createNewRun(this.seed);
    this.loadStage(1);
    this.mode = 'playing';
  }

  private loadStage(stage: number): void {
    this.run.stage = stage;
    this.run.levelGold = 0;
    this.run.levelTime = 0;
    this.run.companionRescued = false;

    const biome = getBiomeForStage(stage);
    const rng = new RNG(`${this.run.seed}-S${stage}`);
    this.level = generateLevel(stage, biome, rng, this.run.udjatEye);

    this.player = new Player(this.level.entrance.x, this.level.entrance.y - 8);
    this.enemies = this.level.enemies.map((e) => createEnemy(e.x, e.y, e.kind));
    this.pickups = this.level.pickups.map((p) => createPickup(p.x, p.y, p.kind, p.price ?? 0));
    this.bombs = [];
    this.ropes = [];
    this.projectiles = [];
    this.boulders = [];
    this.particles.clear();
    this.idolTriggered = false;
    this.altarIntact = true;

    if (this.level.idolPos) {
      this.pickups.push(createPickup(this.level.idolPos.x, this.level.idolPos.y, 'idol', 0));
    }
    if (this.level.companionPos) {
      this.pickups.push(createPickup(this.level.companionPos.x, this.level.companionPos.y, 'companion', 0));
    }

    // Shopkeeper
    if (this.level.shop) {
      this.shopkeeper = createShopkeeper(
        this.level.shop.keeperX,
        this.level.shop.keeperY,
        this.run.shopkeeperAggro,
        this.level.shop.x + 20,
        this.level.shop.x + this.level.shop.w - 20
      );
    } else if (this.run.shopkeeperAggro && !this.level.isBossLevel) {
      // Angry shopkeeper guards the exit!
      this.shopkeeper = createShopkeeper(
        this.level.exit.x,
        this.level.exit.y - 10,
        true,
        this.level.exit.x - 40,
        this.level.exit.x + 40
      );
    } else {
      this.shopkeeper = null;
    }

    // Crush traps & landmines
    this.crushTraps = this.level.crushTraps.map((c) => ({
      x: c.x,
      y: c.y,
      homeX: c.x,
      homeY: c.y,
      vx: 0,
      vy: 0,
      state: 'idle',
      timer: 0,
    }));
    this.landmines = this.level.landmines.map((l) => ({
      x: l.x,
      y: l.y,
      triggered: false,
      fuse: 0.65,
      alive: true,
    }));

    // Ghost
    this.ghost = { x: 0, y: 0, active: false };

    // Olmec Boss on 4-4
    if (this.level.isBossLevel) {
      this.olmec = createOlmec(this.level.map.worldW / 2, 18 * TILE_SIZE);
    } else {
      this.olmec = null;
    }

    this.camera.snapTo(this.player.x, this.player.y, this.level.map.worldW, this.level.map.worldH);

    const biomeName = BIOMES[biome].name;
    this.showBanner(
      this.level.levelFeeling
        ? `${getStageLabel(stage)} ${biomeName} — ${this.level.levelFeeling}`
        : `${getStageLabel(stage)} ${biomeName}`,
      3.0
    );
  }

  private showBanner(text: string, duration = 2.2): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  update(dt: number): void {
    this.time += dt;
    this.input.update();

    if (this.mode === 'title') {
      if (this.input.justPressed('restart')) {
        this.seed = RNG.randomSeed();
        this.audio.coin();
      }
      if (this.input.anyConfirm()) {
        this.audio.door();
        this.startNewRun(true);
      }
      return;
    }

    if (this.mode === 'paused') {
      if (this.input.justPressed('pause')) {
        this.mode = 'playing';
      } else if (this.input.justPressed('restart')) {
        this.startNewRun(false);
      }
      return;
    }

    if (this.mode === 'level_clear') {
      if (this.input.anyConfirm()) {
        this.audio.door();
        this.loadStage(this.run.stage + 1);
        this.mode = 'playing';
      }
      return;
    }

    if (this.mode === 'game_over' || this.mode === 'victory') {
      if (this.input.justPressed('jump') || this.input.justPressed('restart')) {
        this.audio.door();
        this.startNewRun(false);
      } else if (this.input.justPressed('pause')) {
        this.mode = 'title';
      }
      return;
    }

    // Playing mode
    if (this.input.justPressed('pause')) {
      this.mode = 'paused';
      return;
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);

    this.run.levelTime += dt;
    this.run.totalTime += dt;

    // Ghost timer check
    if (!this.ghost.active && !this.level.isBossLevel && this.run.levelTime >= GHOST_SPAWN_SECONDS) {
      this.ghost.active = true;
      this.ghost.x = this.player.x < this.level.map.worldW / 2 ? this.level.map.worldW - 24 : 24;
      this.ghost.y = this.player.y;
      this.audio.ghostWarn();
      this.showBanner('A CHILL RUNS DOWN YOUR SPINE!', 3.0);
    }

    // Update Player
    this.player.update(this.input, this.level.map, this.ropes, this.run, dt, {
      onJump: () => {
        this.audio.jump();
        this.particles.dust(this.player.x, this.player.y + this.player.hh, 3);
      },
      onLedgeGrab: () => this.audio.ledgeGrab(),
      onWhip: () => this.audio.whip(),
      onBomb: () => {
        const vx = this.input.down('down') && this.player.onGround ? this.player.facing * 0.5 : this.player.facing * 3.6;
        const vy = this.input.down('down') && this.player.onGround ? 0 : this.input.down('up') ? -4.5 : -2.2;
        this.bombs.push(createBomb(this.player.x + this.player.facing * 4, this.player.y - 2, vx, vy, this.run.paste));
        this.audio.throw();
      },
      onRope: (dropDown) => {
        this.ropes.push(createRope(this.player.x, this.player.y, dropDown));
        this.audio.rope();
      },
      onThrow: (item) => {
        this.audio.throw();
        if (item.kind === 'idol' && !this.idolTriggered) {
          this.triggerIdolTrap();
        }
      },
      onTryPickup: () => this.tryPickupNearby(),
      onUseTool: () => this.useHeldTool(),
      onFallDamage: (dmg) => {
        if (this.player.damage(dmg, 0, -2.5, this.run, 'Fatal Fall')) {
          this.audio.hurt();
          this.camera.shake(4, 0.2);
          this.particles.blood(this.player.x, this.player.y, 8);
        }
      },
      onSpringBounce: () => {
        this.audio.jump();
        this.particles.dust(this.player.x, this.player.y + 6, 5);
      },
      onJetpackFlame: () => {
        if (Math.random() < 0.5) {
          this.particles.ember(this.player.x - this.player.facing * 5, this.player.y + 6);
        }
      },
    });

    // Check drop held tool (Down + Door/E), buy shop item, or enter exit door
    if (this.input.justPressed('door') && this.input.down('down') && this.run.heldTool) {
      const dropped = createPickup(this.player.x + this.player.facing * 6, this.player.y, this.run.heldTool, 0);
      dropped.vx = this.player.facing * 1.2;
      this.pickups.push(dropped);
      this.particles.popup(this.player.x, this.player.y - 12, `DROPPED ${this.run.heldTool.toUpperCase()}`, '#d9b589');
      this.run.heldTool = null;
      this.audio.throw();
    } else if (this.input.justPressed('door') || (this.input.justPressed('up') && this.player.onGround)) {
      if (!this.tryBuyShopItem() && !this.tryOpenNearbyContainer()) {
        this.tryEnterExitDoor();
      }
    }

    // Check Whip collisions
    this.handleWhipHits();

    // Update Ropes
    for (const r of this.ropes) updateRope(r, this.level.map);

    // Update Bombs
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      const res = updateBomb(b, this.level.map, dt);
      if (res.tick) this.audio.bombTick();
      if (res.explode) {
        this.bombs.splice(i, 1);
        this.detonateExplosion(b.x, b.y, 34);
      }
    }

    // Update Pickups
    this.updatePickups(dt);

    // Update Projectiles
    this.updateProjectiles(dt);

    // Update Arrow Traps
    this.updateArrowTraps();

    // Update Hazards (Spikes, Lava, Crush Traps, Landmines, Boulders)
    this.updateHazards(dt);

    // Update Enemies
    this.updateEnemies(dt);

    // Update Kali Altar sacrifices
    this.updateKaliAltar();

    // Update Shopkeeper
    if (this.shopkeeper && this.shopkeeper.alive) {
      const skPrevVy = this.shopkeeper.vy;
      updateShopkeeper(this.shopkeeper, this.player, this.level.map, dt, (sx, sy, dir) => {
        this.fireShotgun(sx, sy, dir, false);
      });
      const skTx = Math.floor(this.shopkeeper.x / TILE_SIZE);
      const skTy = Math.floor((this.shopkeeper.y + this.shopkeeper.hh - 2) / TILE_SIZE);
      const skTile = this.level.map.get(skTx, skTy);
      if ((skTile === Tile.SPIKES && skPrevVy > 1.2) || skTile === Tile.LAVA) {
        this.killShopkeeper();
      }
      // Shop theft detection: player carried an unpaid item out of shop bounds
      if (this.level.shop && !this.shopkeeper.angry) {
        const s = this.level.shop;
        for (const p of this.pickups) {
          if (p.price > 0) {
            const outside = p.x < s.x - 4 || p.x > s.x + s.w + 4 || p.y < s.y - 4 || p.y > s.y + s.h + 4;
            if (outside) {
              this.aggroShopkeeper('THIEF!');
              p.price = 0;
            }
          }
        }
      }
      // Angry shopkeeper contact damage
      if (
        this.shopkeeper.angry &&
        aabbOverlap(this.player.x, this.player.y, this.player.hw, this.player.hh, this.shopkeeper.x, this.shopkeeper.y, 5, 7)
      ) {
        if (this.player.damage(1, Math.sign(this.player.x - this.shopkeeper.x) * 3.5, -3.2, this.run, 'Angry Shopkeeper')) {
          this.audio.hurt();
          this.camera.shake(4, 0.2);
        }
      }
    }

    // Update Ghost
    if (this.ghost.active) {
      updateGhost(this.ghost, this.player, dt);
      if (Math.hypot(this.player.x - this.ghost.x, this.player.y - this.ghost.y) < 13) {
        this.player.damage(99, 0, -3, this.run, 'The Ghost');
        this.audio.hurt();
      }
    }

    // Update Olmec Boss
    if (this.olmec && this.olmec.alive) {
      updateOlmec(this.olmec, this.player, this.level.map, dt, {
        onStomp: (sx, sy) => {
          this.audio.crush();
          this.camera.shake(6, 0.28);
          this.particles.rubble(sx, sy, '#c4a466', '#8c7248', 14);
        },
        onSpawnEnemy: (sx, sy) => {
          if (this.enemies.length < 6) {
            this.enemies.push(createEnemy(sx, sy, Math.random() < 0.5 ? 'snake' : 'bat'));
          }
        },
        onDefeated: () => {
          this.run.olmecDefeated = true;
          this.audio.explosion();
          this.audio.victory();
          this.camera.shake(8, 0.6);
          this.showBanner('OLMEC SANK INTO THE LAVA! HEAD TO THE EXIT!', 4.0);
        },
      });
      // Olmec stomp / body contact
      if (
        this.olmec.state !== 'sinking' &&
        aabbOverlap(this.player.x, this.player.y, this.player.hw, this.player.hh, this.olmec.x, this.olmec.y, this.olmec.w / 2 - 2, this.olmec.h / 2 - 2)
      ) {
        const fatal = this.olmec.state === 'stomp' && this.player.y > this.olmec.y + 10;
        if (this.player.damage(fatal ? 99 : 2, Math.sign(this.player.x - this.olmec.x) * 4, -3.5, this.run, 'Crushed by Olmec')) {
          this.audio.hurt();
          this.camera.shake(5, 0.25);
        }
      }
    }

    // Torch ambient embers
    for (const t of this.level.torches) {
      if (Math.random() < 0.04) {
        this.particles.ember(t.x, t.y - 4);
      }
    }

    // Particles & Camera
    this.particles.update(dt);
    const lookY =
      this.player.onGround && Math.abs(this.player.vx) < 0.1
        ? (this.input.down('down') ? 1 : 0) - (this.input.down('up') ? 1 : 0)
        : 0;
    this.camera.update(this.player.x, this.player.y, lookY, this.level.map.worldW, this.level.map.worldH, dt);

    // Check death
    if (!this.player.alive) {
      this.highScore = saveHighScore(this.run, false);
      this.mode = 'game_over';
    }
  }

  private tryPickupNearby(): boolean {
    // Allow picking up stunned enemies (e.g., to carry onto a Kali Altar!)
    for (const e of this.enemies) {
      if (!e.alive || e.state !== 'stun') continue;
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 18) {
        this.player.carriedEnemy = e;
        this.audio.throw();
        return true;
      }
    }
    for (const p of this.pickups) {
      if (!p.alive || p.carried) continue;
      if (!isCarryableKind(p.kind)) continue;
      if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 16) {
        if (p.kind === 'shotgun' || p.kind === 'mattock' || p.kind === 'boomerang') {
          if (p.price > 0) {
            // Pick up unpaid shop weapon (shopkeeper watches!)
            this.player.carried = p;
            p.carried = true;
            return true;
          }
          this.equipTool(p.kind);
          p.alive = false;
          this.audio.coin();
          return true;
        }
        this.player.carried = p;
        p.carried = true;
        if (p.kind === 'idol' && !this.idolTriggered) {
          this.triggerIdolTrap();
        }
        return true;
      }
    }
    return false;
  }

  private equipTool(kind: 'shotgun' | 'mattock' | 'boomerang'): void {
    this.run.heldTool = kind;
    if (kind === 'mattock') this.run.mattockUses = 18;
    this.particles.popup(this.player.x, this.player.y - 12, kind.toUpperCase() + '!', '#ffe566');
  }

  private useHeldTool(): void {
    const tool = this.run.heldTool;
    if (tool === 'shotgun') {
      this.player.weaponCooldown = 0.45;
      this.fireShotgun(this.player.x + this.player.facing * 8, this.player.y - 1, this.player.facing, true);
      this.player.vx -= this.player.facing * 2.2; // crisp recoil
    } else if (tool === 'mattock') {
      this.player.weaponCooldown = 0.25;
      // Mattock also deals melee damage to enemies and opens pots/crates/chests!
      let hitSomething = false;
      const mx = this.player.x + this.player.facing * 12;
      const my = this.player.y;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (aabbOverlap(mx, my, 12, 8, e.x, e.y, e.hw, e.hh)) {
          this.damageEnemy(e, 2, this.player.facing * 2.5, -2.5);
          hitSomething = true;
        }
      }
      for (const p of this.pickups) {
        if (!p.alive || p.carried) continue;
        if (aabbOverlap(mx, my, 13, 9, p.x, p.y, 7, 7)) {
          if (p.kind === 'pot') { this.breakPot(p); hitSomething = true; }
          else if (p.kind === 'crate') { this.openCrate(p); hitSomething = true; }
          else if (p.kind === 'chest') { this.openChest(p); hitSomething = true; }
        }
      }
      const tx = Math.floor((this.player.x + this.player.facing * 12) / TILE_SIZE);
      const ty = Math.floor((this.player.y + (this.input.down('down') ? 10 : 0)) / TILE_SIZE);
      if (this.level.map.isDestructible(tx, ty) && this.level.map.get(tx, ty) !== Tile.AIR) {
        this.level.map.set(tx, ty, Tile.AIR);
        const bc = BIOMES[this.level.biome];
        this.particles.rubble(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, bc.rubbleA, bc.rubbleB, 8);
        this.audio.potBreak();
        this.run.mattockUses--;
        if (this.run.mattockUses <= 0) {
          this.run.heldTool = null;
          this.particles.popup(this.player.x, this.player.y - 12, 'MATTOCK BROKE!', '#ff6b6b');
        }
      } else if (!hitSomething) {
        this.audio.whip();
      }
    } else if (tool === 'boomerang') {
      this.player.weaponCooldown = 0.7;
      this.audio.throw();
      this.projectiles.push({
        x: this.player.x + this.player.facing * 6,
        y: this.player.y - 2,
        vx: this.player.facing * 4.5,
        vy: -0.4,
        kind: 'boomerang',
        fromPlayer: true,
        damage: 2,
        life: 1.4,
        returnTimer: 0.35,
        alive: true,
      });
    }
  }

  private fireShotgun(x: number, y: number, dir: number, fromPlayer: boolean): void {
    this.audio.shotgun();
    this.camera.shake(3.5, 0.14);
    for (let i = -2; i <= 2; i++) {
      this.projectiles.push({
        x,
        y,
        vx: dir * (6.2 + Math.random() * 1.2),
        vy: i * 0.45 + (Math.random() - 0.5) * 0.25,
        kind: 'pellet',
        fromPlayer,
        damage: 2,
        life: 0.36,
        alive: true,
      });
    }
    this.particles.burst(x, y, 6, ['#ffe566', '#ff8c2b', '#888'], 2.4, 0, 2, 3, 0.2);
  }

  private tryOpenNearbyContainer(): boolean {
    for (const p of this.pickups) {
      if (!p.alive || p.carried || p.price > 0) continue;
      if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 20) {
        if (p.kind === 'chest') {
          this.openChest(p);
          return true;
        } else if (p.kind === 'crate') {
          this.openCrate(p);
          return true;
        } else if (p.kind === 'locked_chest') {
          this.particles.popup(p.x, p.y - 12, 'LOCKED! NEED GOLDEN KEY', '#ffe066');
          this.audio.throw();
          return true;
        }
      }
    }
    return false;
  }

  private tryBuyShopItem(): boolean {
    for (const p of this.pickups) {
      if (!p.alive || p.price <= 0) continue;
      if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 18) {
        if (this.run.gold >= p.price) {
          this.run.gold -= p.price;
          p.price = 0;
          this.audio.buy();
          this.applyEquipmentOrSupply(p);
          return true;
        } else {
          this.particles.popup(p.x, p.y - 12, 'NEED MORE GOLD!', '#ff6b6b');
          return true;
        }
      }
    }
    return false;
  }

  private applyEquipmentOrSupply(p: PickupEntity): void {
    const k = p.kind;
    if (k === 'bomb_bag') {
      this.run.bombs += 3;
      this.particles.popup(p.x, p.y - 10, '+3 BOMBS', '#ffe566');
      p.alive = false;
    } else if (k === 'bomb_box') {
      this.run.bombs += 12;
      this.particles.popup(p.x, p.y - 10, '+12 BOMBS', '#ffe566');
      p.alive = false;
    } else if (k === 'rope_pile') {
      this.run.ropes += 3;
      this.particles.popup(p.x, p.y - 10, '+3 ROPES', '#ffe566');
      p.alive = false;
    } else if (k === 'spring_shoes') {
      this.run.springShoes = true;
      this.particles.popup(p.x, p.y - 10, 'SPRING SHOES!', '#73e06b');
      p.alive = false;
    } else if (k === 'spike_shoes') {
      this.run.spikeShoes = true;
      this.particles.popup(p.x, p.y - 10, 'SPIKE SHOES!', '#d9e3f0');
      p.alive = false;
    } else if (k === 'climbing_gloves') {
      this.run.climbingGloves = true;
      this.particles.popup(p.x, p.y - 10, 'CLIMB GLOVES!', '#ff9947');
      p.alive = false;
    } else if (k === 'cape') {
      this.run.cape = true;
      this.particles.popup(p.x, p.y - 10, 'CAPE!', '#ff6b6b');
      p.alive = false;
    } else if (k === 'jetpack') {
      this.run.jetpack = true;
      this.particles.popup(p.x, p.y - 10, 'JETPACK!', '#6ec8ff');
      p.alive = false;
    } else if (k === 'paste') {
      this.run.paste = true;
      this.particles.popup(p.x, p.y - 10, 'STICKY PASTE!', '#d9f2ff');
      p.alive = false;
    } else if (k === 'compass') {
      this.run.compass = true;
      this.particles.popup(p.x, p.y - 10, 'COMPASS!', '#ffe066');
      p.alive = false;
    } else if (k === 'spectacles') {
      this.run.spectacles = true;
      this.particles.popup(p.x, p.y - 10, 'SPECTACLES!', '#6ec8ff');
      p.alive = false;
    } else if (k === 'udjat_eye') {
      this.run.udjatEye = true;
      this.particles.popup(p.x, p.y - 10, 'UDJAT EYE!', '#ffe066');
      p.alive = false;
    } else if (k === 'kapala') {
      this.run.kapala = true;
      this.particles.popup(p.x, p.y - 10, 'THE KAPALA!', '#ff4d6d');
      p.alive = false;
    } else if (k === 'shotgun' || k === 'mattock' || k === 'boomerang') {
      this.equipTool(k);
      p.alive = false;
    }
  }

  private tryEnterExitDoor(): void {
    const ex = this.level.exit;
    if (Math.hypot(this.player.x - ex.x, this.player.y - (ex.y - 8)) < 18) {
      if (this.level.isBossLevel && !this.run.olmecDefeated) {
        this.showBanner('DEFEAT OLMEC FIRST!', 1.5);
        return;
      }
      // Carrying Idol or Companion through exit grants bonuses!
      if (this.player.carried) {
        if (this.player.carried.kind === 'idol') {
          const val = getTreasureValue('idol', BIOMES[this.level.biome].goldMult);
          this.run.gold += val;
          this.run.levelGold += val;
        } else if (this.player.carried.kind === 'companion') {
          this.run.companionRescued = true;
          this.run.hp = Math.min(this.run.maxHp, this.run.hp + 1);
        }
      }

      this.audio.door();
      if (this.level.isBossLevel || this.run.stage >= 16) {
        this.highScore = saveHighScore(this.run, true);
        this.audio.victory();
        this.mode = 'victory';
      } else {
        this.mode = 'level_clear';
      }
    }
  }

  private triggerIdolTrap(): void {
    this.idolTriggered = true;
    this.audio.boulder();
    this.camera.shake(6, 0.5);
    this.showBanner('THE IDOL TRIGGERED A BOULDER TRAP!', 2.6);
    const dir = this.player.x < this.level.map.worldW / 2 ? 1 : -1;
    this.boulders.push({
      x: this.player.x - dir * 130,
      y: Math.max(48, this.player.y - 36),
      vx: dir * 2.8,
      vy: 0,
      radius: 15,
      angle: 0,
      alive: true,
    });
  }

  private aggroShopkeeper(msg: string): void {
    this.run.shopkeeperAggro = true;
    if (this.shopkeeper && !this.shopkeeper.angry) {
      this.shopkeeper.angry = true;
      this.audio.shopAngry();
      this.showBanner(`SHOPKEEPER: ${msg}`, 2.5);
    }
  }

  private handleWhipHits(): void {
    const box = this.player.getWhipHitbox();
    if (!box) return;

    // Hit enemies
    for (const e of this.enemies) {
      if (!e.alive || this.player.whipHitSet.has(e.id)) continue;
      if (aabbOverlap(box.x, box.y, box.hw, box.hh, e.x, e.y, e.hw, e.hh)) {
        this.player.whipHitSet.add(e.id);
        this.damageEnemy(e, 1, this.player.facing * 2.4, -2.5);
      }
    }

    // Hit shopkeeper
    if (
      this.shopkeeper &&
      this.shopkeeper.alive &&
      !this.player.whipHitSet.has(-999) &&
      aabbOverlap(box.x, box.y, box.hw, box.hh, this.shopkeeper.x, this.shopkeeper.y, 6, 7)
    ) {
      this.player.whipHitSet.add(-999);
      this.aggroShopkeeper('HEY! YOU\'LL PAY FOR THAT!');
      this.shopkeeper.hp -= 1;
      this.particles.blood(this.shopkeeper.x, this.shopkeeper.y, 6);
      if (this.shopkeeper.hp <= 0) this.killShopkeeper();
    }

    // Break pots, crates, chests (generous overlap so moved/cornered chests always open!)
    for (const p of this.pickups) {
      if (!p.alive || p.carried) continue;
      if (
        aabbOverlap(box.x, box.y, box.hw, box.hh, p.x, p.y, 8, 8) ||
        Math.hypot(p.x - this.player.x, p.y - this.player.y) < 15
      ) {
        if (p.kind === 'pot') {
          this.breakPot(p);
        } else if (p.kind === 'crate') {
          this.openCrate(p);
        } else if (p.kind === 'chest') {
          this.openChest(p);
        } else if (p.kind === 'locked_chest' && !this.player.whipHitSet.has(-p.id)) {
          this.player.whipHitSet.add(-p.id);
          this.particles.popup(p.x, p.y - 12, 'LOCKED! NEED GOLDEN KEY', '#ffe066');
        }
      }
    }
  }

  private breakPot(p: PickupEntity): void {
    p.alive = false;
    this.audio.potBreak();
    this.particles.rubble(p.x, p.y, '#9c5233', '#c9744d', 8);
    const roll = Math.random();
    if (roll < 0.35) {
      this.pickups.push(createPickup(p.x, p.y - 2, 'gold_bar'));
    } else if (roll < 0.55) {
      this.pickups.push(createPickup(p.x, p.y - 2, 'emerald'));
    } else if (roll < 0.72) {
      this.enemies.push(createEnemy(p.x, p.y - 2, 'snake'));
    }
  }

  private openCrate(p: PickupEntity): void {
    p.alive = false;
    this.audio.buy();
    this.particles.rubble(p.x, p.y, '#c48352', '#8f563b', 8);
    const roll = Math.random();
    if (roll < 0.35) {
      this.run.bombs += 3;
      this.particles.popup(p.x, p.y - 10, '+3 BOMBS', '#ffe566');
    } else if (roll < 0.65) {
      this.run.ropes += 3;
      this.particles.popup(p.x, p.y - 10, '+3 ROPES', '#ffe566');
    } else if (roll < 0.8) {
      this.run.paste = true;
      this.particles.popup(p.x, p.y - 10, 'PASTE!', '#d9f2ff');
    } else if (roll < 0.92) {
      this.run.springShoes = true;
      this.particles.popup(p.x, p.y - 10, 'SPRING SHOES!', '#73e06b');
    } else {
      this.run.compass = true;
      this.particles.popup(p.x, p.y - 10, 'COMPASS!', '#ffe066');
    }
  }

  private openChest(p: PickupEntity): void {
    p.alive = false;
    this.audio.gem();
    this.particles.burst(p.x, p.y, 10, ['#ffe566', '#6ec8ff', '#ff6b8b'], 2.4, 0.5);
    const kinds = ['emerald', 'sapphire', 'ruby', 'gold_pile'];
    for (let i = 0; i < 3; i++) {
      const gem = createPickup(p.x, p.y - 4, kinds[Math.floor(Math.random() * kinds.length)]);
      gem.vx = (Math.random() - 0.5) * 3.2;
      gem.vy = -2.2 - Math.random() * 1.4;
      this.pickups.push(gem);
    }
  }

  private killShopkeeper(): void {
    if (!this.shopkeeper) return;
    this.shopkeeper.alive = false;
    this.run.kills++;
    this.audio.enemyDie();
    this.particles.blood(this.shopkeeper.x, this.shopkeeper.y, 14);
    // Drops his shotgun!
    const sg = createPickup(this.shopkeeper.x, this.shopkeeper.y - 4, 'shotgun', 0);
    sg.vy = -2.2;
    this.pickups.push(sg);
  }

  private damageEnemy(e: EnemyEntity, dmg: number, knockVx: number, knockVy: number): void {
    e.hp -= dmg;
    e.vx = knockVx;
    e.vy = knockVy;
    this.particles.blood(e.x, e.y, 6);
    if (this.run.kapala) {
      this.run.kapalaBlood += e.hp <= 0 ? 2 : 1;
      if (this.run.kapalaBlood >= 7) {
        this.run.kapalaBlood -= 7;
        if (this.run.hp < this.run.maxHp) {
          this.run.hp++;
          this.audio.gem();
          this.particles.popup(this.player.x, this.player.y - 14, '+1 HP (KAPALA)', '#ff4d6d');
        }
      }
    }
    if (e.hp <= 0) {
      e.alive = false;
      this.run.kills++;
      this.audio.enemyDie();
      // Enemy slain right on an intact Kali Altar grants favor!
      if (
        this.level.altarPos &&
        this.altarIntact &&
        Math.hypot(e.x - this.level.altarPos.x, e.y - this.level.altarPos.y) < 26
      ) {
        this.grantKaliFavor(4, this.level.altarPos.x, this.level.altarPos.y);
      }
      if (e.explodesOnDeath) {
        this.detonateExplosion(e.x, e.y, 28);
      } else if (e.kind === 'ufo') {
        this.detonateExplosion(e.x, e.y, 26);
      } else if (e.kind === 'mummy' || e.kind === 'anubis' || e.kind === 'yeti') {
        this.pickups.push(createPickup(e.x, e.y - 2, 'ruby'));
      }
    } else {
      e.state = 'stun';
      e.timer = 0;
      this.audio.hurt();
    }
  }

  private updateKaliAltar(): void {
    const altar = this.level.altarPos;
    if (!altar || !this.altarIntact) return;

    // Sacrifice Companion dropped onto the altar (+8 favor)
    for (const p of this.pickups) {
      if (!p.alive || p.carried || p.kind !== 'companion') continue;
      if (Math.hypot(p.x - altar.x, p.y - altar.y) < 20 && p.onGround) {
        p.alive = false;
        this.particles.blood(altar.x, altar.y - 4, 16);
        this.grantKaliFavor(8, altar.x, altar.y);
      }
    }

    // Sacrifice stunned enemies resting on the altar (+4 favor)
    for (const e of this.enemies) {
      if (!e.alive || e.state !== 'stun') continue;
      if (Math.hypot(e.x - altar.x, e.y - altar.y) < 20) {
        e.alive = false;
        this.particles.blood(altar.x, altar.y - 4, 14);
        this.grantKaliFavor(4, altar.x, altar.y);
      }
    }
  }

  private grantKaliFavor(amount: number, ax: number, ay: number): void {
    this.run.kaliFavor += amount;
    this.audio.gem();
    this.particles.popup(ax, ay - 14, `+${amount} KALI FAVOR`, '#ff6b8b');

    if (this.run.kaliFavor >= 16 && this.run.kaliRewardTier < 2) {
      this.run.kaliRewardTier = 2;
      this.pickups.push(createPickup(ax, ay - 12, 'kapala', 0));
      this.showBanner('KALI BESTOWS THE KAPALA!', 3.2);
      this.audio.victory();
    } else if (this.run.kaliFavor >= 8 && this.run.kaliRewardTier < 1) {
      this.run.kaliRewardTier = 1;
      const gifts = ['cape', 'climbing_gloves', 'paste', 'spike_shoes', 'compass'];
      const gift = gifts[Math.floor(Math.random() * gifts.length)];
      this.pickups.push(createPickup(ax, ay - 12, gift, 0));
      this.showBanner('KALI IS PLEASED! SHE GRANTS A GIFT!', 3.0);
    }
  }

  private detonateExplosion(cx: number, cy: number, radius: number): void {
    this.audio.explosion();
    this.camera.shake(7, 0.35);
    this.particles.explosion(cx, cy, radius);

    const { destroyed, revealed } = this.level.map.carveCircle(cx, cy, radius);
    const bc = BIOMES[this.level.biome];
    if (destroyed.length > 0) {
      this.particles.rubble(cx, cy, bc.rubbleA, bc.rubbleB, Math.min(20, destroyed.length * 2));
    }
    for (const r of revealed) {
      const gem = createPickup(r.tx * TILE_SIZE + 8, r.ty * TILE_SIZE + 8, r.kind);
      gem.vy = -2.0;
      gem.vx = (Math.random() - 0.5) * 2.0;
      this.pickups.push(gem);
    }

    // Check if Kali Altar was bombed (desecration!)
    if (this.level.altarPos && this.altarIntact && Math.hypot(cx - this.level.altarPos.x, cy - this.level.altarPos.y) < radius + 16) {
      this.altarIntact = false;
      this.run.kaliFavor = Math.max(0, this.run.kaliFavor - 8);
      this.audio.shopAngry();
      this.showBanner('KALI IS FURIOUS!', 3.0);
      this.enemies.push(createEnemy(this.level.altarPos.x - 14, this.level.altarPos.y - 16, 'spider'));
      this.enemies.push(createEnemy(this.level.altarPos.x + 14, this.level.altarPos.y - 16, 'spider'));
    }

    // Check if shop was bombed
    if (this.level.shop && this.shopkeeper && this.shopkeeper.alive) {
      const s = this.level.shop;
      if (cx > s.x - 24 && cx < s.x + s.w + 24 && cy > s.y - 24 && cy < s.y + s.h + 24) {
        this.aggroShopkeeper('MY SHOP!!');
      }
    }

    // Chain detonate nearby bombs
    for (const b of this.bombs) {
      if (Math.hypot(b.x - cx, b.y - cy) < radius + 12) {
        b.fuse = Math.min(b.fuse, 0.05);
      }
    }

    // Explosions also break pots and pop open chests/crates!
    for (const p of this.pickups) {
      if (!p.alive || p.carried) continue;
      if (Math.hypot(p.x - cx, p.y - cy) < radius + 12) {
        if (p.kind === 'pot') this.breakPot(p);
        else if (p.kind === 'chest') this.openChest(p);
        else if (p.kind === 'crate') this.openCrate(p);
      }
    }

    // Damage enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d < radius + 10) {
        this.damageEnemy(e, 8, Math.sign(e.x - cx) * 4, -4);
      }
    }

    // Damage shopkeeper
    if (this.shopkeeper && this.shopkeeper.alive && Math.hypot(this.shopkeeper.x - cx, this.shopkeeper.y - cy) < radius + 10) {
      this.aggroShopkeeper('VANDAL!');
      this.shopkeeper.hp -= 5;
      if (this.shopkeeper.hp <= 0) this.killShopkeeper();
    }

    // Damage player
    const pd = Math.hypot(this.player.x - cx, this.player.y - cy);
    if (pd < radius + 8) {
      if (this.player.damage(3, Math.sign(this.player.x - cx) * 4.5, -4.5, this.run, 'Blown Up')) {
        this.audio.hurt();
        this.particles.blood(this.player.x, this.player.y, 12);
      }
    }
  }

  private updatePickups(dt: number): void {
    const mult = BIOMES[this.level.biome].goldMult;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (!p.alive) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (p.carried) continue;

      p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * 0.9);
      const prevVx = p.vx;
      moveBody(p, this.level.map);
      if (p.onGround) {
        p.vx *= 0.78;
        if (Math.abs(p.vx) < 0.2) p.thrown = false;
      } else if (p.hitWall !== 0) {
        p.vx = -prevVx * 0.4;
        if (p.thrown && p.kind === 'pot') {
          this.breakPot(p);
          continue;
        }
        if (p.thrown && p.kind === 'chest') {
          this.openChest(p);
          continue;
        }
      }

      if (p.thrown) {
        p.throwTimer -= dt;
        if (p.throwTimer <= 0) p.thrown = false;

        // Thrown item hits enemies!
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (aabbOverlap(p.x, p.y, p.hw + 1, p.hh + 1, e.x, e.y, e.hw, e.hh)) {
            this.damageEnemy(e, 2, Math.sign(p.vx) * 2.5, -2.5);
            p.thrown = false;
            p.vx *= -0.3;
            if (p.kind === 'pot') this.breakPot(p);
            break;
          }
        }
      }

      // Auto-collect Udjat Eye & Kapala or gold & gems
      if (
        p.price === 0 &&
        (p.kind === 'udjat_eye' || p.kind === 'kapala') &&
        aabbOverlap(this.player.x, this.player.y, this.player.hw + 2, this.player.hh + 2, p.x, p.y, 6, 6)
      ) {
        this.audio.buy();
        this.applyEquipmentOrSupply(p);
        continue;
      }

      // Unlock Locked Chest when player brings Golden Key near it!
      if (p.kind === 'locked_chest') {
        const carriedKey = this.player.carried && this.player.carried.kind === 'key' ? this.player.carried : null;
        const looseKey = this.pickups.find(
          (k) => k.alive && k.kind === 'key' && !k.carried && Math.hypot(k.x - p.x, k.y - p.y) < 18
        );
        const keyUsed =
          carriedKey && Math.hypot(this.player.x - p.x, this.player.y - p.y) < 18
            ? carriedKey
            : looseKey ?? null;
        if (keyUsed) {
          if (keyUsed === this.player.carried) this.player.carried = null;
          keyUsed.alive = false;
          p.alive = false;
          this.audio.victory();
          this.particles.burst(p.x, p.y, 14, ['#ffe566', '#6ec8ff', '#ffffff'], 2.6, 0.4);
          const eye = createPickup(p.x, p.y - 6, 'udjat_eye', 0);
          eye.vy = -2.2;
          this.pickups.push(eye);
          this.showBanner('UNLOCKED THE UDJAT EYE!', 2.6);
          continue;
        }
      }

      // Auto-collect gold & gems
      if (
        p.price === 0 &&
        isAutoCollectTreasure(p.kind) &&
        aabbOverlap(this.player.x, this.player.y, this.player.hw + 2, this.player.hh + 2, p.x, p.y, 5, 5)
      ) {
        const val = getTreasureValue(p.kind, mult);
        this.run.gold += val;
        this.run.levelGold += val;
        this.particles.popup(p.x, p.y - 8, `+$${val}`, '#ffe566');
        if (p.kind.startsWith('gold')) this.audio.coin();
        else this.audio.gem();
        p.alive = false;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.kind === 'boomerang' && pr.returnTimer !== undefined) {
        pr.returnTimer -= dt;
        if (pr.returnTimer <= 0) {
          const dx = this.player.x - pr.x;
          const dy = this.player.y - pr.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          pr.vx += (dx / len) * 0.45;
          pr.vy += (dy / len) * 0.45;
          if (len < 12) {
            pr.alive = false;
          }
        }
      } else if (pr.kind === 'arrow') {
        pr.vy += GRAVITY * 0.15;
      }

      pr.x += pr.vx;
      pr.y += pr.vy;

      const tx = Math.floor(pr.x / TILE_SIZE);
      const ty = Math.floor(pr.y / TILE_SIZE);
      if (this.level.map.isSolid(tx, ty)) {
        if (pr.kind !== 'boomerang') {
          pr.alive = false;
          this.particles.dust(pr.x, pr.y, 2);
        } else {
          pr.vx = -pr.vx * 0.6;
        }
      }

      // Hit enemies
      if (pr.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (aabbOverlap(pr.x, pr.y, 4, 4, e.x, e.y, e.hw, e.hh)) {
            this.damageEnemy(e, pr.damage, Math.sign(pr.vx) * 2.5, -2.0);
            if (pr.kind !== 'boomerang') pr.alive = false;
            break;
          }
        }
        if (
          this.shopkeeper &&
          this.shopkeeper.alive &&
          aabbOverlap(pr.x, pr.y, 4, 4, this.shopkeeper.x, this.shopkeeper.y, 6, 7)
        ) {
          this.aggroShopkeeper('ASSAULT!');
          this.shopkeeper.hp -= pr.damage;
          if (this.shopkeeper.hp <= 0) this.killShopkeeper();
          if (pr.kind !== 'boomerang') pr.alive = false;
        }
      } else {
        // Enemy / trap projectile hits player
        if (aabbOverlap(pr.x, pr.y, 3, 3, this.player.x, this.player.y, this.player.hw, this.player.hh)) {
          if (this.player.damage(pr.damage, Math.sign(pr.vx) * 3, -2.8, this.run, pr.kind === 'arrow' ? 'Arrow Trap' : 'Shot')) {
            this.audio.hurt();
            this.camera.shake(4, 0.18);
            this.particles.blood(this.player.x, this.player.y, 8);
          }
          pr.alive = false;
        }
      }

      if (!pr.alive || pr.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateArrowTraps(): void {
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    for (let dx = -7; dx <= 7; dx++) {
      if (dx === 0) continue;
      const tx = ptx + dx;
      const t = this.level.map.get(tx, pty);
      if ((t === Tile.ARROW_R && dx < 0) || (t === Tile.ARROW_L && dx > 0)) {
        if (this.level.map.hasTrapFired(tx, pty)) continue;
        // Check clear line of sight
        const step = dx < 0 ? 1 : -1;
        let blocked = false;
        for (let cx = tx + step; cx !== ptx; cx += step) {
          if (this.level.map.isSolid(cx, pty)) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          this.level.map.markTrapFired(tx, pty);
          this.audio.arrow();
          this.projectiles.push({
            x: tx * TILE_SIZE + (step > 0 ? 17 : -1),
            y: pty * TILE_SIZE + 8,
            vx: step * 5.8,
            vy: 0,
            kind: 'arrow',
            fromPlayer: false,
            damage: 2,
            life: 1.5,
            alive: true,
          });
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor((this.player.y + this.player.hh - 2) / TILE_SIZE);
    const feetTile = this.level.map.get(ptx, pty);

    // Spikes (fatal when falling fast onto them; safe if walking slowly)
    if (feetTile === Tile.SPIKES && this.player.vy > 2.2) {
      if (this.player.damage(99, 0, -2, this.run, 'Impaled on Spikes')) {
        this.audio.hurt();
        this.particles.blood(this.player.x, this.player.y, 16);
      }
    }

    // Lava
    if (feetTile === Tile.LAVA) {
      if (this.player.damage(99, 0, -2, this.run, 'Melted in Lava')) {
        this.audio.hurt();
        this.particles.explosion(this.player.x, this.player.y, 20);
      }
    }

    // Rolling Boulders (Idol Trap)
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * 0.9);
      b.x += b.vx;
      b.y += b.vy;
      b.angle += b.vx * 0.1;

      // Crush destructible dirt in its path
      const tx = Math.floor(b.x / TILE_SIZE);
      const ty = Math.floor(b.y / TILE_SIZE);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const t = this.level.map.get(tx + ox, ty + oy);
          if (t === Tile.DIRT || t === Tile.PLATFORM || t === Tile.SPIKES) {
            const px = (tx + ox) * TILE_SIZE + 8;
            const py = (ty + oy) * TILE_SIZE + 8;
            if (Math.hypot(px - b.x, py - b.y) < b.radius + 4) {
              this.level.map.set(tx + ox, ty + oy, Tile.AIR);
              const bc = BIOMES[this.level.biome];
              this.particles.rubble(px, py, bc.rubbleA, bc.rubbleB, 4);
              this.camera.shake(2.5, 0.1);
            }
          } else if (t === Tile.BORDER) {
            const px = (tx + ox) * TILE_SIZE + 8;
            const py = (ty + oy) * TILE_SIZE + 8;
            if (Math.hypot(px - b.x, py - b.y) < b.radius + 6) {
              b.alive = false;
              this.audio.crush();
              this.particles.rubble(b.x, b.y, '#888', '#444', 18);
            }
          }
        }
      }

      if (Math.hypot(this.player.x - b.x, this.player.y - b.y) < b.radius + 5) {
        this.player.damage(99, b.vx, -3, this.run, 'Crushed by Boulder');
        this.audio.hurt();
      }
      for (const e of this.enemies) {
        if (e.alive && Math.hypot(e.x - b.x, e.y - b.y) < b.radius + 5) {
          this.damageEnemy(e, 99, b.vx, -3);
        }
      }

      if (!b.alive) this.boulders.splice(i, 1);
    }

    // Temple Crush Traps
    for (const ct of this.crushTraps) {
      if (ct.state === 'idle') {
        const dx = this.player.x - ct.x;
        const dy = this.player.y - ct.y;
        if (Math.abs(dx) < 12 && Math.abs(dy) < 110) {
          ct.state = 'charge';
          ct.vx = 0;
          ct.vy = Math.sign(dy) * 5.2;
        } else if (Math.abs(dy) < 12 && Math.abs(dx) < 110) {
          ct.state = 'charge';
          ct.vx = Math.sign(dx) * 5.2;
          ct.vy = 0;
        }
      } else if (ct.state === 'charge') {
        ct.x += ct.vx;
        ct.y += ct.vy;
        const tx = Math.floor((ct.x + Math.sign(ct.vx) * 8) / TILE_SIZE);
        const ty = Math.floor((ct.y + Math.sign(ct.vy) * 8) / TILE_SIZE);
        if (this.level.map.isSolid(tx, ty)) {
          ct.vx = 0;
          ct.vy = 0;
          ct.state = 'pause';
          ct.timer = 0.65;
          this.audio.crush();
          this.camera.shake(4, 0.16);
        }
      } else if (ct.state === 'pause') {
        ct.timer -= dt;
        if (ct.timer <= 0) ct.state = 'return';
      } else if (ct.state === 'return') {
        const dx = ct.homeX - ct.x;
        const dy = ct.homeY - ct.y;
        const d = Math.hypot(dx, dy);
        if (d < 2) {
          ct.x = ct.homeX;
          ct.y = ct.homeY;
          ct.state = 'idle';
        } else {
          ct.x += (dx / d) * 1.4;
          ct.y += (dy / d) * 1.4;
        }
      }

      if (aabbOverlap(this.player.x, this.player.y, this.player.hw, this.player.hh, ct.x, ct.y, 7.5, 7.5)) {
        if (ct.state === 'charge') {
          this.player.damage(99, 0, -2, this.run, 'Crush Trap');
          this.audio.hurt();
        }
      }
    }

    // Ice Caves Proximity Landmines
    for (let i = this.landmines.length - 1; i >= 0; i--) {
      const m = this.landmines[i];
      if (!m.triggered && Math.hypot(this.player.x - m.x, this.player.y - m.y) < 18) {
        m.triggered = true;
        this.audio.bombTick();
      }
      if (m.triggered) {
        m.fuse -= dt;
        if (m.fuse <= 0) {
          this.landmines.splice(i, 1);
          this.detonateExplosion(m.x, m.y, 32);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (this.player.carriedEnemy === e) continue;
      const prevVy = e.vy;
      updateEnemy(e, this.player, this.level.map, dt, (lx, ly, lvx, lvy) => {
        this.audio.arrow();
        this.projectiles.push({
          x: lx,
          y: ly,
          vx: lvx,
          vy: lvy,
          kind: 'laser',
          fromPlayer: false,
          damage: 1,
          life: 1.5,
          alive: true,
        });
      });

      // Spikes & Lava kill enemies (falling/hopping/knocked into spikes, or touching lava)
      const eTx = Math.floor(e.x / TILE_SIZE);
      const eTy = Math.floor((e.y + e.hh - 2) / TILE_SIZE);
      const eFeet = this.level.map.get(eTx, eTy);
      const isFlyer = e.kind === 'bat' || e.kind === 'ufo' || e.kind === 'anubis';
      if (eFeet === Tile.SPIKES && (!isFlyer || e.state === 'stun') && (prevVy > 0.8 || e.vy > 0.8 || e.state === 'stun')) {
        this.particles.blood(e.x, e.y, 14);
        this.damageEnemy(e, 99, 0, -1.5);
        continue;
      }
      if (eFeet === Tile.LAVA) {
        this.particles.explosion(e.x, e.y, 18);
        this.damageEnemy(e, 99, 0, -1.5);
        continue;
      }

      // Player vs Enemy collision (stomp from above vs take damage)
      if (aabbOverlap(this.player.x, this.player.y, this.player.hw, this.player.hh, e.x, e.y, e.hw, e.hh)) {
        const stomping = this.player.vy > 0.5 && this.player.y < e.y - 2;
        if (stomping) {
          this.player.vy = -4.6;
          this.player.wasFalling = false;
          const dmg = this.run.spikeShoes ? 4 : 1;
          this.damageEnemy(e, dmg, 0, 1.5);
          this.audio.jump();
        } else {
          const knockX = Math.sign(this.player.x - e.x || 1) * (e.kind === 'yeti' ? 5.5 : 3.0);
          const knockY = e.kind === 'yeti' ? -5.0 : -2.8;
          if (this.player.damage(1, knockX, knockY, this.run, `Killed by ${e.kind}`)) {
            this.audio.hurt();
            this.camera.shake(4, 0.2);
            this.particles.blood(this.player.x, this.player.y, 8);
          }
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.mode === 'title') {
      HUD.renderTitle(ctx, this.seed, this.highScore, this.time);
      return;
    }

    const biome = BIOMES[this.level.biome];
    const { ox, oy } = this.camera.getRenderOffset();

    // Multi-layer SNES 16-bit Parallax Cavern Background
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, biome.bgTop);
    grad.addColorStop(1, biome.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Layer 1 (far): subtle carved cavern wall strata / masonry grid
    const farX = Math.floor(ox * 0.2) % 32;
    const farY = Math.floor(oy * 0.2) % 24;
    ctx.fillStyle = 'rgba(255, 225, 190, 0.035)';
    for (let y = -farY; y < VIEW_H + 24; y += 24) {
      ctx.fillRect(0, y, VIEW_W, 1);
      const stagger = ((Math.floor((y + oy * 0.2) / 24) & 1) * 16);
      for (let x = -farX - stagger; x < VIEW_W + 32; x += 32) {
        ctx.fillRect(x, y, 1, 24);
      }
    }

    // Layer 2 (mid): sculpted SNES biome pillars, arches & timber beams
    const midX = Math.floor(ox * 0.42) % 64;
    const midY = Math.floor(oy * 0.42) % 64;
    for (let x = -midX; x < VIEW_W + 64; x += 64) {
      // Shaded cavern column
      ctx.fillStyle = biome.wallColor;
      ctx.fillRect(x, 0, 18, VIEW_H);
      ctx.fillStyle = 'rgba(255, 230, 190, 0.07)';
      ctx.fillRect(x + 1, 0, 3, VIEW_H);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(x + 14, 0, 4, VIEW_H);
      // Crossbeam / stone arch lintels
      for (let y = -midY; y < VIEW_H + 64; y += 64) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(x - 4, y, 26, 6);
        ctx.fillStyle = 'rgba(255, 220, 170, 0.06)';
        ctx.fillRect(x - 4, y, 26, 2);
      }
    }

    // Tilemap (Spectacles OR Udjat Eye reveals buried gems!)
    this.level.map.render(ctx, ox, oy, this.time, this.run.spectacles || this.run.udjatEye);

    // Kali Altar
    if (this.level.altarPos) {
      SpriteRenderer.drawKaliAltar(
        ctx,
        this.level.altarPos.x - ox,
        this.level.altarPos.y - oy,
        this.altarIntact,
        this.time
      );
    }

    // Doors rendered AFTER tilemap so nothing in terrain can ever obscure them
    const nearExit =
      Math.hypot(this.player.x - this.level.exit.x, this.player.y - (this.level.exit.y - 8)) < 24;
    SpriteRenderer.drawDoor(
      ctx,
      this.level.entrance.x - ox,
      this.level.entrance.y - oy,
      false,
      this.level.biome,
      this.time,
      false
    );
    SpriteRenderer.drawDoor(
      ctx,
      this.level.exit.x - ox,
      this.level.exit.y - oy,
      true,
      this.level.biome,
      this.time,
      nearExit
    );

    // Torches
    for (const t of this.level.torches) {
      SpriteRenderer.drawTorch(ctx, t.x - ox, t.y - oy, this.time);
    }

    // Ropes
    for (const r of this.ropes) {
      const rx = Math.round(r.x - ox);
      const top = Math.round(r.topY - oy);
      const bot = Math.round(r.bottomY - oy);
      ctx.fillStyle = '#c49652';
      ctx.fillRect(rx - 1, top, 2, Math.max(2, bot - top));
      ctx.fillStyle = '#f2d394';
      for (let y = top; y < bot; y += 6) {
        ctx.fillRect(rx - 2, y, 4, 2);
      }
    }

    // Landmines
    for (const m of this.landmines) {
      const mx = Math.round(m.x - ox);
      const my = Math.round(m.y - oy);
      ctx.fillStyle = '#4a5568';
      ctx.fillRect(mx - 4, my, 8, 4);
      ctx.fillStyle = m.triggered && Math.floor(this.time * 20) % 2 === 0 ? '#ffffff' : '#ff3b30';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
    }

    // Crush Traps
    for (const ct of this.crushTraps) {
      const cx = Math.round(ct.x - ox);
      const cy = Math.round(ct.y - oy);
      ctx.fillStyle = '#8c6932';
      ctx.fillRect(cx - 8, cy - 8, 16, 16);
      ctx.fillStyle = '#c49645';
      ctx.fillRect(cx - 6, cy - 6, 12, 12);
      ctx.fillStyle = ct.state === 'charge' ? '#ff3b30' : '#ffe066';
      ctx.fillRect(cx - 4, cy - 2, 3, 3);
      ctx.fillRect(cx + 1, cy - 2, 3, 3);
    }

    // Pickups & Shop price tags
    for (const p of this.pickups) {
      if (!p.alive) continue;
      if (p.kind === 'companion') {
        SpriteRenderer.drawCompanion(ctx, p.x - ox, p.y - oy, p.facing, this.time);
      } else {
        SpriteRenderer.drawPickup(ctx, p.x - ox, p.y - oy, p.kind, this.time);
      }
      if (p.price > 0) {
        const nearItem = Math.hypot(p.x - this.player.x, p.y - this.player.y) < 22;
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        const label = nearItem
          ? `${p.kind.replace(/_/g, ' ').toUpperCase()} $${p.price}`
          : `$${p.price}`;
        const lx = Math.round(p.x - ox);
        const ly = Math.round(p.y - oy) - (nearItem ? 15 : 11);
        if (nearItem) {
          const bw = label.length * 4.6 + 6;
          ctx.fillStyle = 'rgba(12, 8, 6, 0.85)';
          ctx.fillRect(lx - bw / 2, ly - 6, bw, 10);
          ctx.strokeStyle = this.run.gold >= p.price ? '#ffe066' : '#ff6b6b';
          ctx.lineWidth = 1;
          ctx.strokeRect(lx - bw / 2, ly - 6, bw, 10);
        } else {
          ctx.fillStyle = '#000';
          ctx.fillText(label, lx + 1, ly + 1);
        }
        ctx.fillStyle = this.run.gold >= p.price ? '#ffe066' : '#ff6b6b';
        ctx.fillText(label, lx, ly);
        ctx.textAlign = 'left';
      }
    }

    // Bombs
    for (const b of this.bombs) {
      SpriteRenderer.drawBomb(ctx, b.x - ox, b.y - oy, b.fuse / b.maxFuse, b.sticky);
    }

    // Shopkeeper
    if (this.shopkeeper && this.shopkeeper.alive) {
      SpriteRenderer.drawShopkeeper(
        ctx,
        this.shopkeeper.x - ox,
        this.shopkeeper.y - oy,
        this.shopkeeper.facing,
        this.shopkeeper.animTimer,
        this.shopkeeper.angry
      );
    }

    // Enemies
    for (const e of this.enemies) {
      SpriteRenderer.drawEnemy(ctx, e.kind, e.x - ox, e.y - oy, e.facing, this.time, e.state);
    }

    // Olmec Boss
    if (this.olmec && this.olmec.alive) {
      SpriteRenderer.drawOlmec(
        ctx,
        this.olmec.x - ox,
        this.olmec.y - oy,
        this.olmec.w,
        this.olmec.h,
        this.olmec.state === 'stomp' || this.olmec.state === 'hover'
      );
    }

    // Boulders
    for (const b of this.boulders) {
      const bx = Math.round(b.x - ox);
      const by = Math.round(b.y - oy);
      ctx.fillStyle = '#5c554e';
      ctx.beginPath();
      ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a8076';
      ctx.beginPath();
      ctx.arc(bx - 3, by - 3, b.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // Projectiles
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x - ox);
      const py = Math.round(pr.y - oy);
      if (pr.kind === 'arrow') {
        ctx.fillStyle = '#d9a066';
        ctx.fillRect(px - 5, py - 1, 10, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(pr.vx > 0 ? px + 3 : px - 5, py - 1, 2, 2);
      } else if (pr.kind === 'pellet') {
        ctx.fillStyle = '#ffe566';
        ctx.fillRect(px - 1, py - 1, 3, 2);
      } else if (pr.kind === 'laser') {
        ctx.fillStyle = '#ff4dff';
        ctx.fillRect(px - 2, py - 4, 4, 8);
      } else if (pr.kind === 'boomerang') {
        ctx.fillStyle = '#d9a066';
        ctx.fillRect(px - 3, py - 3, 6, 6);
      }
    }

    // Player & Whip
    if (this.player.alive) {
      const blink = this.player.invulnTimer > 0 && Math.floor(this.player.invulnTimer * 18) % 2 === 0;
      SpriteRenderer.drawExplorer(
        ctx,
        this.player.x - ox,
        this.player.y - oy,
        this.player.facing,
        this.player.animTimer,
        this.player.state,
        this.run.cape,
        this.run.jetpack,
        this.run.springShoes,
        this.run.spikeShoes,
        blink
      );
      const wp = this.player.whipPhase;
      if (wp !== 'none') {
        SpriteRenderer.drawWhip(ctx, this.player.x - ox, this.player.y - oy, this.player.facing, wp);
      }
    }

    // Ghost
    if (this.ghost.active) {
      SpriteRenderer.drawGhost(ctx, this.ghost.x - ox, this.ghost.y - oy, this.time);
    }

    // Particles & floating popups
    this.particles.render(ctx, ox, oy);

    // Dynamic Torch, Exit Glow & Dark-Level Lighting
    const lights: LightSource[] = [
      { x: this.player.x, y: this.player.y, radius: this.level.isDarkLevel ? 76 : 110 },
      { x: this.level.exit.x, y: this.level.exit.y - 12, radius: 92, color: 'rgba(255, 215, 70, 0.28)' },
    ];
    for (const t of this.level.torches) {
      lights.push({ x: t.x, y: t.y, radius: 68, color: 'rgba(255, 145, 50, 0.22)' });
    }
    if (this.level.altarPos && this.altarIntact) {
      lights.push({ x: this.level.altarPos.x, y: this.level.altarPos.y - 6, radius: 64, color: 'rgba(255, 65, 90, 0.22)' });
    }
    this.lighting.render(ctx, ox, oy, lights, this.level.isDarkLevel, this.run.spectacles || this.run.udjatEye);

    // HUD
    HUD.renderInGame(
      ctx,
      this.run,
      this.level.exit,
      this.player,
      ox,
      oy,
      this.bannerText,
      this.bannerTimer,
      this.audio.muted
    );

    // Mouseover inspect tooltip (during gameplay)
    if (this.mode === 'playing' && this.mouseX >= 0 && this.mouseY >= 18) {
      const info = this.getHoverInfo(this.mouseX + ox, this.mouseY + oy);
      if (info) {
        this.renderHoverTooltip(ctx, this.mouseX, this.mouseY, info.title, info.desc);
      }
    }

    // Overlay screens
    if (this.mode === 'paused') {
      HUD.renderPause(ctx, this.run);
    } else if (this.mode === 'level_clear') {
      HUD.renderLevelClear(ctx, this.run, this.time);
    } else if (this.mode === 'game_over') {
      HUD.renderEndScreen(ctx, this.run, this.highScore, false, this.time);
    } else if (this.mode === 'victory') {
      HUD.renderEndScreen(ctx, this.run, this.highScore, true, this.time);
    }
  }

  private getHoverInfo(wx: number, wy: number): { title: string; desc: string } | null {
    // 1. Olmec Boss
    if (this.olmec && this.olmec.alive && Math.abs(wx - this.olmec.x) < this.olmec.w / 2 && Math.abs(wy - this.olmec.y) < this.olmec.h / 2) {
      return { title: 'OLMEC (BOSS)', desc: 'Lure him to stomp into the lava!' };
    }
    // 2. Ghost
    if (this.ghost.active && Math.hypot(wx - this.ghost.x, wy - this.ghost.y) < 15) {
      return { title: 'THE GHOST', desc: 'Invincible! Head for the exit!' };
    }
    // 3. Shopkeeper
    if (this.shopkeeper && this.shopkeeper.alive && Math.hypot(wx - this.shopkeeper.x, wy - this.shopkeeper.y) < 12) {
      return this.shopkeeper.angry
        ? { title: 'ANGRY SHOPKEEPER', desc: 'Hostile! Armed with a shotgun!' }
        : { title: 'SHOPKEEPER', desc: 'Buy goods with E/Up. Do not steal!' };
    }
    // 4. Enemies
    const enemyInfo: Record<string, [string, string]> = {
      snake: ['SNAKE', 'Whip or stomp to defeat'],
      bat: ['CAVE BAT', 'Swoops down when you get close'],
      spider: ['SPIDER', 'Drops from ceiling and hops'],
      caveman: ['CAVEMAN', 'Charges fast on sight!'],
      frog: ['JUNGLE FROG', 'Hops toward explorers'],
      fire_frog: ['FIRE FROG', 'Explodes when killed!'],
      mantrap: ['MANTRAP', 'Carnivorous jungle plant'],
      tikiman: ['TIKIMAN', 'Aggressive jungle warrior'],
      yeti: ['YETI', 'High HP — throws you hard!'],
      ufo: ['UFO', 'Fires lasers & explodes on death'],
      alien: ['ALIEN', 'Quick Ice Caves critter'],
      mummy: ['MUMMY', 'Tough guardian; drops a ruby'],
      anubis: ['ANUBIS', 'Floating guardian; shoots bolts'],
      hawkman: ['HAWKMAN', 'Fast temple hunter'],
    };
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(wx - e.x, wy - e.y) < 11) {
        const [title, desc] = enemyInfo[e.kind] ?? [e.kind.toUpperCase(), 'Cavern enemy'];
        return { title: e.state === 'stun' ? `${title} (STUNNED)` : title, desc: e.state === 'stun' ? 'Down+X to carry to Kali Altar!' : desc };
      }
    }
    // 5. Pickups, Shop Items, Containers & Companion
    const itemInfo: Record<string, [string, string]> = {
      gold_bar: ['GOLD BAR', 'Valuable cavern treasure'],
      gold_pile: ['GOLD PILE', 'Large stack of gold'],
      emerald: ['EMERALD', 'Precious green gem'],
      sapphire: ['SAPPHIRE', 'Precious blue gem'],
      ruby: ['RUBY', 'High-value red gem'],
      diamond: ['DIAMOND', 'Ultra-rare treasure!'],
      rock: ['ROCK', 'Down+X to pick up; toss at traps'],
      pot: ['CLAY POT', 'Whip or throw to break open'],
      crate: ['SUPPLY CRATE', 'Press E or Whip for gear!'],
      chest: ['TREASURE CHEST', 'Press E or Whip for gems!'],
      locked_chest: ['LOCKED CHEST', 'Bring the Golden Key to unlock'],
      key: ['GOLDEN KEY', 'Carry to the Locked Chest'],
      idol: ['GOLDEN IDOL', 'Huge gold — triggers a boulder trap!'],
      companion: ['CAVE PUG', 'Carry to Exit (+1 HP) or Kali Altar'],
      bomb_bag: ['BOMB BAG', '+3 Bombs'],
      bomb_box: ['BOMB BOX', '+12 Bombs!'],
      rope_pile: ['ROPE PILE', '+3 Ropes'],
      spring_shoes: ['SPRING SHOES', 'Higher jump & no fall damage!'],
      spike_shoes: ['SPIKE SHOES', '4x stomp damage & no ice slip'],
      climbing_gloves: ['CLIMBING GLOVES', 'Cling & wall-jump on walls'],
      cape: ['CAPE', 'Hold Jump to glide; no fall dmg'],
      jetpack: ['JETPACK', 'Hold Jump to fly!'],
      paste: ['STICKY PASTE', 'Bombs stick to walls & ceilings'],
      compass: ['COMPASS', 'Arrow points toward the Exit'],
      spectacles: ['SPECTACLES', 'See buried gems & dark caves'],
      udjat_eye: ['UDJAT EYE', 'Reveals buried gems & dark caves'],
      kapala: ['THE KAPALA', 'Collect enemy blood to heal +1 HP'],
      shotgun: ['SHOTGUN', 'Heavy spread! Down+E to drop'],
      mattock: ['MATTOCK', 'Digs tiles & hits foes. Down+E drop'],
      boomerang: ['BOOMERANG', 'Returns to you! Down+E to drop'],
    };
    for (const p of this.pickups) {
      if (!p.alive) continue;
      if (Math.hypot(wx - p.x, wy - p.y) < 11) {
        const [name, desc] = itemInfo[p.kind] ?? [p.kind.toUpperCase(), 'Item'];
        return {
          title: p.price > 0 ? `${name} ($${p.price})` : name,
          desc: p.price > 0 ? `${desc} — E/Up to buy` : desc,
        };
      }
    }
    // 6. Kali Altar
    if (this.level.altarPos && Math.abs(wx - this.level.altarPos.x) < 18 && Math.abs(wy - this.level.altarPos.y) < 12) {
      return this.altarIntact
        ? { title: 'KALI ALTAR', desc: 'Sacrifice Pug/stunned foes for gifts!' }
        : { title: 'DESECRATED ALTAR', desc: 'Kali is furious!' };
    }
    // 7. Exit & Entrance Doors
    if (Math.abs(wx - this.level.exit.x) < 14 && wy >= this.level.exit.y - 26 && wy <= this.level.exit.y + 2) {
      return { title: 'EXIT DOOR', desc: 'Press E or Up to enter next stage!' };
    }
    if (Math.abs(wx - this.level.entrance.x) < 14 && wy >= this.level.entrance.y - 24 && wy <= this.level.entrance.y + 2) {
      return { title: 'ENTRANCE DOOR', desc: 'Where you entered this level' };
    }
    // 8. Crush Traps & Landmines
    for (const ct of this.crushTraps) {
      if (Math.hypot(wx - ct.x, wy - ct.y) < 11) {
        return { title: 'CRUSH TRAP', desc: 'Charges fast if you cross its line!' };
      }
    }
    for (const m of this.landmines) {
      if (Math.hypot(wx - m.x, wy - m.y) < 10) {
        return { title: 'LANDMINE', desc: 'Explodes if you step too close!' };
      }
    }
    // 9. Special Tiles
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    const tile = this.level.map.get(tx, ty);
    switch (tile) {
      case Tile.ARROW_L:
      case Tile.ARROW_R:
        return { title: 'ARROW TRAP', desc: 'Fires on sight — toss a rock first!' };
      case Tile.SPIKES:
        return { title: 'SPIKES', desc: 'Fatal if you fall on them! Kills foes too' };
      case Tile.PUSH_BLOCK:
        return { title: 'PUSH BLOCK', desc: 'Walk into it to slide it' };
      case Tile.ICE:
        return { title: 'SLIPPERY ICE', desc: 'Low friction (Spike Shoes grip)' };
      case Tile.SPRING:
        return { title: 'BOUNCE SPRING', desc: 'Step on it to launch high!' };
      case Tile.WEB:
        return { title: 'SPIDER WEB', desc: 'Sticky — slows movement & falls' };
      case Tile.WATER:
        return { title: 'WATER', desc: 'Safe to fall into; slows movement' };
      case Tile.LAVA:
        return { title: 'MOLTEN LAVA', desc: 'Instant death on contact!' };
      case Tile.LADDER:
        return { title: this.level.biome === 'jungle' ? 'JUNGLE VINE' : 'LADDER', desc: 'Up/Down to climb; walk across top' };
      case Tile.ROPE:
        return { title: 'HANGING ROPE', desc: 'Up/Down to climb; walk across top' };
      case Tile.PLATFORM:
        return { title: 'WOOD PLATFORM', desc: 'Down + Jump to drop through' };
      case Tile.SHOP_BRICK:
        return { title: 'SHOP WALL', desc: 'Bombing this angers the Shopkeeper!' };
      default:
        return null;
    }
  }

  private renderHoverTooltip(
    ctx: CanvasRenderingContext2D,
    mx: number,
    my: number,
    title: string,
    desc: string
  ): void {
    ctx.save();
    ctx.font = 'bold 7px monospace';
    const wTitle = ctx.measureText(title).width;
    ctx.font = '7px monospace';
    const wDesc = ctx.measureText(desc).width;
    const bw = Math.ceil(Math.max(wTitle, wDesc) + 10);
    const bh = 21;

    let bx = Math.round(mx + 10);
    let by = Math.round(my - bh - 6);
    if (bx + bw > VIEW_W - 4) bx = Math.round(mx - bw - 8);
    if (bx < 4) bx = 4;
    if (by < 22) by = Math.round(my + 12);
    if (by + bh > VIEW_H - 4) by = VIEW_H - bh - 4;

    ctx.fillStyle = 'rgba(12, 8, 6, 0.9)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#f2b63d';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#ffe566';
    ctx.fillText(title, bx + 5, by + 3);
    ctx.font = '7px monospace';
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText(desc, bx + 5, by + 12);
    ctx.restore();
  }
}
